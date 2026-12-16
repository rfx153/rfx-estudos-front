import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment.development';

interface AuthSession {
  username: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly storageKey = 'rfx-estudos:auth';

  login(username: string, password: string): Observable<void> {
    const authorization = `Basic ${this.codificarCredenciais(username, password)}`;
    return this.http.get<AuthSession>(`${environment.apiUrl}/auth/session`, {
      headers: new HttpHeaders({ Authorization: authorization }),
    }).pipe(
      tap(() => this.salvarToken(authorization)),
      map(() => undefined),
    );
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
  }

  private codificarCredenciais(username: string, password: string): string {
    const bytes = new TextEncoder().encode(`${username}:${password}`);
    let binario = '';
    bytes.forEach(byte => binario += String.fromCharCode(byte));
    return btoa(binario);
  }
}
