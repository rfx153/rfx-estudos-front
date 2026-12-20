import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface AuthSession {
  username: string;
  nome: string;
  role: 'ADMIN' | 'USER';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly storageKey = 'rfx-estudos:auth';
  private readonly sessionStorageKey = 'rfx-estudos:session';
  private readonly sessaoAtual = signal<AuthSession | null>(this.carregarSessao());

  readonly sessao = this.sessaoAtual.asReadonly();

  login(username: string, password: string): Observable<void> {
    const authorization = `Basic ${this.codificarCredenciais(username, password)}`;
    return this.http.get<AuthSession>(`${environment.apiUrl}/auth/session`, {
      headers: new HttpHeaders({ Authorization: authorization }),
    }).pipe(
      tap(sessao => {
        this.salvarToken(authorization);
        this.salvarSessao(sessao);
      }),
      map(() => undefined),
    );
  }

  atualizarSessao(): Observable<AuthSession> {
    return this.http.get<AuthSession>(`${environment.apiUrl}/auth/session`).pipe(
      tap(sessao => this.salvarSessao(sessao)),
    );
  }

  ehAdministrador(): boolean {
    return this.sessaoAtual()?.role === 'ADMIN';
  }

  token(): string | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      return sessionStorage.getItem(this.storageKey);
    } catch {
      return null;
    }
  }

  estaAutenticado(): boolean {
    return !!this.token();
  }

  sair(): void {
    this.limparToken();
    void this.router.navigateByUrl('/login');
  }

  expirar(): void {
    this.limparToken();
    void this.router.navigateByUrl('/login');
  }

  private salvarToken(token: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    sessionStorage.setItem(this.storageKey, token);
  }

  private limparToken(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    sessionStorage.removeItem(this.storageKey);
    sessionStorage.removeItem(this.sessionStorageKey);
    this.sessaoAtual.set(null);
  }

  private salvarSessao(sessao: AuthSession): void {
    this.sessaoAtual.set(sessao);
    if (!isPlatformBrowser(this.platformId)) return;
    sessionStorage.setItem(this.sessionStorageKey, JSON.stringify(sessao));
  }

  private carregarSessao(): AuthSession | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      const valor = sessionStorage.getItem(this.sessionStorageKey);
      if (!valor) return null;

      const sessao = JSON.parse(valor) as Partial<AuthSession>;
      if (typeof sessao.username !== 'string'
        || typeof sessao.nome !== 'string'
        || (sessao.role !== 'ADMIN' && sessao.role !== 'USER')) {
        return null;
      }
      return sessao as AuthSession;
    } catch {
      return null;
    }
  }

  private codificarCredenciais(username: string, password: string): string {
    const bytes = new TextEncoder().encode(`${username}:${password}`);
    let binario = '';
    bytes.forEach(byte => binario += String.fromCharCode(byte));
    return btoa(binario);
  }
}
