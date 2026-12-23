import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment.development';
import { AuthService, AuthSession } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  const sessao: AuthSession = {
    username: 'rafael',
    nome: 'Rafael',
    role: 'ADMIN',
    csrfToken: 'csrf-teste',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('deve autenticar uma vez sem armazenar a senha no navegador', async () => {
    const login = firstValueFrom(service.login('rafael', 'senha-segura'));
    const requisicao = http.expectOne(`${environment.apiUrl}/auth/login`);

    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.withCredentials).toBe(true);
    expect(requisicao.request.headers.get('Authorization')).toMatch(/^Basic /);
    requisicao.flush(sessao);
    await login;

    expect(service.sessao()).toEqual(sessao);
    expect(service.estaAutenticado()).toBe(true);
  });

  it('deve restaurar a sessão pelo cookie depois de recarregar a página', async () => {
    const restauracao = firstValueFrom(service.restaurarSessao());
    const requisicao = http.expectOne(`${environment.apiUrl}/auth/session`);

    expect(requisicao.request.method).toBe('GET');
    expect(requisicao.request.withCredentials).toBe(true);
    requisicao.flush(sessao);

    await expect(restauracao).resolves.toEqual(sessao);
    expect(service.sessao()).toEqual(sessao);
  });
});
