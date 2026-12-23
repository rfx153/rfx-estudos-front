import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface AuthSession {
  username: string;
  nome: string;
  role: 'ADMIN' | 'USER';
  csrfToken: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sessaoAtual = signal<AuthSession | null>(null);
  private restauracao$?: Observable<AuthSession | null>;
  private sessaoVerificada = false;

  readonly sessao = this.sessaoAtual.asReadonly();

  login(username: string, password: string): Observable<void> {
    const authorization = `Basic ${this.codificarCredenciais(username, password)}`;
    return this.http.post<AuthSession>(`${environment.apiUrl}/auth/login`, {}, {
      headers: new HttpHeaders({ Authorization: authorization }),
      withCredentials: true,
    }).pipe(
      tap(sessao => this.definirSessao(sessao)),
      map(() => undefined),
    );
  }

  restaurarSessao(): Observable<AuthSession | null> {
    if (this.sessaoAtual()) return of(this.sessaoAtual());
    if (this.sessaoVerificada) return of(null);

    if (!this.restauracao$) {
      this.restauracao$ = this.http.get<AuthSession>(
        `${environment.apiUrl}/auth/session`,
        { withCredentials: true },
      ).pipe(
        tap(sessao => this.definirSessao(sessao)),
        map(sessao => sessao as AuthSession | null),
        catchError((erro: unknown) => {
          if (erro instanceof HttpErrorResponse && erro.status === 401) {
            this.definirSessao(null);
            return of(null);
          }
          return throwError(() => erro);
        }),
        finalize(() => (this.restauracao$ = undefined)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }

    return this.restauracao$;
  }

  ehAdministrador(): boolean {
    return this.sessaoAtual()?.role === 'ADMIN';
  }

  estaAutenticado(): boolean {
    return this.sessaoAtual() !== null;
  }

  sair(): void {
    this.http.post<void>(`${environment.apiUrl}/auth/logout`, {}, {
      withCredentials: true,
    }).pipe(
      finalize(() => {
        this.definirSessao(null);
        void this.router.navigateByUrl('/login');
      }),
    ).subscribe({ error: () => undefined });
  }

  expirar(): void {
    this.definirSessao(null);
    void this.router.navigateByUrl('/login');
  }

  private definirSessao(sessao: AuthSession | null): void {
    this.sessaoAtual.set(sessao);
    this.sessaoVerificada = true;
  }

  private codificarCredenciais(username: string, password: string): string {
    const bytes = new TextEncoder().encode(`${username}:${password}`);
    let binario = '';
    bytes.forEach(byte => binario += String.fromCharCode(byte));
    return btoa(binario);
  }
}
