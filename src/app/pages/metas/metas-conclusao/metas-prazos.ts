import { CommonModule, formatDate } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import {
  MetaConclusao,
  MetaConclusaoPrazo,
  MetaConclusaoService,
} from '../../../services/meta-conclusao.service';

@Component({
  selector: 'app-metas-prazos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './metas-prazos.html',
  styleUrl: './metas-prazos.css',
})
export class MetasPrazosComponent implements OnInit, OnChanges, OnDestroy {
  private readonly service = inject(MetaConclusaoService);
  private readonly cdr = inject(ChangeDetectorRef);
  private requisicao?: Subscription;
  @Input() atualizacao = 0;
  @Output() criarMeta = new EventEmitter<MetaConclusaoPrazo>();
  @Output() editarMeta = new EventEmitter<MetaConclusao>();

  prazos: MetaConclusaoPrazo[] = [];
  carregando = false;
  erro = '';
  filtroOrigem = 'TODAS';
  filtroEstado = 'TODOS';
  inicio = '';
  fim = '';

  ngOnInit(): void {
    this.carregar();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['atualizacao'] && !changes['atualizacao'].firstChange) this.carregar();
  }
  ngOnDestroy(): void {
    this.requisicao?.unsubscribe();
  }

  carregar(): void {
    this.requisicao?.unsubscribe();
    this.carregando = true;
    this.erro = '';
    this.requisicao = this.service
      .listarPrazos()
      .pipe(
        timeout(20000),
        finalize(() => {
          this.carregando = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (prazos) => (this.prazos = prazos),
        error: () => (this.erro = 'Não foi possível carregar os prazos.'),
      });
  }

  get prazosFiltrados(): MetaConclusaoPrazo[] {
    return this.prazos.filter(
      (prazo) =>
        (this.filtroOrigem === 'TODAS' || prazo.origem === this.filtroOrigem) &&
        (!this.inicio || prazo.dataPrevista >= this.inicio) &&
        (!this.fim || prazo.dataPrevista <= this.fim) &&
        (this.filtroEstado === 'TODOS' ||
          (this.filtroEstado === 'SEM_META' && !prazo.metas.length) ||
          (this.filtroEstado === 'PENDENTES' && !this.concluido(prazo)) ||
          (this.filtroEstado === 'CONCLUIDOS' && this.concluido(prazo)) ||
          (this.filtroEstado === 'ATRASADOS' && this.atrasado(prazo))),
    );
  }

  concluido(prazo: MetaConclusaoPrazo): boolean {
    return prazo.metas.length
      ? prazo.metas.every((meta) => meta.concluida)
      : prazo.concluidoNaOrigem;
  }

  atrasado(prazo: MetaConclusaoPrazo): boolean {
    return (
      !this.concluido(prazo) && prazo.dataPrevista < formatDate(new Date(), 'yyyy-MM-dd', 'en-US')
    );
  }

  formatarData(data: string): string {
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  }
}
