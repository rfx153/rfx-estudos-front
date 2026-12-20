import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { CategoriaService } from './categoria.service';
import { PerfilService } from './perfil.service';

describe('PerfilService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        PerfilService,
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: CategoriaService,
          useValue: {
            listarTodas: () => of([
              { id: 1, nome: 'CONCURSO', cor: '#2563EB' },
            ]),
          },
        },
      ],
    });
  });

  it('deve entrar diretamente na categoria única mesmo com a visão Geral salva', () => {
    localStorage.setItem('rfx-estudos:perfil', 'GERAL');
    const service = TestBed.inject(PerfilService);

    service.inicializar();

    expect(service.geral).toBe(false);
    expect(service.categoriaAtiva()?.nome).toBe('CONCURSO');
    expect(localStorage.getItem('rfx-estudos:perfil')).toBe('CONCURSO');
  });

  it('não deve permitir selecionar a visão Geral quando existe só uma categoria', () => {
    const service = TestBed.inject(PerfilService);
    service.inicializar();

    expect(service.selecionar('GERAL')).toBe(false);
    expect(service.categoriaAtiva()?.nome).toBe('CONCURSO');
  });
});
