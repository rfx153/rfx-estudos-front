import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';
import { Categoria, CategoriaService } from '../../services/categoria.service';
import { Materia, MateriaService } from '../../services/materia.service';
import { PerfilService } from '../../services/perfil.service';
import { Projeto, ProjetoService, ProjetoStatus } from '../../services/projeto.service';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { ContentStateComponent } from '../../shared/ui/content-state/content-state';

@Component({
  selector: 'app-projeto-lista',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PageHeaderComponent, ContentStateComponent],
  templateUrl: './projeto-lista.html',
  styleUrl: './projeto-lista.css',
})
export class ProjetoListaComponent implements OnInit {
  private readonly service = inject(ProjetoService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly materiaService = inject(MateriaService);
  private readonly message = inject(NzMessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly perfil = inject(PerfilService);

  projetos: Projeto[] = [];
  categorias: Categoria[] = [];
  materias: Materia[] = [];
  carregando = false;
  filtros: { nome: string; categoriaId: number | null; materiaId: number | null; status: ProjetoStatus | ''; prazoAte: string } = {
    nome: '', categoriaId: null, materiaId: null, status: '', prazoAte: '',
  };

  ngOnInit(): void {
    forkJoin({ categorias: this.categoriaService.listarTodas(), materias: this.materiaService.listarTodas() }).subscribe({
      next: ({ categorias, materias }) => {
        this.categorias = categorias;
        this.materias = materias;
        if (!this.perfil.geral) this.filtros.categoriaId = this.perfil.categoriaId;
        this.cdr.markForCheck();
      },
      error: () => {
        this.message.error('Não foi possível carregar os filtros.');
        this.cdr.markForCheck();
      },
    });
    this.carregar();
  }

  carregar(): void {
    this.carregando = true;
    this.cdr.markForCheck();
    this.service.listar(this.filtros).pipe(finalize(() => {
      this.carregando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: projetos => this.projetos = projetos,
      error: () => this.message.error('Não foi possível carregar os projetos.'),
    });
  }

  limparFiltros(): void {
    this.filtros = { nome: '', categoriaId: this.perfil.geral ? null : this.perfil.categoriaId, materiaId: null, status: '', prazoAte: '' };
    this.carregar();
  }

  get materiasFiltradas(): Materia[] {
    if (!this.filtros.categoriaId) return this.materias;
    return this.materias.filter(m => m.categorias?.some(c => c.id === this.filtros.categoriaId));
  }

  get grupos(): { categoria: Categoria; projetos: Projeto[] }[] {
    const mapa = new Map<number, { categoria: Categoria; projetos: Projeto[] }>();
    for (const projeto of this.projetos) {
      const grupo = mapa.get(projeto.categoria.id) ?? { categoria: projeto.categoria, projetos: [] };
      grupo.projetos.push(projeto);
      mapa.set(projeto.categoria.id, grupo);
    }
    return [...mapa.values()].sort((a, b) => a.categoria.nome.localeCompare(b.categoria.nome));
  }

  excluir(projeto: Projeto): void {
    if (!confirm(`Excluir o projeto "${projeto.nome}" e todo o seu histórico?`)) return;
    this.service.excluir(projeto.id).subscribe({
      next: () => { this.message.success('Projeto excluído.'); this.carregar(); },
      error: () => this.message.error('Não foi possível excluir o projeto.'),
    });
  }

  statusLabel(status: ProjetoStatus): string {
    return ({ NAO_INICIADO: 'Não iniciado', EM_ANDAMENTO: 'Em andamento', PAUSADO: 'Pausado', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado' })[status];
  }

  formatarMinutos(minutos: number): string {
    const h = Math.floor(minutos / 60), m = minutos % 60;
    return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`;
  }
}
