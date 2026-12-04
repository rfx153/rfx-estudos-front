import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { CicloService } from '../../services/ciclo.service';
import { CicloVisualizacaoComponent } from './ciclo-visualizacao';

describe('CicloVisualizacaoComponent', () => {
  let confirmar: ReturnType<typeof vi.fn>;
  let reiniciar: ReturnType<typeof vi.fn>;
  let sucesso: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    confirmar = vi.fn();
    sucesso = vi.fn();
    reiniciar = vi.fn(() => of([
      {
        id: 11,
        materia: { id: 1, nome: 'Português' },
        ordem: 1,
        ativo: true,
        registroConclusao: null
      }
    ]));

    await TestBed.configureTestingModule({
      imports: [CicloVisualizacaoComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } }
        },
        {
          provide: CicloService,
          useValue: {
            listarTodos: () => of([
              { id: 1, nome: 'Ciclo principal', ativo: true },
              { id: 2, nome: 'Ciclo secundário', ativo: true }
            ]),
            listarItens: (cicloId: number) => of([
              {
                id: cicloId * 10 + 1,
                materia: { id: cicloId, nome: cicloId === 1 ? 'Português' : 'Direito' },
                ordem: 1,
                ativo: true,
                registroConclusao: {
                  id: 99,
                  dataEstudo: '2026-12-03',
                  tempoEstudado: '01:00:00'
                }
              }
            ]),
            reiniciar
          }
        }
      ]
    }).compileComponents();
  });

  it('deve pedir confirmação antes de reiniciar um ciclo diretamente no quadro', () => {
    const fixture = TestBed.createComponent(CicloVisualizacaoComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    confirmar = vi.spyOn((component as any).modal, 'confirm').mockReturnValue({} as any);
    sucesso = vi.spyOn((component as any).message, 'success').mockReturnValue({} as any);

    const botoes = fixture.nativeElement.querySelectorAll('.restart-cycle-button') as NodeListOf<HTMLButtonElement>;
    expect(botoes).toHaveLength(2);

    botoes[0].click();

    expect(reiniciar).not.toHaveBeenCalled();
    expect(confirmar).toHaveBeenCalledOnce();
    const opcoes = confirmar.mock.calls[0][0] as any;
    expect(opcoes).toMatchObject({
      nzTitle: 'Reiniciar o ciclo "Ciclo principal"?',
      nzOkText: 'Reiniciar ciclo',
      nzOkDanger: true
    });

    opcoes.nzOnOk();

    expect(reiniciar).toHaveBeenCalledWith(1);
    expect(component.quadros[0].itens[0].registroConclusao).toBeNull();
    expect(sucesso).toHaveBeenCalledWith('Ciclo "Ciclo principal" reiniciado.');
  });
});
