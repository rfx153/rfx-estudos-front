import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment.development';

export const authHttpInterceptor: HttpInterceptorFn = (requisicao, proximo) => {
  if (!environment.authEnabled) return proximo(requisicao);

  const auth = inject(AuthService);
  const apiUrl = new URL(environment.apiUrl);
  const requisicaoUrl = new URL(requisicao.url, apiUrl);
  if (requisicaoUrl.origin !== apiUrl.origin) return proximo(requisicao);

  const token = auth.token();
  const requisicaoAutenticada = token && !requisicao.headers.has('Authorization')
    ? requisicao.clone({ setHeaders: { Authorization: token } })
    : requisicao;

  return proximo(requisicaoAutenticada).pipe(
    catchError((erro: unknown) => {
      if (erro instanceof HttpErrorResponse && erro.status === 401 && auth.estaAutenticado()) {
        auth.expirar();
      }
      return throwError(() => erro);
    }),
  );
};
