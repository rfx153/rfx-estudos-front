import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

const podeAcessar = () => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  return inject(AuthService).estaAutenticado()
    ? true
    : inject(Router).createUrlTree(['/login']);
};

export const authGuard: CanActivateFn = () => podeAcessar();
export const authChildGuard: CanActivateChildFn = () => podeAcessar();

export const guestGuard: CanActivateFn = () => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  return inject(AuthService).estaAutenticado()
    ? inject(Router).createUrlTree(['/'])
    : true;
};
