import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { AccountState, daysRemaining, hasAnyRole, ROLES_WITH_FULL_DATA, STAFF_ROLES } from 'src/app/models/user-profile';
import { AlertService } from 'src/app/services/alert.service';
import { AuthService, PersonalDataForm } from 'src/app/services/auth.service';

type Mode = 'login' | 'register' | 'reset';

/** Errores con mensaje propio; el resto usa uno genérico. */
const KNOWN_ERRORS = [
  'auth/invalid-credential',
  'auth/invalid-email',
  'auth/email-already-in-use',
  'auth/weak-password',
  'auth/too-many-requests',
  'auth/network-request-failed',
  'app/not-invited',
  'app/not-verified',
];

/**
 * Página de cuenta. Según el estado muestra: login/registro, verificación del email,
 * carga de datos del primer ingreso, o los datos de la cuenta.
 */
@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {

  public mode: Mode = 'login';
  public email = '';
  public password = '';
  public form: PersonalDataForm = { firstName: '', lastName: '', dni: '', address: '', birthdate: '' };
  public loading = false;
  public errorKey: string | null = null;
  public state: AccountState | null = null;

  /** Ruta a la que se quería entrar (la pasa el guard). Sin ella, la página se usa como "Mi cuenta". */
  private returnUrl: string | null = null;
  private subscription: Subscription | null = null;
  /** Si la cuenta ya estaba lista al entrar (null hasta conocer el primer estado). */
  private wasReady: boolean | null = null;

  constructor(
    public authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private navController: NavController,
    private alertService: AlertService,
    private translate: TranslateService,
  ) { }

  ionViewWillEnter() {
    this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.errorKey = null;
    this.password = '';
    this.wasReady = null;
    this.subscription = this.authService.state$.subscribe(state => this.onState(state));
  }

  ionViewWillLeave() {
    this.password = '';
    this.subscription?.unsubscribe();
    this.subscription = null;
  }

  get isStaff(): boolean {
    return hasAnyRole(this.state, STAFF_ROLES);
  }

  get needsFullData(): boolean {
    return !!this.state?.member && ROLES_WITH_FULL_DATA.includes(this.state.member.role);
  }

  get daysLeft(): number | null {
    const member = this.state?.member;
    return member?.role === 'temporary' ? daysRemaining(member) : null;
  }

  setMode(mode: Mode) {
    this.mode = mode;
    this.errorKey = null;
  }

  async submitCredentials() {
    await this.run(async () => {
      if (this.mode === 'login') {
        await this.authService.login(this.email, this.password);
      } else if (this.mode === 'register') {
        await this.authService.register(this.email, this.password);
      } else {
        await this.authService.resetPassword(this.email);
        this.alertService.alertMessage(
          this.translate.instant('label.account.reset'),
          this.translate.instant('label.account.reset.done')
        );
        this.setMode('login');
      }
    });
    // La contraseña no se borra acá: el campo vacío se marcaba en rojo mientras cargaba la app.
    // Se borra al salir de la página.
  }

  async resendVerification() {
    await this.run(async () => {
      await this.authService.resendVerification();
      this.alertService.alertMessage(
        this.translate.instant('label.account.verify'),
        this.translate.instant('label.account.verify.sent')
      );
    });
  }

  async refreshVerification() {
    await this.run(async () => {
      const verified = await this.authService.refreshVerification();
      if (!verified) {
        // Se muestra como aviso, igual que los errores, debajo del texto.
        throw { code: 'app/not-verified' };
      }
    });
  }

  async savePersonalData() {
    await this.run(() => this.authService.savePersonalData(this.form));
  }

  async logout() {
    await this.authService.logout();
    this.setMode('login');
  }

  close() {
    this.navController.navigateBack('/tabs/tab1');
  }

  private onState(state: AccountState) {
    this.state = state;
    const ready = hasAnyRole(state, STAFF_ROLES);
    // La cuenta quedó lista estando en esta página (inició sesión o completó sus datos).
    // Si ya estaba lista al entrar, la página se está usando como "Mi cuenta" y no se mueve.
    const becameReady = this.wasReady === false && ready;
    this.wasReady = ready;
    // Instructor, temporal o dueño: vuelve a donde quería ir o, si no, a las estructuras.
    if (ready && (this.returnUrl || becameReady)) {
      const target = this.returnUrl ?? '/tabs/tab2';
      this.returnUrl = null;
      this.router.navigateByUrl(target, { replaceUrl: true });
    }
  }

  private async run(action: () => Promise<void>) {
    this.errorKey = null;
    this.loading = true;
    try {
      await action();
    } catch (error: any) {
      const code: string = error?.code ?? '';
      this.errorKey = KNOWN_ERRORS.includes(code)
        ? `label.account.error.${code.replace(/^(auth|app)\//, '')}`
        : 'label.account.error.generic';
    } finally {
      this.loading = false;
    }
  }
}
