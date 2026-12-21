import { Injectable } from '@angular/core';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  Firestore,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { BehaviorSubject, distinctUntilChanged, map, Observable, shareReplay } from 'rxjs';
import { Configuration } from '../models/configuration';
import { Structure } from '../models/structure';
import { AuthService } from './auth.service';

/** Configuración con la que arranca cada usuario nuevo (la misma que traía la base local). */
export const DEFAULT_CONFIGURATION: Omit<Configuration, 'Id'> = {
  BeepSounds: true,
  BeepSoundSelected: 'beep',
  SoundVolume: 8,
  VoiceNotification: false,
  DuckingEffect: false,
};

/** Estructura de ejemplo con la que arranca cada usuario nuevo. */
export const EXAMPLE_STRUCTURE_ID = 'example';
export const EXAMPLE_STRUCTURE: Omit<Structure, 'Id'> = {
  Name: 'Tabata',
  PreparationTime: 3,
  TrainingTime: 60,
  RestTime: 30,
  Rounds: 4,
  Series: 3,
  RestBetweenSeries: 240,
};

/**
 * Pasado este tiempo una escritura se da por hecha aunque el servidor no haya respondido:
 * Firestore ya la guardó en la caché local y la sube cuando vuelve la conexión.
 * Así la app no se queda esperando sin señal en el gimnasio.
 */
const OFFLINE_WRITE_WAIT_MS = 2000;

/** Convierte una estructura de la app al documento de Firestore. */
export function structureToDoc(structure: Structure): DocumentData {
  return {
    name: structure.Name.trim(),
    preparationTime: structure.PreparationTime,
    trainingTime: structure.TrainingTime,
    restTime: structure.RestTime,
    rounds: structure.Rounds,
    series: structure.Series,
    restBetweenSeries: structure.RestBetweenSeries,
  };
}

/** Convierte un documento de Firestore a una estructura de la app. */
export function docToStructure(id: string, data: DocumentData): Structure {
  const structure = new Structure();
  structure.Id = id;
  structure.Name = data['name'] ?? '';
  structure.PreparationTime = data['preparationTime'] ?? 0;
  structure.TrainingTime = data['trainingTime'] ?? 0;
  structure.RestTime = data['restTime'] ?? 0;
  structure.Rounds = data['rounds'] ?? 1;
  structure.Series = data['series'] ?? 1;
  structure.RestBetweenSeries = data['restBetweenSeries'] ?? 0;
  return structure;
}

export function configurationToDoc(configuration: Configuration): DocumentData {
  return {
    beepSounds: !!configuration.BeepSounds,
    beepSoundSelected: configuration.BeepSoundSelected,
    soundVolume: configuration.SoundVolume,
    voiceNotification: !!configuration.VoiceNotification,
    duckingEffect: !!configuration.DuckingEffect,
  };
}

export function docToConfiguration(data: DocumentData): Configuration {
  return {
    Id: 1,
    BeepSounds: data['beepSounds'] ?? DEFAULT_CONFIGURATION.BeepSounds,
    BeepSoundSelected: data['beepSoundSelected'] ?? DEFAULT_CONFIGURATION.BeepSoundSelected,
    SoundVolume: data['soundVolume'] ?? DEFAULT_CONFIGURATION.SoundVolume,
    VoiceNotification: data['voiceNotification'] ?? DEFAULT_CONFIGURATION.VoiceNotification,
    DuckingEffect: data['duckingEffect'] ?? DEFAULT_CONFIGURATION.DuckingEffect,
  };
}

/**
 * Estructuras y configuración de cada usuario, guardadas en Firestore:
 *   users/{uid}/structures/{id}   estructuras de entrenamiento (privadas de cada usuario)
 *   users/{uid}/settings/config   sonidos, volumen y voz
 * Siguen al usuario si cambia de celular y funcionan sin conexión gracias a la caché local.
 */
@Injectable({
  providedIn: 'root'
})
export class UserDataService {

  private readonly configurationSubject = new BehaviorSubject<Configuration | null>(null);

  /**
   * Usuario listo para usar sus datos (null sin sesión). Emite cada vez que cambia el usuario,
   * para que las pantallas que Ionic deja abiertas en memoria recarguen sus datos.
   */
  public readonly user$: Observable<string | null> = this.authService.state$.pipe(
    map(state => state.status === 'ready' ? state.uid : null),
    distinctUntilChanged(),
    shareReplay(1),
  );
  /** Usuario para el que ya se crearon los datos iniciales (o se están creando). */
  private seeded: { uid: string; done: Promise<void> } | null = null;

  constructor(private authService: AuthService) {
    // Al cambiar de usuario se carga su configuración (sonidos del temporizador).
    this.user$.subscribe(uid => {
      if (uid) {
        this.getConfiguration().catch(error => console.error('Error loading configuration:', error));
      } else {
        this.configurationSubject.next(null);
      }
    });
  }

  getConfigurationObservable(): Observable<Configuration | null> {
    return this.configurationSubject.asObservable();
  }

  /** Devuelve la configuración del usuario como lista de un elemento (igual que la base local). */
  async getConfiguration(): Promise<Configuration[]> {
    const { db, uid } = await this.session();
    const snapshot = await getDoc(this.configRef(db, uid));
    const configuration = snapshot.exists()
      ? docToConfiguration(snapshot.data())
      : { Id: 1, ...DEFAULT_CONFIGURATION };
    this.configurationSubject.next(configuration);
    return [configuration];
  }

  async updateConfiguration(configuration: Configuration): Promise<void> {
    const { db, uid } = await this.session();
    await this.write(setDoc(this.configRef(db, uid), configurationToDoc(configuration)));
    this.configurationSubject.next({ ...configuration });
  }

  /** Estructuras del usuario, en el orden en que se crearon. */
  async getStructures(): Promise<Structure[]> {
    const { db, uid } = await this.session();
    const snapshot = await getDocs(query(this.structuresRef(db, uid), orderBy('createdAt')));
    return snapshot.docs.map(item => docToStructure(item.id, item.data()));
  }

  /** Estructura por id. Sin id, o si ya no existe, devuelve la primera (o una vacía si no hay). */
  async getStructureForId(id: string | null): Promise<Structure> {
    const { db, uid } = await this.session();
    if (id) {
      const snapshot = await getDoc(doc(this.structuresRef(db, uid), id));
      if (snapshot.exists()) {
        return docToStructure(snapshot.id, snapshot.data());
      }
    }
    const structures = await this.getStructures();
    return structures[0] ?? new Structure();
  }

  async createStructure(structure: Structure): Promise<void> {
    const { db, uid } = await this.session();
    const ref = doc(this.structuresRef(db, uid));
    await this.write(setDoc(ref, { ...structureToDoc(structure), createdAt: serverTimestamp() }));
  }

  async updateStructure(structure: Structure): Promise<void> {
    const { db, uid } = await this.session();
    await this.write(updateDoc(doc(this.structuresRef(db, uid), structure.Id), structureToDoc(structure)));
  }

  async deleteStructure(id: string): Promise<void> {
    const { db, uid } = await this.session();
    await this.write(deleteDoc(doc(this.structuresRef(db, uid), id)));
  }

  /** Usuario logueado y listo; la primera vez le crea la configuración y la estructura de ejemplo. */
  private async session(): Promise<{ db: Firestore; uid: string }> {
    const state = await this.authService.currentState();
    const db = this.authService.firestore;
    if (!db || state.status !== 'ready' || !state.uid) {
      throw { code: 'app/no-session' };
    }
    if (this.seeded?.uid !== state.uid) {
      const done = this.seed(db, state.uid);
      this.seeded = { uid: state.uid, done };
      done.catch(() => this.seeded = null); // Si falla, se reintenta la próxima vez.
    }
    await this.seeded!.done;
    return { db, uid: state.uid };
  }

  /**
   * Datos iniciales de un usuario nuevo: la configuración por defecto y la estructura de ejemplo.
   * Se usan ids fijos, así que aunque se ejecute dos veces (dos celulares a la vez) no se duplica.
   * Si la configuración ya existe no se toca nada: el usuario puede haber borrado el ejemplo.
   */
  private async seed(db: Firestore, uid: string): Promise<void> {
    const config = await getDoc(this.configRef(db, uid));
    if (config.exists()) {
      return;
    }
    const batch = writeBatch(db);
    batch.set(this.configRef(db, uid), configurationToDoc({ Id: 1, ...DEFAULT_CONFIGURATION }));
    batch.set(doc(this.structuresRef(db, uid), EXAMPLE_STRUCTURE_ID), {
      ...structureToDoc({ Id: EXAMPLE_STRUCTURE_ID, ...EXAMPLE_STRUCTURE }),
      createdAt: serverTimestamp(),
    });
    await this.write(batch.commit());
  }

  /** Espera la confirmación del servidor, pero sin conexión sigue después de un rato (ver arriba). */
  private write(pending: Promise<void>): Promise<void> {
    pending.catch(error => console.error('Firestore write failed:', error));
    return Promise.race([
      pending,
      new Promise<void>(resolve => setTimeout(resolve, OFFLINE_WRITE_WAIT_MS)),
    ]);
  }

  private configRef(db: Firestore, uid: string) {
    return doc(db, 'users', uid, 'settings', 'config');
  }

  private structuresRef(db: Firestore, uid: string) {
    return collection(db, 'users', uid, 'structures');
  }
}
