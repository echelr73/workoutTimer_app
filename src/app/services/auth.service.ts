import { Injectable, NgZone } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  doc,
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
import { BehaviorSubject, Observable, filter, firstValueFrom, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { hasAnyRole, Role, UserProfile } from '../models/user-profile';

/**
 * Sesión del usuario con Firebase Authentication y su perfil (rol) en Firestore.
 * Si la configuración de Firebase no está cargada, el login queda deshabilitado
 * y la app funciona como antes, sin cuenta.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {

  public readonly enabled = !!environment.firebase?.apiKey;

  private app: FirebaseApp;
  private auth: Auth;
  private db: Firestore;
  private profileUnsubscribe: Unsubscribe | null = null;

  /** undefined mientras se resuelve la sesión; null si no hay usuario logueado. */
  private readonly profileSubject = new BehaviorSubject<UserProfile | null | undefined>(undefined);

  /** Perfil actual, una vez resuelta la sesión. */
  public readonly profile$: Observable<UserProfile | null> = this.profileSubject.pipe(
    filter((profile): profile is UserProfile | null => profile !== undefined)
  );

  constructor(private zone: NgZone) {
    if (!this.enabled) {
      this.profileSubject.next(null);
      return;
    }

    this.app = initializeApp(environment.firebase);
    // indexedDB funciona tanto en la PWA como en el WebView de Capacitor.
    this.auth = initializeAuth(this.app, { persistence: indexedDBLocalPersistence });
    // Caché local: los datos se siguen viendo sin conexión en el gimnasio.
    this.db = initializeFirestore(this.app, { localCache: persistentLocalCache() });

    onAuthStateChanged(this.auth, user => this.watchProfile(user));
  }

  /** Perfil actual ya resuelto (espera a que Firebase restaure la sesión). */
  currentProfile(): Promise<UserProfile | null> {
    return firstValueFrom(this.profile$);
  }

  /** Indica si el usuario actual tiene alguno de los roles. */
  hasAnyRole$(roles: Role[]): Observable<boolean> {
    return this.profile$.pipe(map(profile => hasAnyRole(profile, roles)));
  }

  async login(email: string, password: string): Promise<void> {
    this.assertEnabled();
    await signInWithEmailAndPassword(this.auth, email.trim(), password);
  }

  /**
   * Crea la cuenta y su perfil como alumno pendiente de aprobación en el gimnasio indicado.
   * Un dueño de ese gimnasio después la aprueba y le asigna el rol.
   */
  async register(name: string, email: string, password: string, gymCode: string): Promise<void> {
    this.assertEnabled();
    const gymId = gymCode.trim();
    // Se valida antes de crear la cuenta para no dejar usuarios sin perfil.
    const gym = gymId ? await getDoc(doc(this.db, 'gyms', gymId)) : null;
    if (!gym?.exists()) {
      throw { code: 'app/gym-not-found' };
    }

    const credential = await createUserWithEmailAndPassword(this.auth, email.trim(), password);
    await updateProfile(credential.user, { displayName: name.trim() });
    await setDoc(doc(this.db, 'users', credential.user.uid), {
      email: credential.user.email,
      name: name.trim(),
      gymId,
      role: 'student',
      approved: false,
      expiresAt: null,
      createdAt: serverTimestamp(),
    });
  }

  async resetPassword(email: string): Promise<void> {
    this.assertEnabled();
    await sendPasswordResetEmail(this.auth, email.trim());
  }

  async logout(): Promise<void> {
    if (this.enabled) {
      await signOut(this.auth);
    }
  }

  private watchProfile(user: User | null) {
    this.profileUnsubscribe?.();
    this.profileUnsubscribe = null;

    if (!user) {
      this.zone.run(() => this.profileSubject.next(null));
      return;
    }

    this.profileUnsubscribe = onSnapshot(
      doc(this.db, 'users', user.uid),
      snapshot => {
        const data = snapshot.data();
        const profile: UserProfile = {
          uid: user.uid,
          email: data?.['email'] ?? user.email ?? '',
          name: data?.['name'] ?? user.displayName ?? '',
          gymId: data?.['gymId'] ?? null,
          role: data?.['role'] ?? 'student',
          // Sin documento de perfil (por ejemplo, justo al registrarse) la cuenta queda pendiente.
          approved: data?.['approved'] === true,
          expiresAt: data?.['expiresAt'] instanceof Timestamp ? data['expiresAt'].toDate() : null,
        };
        this.zone.run(() => this.profileSubject.next(profile));
      },
      error => {
        console.error('No se pudo leer el perfil del usuario', error);
        this.zone.run(() => this.profileSubject.next({
          uid: user.uid,
          email: user.email ?? '',
          name: user.displayName ?? '',
          gymId: null,
          role: 'student',
          approved: false,
          expiresAt: null,
        }));
      }
    );
  }

  private assertEnabled() {
    if (!this.enabled) {
      throw new Error('auth/not-configured');
    }
  }
}
