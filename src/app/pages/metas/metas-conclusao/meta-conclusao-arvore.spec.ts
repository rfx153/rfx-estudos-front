import { TestBed } from '@angular/core/testing';
import { MetaConclusaoArvoreComponent } from './meta-conclusao-arvore';

describe('MetaConclusaoArvoreComponent', () => {
  it('mostra apenas o primeiro nível e permite expandir e selecionar um assunto específico', () => {
    const fixture = TestBed.createComponent(MetaConclusaoArvoreComponent);
    fixture.componentRef.setInput('origemTipo', 'PLANEJAMENTO');
    fixture.componentRef.setInput('origemId', 1);
    fixture.componentRef.setInput('origemNome', 'Plano 2027');
    const raiz = {
      chave: 'PLANEJAMENTO:1',
      nome: 'Plano 2027',
      rotulo: 'Planejamento',
      tipoVinculo: 'PLANEJAMENTO',
      id: 1,
    };
    const materia = {
      chave: 'MATERIA_PLANEJAMENTO:10',
      nome: 'Português',
      rotulo: 'Matéria',
      tipoVinculo: 'MATERIA_PLANEJAMENTO',
      id: 10,
    };
    const assunto = {
      chave: 'ASSUNTO_PLANEJAMENTO:30',
      nome: 'Interpretação',
      rotulo: 'Assunto',
      tipoVinculo: 'ASSUNTO_PLANEJAMENTO',
      id: 30,
    };
    fixture.componentRef.setInput('conteudos', [
      {
        tipoVinculo: 'MATERIA_PLANEJAMENTO',
        id: 10,
        nome: 'Plano 2027 › Português',
        rotulo: 'Matéria',
        caminho: [raiz, materia],
      },
      {
        tipoVinculo: 'ASSUNTO_PLANEJAMENTO',
        id: 30,
        nome: 'Plano 2027 › Português › Interpretação',
        rotulo: 'Assunto',
        caminho: [raiz, materia, assunto],
      },
    ]);
    fixture.detectChanges();
    const pagina: HTMLElement = fixture.nativeElement;
    expect(pagina.textContent).toContain('Português');
    expect(pagina.textContent).not.toContain('Interpretação');
    (pagina.querySelector('[aria-label="Expandir Português"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(pagina.textContent).toContain('Interpretação');
    const emitir = vi.spyOn(fixture.componentInstance.selecionar, 'emit');
    (pagina.querySelector('input[value="ASSUNTO_PLANEJAMENTO:30"]') as HTMLInputElement).click();
    expect(emitir).toHaveBeenCalledWith('ASSUNTO_PLANEJAMENTO:30');
  });

  it('expande o caminho selecionado ao editar e preserva nomes iguais com IDs diferentes', () => {
    const fixture = TestBed.createComponent(MetaConclusaoArvoreComponent);
    fixture.componentRef.setInput('origemTipo', 'MATERIAL');
    fixture.componentRef.setInput('origemId', 50);
    fixture.componentRef.setInput('origemNome', 'Livro');
    const raiz = {
      chave: 'MATERIAL:50',
      nome: 'Livro',
      rotulo: 'Material',
      tipoVinculo: 'MATERIAL',
      id: 50,
    };
    fixture.componentRef.setInput(
      'conteudos',
      [1, 2].map((id) => ({
        tipoVinculo: 'ITEM_MATERIAL',
        id,
        nome: 'Livro › Capítulo',
        rotulo: 'Capítulo',
        caminho: [
          raiz,
          {
            chave: `ITEM_MATERIAL:${id}`,
            nome: 'Capítulo',
            rotulo: 'Capítulo',
            tipoVinculo: 'ITEM_MATERIAL',
            id,
          },
        ],
      })),
    );
    fixture.componentRef.setInput('selecionado', 'ITEM_MATERIAL:2');
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll(
      'input[type="radio"]',
    ) as NodeListOf<HTMLInputElement>;
    expect(inputs).toHaveLength(3);
    expect([...inputs].filter((input) => input.checked).map((input) => input.value)).toEqual([
      'ITEM_MATERIAL:2',
    ]);
  });
});
