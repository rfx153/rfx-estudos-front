import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription, finalize, forkJoin, timeout } from 'rxjs';
import { Ciclo, CicloService } from '../../../services/ciclo.service';
import { OrganizadorCiclos, OrganizadorCicloItem, OrganizadorCiclosService } from '../../../services/organizador-ciclos.service';

@Component({
  selector: 'app-organizador-ciclos', standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './organizador-ciclos.html', styleUrl: './organizador-ciclos.css',
})
export class OrganizadorCiclosComponent implements OnInit, OnDestroy {
  private readonly service = inject(OrganizadorCiclosService);
  private readonly ciclosService = inject(CicloService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly requisicoes = new Subscription();
  organizadores: OrganizadorCiclos[] = [];
  ciclos: Ciclo[] = [];
  carregando = false;
  salvando = false;
  erro = '';
  erroFormulario = '';
  editorAberto = false;
  editandoId: number | null = null;
  nome = '';
  cicloSelecionado: number | null = null;
  itens: OrganizadorCicloItem[] = [];

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void { this.requisicoes.unsubscribe(); }
  carregar(): void {
    this.carregando = true; this.erro = '';
    this.requisicoes.add(forkJoin({ organizadores: this.service.listar(), ciclos: this.ciclosService.listarTodos(true) })
      .pipe(timeout(15000), finalize(() => { this.carregando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: dados => { this.organizadores = dados.organizadores; this.ciclos = dados.ciclos; },
        error: () => this.erro = 'Não foi possível carregar os organizadores e ciclos.' }));
  }
  abrir(organizador?: OrganizadorCiclos): void {
    if (this.salvando) return;
    this.editandoId = organizador?.id ?? null;
    this.nome = organizador?.nome ?? '';
    this.itens = organizador ? organizador.itens.map(item => ({ ...item })) : [];
    this.cicloSelecionado = null;
    this.erroFormulario = '';
    this.editorAberto = true;
  }
  adicionar(): void {
    const ciclo = this.ciclos.find(item => item.id === this.cicloSelecionado);
    if (!ciclo?.id || this.itens.length >= 200) return;
    this.itens = [...this.itens, { cicloId: ciclo.id, cicloNome: ciclo.nome,
      categoriaNome: ciclo.categoria?.nome ?? '', cicloAtivo: ciclo.ativo, concluido: false }];
  }
  mover(indice: number, direcao: number): void {
    const destino = indice + direcao;
    if (destino < 0 || destino >= this.itens.length) return;
    const itens = [...this.itens];
    [itens[indice], itens[destino]] = [itens[destino], itens[indice]];
    this.itens = itens;
  }
  remover(indice: number): void { this.itens = this.itens.filter((_, atual) => atual !== indice); }
  salvar(): void {
    if (this.salvando) return;
    const nome = this.nome.trim();
    if (!nome || nome.length > 150 || !this.itens.length) {
      this.erroFormulario = 'Informe um nome e adicione pelo menos um ciclo.'; return;
    }
    const dados = { nome, itens: this.itens.map(item => ({ cicloId: item.cicloId, concluido: item.concluido })) };
    const pedido = this.editandoId === null ? this.service.criar(dados) : this.service.atualizar(this.editandoId, dados);
    this.salvando = true; this.erroFormulario = '';
    this.requisicoes.add(pedido.pipe(timeout(15000), finalize(() => { this.salvando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: resultado => { this.atualizarLista(resultado); this.editorAberto = false; },
        error: erro => this.erroFormulario = erro.error?.message || 'Não foi possível salvar a sequência.' }));
  }
  excluir(organizador: OrganizadorCiclos): void {
    if (this.salvando || this.editorAberto || !confirm(`Excluir o organizador “${organizador.nome}”? Os ciclos serão mantidos.`)) return;
    this.salvando = true; this.erro = '';
    this.requisicoes.add(this.service.excluir(organizador.id).pipe(timeout(15000), finalize(() => { this.salvando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: () => this.organizadores = this.organizadores.filter(item => item.id !== organizador.id),
        error: () => this.erro = 'Não foi possível excluir o organizador.' }));
  }
  proximaEtapa(organizador: OrganizadorCiclos): number {
    return organizador.itens.findIndex(item => !item.concluido);
  }
  private atualizarLista(resultado: OrganizadorCiclos): void {
    this.organizadores = [...this.organizadores.filter(item => item.id !== resultado.id), resultado]
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
}
