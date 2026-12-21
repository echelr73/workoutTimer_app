import { Injectable, NgZone } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  deleteUser,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  DocumentData,
  Firestore,
  getDoc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { BehaviorSubject, filter, firstValueFrom, map, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import {
  AccountState,
  accountStatus,
  hasAnyRole,
  Member,
  normalizeEmail,
  PersonalData,
  Role,
  ROLES_WITH_FULL_DATA,
} from '../models/user-profile';

/** Idioma de los correos de Firebase: español si el navegador está en español, si no inglés. */
export function emailLanguage(browserLanguage: string | undefined): 'es' | 'en' {
  return browserLanguage?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

/** Datos que completa el usuario en su primer ingreso. */
export interface PersonalDataForm {
  firstName: string;
  lastName: string;
  dni: string;
  address?: string;
  birthdate?: string;
}

/**
 * Sesión con Firebase Authentication, el alta precargada (members/{email})
 * y los datos personales (users/{uid}). Expone un único estado de cuenta.
 * Si la configuración de Firebase no está cargada, nadie puede iniciar sesión.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {

  public readonly enabled = !!environment.firebase?.apiKey;

  private app: FirebaseApp;
  private auth: Auth;
  private db: Firestore;

  private user: User | null = null;
  private member: Member | null | undefined;
  private data: PersonalData | null | undefined;
  private unsubscribers: Unsubscribe[] = [];

  /** undefined mientras se resuelve la sesión. */
  private readonly stateSubject = new BehaviorSubject<AccountState | undefined>(undefined);

  /** Estado de la cuenta, una vez resuelto. */
  public readonly state$: Observable<AccountState> = this.stateSubject.pipe(
    filter((state): state is AccountState => state !== undefined)
  );

  constructor(private zone: NgZone) {
    if (!this.enabled) {
      this.stateSubject.next({ status: 'signedOut', uid: null, email: null, member: null, data: null });
      return;
    }

    this.app = initializeApp(environment.firebase);
    // indexedDB funciona tanto en la PWA como en el WebView de Capacitor.
    this.auth = initializeAuth(this.app, { persistence: indexedDBLocalPersistence });
    // Los correos de Firebase (verificación y recuperar contraseña) salen en el idioma del navegador.
    this.auth.languageCode = emailLanguage(navigator.language);
    // Caché local: los datos se siguen viendo sin conexión en el gimnasio.
    this.db = initializeFirestore(this.app, { localCache: persistentLocalCache() });

    onAuthStateChanged(this.auth, user => this.watch(user));
  }

  /** Base de Firestore compartida con los demás servicios (null si Firebase no está configurado). */
  get firestore(): Firestore | null {
    return this.db ?? null;
  }

  /** Estado actual ya resuelto (espera a que Firebase restaure la sesión). */
  currentState(): Promise<AccountState> {
    return firstValueFrom(this.state$);
  }

  hasAnyRole$(roles: Role[]): Observable<boolean> {
    return this.state$.pipe(map(state => hasAnyRole(state, roles)));
  }

  async login(email: string, password: string): Promise<void> {
    this.assertEnabled();
    await signInWithEmailAndPassword(this.auth, normalizeEmail(email), password);
  }

  /**
   * Crea la cuenta solo si el email fue dado de alta por un gimnasio.
   * Si no, borra la cuenta recién creada para no dejar usuarios sueltos.
   */
  async register(email: string, password: string): Promise<void> {
    this.assertEnabled();
    const normalized = normalizeEmail(email);
    const credential = await createUserWithEmailAndPassword(this.auth, normalized, password);

    const member = await getDoc(doc(this.db, 'members', normalized)).catch(() => null);
    if (!member?.exists()) {
      await deleteUser(credential.user);
      throw { code: 'app/not-invited' };
    }

    await sendEmailVerification(credential.user);
  }

  async resendVerification(): Promise<void> {
    if (this.auth?.currentUser) {
      await sendEmailVerification(this.auth.currentUser);
    }
  }

  /** Vuelve a consultar si el email ya fue verificado. Devuelve true si lo está. */
  async refreshVerification(): Promise<boolean> {
    const user = this.auth?.currentUser;
    if (!user) {
      return false;
    }
    await user.reload();
    if (!user.emailVerified) {
      return false;
    }
    // Token nuevo para que las reglas de Firestore vean email_verified = true.
    await user.getIdToken(true);
    this.watch(this.auth.currentUser);
    return true;
  }

  /** Guarda los datos personales del primer ingreso. Después solo los puede editar el dueño. */
  async savePersonalData(form: PersonalDataForm): Promise<void> {
    const user = this.auth?.currentUser;
    if (!user || !this.member) {
      throw { code: 'app/no-session' };
    }
    const fullData = ROLES_WITH_FULL_DATA.includes(this.member.role);
    await setDoc(doc(this.db, 'users', user.uid), {
      email: this.member.email,
      gymId: this.member.gymId,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      dni: form.dni.trim(),
      address: fullData ? (form.address ?? '').trim() : null,
      birthdate: fullData ? form.birthdate ?? null : null,
      joinedAt: serverTimestamp(),
    });
  }

  async resetPassword(email: string): Promise<void> {
    this.assertEnabled();
    await sendPasswordResetEmail(this.auth, normalizeEmail(email));
  }

  async logout(): Promise<void> {
    if (this.enabled) {
      await signOut(this.auth);
    }
  }

  /** Escucha el alta y los datos personales del usuario logueado. */
  private watch(user: User | null) {
    this.unsubscribers.forEach(unsubscribe => unsubscribe());
    this.unsubscribers = [];
    this.user = user;
    this.member = undefined;
    this.data = undefined;

    if (!user?.email) {
      this.emit();
      return;
    }

    this.unsubscribers.push(onSnapshot(
      doc(this.db, 'members', normalizeEmail(user.email)),
      snapshot => {
        this.member = snapshot.exists() ? this.toMember(snapshot.data()) : null;
        this.emit();
      },
      () => {
        this.member = null;
        this.emit();
      }
    ));

    this.unsubscribers.push(onSnapshot(
      doc(this.db, 'users', user.uid),
      snapshot => {
        this.data = snapshot.exists() ? this.toPersonalData(snapshot.data()) : null;
        this.emit();
      },
      () => {
        // Sin permiso (por ejemplo, email sin verificar) se toma como datos sin cargar.
        this.data = null;
        this.emit();
      }
    ));
  }

  private emit() {
    if (this.user && (this.member === undefined || this.data === undefined)) {
      return; // Todavía cargando.
    }
    const input = {
      signedIn: !!this.user,
      emailVerified: !!this.user?.emailVerified,
      member: this.member ?? null,
      data: this.data ?? null,
    };
    const state: AccountState = {
      status: accountStatus(input),
      uid: this.user?.uid ?? null,
      email: this.user?.email ?? null,
      member: input.member,
      data: input.data,
    };
    this.zone.run(() => this.stateSubject.next(state));
  }

  private toMember(data: DocumentData): Member {
    return {
      email: data['email'],
      gymId: data['gymId'],
      role: data['role'],
      active: data['active'] === true,
      expiresAt: data['expiresAt'] instanceof Timestamp ? data['expiresAt'].toDate() : null,
    };
  }

  private toPersonalData(data: DocumentData): PersonalData {
    return {
      email: data['email'],
      gymId: data['gymId'],
      firstName: data['firstName'],
      lastName: data['lastName'],
      dni: data['dni'],
      address: data['address'] ?? null,
      birthdate: data['birthdate'] ?? null,
      joinedAt: data['joinedAt'] instanceof Timestamp ? data['joinedAt'].toDate() : null,
    };
  }

  private assertEnabled() {
    if (!this.enabled) {
      throw { code: 'app/not-configured' };
    }
  }
}
