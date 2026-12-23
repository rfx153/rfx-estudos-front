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
});
