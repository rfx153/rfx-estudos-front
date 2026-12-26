import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import {
  MetaConclusaoDestino,
  MetaConclusaoVinculo,
} from '../../../services/meta-conclusao.service';

interface NoConteudo {
  chave: string;
  nome: string;
  rotulo: string;
  valor: string | null;
  filhos: NoConteudo[];
}

@Component({
  selector: 'app-meta-conclusao-arvore',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './meta-conclusao-arvore.html',
  styleUrl: './meta-conclusao-arvore.css',
})
export class MetaConclusaoArvoreComponent implements OnChanges {
  @Input({ required: true }) origemTipo!: MetaConclusaoVinculo;
  @Input({ required: true }) origemId!: number;
  @Input({ required: true }) origemNome = '';
  @Input() conteudos: MetaConclusaoDestino[] = [];
  @Input() selecionado = '';
  @Output() selecionar = new EventEmitter<string>();

  raiz: NoConteudo | null = null;
  readonly expandidos = new Set<string>();

  ngOnChanges(changes: SimpleChanges): void {
    const contextoMudou = !!changes['origemTipo'] || !!changes['origemId'];
    if (contextoMudou) this.expandidos.clear();
    if (contextoMudou || changes['conteudos'] || changes['origemNome']) this.montarArvore();
    if (contextoMudou && this.raiz) this.expandidos.add(this.raiz.chave);
    if (changes['selecionado'] || changes['conteudos']) this.abrirSelecao(this.raiz, []);
  }

  alternar(no: NoConteudo): void {
    if (this.expandidos.has(no.chave)) this.expandidos.delete(no.chave);
    else this.expandidos.add(no.chave);
  }

  private montarArvore(): void {
    const chaveRaiz = `${this.origemTipo}:${this.origemId}`;
    this.raiz = {
      chave: chaveRaiz,
      nome: this.origemNome,
      rotulo: 'Item inteiro',
      valor: '',
      filhos: [],
    };
    const nos = new Map<string, NoConteudo>([[chaveRaiz, this.raiz]]);
    const destinos = new Map(
      this.conteudos.map((item) => [
        item.caminho?.at(-1)?.chave ?? `${item.tipoVinculo}:${item.id}`,
        item,
      ]),
    );

    for (const item of this.conteudos) {
      const caminho = item.caminho?.length
        ? item.caminho
        : [
            {
              chave: chaveRaiz,
              nome: this.origemNome,
              rotulo: '',
              tipoVinculo: this.origemTipo,
              id: this.origemId,
            },
            {
              chave: `${item.tipoVinculo}:${item.id}`,
              nome: item.nome,
              rotulo: item.rotulo,
              tipoVinculo: item.tipoVinculo,
              id: item.id,
            },
          ];
      let pai = this.raiz;
      for (const parte of caminho) {
        if (parte.chave === chaveRaiz) continue;
        let no = nos.get(parte.chave);
        if (!no) {
          const alvo = destinos.get(parte.chave);
          no = {
            chave: parte.chave,
            nome: alvo?.caminho?.at(-1)?.nome ?? parte.nome,
            rotulo: alvo?.rotulo ?? parte.rotulo,
            valor: alvo ? `${alvo.tipoVinculo}:${alvo.id}` : null,
            filhos: [],
          };
          nos.set(parte.chave, no);
          pai.filhos.push(no);
        }
        pai = no;
      }
    }
  }

  private abrirSelecao(no: NoConteudo | null, pais: string[]): boolean {
    if (!no) return false;
    if (no.valor === this.selecionado && this.selecionado !== '') {
      pais.forEach((chave) => this.expandidos.add(chave));
      return true;
    }
    return no.filhos.some((filho) => this.abrirSelecao(filho, [...pais, no.chave]));
  }
}
