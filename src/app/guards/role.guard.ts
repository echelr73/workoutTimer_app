import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { hasAnyRole, Role } from '../models/user-profile';
import { AuthService } from '../services/auth.service';

/**
 * Permite entrar a la ruta solo a cuentas listas con alguno de los roles de `data.roles`.
 * Si no, manda a la página de cuenta (login, verificación, datos o estado de la cuenta)
 * con la ruta pedida para volver después.
 */
export const roleGuard: CanActivateFn = async (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const roles: Role[] = route.data?.['roles'] ?? [];

  const account = await authService.currentState();
  if (hasAnyRole(account, roles)) {
    return true;
  }

  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
