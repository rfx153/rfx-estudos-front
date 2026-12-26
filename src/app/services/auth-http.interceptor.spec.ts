import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment.development';
import { AuthService } from './auth.service';
import { authHttpInterceptor } from './auth-http.interceptor';

describe('authHttpInterceptor', () => {
  let httpClient: HttpClient;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authHttpInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            sessao: () => ({ csrfToken: 'csrf-teste' }),
            estaAutenticado: () => true,
            expirar: vi.fn(),
          },
        },
      ],
    });
    httpClient = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('deve enviar cookie e CSRF nas alterações feitas na API', () => {
    httpClient.put(`${environment.apiUrl}/materiais/1`, {}).subscribe();

    const requisicao = httpTesting.expectOne(`${environment.apiUrl}/materiais/1`);
    expect(requisicao.request.withCredentials).toBe(true);
    expect(requisicao.request.headers.get('X-CSRF-TOKEN')).toBe('csrf-teste');
    requisicao.flush({});
  });

  it('encaminha para novo login quando o cadastro de assunto recebe sessão expirada', () => {
    httpClient.post(`${environment.apiUrl}/assuntos`, { nome: 'Assunto', materiaId: 1 })
      .subscribe({ error: () => undefined });
    const requisicao = httpTesting.expectOne(`${environment.apiUrl}/assuntos`);
    expect(requisicao.request.headers.get('X-CSRF-TOKEN')).toBe('csrf-teste');
    requisicao.flush({ code: 'SESSION_EXPIRED' }, { status: 401, statusText: 'Unauthorized' });
    expect(TestBed.inject(AuthService).expirar).toHaveBeenCalledOnce();
    httpTesting.expectNone(`${environment.apiUrl}/assuntos`);
  });
});
