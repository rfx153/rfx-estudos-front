import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment.development';

const podeAcessar = () => {
  if (!environment.authEnabled) return true;

  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  return inject(AuthService).estaAutenticado()
    ? true
    : inject(Router).createUrlTree(['/login']);
};

export const authGuard: CanActivateFn = () => podeAcessar();
export const authChildGuard: CanActivateChildFn = () => podeAcessar();

export const guestGuard: CanActivateFn = () => {
  if (!environment.authEnabled) return inject(Router).createUrlTree(['/']);

  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  return inject(AuthService).estaAutenticado()
    ? inject(Router).createUrlTree(['/'])
    : true;
};

export const adminGuard: CanActivateFn = () => {
  if (!environment.authEnabled) return true;

  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.estaAutenticado()) return router.createUrlTree(['/login']);

  const autorizar = () => auth.ehAdministrador()
    ? true
    : router.createUrlTree(['/']);

  if (auth.sessao()) return autorizar();
  return auth.atualizarSessao().pipe(
    map(() => autorizar()),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};
