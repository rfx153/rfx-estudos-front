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

  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.estaAutenticado()) return true;
  return auth.restaurarSessao().pipe(
    map(sessao => sessao ? true : router.createUrlTree(['/login'])),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};

export const authGuard: CanActivateFn = () => podeAcessar();
export const authChildGuard: CanActivateChildFn = () => podeAcessar();

export const guestGuard: CanActivateFn = () => {
  if (!environment.authEnabled) return inject(Router).createUrlTree(['/']);

  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.estaAutenticado()) return router.createUrlTree(['/']);
  return auth.restaurarSessao().pipe(
    map(sessao => sessao ? router.createUrlTree(['/']) : true),
    catchError(() => of(true)),
  );
};

export const adminGuard: CanActivateFn = () => {
  if (!environment.authEnabled) return true;

  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  const auth = inject(AuthService);
  const router = inject(Router);
  const autorizar = () => auth.ehAdministrador()
    ? true
    : router.createUrlTree(['/']);

  if (auth.estaAutenticado()) return autorizar();
  return auth.restaurarSessao().pipe(
    map(sessao => sessao ? autorizar() : router.createUrlTree(['/login'])),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};
