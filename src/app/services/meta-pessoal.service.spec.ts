import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MetaPessoalService } from './meta-pessoal.service';
import { perfilHttpInterceptor } from './perfil-http.interceptor';
import { PerfilService } from './perfil.service';

describe('MetaPessoalService', () => {
  it('consulta e cria metas sem depender da categoria selecionada', () => {
    const categoria = signal<{ id: number } | null>({ id: 1 });
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([perfilHttpInterceptor])), provideHttpClientTesting(),
      { provide: PerfilService, useValue: { inicializar: () => {}, pronto: signal(true), categoriaAtiva: categoria } },
    ] });
    const service = TestBed.inject(MetaPessoalService);
    const http = TestBed.inject(HttpTestingController);
    service.listar().subscribe();
    const primeira = http.expectOne(req => req.method === 'GET');
    expect(primeira.request.params.has('categoriaId')).toBe(false);
    primeira.flush([]);
    categoria.set({ id: 2 });
    service.listar().subscribe();
    const segunda = http.expectOne(req => req.method === 'GET');
    expect(segunda.request.params.has('categoriaId')).toBe(false);
    segunda.flush([]);
    service.criar({ nome: 'Correr', descricao: null, dataLimite: null }).subscribe();
    const criar = http.expectOne(req => req.method === 'POST');
    expect(criar.request.body).toEqual({ nome: 'Correr', descricao: null, dataLimite: null });
    criar.flush({ id: 1, nome: 'Correr', descricao: null, dataLimite: null, concluida: false });
    http.verify();
  });
});
