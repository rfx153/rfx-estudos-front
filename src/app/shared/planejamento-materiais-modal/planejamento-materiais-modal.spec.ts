import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';
import { MaterialService } from '../../services/material.service';
import { PlanejamentoMaterialVinculo, PlanejamentoService } from '../../services/planejamento.service';
import { RegistroService } from '../../services/registro.service';
import { PlanejamentoMateriaisModalComponent } from './planejamento-materiais-modal';

describe('PlanejamentoMateriaisModalComponent', () => {
  const criarEtapaMaterial = vi.fn();
  const criarItem = vi.fn();
  const listarEstrutura = vi.fn();
  const message = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  let component: PlanejamentoMateriaisModalComponent;
  let vinculo: PlanejamentoMaterialVinculo;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [
      { provide: PlanejamentoService, useValue: { criarEtapaMaterial } },
      { provide: MaterialService, useValue: { criarItem, listarEstrutura } },
      { provide: RegistroService, useValue: {} },
      { provide: NzMessageService, useValue: message },
    ] });
    component = TestBed.createComponent(PlanejamentoMateriaisModalComponent).componentInstance;
    component.planejamentoId = 3;
    vinculo = { vinculoId: 4, material: { id: 5, nome: 'Livro' }, nivel: 'MATERIA', planejamentoMateriaId: 6, materiaNome: 'Matéria', modo: 'DIRECIONADO', etapas: [], acompanhamentoPorEtapas: true };
  });

  it('adiciona os itens selecionados e preserva os que falharam para nova tentativa', () => {
    criarEtapaMaterial.mockImplementation((_p, _v, dados) => dados.materialItemId === 2
      ? throwError(() => new Error('falha'))
      : of({ id: 10, materialItemId: dados.materialItemId, nome: 'Etapa', concluida: false }));
    component.novosItensEtapa[4] = [1, 2];
    const atualizado = vi.spyOn(component.atualizado, 'emit');

    component.adicionarEtapa(vinculo);

    expect(criarEtapaMaterial).toHaveBeenCalledTimes(2);
    expect(vinculo.etapas.map(etapa => etapa.materialItemId)).toEqual([1]);
    expect(component.novosItensEtapa[4]).toEqual([2]);
    expect(atualizado).toHaveBeenCalledOnce();
    expect(message.error).toHaveBeenCalled();
    expect(component.vinculosSendoAlterados.has(4)).toBe(false);
  });

  it('cria a etapa no material e a vincula ao planejamento', () => {
    criarItem.mockReturnValue(of({ id: 9, nome: 'Capítulo', tipo: 'CAPITULO', ordem: 1, subetapas: [] }));
    criarEtapaMaterial.mockReturnValue(of({ id: 12, materialItemId: 9, nome: 'Capítulo', concluida: false }));
    component.nomesNovasEtapas[4] = ' Capítulo ';
    component.tiposNovasEtapas[4] = 'CAPITULO';
    component.estruturasCarregadas.add(5);

    component.criarEtapa(vinculo);

    expect(criarItem).toHaveBeenCalledWith(5, { nome: 'Capítulo', tipo: 'CAPITULO' });
    expect(criarEtapaMaterial).toHaveBeenCalledWith(3, 4, { materialItemId: 9, concluida: false });
    expect(vinculo.etapas[0].materialItemId).toBe(9);
    expect(component.estruturasPorMaterial[5][0].id).toBe(9);
  });

  it('permite tentar vincular novamente quando a criação no material já ocorreu', () => {
    const item = { id: 9, nome: 'Nova', tipo: 'OUTRO', ordem: 1, subetapas: [] };
    criarItem.mockReturnValue(of(item));
    criarEtapaMaterial.mockReturnValue(throwError(() => new Error('falha')));
    listarEstrutura.mockReturnValue(of([item]));
    component.nomesNovasEtapas[4] = 'Nova';

    component.criarEtapa(vinculo);

    expect(component.nomesNovasEtapas[4]).toBe('');
    expect(component.novosItensEtapa[4]).toEqual([9]);
    expect(component.itensDisponiveis(vinculo).map(opcao => opcao.item.id)).toEqual([9]);
    expect(message.error).toHaveBeenCalled();
  });
});
