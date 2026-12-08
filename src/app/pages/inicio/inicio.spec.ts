import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { MetaDiariaService } from '../../services/meta-diaria.service';
import { RegistroService } from '../../services/registro.service';
import { PerfilService } from '../../services/perfil.service';
import { InicioComponent } from './inicio';

describe('InicioComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 3, 14));

    await TestBed.configureTestingModule({
      imports: [InicioComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: PerfilService, useValue: { geral: false } },
        {
          provide: RegistroService,
          useValue: {
            listarHoje: () => of([
              {
                id: 1,
                materia: { id: 7, nome: 'Direito Administrativo' },
                assunto: { id: 10, nome: 'Licitações' },
                tipoRegistro: { id: 1, nome: 'Questões' },
                questoesFeitas: 10,
                questoesAcertadas: 7,
                dataEstudo: '2026-12-03',
                horarioInicio: '08:18:00',
                tempoEstudado: '00:31:00'
              },
              {
                id: 2,
                materia: { id: 7, nome: 'Direito Administrativo' },
                assunto: { id: 11, nome: 'Atos administrativos' },
                tipoRegistro: { id: 2, nome: 'Teoria' },
                questoesFeitas: 0,
                questoesAcertadas: 0,
                dataEstudo: '2026-12-03',
                horarioInicio: '10:00:00',
                tempoEstudado: '00:45:00'
              }
            ]),
            listarRecentes: () => of([])
          }
        },
        {
          provide: MetaDiariaService,
          useValue: { resumir: () => of([]) }
        }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('deve exibir cada registro como uma atividade separada, mesmo sendo da mesma matéria', () => {
    const fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.materiasEstudadasHoje).toBe(1);
    expect(component.atividadesHoje).toHaveLength(2);
    expect(component.atividadesHoje.map(atividade => atividade.assunto)).toEqual([
      'Licitações',
      'Atos administrativos'
    ]);
    expect(fixture.nativeElement.querySelectorAll('.studied-item')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Início 08:18');
    expect(fixture.nativeElement.textContent).toContain('31 min');
  });
});
