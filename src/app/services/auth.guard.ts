import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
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
