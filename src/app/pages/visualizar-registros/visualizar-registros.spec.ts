import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideNzI18n, pt_BR } from 'ng-zorro-antd/i18n';
import { NzMessageService } from 'ng-zorro-antd/message';

import { MaterialService } from '../../services/material.service';
import { MateriaService } from '../../services/materia.service';
import { RegistroService } from '../../services/registro.service';
import { VisualizarRegistrosComponent } from './visualizar-registros';

describe('VisualizarRegistrosComponent', () => {
  let listarRecentesPaginado: ReturnType<typeof vi.fn>;
  let aviso: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listarRecentesPaginado = vi.fn(() => of({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 0,
      size: 10,
    }));
    aviso = vi.fn();

    await TestBed.configureTestingModule({
      imports: [VisualizarRegistrosComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        provideNzI18n(pt_BR),
        {
          provide: RegistroService,
          useValue: {
            listarAssuntos: () => of([]),
            listarTiposRegistro: () => of([]),
            listarRecentesPaginado,
          },
        },
        {
          provide: MateriaService,
          useValue: { listarTodasIncluindoInativas: () => of([]) },
        },
        {
          provide: MaterialService,
          useValue: { listar: () => of([]) },
        },
        {
          provide: NzMessageService,
          useValue: { warning: aviso, success: vi.fn(), error: vi.fn() },
        },
      ],
    }).compileComponents();
  });

  it('não deve carregar registros ao abrir o histórico', () => {
    const fixture = TestBed.createComponent(VisualizarRegistrosComponent);
    fixture.detectChanges();

    expect(listarRecentesPaginado).not.toHaveBeenCalled();
    expect(fixture.componentInstance.pesquisaRealizada).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Use os filtros se desejar ou consulte todo o histórico.',
    );
  });

  it('deve carregar registros somente depois de aplicar um filtro', () => {
    const fixture = TestBed.createComponent(VisualizarRegistrosComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.materiaSelecionadaId = 7;

    component.aplicarFiltros();

    expect(listarRecentesPaginado).toHaveBeenCalledWith(0, 10, 7, null, null, null);
    expect(component.pesquisaRealizada).toBe(true);
  });

  it('deve consultar todo o histórico sem filtro', () => {
    const fixture = TestBed.createComponent(VisualizarRegistrosComponent);
    fixture.detectChanges();

    fixture.componentInstance.aplicarFiltros();

    expect(listarRecentesPaginado).toHaveBeenCalledWith(0, 10, null, null, null, null);
    expect(fixture.componentInstance.pesquisaRealizada).toBe(true);
    expect(aviso).not.toHaveBeenCalled();
  });
});
