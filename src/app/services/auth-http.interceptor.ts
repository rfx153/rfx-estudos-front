import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment.development';

export const authHttpInterceptor: HttpInterceptorFn = (requisicao, proximo) => {
  if (!environment.authEnabled) return proximo(requisicao);

  const auth = inject(AuthService);
  const origemAtual = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const apiUrl = new URL(environment.apiUrl, origemAtual);
  const requisicaoUrl = new URL(requisicao.url, apiUrl);
  if (requisicaoUrl.origin !== apiUrl.origin) return proximo(requisicao);

  const metodoSeguro = ['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(requisicao.method);
  const csrfToken = auth.sessao()?.csrfToken;
  const setHeaders = !metodoSeguro && csrfToken && !requisicao.headers.has('X-CSRF-TOKEN')
    ? { 'X-CSRF-TOKEN': csrfToken }
    : undefined;
  const requisicaoAutenticada = requisicao.clone({
    withCredentials: true,
    ...(setHeaders ? { setHeaders } : {}),
  });

  return proximo(requisicaoAutenticada).pipe(
    catchError((erro: unknown) => {
      if (erro instanceof HttpErrorResponse && erro.status === 401 && auth.estaAutenticado()) {
        auth.expirar();
      }
      return throwError(() => erro);
    }),
  );
};
