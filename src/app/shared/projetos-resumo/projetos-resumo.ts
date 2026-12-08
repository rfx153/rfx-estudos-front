import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Projeto, ProjetoService } from '../../services/projeto.service';

@Component({ selector: 'app-projetos-resumo', standalone: true, imports: [CommonModule, RouterLink], templateUrl: './projetos-resumo.html', styleUrl: './projetos-resumo.css' })
export class ProjetosResumoComponent implements OnInit {
  private readonly service = inject(ProjetoService);
  private readonly cdr = inject(ChangeDetectorRef);
  projetos: Projeto[] = [];
  carregando = true;
  ngOnInit(): void {
    this.service.listar().subscribe({
      next: projetos => {
        this.projetos = projetos.filter(p => !['CONCLUIDO', 'CANCELADO'].includes(p.status) && p.dataFim)
          .sort((a, b) => (a.dataFim || '').localeCompare(b.dataFim || '')).slice(0, 3);
        this.carregando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.carregando = false;
        this.cdr.markForCheck();
      },
    });
  }
}
