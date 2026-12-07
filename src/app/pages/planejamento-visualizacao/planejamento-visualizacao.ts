import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize, map, switchMap, timeout } from 'rxjs/operators';
import { Registro, RegistroService, TipoRegistro } from '../../services/registro.service';
import { calcularPercentualDesempenho, classeDesempenho } from '../../shared/desempenho';
import {
  Planejamento,
  PlanejamentoAproveitamento,
  PlanejamentoEstrutura,
  PlanejamentoGrupoAssunto,
  PlanejamentoGrupoAssuntoItem,
  PlanejamentoGrupoMateria,
  PlanejamentoItemEtapa,
  PlanejamentoMateria,
  PlanejamentoMaterialEtapa,
  PlanejamentoMaterialVinculo,
  PlanejamentoService,
  CorrecaoDiscursivaResumo,
  QuestaoDiscursiva,
  TipoDiscursiva,
} from '../../services/planejamento.service';

interface GrupoVisualizacao {
  nome: string;
  assuntos: AssuntoVisualizacao[];
}

interface AssuntoVisualizacao {
  id: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  materiaPlanejamentoId: number;
  grupoId: number;
  itemId: number;
  ordem?: number | null;
  etapas: EtapaVisualizacao[];
  questoesFeitas: number;
  questoesAcertadas: number;
  ultimasQuestoesFeitas?: number;
  ultimasQuestoesAcertadas?: number;
}

interface UltimoAproveitamento {
  questoesFeitas: number;
  questoesAcertadas: number;
  dataHora: string;
}

interface EtapaVisualizacao {
  id?: number;
  tipoRegistroId: number;
  nome: string;
  ordem?: number | null;
  iniciada: boolean;
  concluida: boolean;
  dataConcluida?: string | null;
}

type StatusEtapa = 'NAO_INICIADO' | 'EM_ANDAMENTO' | 'CONCLUIDO';

interface MateriaVisualizacao {
  id: number;
  materiaId: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  grupoMateriaId?: number | null;
  ordem?: number | null;
  grupos: GrupoVisualizacao[];
  aberta: boolean;
}

interface BlocoMateriaVisualizacao {
  id: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
  materias: MateriaVisualizacao[];
  aberto: boolean;
}

interface ItemPrincipalVisualizacao {
  tipo: 'bloco' | 'materia';
  ordem?: number | null;
  bloco?: BlocoMateriaVisualizacao;
  materia?: MateriaVisualizacao;
}

@Component({
  selector: 'app-planejamento-visualizacao',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './planejamento-visualizacao.html',
  styleUrl: './planejamento-visualizacao.css',
})
export class PlanejamentoVisualizacaoComponent implements OnInit {
  private readonly service = inject(PlanejamentoService);
  private readonly registroService = inject(RegistroService);
  private readonly message = inject(NzMessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly tempoLimiteConsulta = 30_000;

  planejamento?: Planejamento;
  planejamentos: Planejamento[] = [];
  materias: MateriaVisualizacao[] = [];
  blocosMaterias: BlocoMateriaVisualizacao[] = [];
  itensPrincipais: ItemPrincipalVisualizacao[] = [];
  discursivas: QuestaoDiscursiva[] = [];
  materiaisPlanejamento: PlanejamentoMaterialVinculo[] = [];
  etapasMateriaisSendoSalvas = new Set<number>();
  correcoesDiscursivas: CorrecaoDiscursivaResumo[] = [];
  discursivaCorrecoesSelecionada?: QuestaoDiscursiva;
  discursivaNovaCorrecao?: QuestaoDiscursiva;
  notaObtidaCorrecao: number | null = null;
  notaMaximaCorrecao: number | null = null;
  nomeCorretorCorrecao = '';
  feedbackCorrecao = '';
  salvandoCorrecao = false;
  carregando = true;
  excluindoPlanejamentoId: number | null = null;
  erro = false;
  tiposRegistro: TipoRegistro[] = [];
  etapasSendoSalvas = new Set<string>();
  materiaEditandoId: number | null = null;
  pesoMateriaEdicao: number | null = null;
  dificuldadeMateriaEdicao: number | null = null;
  salvandoMateria = false;
  assuntosSendoSalvos = new Set<number>();
  grupoMateriaEditandoId: number | null = null;
  pesoGrupoMateriaEdicao: number | null = null;
  dificuldadeGrupoMateriaEdicao: number | null = null;
  salvandoGrupoMateria = false;
  readonly classeDesempenho = classeDesempenho;

  get totalMaterias(): number {
    return this.todasAsMaterias().length;
  }

  get totalAssuntos(): number {
    return this.todasAsMaterias().reduce(
      (total, materia) => total + this.quantidadeAssuntos(materia),
      0,
    );
  }

  get totalEtapas(): number {
    const etapasAssuntos = this.acompanhaAssuntos
      ? this.todosOsAssuntos().reduce((total, assunto) => total + assunto.etapas.length, 0)
      : 0;
    const etapasMateriais = this.acompanhaMateriais
      ? this.materiaisPlanejamento
          .filter(vinculo => this.materialAcompanhado(vinculo))
          .reduce((total, vinculo) => total + vinculo.etapas.length, 0)
      : 0;
    return etapasAssuntos + etapasMateriais;
  }

  get acompanhaAssuntos(): boolean {
    return (this.planejamento?.modoAcompanhamento || 'ASSUNTOS') !== 'MATERIAIS';
  }

  get acompanhaMateriais(): boolean {
    return (this.planejamento?.modoAcompanhamento || 'ASSUNTOS') !== 'ASSUNTOS';
  }

  get rotuloModoAcompanhamento(): string {
    return {
      ASSUNTOS: 'Acompanhamento por assuntos',
      MATERIAIS: 'Acompanhamento por materiais',
      HIBRIDO: 'Acompanhamento híbrido',
    }[this.planejamento?.modoAcompanhamento || 'ASSUNTOS'];
  }

  rotuloTipoDiscursiva(tipo: TipoDiscursiva): string {
    return {
      REDACAO: 'Redação',
      ESTUDO_DE_CASO: 'Estudo de caso',
      QUESTAO_ABERTA: 'Questão aberta',
      PECA_PRATICA: 'Peça prática',
      OUTRO: 'Outro',
    }[tipo];
  }

  registrarDiscursiva(discursiva: QuestaoDiscursiva): void {
    void this.router.navigate(['/novo-registro'], {
      state: { discursivaPlanejada: discursiva },
    });
  }

  discursivasDaMateria(materia: MateriaVisualizacao): QuestaoDiscursiva[] {
    return this.discursivas.filter(
      discursiva => discursiva.planejamentoMateria?.id === materia.id,
    );
  }

  materiaisDirecionadosDaMateria(
    materia: MateriaVisualizacao,
  ): PlanejamentoMaterialVinculo[] {
    if (!this.acompanhaMateriais) return [];
    return this.materiaisPlanejamento.filter(
      vinculo => vinculo.planejamentoMateriaId === materia.id
        && this.materialAcompanhado(vinculo),
    );
  }

  materialAcompanhado(vinculo: PlanejamentoMaterialVinculo): boolean {
    return vinculo.acompanhamentoPorEtapas
      ?? ((this.planejamento?.modoAcompanhamento === 'MATERIAIS')
        || (this.planejamento?.modoAcompanhamento === 'HIBRIDO'
          && vinculo.modo === 'DIRECIONADO'));
  }

  progressoMaterial(vinculo: PlanejamentoMaterialVinculo): number {
    if (!vinculo.etapas.length) return 0;
    return Math.round(
      vinculo.etapas.filter(etapa => etapa.concluida).length / vinculo.etapas.length * 100,
    );
  }

  alternarEtapaMaterial(
    vinculo: PlanejamentoMaterialVinculo,
    etapa: PlanejamentoMaterialEtapa,
  ): void {
    this.etapasMateriaisSendoSalvas.add(etapa.id);
    this.service.atualizarEtapaMaterial(
      this.planejamento!.id!,
      vinculo.vinculoId,
      etapa.id,
      { nome: etapa.nome, ordem: etapa.ordem, concluida: !etapa.concluida },
    ).pipe(finalize(() => {
      this.etapasMateriaisSendoSalvas.delete(etapa.id);
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizada => {
        vinculo.etapas = vinculo.etapas.map(item =>
          item.id === atualizada.id ? atualizada : item,
        );
      },
      error: () => this.message.error('Não foi possível atualizar a etapa do material.'),
    });
  }

  correcoesDaDiscursiva(discursiva: QuestaoDiscursiva): CorrecaoDiscursivaResumo[] {
    return this.correcoesDiscursivas.filter(
      correcao => correcao.questaoDiscursivaId === discursiva.id,
    );
  }

  mediaDaDiscursiva(discursiva: QuestaoDiscursiva): number | null {
    const correcoes = this.correcoesDaDiscursiva(discursiva);
    return correcoes.length
      ? correcoes.reduce((total, correcao) => total + Number(correcao.notaObtida), 0)
          / correcoes.length
      : null;
  }

  abrirCorrecoesDiscursiva(discursiva: QuestaoDiscursiva): void {
    this.discursivaCorrecoesSelecionada = discursiva;
  }

  fecharCorrecoesDiscursiva(): void {
    this.discursivaCorrecoesSelecionada = undefined;
  }

  abrirNovaCorrecao(discursiva: QuestaoDiscursiva): void {
    this.discursivaNovaCorrecao = discursiva;
    this.notaObtidaCorrecao = null;
    this.notaMaximaCorrecao = discursiva.notaMaxima ?? null;
    this.nomeCorretorCorrecao = '';
    this.feedbackCorrecao = '';
  }

  fecharNovaCorrecao(): void {
    if (this.salvandoCorrecao) return;
    this.discursivaNovaCorrecao = undefined;
  }

  salvarNovaCorrecao(): void {
    const discursiva = this.discursivaNovaCorrecao;
    if (!this.planejamento?.id || !discursiva?.id) return;
    if (!this.nomeCorretorCorrecao.trim() || this.nomeCorretorCorrecao.trim().length > 150) {
      this.message.warning('Informe o nome de quem realizou a correção.');
      return;
    }
    if (
      this.notaObtidaCorrecao == null
      || this.notaMaximaCorrecao == null
      || this.notaMaximaCorrecao <= 0
      || this.notaObtidaCorrecao < 0
      || this.notaObtidaCorrecao > this.notaMaximaCorrecao
    ) {
      this.message.warning('Informe uma nota válida para a correção.');
      return;
    }

    this.salvandoCorrecao = true;
    this.service.adicionarCorrecaoDiscursiva(
      this.planejamento.id,
      discursiva.id,
      {
        notaObtida: this.notaObtidaCorrecao,
        notaMaxima: this.notaMaximaCorrecao,
        nomeCorretor: this.nomeCorretorCorrecao.trim(),
        feedback: this.feedbackCorrecao.trim() || null,
      },
    ).pipe(finalize(() => {
      this.salvandoCorrecao = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: correcao => {
        this.correcoesDiscursivas = [...this.correcoesDiscursivas, correcao];
        this.discursivaNovaCorrecao = undefined;
        this.message.success('Correção registrada.');
      },
      error: erro => {
        console.error('Erro ao registrar correção:', erro);
        this.message.error('Não foi possível registrar. Registre uma tentativa antes da correção.');
      },
    });
  }

  get etapasConcluidas(): number {
    const etapasAssuntos = this.acompanhaAssuntos
      ? this.todosOsAssuntos().reduce(
          (total, assunto) => total + assunto.etapas.filter((etapa) => etapa.concluida).length,
          0,
        )
      : 0;
    const etapasMateriais = this.acompanhaMateriais
      ? this.materiaisPlanejamento
          .filter(vinculo => this.materialAcompanhado(vinculo))
          .reduce(
            (total, vinculo) => total + vinculo.etapas.filter(etapa => etapa.concluida).length,
            0,
          )
      : 0;
    return etapasAssuntos + etapasMateriais;
  }

  get progressoPlanejamento(): number {
    return this.totalEtapas ? Math.round((this.etapasConcluidas / this.totalEtapas) * 100) : 0;
  }

  identificarItemPrincipal(_indice: number, item: ItemPrincipalVisualizacao): string {
    return `${item.tipo}-${item.bloco?.id ?? item.materia?.id ?? _indice}`;
  }

  private atualizarItensPrincipais(): void {
    this.itensPrincipais = [
      ...this.blocosMaterias.map((bloco) => ({
        tipo: 'bloco' as const,
        ordem: bloco.ordem,
        bloco,
      })),
      ...this.materias.map((materia) => ({
        tipo: 'materia' as const,
        ordem: materia.ordem,
        materia,
      })),
    ].sort((a, b) => (a.ordem ?? Number.MAX_SAFE_INTEGER) - (b.ordem ?? Number.MAX_SAFE_INTEGER));
  }

  ngOnInit(): void {
    this.registroService.listarTiposRegistro().subscribe({
      next: (tipos) => (this.tiposRegistro = tipos),
      error: (erro) => console.error('Erro ao carregar tipos de registro:', erro),
    });

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isInteger(id) && id > 0) {
      this.carregarPlanejamento(id);
      return;
    }

    this.service
      .listarTodos()
      .pipe(
        timeout(this.tempoLimiteConsulta),
        finalize(() => {
          this.carregando = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (planejamentos) => {
          this.planejamentos = planejamentos;
          this.cdr.detectChanges();
        },
        error: (erro) => {
          console.error('Erro ao carregar planejamento:', erro);
          this.erro = true;
          this.cdr.detectChanges();
        },
      });
  }

  excluirPlanejamento(evento: Event, planejamento: Planejamento): void {
    evento.preventDefault();
    evento.stopPropagation();
    if (!planejamento.id || this.excluindoPlanejamentoId !== null) return;

    const confirmado = window.confirm(
      `Desabilitar o planejamento "${planejamento.nome}"?\n\n` +
        'O histórico e toda a estrutura serão preservados.',
    );
    if (!confirmado) return;

    const id = planejamento.id;
    const planejamentoAtual = this.planejamento?.id === id;
    this.excluindoPlanejamentoId = id;
    this.service
      .excluir(id)
      .pipe(
        finalize(() => {
          this.excluindoPlanejamentoId = null;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: () => {
          this.planejamentos = this.planejamentos.filter((item) => item.id !== id);
          this.message.success('Planejamento desabilitado.');
          if (planejamentoAtual) {
            void this.router.navigate(['/planejamento']);
          } else {
            this.cdr.detectChanges();
          }
        },
        error: (erro) => {
          console.error('Erro ao desabilitar planejamento:', erro);
          this.message.error('Não foi possível desabilitar o planejamento.');
        },
      });
  }

  private carregarPlanejamento(id: number): void {
    this.service
      .buscarPorId(id)
      .pipe(
        timeout(this.tempoLimiteConsulta),
        switchMap((planejamento) => {
          this.planejamento = planejamento;
          return forkJoin({
            gruposMaterias: this.service.listarGruposMaterias(id).pipe(timeout(this.tempoLimiteConsulta)),
            materias: this.service.listarMaterias(id).pipe(timeout(this.tempoLimiteConsulta)),
            aproveitamentos: this.service.listarAproveitamentos(id).pipe(timeout(this.tempoLimiteConsulta)),
            estrutura: this.service.buscarEstrutura(id).pipe(timeout(this.tempoLimiteConsulta)),
            discursivas: this.service.listarDiscursivas(id).pipe(timeout(this.tempoLimiteConsulta)),
            correcoesDiscursivas: this.service.listarCorrecoesDiscursivas(id).pipe(timeout(this.tempoLimiteConsulta)),
            materiaisPlanejamento: this.service.listarMateriaisDoPlanejamento(id).pipe(timeout(this.tempoLimiteConsulta)),
          });
        }),
        map(({ gruposMaterias, materias, aproveitamentos, estrutura, discursivas, correcoesDiscursivas, materiaisPlanejamento }) => {
          const aproveitamentosPorAssunto = new Map(
            aproveitamentos.map((aproveitamento) => [aproveitamento.assuntoId, aproveitamento]),
          );
          const materiasVisualizacao = this.montarMaterias(
            materias,
            estrutura,
            aproveitamentosPorAssunto,
            new Map<number, UltimoAproveitamento>(),
          );
          return {
            materias: materiasVisualizacao.filter((materia) => !materia.grupoMateriaId),
            blocosMaterias: this.agruparMaterias(gruposMaterias, materiasVisualizacao),
            discursivas,
            correcoesDiscursivas,
            materiaisPlanejamento,
          };
        }),
        finalize(() => {
          this.carregando = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: ({ materias, blocosMaterias, discursivas, correcoesDiscursivas, materiaisPlanejamento }) => {
          this.materias = materias.filter((materia) => !materia.grupoMateriaId);
          this.blocosMaterias = blocosMaterias;
          this.discursivas = discursivas;
          this.correcoesDiscursivas = correcoesDiscursivas;
          this.materiaisPlanejamento = materiaisPlanejamento;
          this.atualizarItensPrincipais();
          this.cdr.detectChanges();
          this.carregarUltimosDesempenhos();
        },
        error: (erro) => {
          console.error('Erro ao carregar planejamento:', erro);
          this.erro = true;
          this.cdr.detectChanges();
        },
      });
  }

  alternarMateria(materia: MateriaVisualizacao): void {
    materia.aberta = !materia.aberta;
  }

  alternarBlocoMateria(bloco: BlocoMateriaVisualizacao): void {
    bloco.aberto = !bloco.aberto;
  }

  quantidadeAssuntos(materia: MateriaVisualizacao): number {
    return materia.grupos.reduce((total, grupo) => total + grupo.assuntos.length, 0);
  }

  progressoMateria(materia: MateriaVisualizacao): number {
    const etapasAssuntos = this.acompanhaAssuntos
      ? materia.grupos.flatMap((grupo) =>
          grupo.assuntos.flatMap((assunto) => assunto.etapas),
        )
      : [];
    const etapasMateriais = this.acompanhaMateriais
      ? this.materiaisDirecionadosDaMateria(materia).flatMap(vinculo => vinculo.etapas)
      : [];
    return this.calcularProgresso([...etapasAssuntos, ...etapasMateriais]);
  }

  progressoBlocoMateria(bloco: BlocoMateriaVisualizacao): number {
    const etapas = bloco.materias.flatMap(materia => {
      const etapasAssuntos = this.acompanhaAssuntos
        ? materia.grupos.flatMap(grupo => grupo.assuntos.flatMap(assunto => assunto.etapas))
        : [];
      const etapasMateriais = this.acompanhaMateriais
        ? this.materiaisDirecionadosDaMateria(materia).flatMap(vinculo => vinculo.etapas)
        : [];
      return [...etapasAssuntos, ...etapasMateriais];
    });
    return this.calcularProgresso(etapas);
  }

  questoesDaMateria(materia: MateriaVisualizacao): number {
    return materia.grupos.reduce(
      (total, grupo) => total + grupo.assuntos.reduce(
        (subtotal, assunto) => subtotal + assunto.questoesFeitas,
        0,
      ),
      0,
    );
  }

  acertosDaMateria(materia: MateriaVisualizacao): number {
    return materia.grupos.reduce(
      (total, grupo) => total + grupo.assuntos.reduce(
        (subtotal, assunto) => subtotal + assunto.questoesAcertadas,
        0,
      ),
      0,
    );
  }

  desempenhoDaMateria(materia: MateriaVisualizacao): number {
    return calcularPercentualDesempenho(
      this.questoesDaMateria(materia),
      this.acertosDaMateria(materia),
    );
  }

  questoesDoBloco(bloco: BlocoMateriaVisualizacao): number {
    return bloco.materias.reduce(
      (total, materia) => total + this.questoesDaMateria(materia),
      0,
    );
  }

  acertosDoBloco(bloco: BlocoMateriaVisualizacao): number {
    return bloco.materias.reduce(
      (total, materia) => total + this.acertosDaMateria(materia),
      0,
    );
  }

  desempenhoDoBloco(bloco: BlocoMateriaVisualizacao): number {
    return calcularPercentualDesempenho(
      this.questoesDoBloco(bloco),
      this.acertosDoBloco(bloco),
    );
  }

  progressoGrupoAssuntos(grupo: GrupoVisualizacao): number {
    if (!this.acompanhaAssuntos) return 0;
    return this.calcularProgresso(grupo.assuntos.flatMap((assunto) => assunto.etapas));
  }

  progressoAssunto(assunto: AssuntoVisualizacao): number {
    if (!this.acompanhaAssuntos) return 0;
    return this.calcularProgresso(assunto.etapas);
  }

  editarGrupoMateria(grupo: BlocoMateriaVisualizacao): void {
    this.grupoMateriaEditandoId = grupo.id;
    this.pesoGrupoMateriaEdicao = grupo.peso ?? null;
    this.dificuldadeGrupoMateriaEdicao = grupo.dificuldade ?? null;
  }

  cancelarEdicaoGrupoMateria(): void {
    this.grupoMateriaEditandoId = null;
    this.pesoGrupoMateriaEdicao = null;
    this.dificuldadeGrupoMateriaEdicao = null;
  }

  salvarGrupoMateria(grupo: BlocoMateriaVisualizacao): void {
    if (!this.planejamento?.id || this.salvandoGrupoMateria) return;
    if (!this.valorDeUmACincoValido(this.pesoGrupoMateriaEdicao)
        || !this.valorDeUmACincoValido(this.dificuldadeGrupoMateriaEdicao)) {
      this.message.warning('Peso e dificuldade devem estar entre 1 e 5.');
      return;
    }

    this.salvandoGrupoMateria = true;
    this.service.atualizarGrupoMateria(this.planejamento.id, grupo.id, {
      nome: grupo.nome,
      peso: this.pesoGrupoMateriaEdicao,
      dificuldade: this.dificuldadeGrupoMateriaEdicao,
      ordem: grupo.ordem,
    }).pipe(finalize(() => {
      this.salvandoGrupoMateria = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizado => {
        grupo.peso = atualizado.peso;
        grupo.dificuldade = atualizado.dificuldade;
        this.cancelarEdicaoGrupoMateria();
        this.message.success('Grupo de matérias atualizado.');
      },
      error: erro => {
        console.error('Erro ao atualizar grupo de matérias:', erro);
        this.message.error('Não foi possível atualizar o grupo de matérias.');
      },
    });
  }

  editarMateria(materia: MateriaVisualizacao): void {
    this.materiaEditandoId = materia.id;
    this.pesoMateriaEdicao = materia.peso ?? null;
    this.dificuldadeMateriaEdicao = materia.dificuldade ?? null;
  }

  cancelarEdicaoMateria(): void {
    this.materiaEditandoId = null;
    this.pesoMateriaEdicao = null;
    this.dificuldadeMateriaEdicao = null;
  }

  salvarMateria(materia: MateriaVisualizacao): void {
    if (!this.planejamento?.id || this.salvandoMateria) return;
    if (!this.valorDeUmACincoValido(this.pesoMateriaEdicao)
        || !this.valorDeUmACincoValido(this.dificuldadeMateriaEdicao)) {
      this.message.warning('Peso e dificuldade devem estar entre 1 e 5.');
      return;
    }

    this.salvandoMateria = true;
    this.service.atualizarMateria(this.planejamento.id, materia.id, {
      materiaId: materia.materiaId,
      planejamentoGrupoMateriaId: materia.grupoMateriaId,
      peso: this.pesoMateriaEdicao,
      dificuldade: this.dificuldadeMateriaEdicao,
      ordem: materia.ordem,
    }).pipe(finalize(() => {
      this.salvandoMateria = false;
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizada => {
        materia.peso = atualizada.peso;
        materia.dificuldade = atualizada.dificuldade;
        this.cancelarEdicaoMateria();
        this.message.success('Peso e dificuldade atualizados.');
      },
      error: erro => {
        console.error('Erro ao atualizar matéria:', erro);
        this.message.error('Não foi possível atualizar a matéria.');
      },
    });
  }

  salvarAssunto(assunto: AssuntoVisualizacao): void {
    if (!this.planejamento?.id || this.assuntosSendoSalvos.has(assunto.itemId)) return;
    if (!this.valorDeUmACincoValido(assunto.peso)
        || !this.valorDeUmACincoValido(assunto.dificuldade)) {
      this.message.warning('Peso e dificuldade devem estar entre 1 e 5.');
      return;
    }

    this.assuntosSendoSalvos.add(assunto.itemId);
    this.service.atualizarItem(
      this.planejamento.id,
      assunto.materiaPlanejamentoId,
      assunto.grupoId,
      assunto.itemId,
      {
        assuntoId: assunto.id,
        peso: assunto.peso,
        dificuldade: assunto.dificuldade,
        ordem: assunto.ordem,
      },
    ).pipe(finalize(() => {
      this.assuntosSendoSalvos.delete(assunto.itemId);
      this.cdr.detectChanges();
    })).subscribe({
      next: atualizado => {
        assunto.peso = atualizado.peso;
        assunto.dificuldade = atualizado.dificuldade;
        this.message.success('Assunto atualizado.');
      },
      error: erro => {
        console.error('Erro ao atualizar assunto:', erro);
        this.message.error('Não foi possível atualizar o assunto.');
        this.carregarPlanejamento(this.planejamento!.id!);
      },
    });
  }

  assuntoSendoSalvo(assunto: AssuntoVisualizacao): boolean {
    return this.assuntosSendoSalvos.has(assunto.itemId);
  }

  temEtapa(assunto: AssuntoVisualizacao, tipo: string): boolean {
    return !!this.etapaPorTipo(assunto, tipo);
  }

  etapaEmAndamento(assunto: AssuntoVisualizacao, tipo: string): boolean {
    const etapa = this.etapaPorTipo(assunto, tipo);
    return !!etapa?.iniciada && !etapa.concluida;
  }

  etapaConcluida(assunto: AssuntoVisualizacao, tipo: string): boolean {
    return !!this.etapaPorTipo(assunto, tipo)?.concluida;
  }

  dataConclusaoDaEtapa(assunto: AssuntoVisualizacao, tipo: string): string | null {
    return this.etapaPorTipo(assunto, tipo)?.dataConcluida ?? null;
  }

  alterarStatusEtapa(
    assunto: AssuntoVisualizacao,
    tipo: string,
    novoStatus: StatusEtapa | string,
  ): void {
    if (!this.planejamento?.id || this.etapaSendoSalva(assunto, tipo)) return;
    if (!['NAO_INICIADO', 'EM_ANDAMENTO', 'CONCLUIDO'].includes(novoStatus)) return;

    const etapaAtual = this.etapaPorTipo(assunto, tipo);
    if (!etapaAtual && novoStatus === 'NAO_INICIADO') return;
    const tipoRegistro = etapaAtual
      ? undefined
      : this.tiposRegistro.find((item) =>
          item.nome.toLocaleLowerCase('pt-BR').includes(tipo.toLocaleLowerCase('pt-BR')),
        );

    if (!etapaAtual && !tipoRegistro) {
      this.message.warning('O tipo desta etapa ainda não está cadastrado.');
      return;
    }

    const chave = this.chaveEtapa(assunto, tipo);
    const concluida = novoStatus === 'CONCLUIDO';
    const iniciada = novoStatus !== 'NAO_INICIADO';
    this.etapasSendoSalvas.add(chave);

    const requisicao$ = etapaAtual?.id
      ? this.service.atualizarEtapa(
          this.planejamento.id,
          assunto.materiaPlanejamentoId,
          assunto.grupoId,
          assunto.itemId,
          etapaAtual.id,
          {
            tipoRegistroId: etapaAtual.tipoRegistroId,
            ordem: etapaAtual.ordem,
            iniciada,
            concluida,
            concluidaManualmente: concluida,
          },
        )
      : this.service.adicionarEtapa(
          this.planejamento.id,
          assunto.materiaPlanejamentoId,
          assunto.grupoId,
          assunto.itemId,
          {
            tipoRegistroId: tipoRegistro!.id,
            ordem: assunto.etapas.length + 1,
            iniciada,
            concluida,
            concluidaManualmente: concluida,
          },
        );

    requisicao$
      .pipe(
        finalize(() => {
          this.etapasSendoSalvas.delete(chave);
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (etapaSalva) => {
          const etapaVisualizacao = this.mapearEtapa(etapaSalva);
          const indice = assunto.etapas.findIndex((etapa) => etapa.id === etapaSalva.id);
          if (indice >= 0) assunto.etapas[indice] = etapaVisualizacao;
          else assunto.etapas.push(etapaVisualizacao);
          this.cdr.detectChanges();
        },
        error: (erro) => {
          console.error('Erro ao atualizar etapa:', erro);
          this.message.error('Não foi possível atualizar esta etapa.');
        },
      });
  }

  etapaSendoSalva(assunto: AssuntoVisualizacao, tipo: string): boolean {
    return this.etapasSendoSalvas.has(this.chaveEtapa(assunto, tipo));
  }

  statusEtapa(assunto: AssuntoVisualizacao, tipo: string): StatusEtapa {
    const etapa = this.etapaPorTipo(assunto, tipo);
    if (etapa?.concluida) return 'CONCLUIDO';
    if (etapa?.iniciada) return 'EM_ANDAMENTO';
    return 'NAO_INICIADO';
  }

  aproveitamento(assunto: AssuntoVisualizacao): string {
    if (!assunto.questoesFeitas) return '—';
    return `${this.percentualAproveitamento(assunto)}%`;
  }

  percentualAproveitamento(assunto: AssuntoVisualizacao): number {
    return calcularPercentualDesempenho(assunto.questoesFeitas, assunto.questoesAcertadas);
  }

  detalhesAproveitamento(assunto: AssuntoVisualizacao): string | null {
    if (!assunto.questoesFeitas) return null;
    return `${assunto.questoesAcertadas} acertos de ${assunto.questoesFeitas} questões`;
  }

  ultimoAproveitamento(assunto: AssuntoVisualizacao): string {
    if (!assunto.ultimasQuestoesFeitas) return '—';
    return `${this.percentualUltimoAproveitamento(assunto)}%`;
  }

  percentualUltimoAproveitamento(assunto: AssuntoVisualizacao): number {
    return calcularPercentualDesempenho(
      assunto.ultimasQuestoesFeitas,
      assunto.ultimasQuestoesAcertadas,
    );
  }

  detalhesUltimoAproveitamento(assunto: AssuntoVisualizacao): string | null {
    if (!assunto.ultimasQuestoesFeitas) return null;
    return `${assunto.ultimasQuestoesAcertadas ?? 0} acertos de ${assunto.ultimasQuestoesFeitas} questões`;
  }

  rotuloDificuldade(valor?: number | null): string {
    return ['Não informada', 'Muito fácil', 'Fácil', 'Média', 'Difícil', 'Muito difícil'][
      valor ?? 0
    ] ?? 'Não informada';
  }

  private valorDeUmACincoValido(valor?: number | null): boolean {
    return valor == null || (Number.isInteger(Number(valor)) && Number(valor) >= 1 && Number(valor) <= 5);
  }

  private calcularProgresso(etapas: Array<{ concluida: boolean }>): number {
    if (!etapas.length) return 0;
    return Math.round((etapas.filter((etapa) => etapa.concluida).length / etapas.length) * 100);
  }

  private todasAsMaterias(): MateriaVisualizacao[] {
    return [...this.materias, ...this.blocosMaterias.flatMap((bloco) => bloco.materias)];
  }

  private todosOsAssuntos(): AssuntoVisualizacao[] {
    return this.todasAsMaterias().flatMap((materia) =>
      materia.grupos.flatMap((grupo) => grupo.assuntos),
    );
  }

  private montarMaterias(
    materias: PlanejamentoMateria[],
    estrutura: PlanejamentoEstrutura,
    aproveitamentosPorAssunto: Map<number, PlanejamentoAproveitamento>,
    ultimosAproveitamentosPorAssunto: Map<number, UltimoAproveitamento>,
  ): MateriaVisualizacao[] {
    const itensPorGrupo = new Map<number, typeof estrutura.itens>();
    const etapasPorItem = new Map<number, typeof estrutura.etapas>();

    estrutura.itens.forEach((item) => {
      itensPorGrupo.set(item.grupoId, [...(itensPorGrupo.get(item.grupoId) ?? []), item]);
    });
    estrutura.etapas.forEach((etapa) => {
      etapasPorItem.set(etapa.itemId, [...(etapasPorItem.get(etapa.itemId) ?? []), etapa]);
    });

    return materias
      .map((materia): MateriaVisualizacao => ({
        id: materia.id ?? 0,
        materiaId: materia.materia.id ?? 0,
        nome: materia.materia.nome,
        peso: materia.peso,
        dificuldade: materia.dificuldade,
        grupoMateriaId: materia.planejamentoGrupoMateria?.id,
        ordem: materia.ordem,
        aberta: false,
        grupos: estrutura.grupos
          .filter((grupo) => grupo.planejamentoMateriaId === materia.id)
          .sort((a, b) => (a.ordem ?? 9999) - (b.ordem ?? 9999))
          .map((grupo): GrupoVisualizacao => ({
            nome: grupo.tipo === 'BLOCO' ? grupo.nome || 'Bloco sem nome' : 'Assuntos',
            assuntos: (itensPorGrupo.get(grupo.id) ?? [])
              .sort((a, b) => (a.ordem ?? 9999) - (b.ordem ?? 9999))
              .map((item): AssuntoVisualizacao => {
                const aproveitamento = aproveitamentosPorAssunto.get(item.assuntoId);
                const ultimoAproveitamento = ultimosAproveitamentosPorAssunto.get(item.assuntoId);
                return {
                  id: item.assuntoId,
                  nome: item.assuntoNome,
                  peso: item.peso,
                  dificuldade: item.dificuldade,
                  materiaPlanejamentoId: materia.id ?? 0,
                  grupoId: grupo.id,
                  itemId: item.id,
                  ordem: item.ordem,
                  questoesFeitas: aproveitamento?.questoesFeitas ?? 0,
                  questoesAcertadas: aproveitamento?.questoesAcertadas ?? 0,
                  ultimasQuestoesFeitas: ultimoAproveitamento?.questoesFeitas ?? 0,
                  ultimasQuestoesAcertadas: ultimoAproveitamento?.questoesAcertadas ?? 0,
                  etapas: (etapasPorItem.get(item.id) ?? [])
                    .sort((a, b) => (a.ordem ?? 9999) - (b.ordem ?? 9999))
                    .map((etapa): EtapaVisualizacao => ({
                      id: etapa.id,
                      tipoRegistroId: etapa.tipoRegistroId,
                      nome: etapa.tipoRegistroNome,
                      ordem: etapa.ordem,
                      iniciada: etapa.iniciada,
                      concluida: etapa.concluida,
                      dataConcluida: etapa.dataConcluida,
                    })),
                };
              }),
          })),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  private criarUltimosAproveitamentos(registros: Registro[]): Map<number, UltimoAproveitamento> {
    const ultimosPorAssunto = new Map<number, UltimoAproveitamento>();

    registros.forEach((registro) => {
      const assuntoId = registro.assunto?.id;
      if (!assuntoId || !registro.questoesFeitas) return;

      const dataHora = `${registro.dataEstudo ?? ''}T${registro.horarioInicio ?? '00:00:00'}`;
      const atual = ultimosPorAssunto.get(assuntoId);
      if (atual && atual.dataHora >= dataHora) return;

      ultimosPorAssunto.set(assuntoId, {
        questoesFeitas: registro.questoesFeitas,
        questoesAcertadas: registro.questoesAcertadas || 0,
        dataHora,
      });
    });

    return ultimosPorAssunto;
  }

  private carregarUltimosDesempenhos(): void {
    this.registroService
      .listarRecentes(1000)
      .pipe(timeout(this.tempoLimiteConsulta))
      .subscribe({
        next: (registros) => {
          const ultimosPorAssunto = this.criarUltimosAproveitamentos(registros);
          this.todosOsAssuntos().forEach((assunto) => {
            const ultimo = ultimosPorAssunto.get(assunto.id);
            assunto.ultimasQuestoesFeitas = ultimo?.questoesFeitas ?? 0;
            assunto.ultimasQuestoesAcertadas = ultimo?.questoesAcertadas ?? 0;
          });
          this.cdr.detectChanges();
        },
        error: (erro) => console.error('Erro ao carregar o último desempenho:', erro),
      });
  }

  private carregarMaterias(
    materias: PlanejamentoMateria[],
    aproveitamentosPorAssunto: Map<number, PlanejamentoAproveitamento>,
  ) {
    if (!this.planejamento?.id || !materias.length) return of([] as MateriaVisualizacao[]);

    return forkJoin(
      materias.map((materia) => this.carregarGruposDaMateria(materia, aproveitamentosPorAssunto)),
    ).pipe(
      map((materiasVisualizacao) =>
        materiasVisualizacao.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      ),
    );
  }

  private carregarGruposDaMateria(
    materia: PlanejamentoMateria,
    aproveitamentosPorAssunto: Map<number, PlanejamentoAproveitamento>,
  ) {
    if (!this.planejamento?.id || !materia.id) {
      return of({
        id: materia.id ?? 0,
        materiaId: materia.materia.id ?? 0,
        nome: materia.materia.nome,
        peso: materia.peso,
        dificuldade: materia.dificuldade,
        grupoMateriaId: materia.planejamentoGrupoMateria?.id,
        ordem: materia.ordem,
        grupos: [],
        aberta: false,
      });
    }

    return this.service.listarGrupos(this.planejamento.id, materia.id).pipe(
      timeout(this.tempoLimiteConsulta),
      switchMap((grupos) => this.carregarGrupos(materia, grupos, aproveitamentosPorAssunto)),
      catchError(() =>
        of({
          id: materia.id!,
          materiaId: materia.materia.id ?? 0,
          nome: materia.materia.nome,
          peso: materia.peso,
          dificuldade: materia.dificuldade,
          grupoMateriaId: materia.planejamentoGrupoMateria?.id,
          ordem: materia.ordem,
          grupos: [],
          aberta: false,
        }),
      ),
    );
  }

  private carregarGrupos(
    materia: PlanejamentoMateria,
    grupos: PlanejamentoGrupoAssunto[],
    aproveitamentosPorAssunto: Map<number, PlanejamentoAproveitamento>,
  ) {
    if (!this.planejamento?.id || !materia.id || !grupos.length) {
      return of({
        id: materia.id!,
        materiaId: materia.materia.id ?? 0,
        nome: materia.materia.nome,
        peso: materia.peso,
        dificuldade: materia.dificuldade,
        grupoMateriaId: materia.planejamentoGrupoMateria?.id,
        ordem: materia.ordem,
        grupos: [],
        aberta: false,
      });
    }

    return forkJoin(
      grupos.map((grupo) =>
        this.carregarItensDoGrupo(materia.id!, grupo, aproveitamentosPorAssunto),
      ),
    ).pipe(
      map((gruposVisualizacao) => ({
        id: materia.id!,
        materiaId: materia.materia.id ?? 0,
        nome: materia.materia.nome,
        peso: materia.peso,
        dificuldade: materia.dificuldade,
        grupoMateriaId: materia.planejamentoGrupoMateria?.id,
        ordem: materia.ordem,
        grupos: gruposVisualizacao,
        aberta: false,
      })),
    );
  }

  private carregarItensDoGrupo(
    materiaId: number,
    grupo: PlanejamentoGrupoAssunto,
    aproveitamentosPorAssunto: Map<number, PlanejamentoAproveitamento>,
  ) {
    if (!this.planejamento?.id || !grupo.id) {
      return of({ nome: this.nomeGrupo(grupo), assuntos: [] });
    }

    return this.service.listarItens(this.planejamento.id, materiaId, grupo.id).pipe(
      timeout(this.tempoLimiteConsulta),
      switchMap((itens: PlanejamentoGrupoAssuntoItem[]) => {
        const itensOrdenados = itens.sort((a, b) => (a.ordem ?? 9999) - (b.ordem ?? 9999));
        if (!itensOrdenados.length) return of([] as AssuntoVisualizacao[]);

        return forkJoin(
          itensOrdenados.map((item) =>
            this.carregarEtapasDoAssunto(materiaId, grupo.id!, item, aproveitamentosPorAssunto),
          ),
        );
      }),
      map((assuntos) => ({ nome: this.nomeGrupo(grupo), assuntos })),
      catchError(() => of({ nome: this.nomeGrupo(grupo), assuntos: [] })),
    );
  }

  private carregarEtapasDoAssunto(
    materiaId: number,
    grupoId: number,
    item: PlanejamentoGrupoAssuntoItem,
    aproveitamentosPorAssunto: Map<number, PlanejamentoAproveitamento>,
  ) {
    if (!this.planejamento?.id || !item.id) {
      return of({
        id: item.assunto.id,
        nome: item.assunto.nome,
        peso: item.peso,
        dificuldade: item.dificuldade,
        materiaPlanejamentoId: materiaId,
        grupoId,
        itemId: item.id ?? 0,
        ordem: item.ordem,
        etapas: [],
        questoesFeitas: 0,
        questoesAcertadas: 0,
      });
    }

    return this.service.listarEtapas(this.planejamento.id, materiaId, grupoId, item.id).pipe(
      timeout(this.tempoLimiteConsulta),
      map((etapas: PlanejamentoItemEtapa[]) => ({
        id: item.assunto.id,
        nome: item.assunto.nome,
        peso: item.peso,
        dificuldade: item.dificuldade,
        materiaPlanejamentoId: materiaId,
        grupoId,
        itemId: item.id!,
        ordem: item.ordem,
        questoesFeitas: aproveitamentosPorAssunto.get(item.assunto.id)?.questoesFeitas ?? 0,
        questoesAcertadas: aproveitamentosPorAssunto.get(item.assunto.id)?.questoesAcertadas ?? 0,
        etapas: etapas
          .sort((a, b) => (a.ordem ?? 9999) - (b.ordem ?? 9999))
          .map((etapa) => this.mapearEtapa(etapa)),
      })),
      catchError(() =>
        of({
          id: item.assunto.id,
          nome: item.assunto.nome,
          peso: item.peso,
          dificuldade: item.dificuldade,
          materiaPlanejamentoId: materiaId,
          grupoId,
          itemId: item.id!,
          ordem: item.ordem,
          etapas: [],
          questoesFeitas: aproveitamentosPorAssunto.get(item.assunto.id)?.questoesFeitas ?? 0,
          questoesAcertadas: aproveitamentosPorAssunto.get(item.assunto.id)?.questoesAcertadas ?? 0,
        }),
      ),
    );
  }

  private nomeGrupo(grupo: PlanejamentoGrupoAssunto): string {
    return grupo.tipo === 'BLOCO' ? grupo.nome || 'Bloco sem nome' : 'Assuntos';
  }

  private etapaPorTipo(assunto: AssuntoVisualizacao, tipo: string): EtapaVisualizacao | undefined {
    return assunto.etapas.find((etapa) => etapa.nome.toLocaleLowerCase('pt-BR').includes(tipo));
  }

  private mapearEtapa(etapa: PlanejamentoItemEtapa): EtapaVisualizacao {
    return {
      id: etapa.id,
      tipoRegistroId: etapa.tipoRegistro.id,
      nome: etapa.tipoRegistro.nome,
      ordem: etapa.ordem,
      iniciada: !!etapa.iniciada,
      concluida: !!etapa.concluida,
      dataConcluida: etapa.dataConcluida,
    };
  }

  private chaveEtapa(assunto: AssuntoVisualizacao, tipo: string): string {
    return `${assunto.itemId}:${tipo}`;
  }

  private agruparMaterias(
    gruposMaterias: PlanejamentoGrupoMateria[],
    materias: MateriaVisualizacao[],
  ): BlocoMateriaVisualizacao[] {
    return gruposMaterias
      .map((grupo) => ({
        id: grupo.id!,
        nome: grupo.nome,
        peso: grupo.peso,
        dificuldade: grupo.dificuldade,
        ordem: grupo.ordem,
        materias: materias.filter((materia) => materia.grupoMateriaId === grupo.id),
        aberto: false,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  private criarMateriasBasicas(materias: PlanejamentoMateria[]): MateriaVisualizacao[] {
    return materias
      .map((materia) => ({
        id: materia.id ?? 0,
        materiaId: materia.materia.id ?? 0,
        nome: materia.materia.nome,
        peso: materia.peso,
        dificuldade: materia.dificuldade,
        grupoMateriaId: materia.planejamentoGrupoMateria?.id,
        ordem: materia.ordem,
        grupos: [],
        aberta: false,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
}
