import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { TranslateService } from '@ngx-translate/core';
import { accountStatus, AccountStatus, hasAnyRole, STAFF_ROLES, UserProfile } from 'src/app/models/user-profile';
import { AlertService } from 'src/app/services/alert.service';
import { AuthService } from 'src/app/services/auth.service';

type Mode = 'login' | 'register' | 'reset';

/** Errores de Firebase Auth con mensaje propio; el resto usa uno genérico. */
const KNOWN_ERRORS = [
  'auth/invalid-credential',
  'auth/invalid-email',
  'auth/email-already-in-use',
  'auth/weak-password',
  'auth/too-many-requests',
  'auth/network-request-failed',
  'app/gym-not-found',
];

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {

  public mode: Mode = 'login';
  public name = '';
  public email = '';
  public password = '';
  public gymCode = '';
  public loading = false;
  public errorKey: string | null = null;

  public readonly profile$ = this.authService.profile$;
  /** Solo quien puede entrar a las tabs tiene a dónde volver desde esta página. */
  public readonly canGoBack$ = this.authService.hasAnyRole$(STAFF_ROLES);

  private returnUrl = '/tabs/tab2';

  constructor(
    public authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private navController: NavController,
    private alertService: AlertService,
    private translate: TranslateService,
  ) { }

  ionViewWillEnter() {
    const params = this.route.snapshot.queryParamMap;
    this.returnUrl = params.get('returnUrl') || '/tabs/tab2';
    this.errorKey = null;
    this.password = '';
  }

  status(profile: UserProfile): AccountStatus {
    return accountStatus(profile);
  }

  setMode(mode: Mode) {
    this.mode = mode;
    this.errorKey = null;
  }

  async submit() {
    this.errorKey = null;
    this.loading = true;
    try {
      if (this.mode === 'login') {
        await this.authService.login(this.email, this.password);
        await this.goBackAfterLogin();
      } else if (this.mode === 'register') {
        await this.authService.register(this.name, this.email, this.password, this.gymCode);
        this.alertService.alertMessage(
          this.translate.instant('label.account.register.done'),
          this.translate.instant('label.account.register.done.message')
        );
      } else {
        await this.authService.resetPassword(this.email);
        this.alertService.alertMessage(
          this.translate.instant('label.account.reset'),
          this.translate.instant('label.account.reset.done')
        );
        this.setMode('login');
      }
    } catch (error: any) {
      const code = error?.code ?? '';
      this.errorKey = KNOWN_ERRORS.includes(code) ? `label.account.error.${code.replace(/^(auth|app)\//, '')}` : 'label.account.error.generic';
    } finally {
      this.loading = false;
      this.password = '';
    }
  }

  async logout() {
    await this.authService.logout();
  }

  close() {
    this.navController.navigateBack('/tabs/tab1');
  }

  private async goBackAfterLogin() {
    const profile = await this.authService.currentProfile();
    if (profile && hasAnyRole(profile, STAFF_ROLES)) {
      this.router.navigateByUrl(this.returnUrl, { replaceUrl: true });
    }
    // Alumnos y cuentas pendientes o vencidas se quedan en esta página, que muestra su estado.
  }
}
