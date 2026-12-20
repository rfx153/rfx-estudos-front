import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Categoria, CategoriaService } from './categoria.service';

export type PerfilSelecionado = Categoria | null;

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly categoriaService = inject(CategoriaService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storageKey = 'rfx-estudos:perfil';
  private inicializacaoIniciada = false;

  readonly categorias = signal<Categoria[]>([]);
  readonly categoriaAtiva = signal<PerfilSelecionado>(null);
  readonly pronto = signal(false);
  readonly erro = signal('');

  inicializar(): void {
    if (this.inicializacaoIniciada) return;
    this.inicializacaoIniciada = true;

    this.categoriaService.listarTodas().subscribe({
      next: categorias => {
        this.categorias.set(categorias);
        const preferencia = this.preferenciaSalva();
        const concurso = categorias.find(categoria => categoria.nome === 'CONCURSO') ?? null;
        const categoriaPadrao = concurso ?? categorias[0] ?? null;
        const selecionada = categorias.length === 1
          ? categorias[0]
          : preferencia === 'GERAL'
            ? null
            : categorias.find(categoria => categoria.nome === preferencia) ?? categoriaPadrao;
        this.categoriaAtiva.set(selecionada);
        if (categorias.length === 1 && selecionada) this.salvarPreferencia(selecionada.nome);
        this.pronto.set(true);
      },
      error: () => {
        this.erro.set('Não foi possível carregar os perfis. A visão Geral foi ativada.');
        this.categoriaAtiva.set(null);
        this.pronto.set(true);
      },
    });
  }

  recarregar(): void {
    this.inicializacaoIniciada = false;
    this.pronto.set(false);
    this.erro.set('');
    this.inicializar();
  }

  selecionar(valor: string): boolean {
    const atual = this.valorAtual();
    const categoriaUnica = this.categorias().length === 1 ? this.categorias()[0] : null;
    const selecionada = valor === 'GERAL' && !categoriaUnica
      ? null
      : this.categorias().find(categoria => String(categoria.id) === valor) ?? categoriaUnica;
    const novoValor = selecionada ? String(selecionada.id) : 'GERAL';
    if (atual === novoValor) return false;

    this.categoriaAtiva.set(selecionada);
    this.salvarPreferencia(selecionada?.nome ?? 'GERAL');
    return true;
  }

  valorAtual(): string {
    return this.categoriaAtiva()?.id != null
      ? String(this.categoriaAtiva()!.id)
      : 'GERAL';
  }

  get categoriaId(): number | null {
    return this.categoriaAtiva()?.id ?? null;
  }

  get geral(): boolean {
    return this.categoriaAtiva() === null;
  }

  private preferenciaSalva(): string {
    if (!isPlatformBrowser(this.platformId)) return 'CONCURSO';
    return localStorage.getItem(this.storageKey) || 'CONCURSO';
  }

  private salvarPreferencia(preferencia: string): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.storageKey, preferencia);
    }
  }
}
