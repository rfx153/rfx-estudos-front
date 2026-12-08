import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { EMPTY, forkJoin, of } from 'rxjs';
import { catchError, finalize, map, switchMap, timeout } from 'rxjs/operators';
import { Registro, RegistroService, TipoRegistro } from '../../services/registro.service';
import {
  Planejamento,
  PlanejamentoAproveitamento,
  PlanejamentoEstrutura,
  PlanejamentoGrupoAssunto,
  PlanejamentoGrupoAssuntoItem,
  PlanejamentoGrupoMateria,
  PlanejamentoItemEtapa,
  PlanejamentoMateria,
  PlanejamentoMaterialVinculo,
  PlanejamentoService,
  CorrecaoDiscursivaResumo,
  QuestaoDiscursiva,
} from '../../services/planejamento.service';
import {
  AssuntoVisualizacao,
  BlocoMateriaVisualizacao,
  EtapaVisualizacao,
  GrupoVisualizacao,
  ItemPrincipalVisualizacao,
  MateriaVisualizacao,
  UltimoAproveitamento,
} from './planejamento-visualizacao.models';
import { PlanejamentoVisualizacaoConteudoComponent } from './planejamento-visualizacao-conteudo';
import { PerfilService } from '../../services/perfil.service';
import { Projeto, ProjetoService } from '../../services/projeto.service';
import { PlanejamentoProjetoEtapasComponent } from '../planejamento-detalhe/planejamento-projeto-etapas';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { ContentStateComponent } from '../../shared/ui/content-state/content-state';

interface PlanejamentosPorCategoria {
  categoriaId: number;
  categoriaNome: string;
  categoriaCor: string;
  itens: Planejamento[];
}

@Component({
  selector: 'app-planejamento-visualizacao',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    PlanejamentoVisualizacaoConteudoComponent,
    PlanejamentoProjetoEtapasComponent,
    PageHeaderComponent,
    ContentStateComponent,
  ],
  templateUrl: './planejamento-visualizacao.html',
  styleUrl: './planejamento-visualizacao.css',
})
export class PlanejamentoVisualizacaoComponent implements OnInit {
  private readonly service = inject(PlanejamentoService);
  private readonly registroService = inject(RegistroService);
  private readonly projetoService = inject(ProjetoService);
  private readonly message = inject(NzMessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly perfil = inject(PerfilService);
  private readonly tempoLimiteConsulta = 30_000;

  planejamento?: Planejamento;
  planejamentos: Planejamento[] = [];
  materias: MateriaVisualizacao[] = [];
  blocosMaterias: BlocoMateriaVisualizacao[] = [];
  itensPrincipais: ItemPrincipalVisualizacao[] = [];
  discursivas: QuestaoDiscursiva[] = [];
  materiaisPlanejamento: PlanejamentoMaterialVinculo[] = [];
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
  projetosRelacionados: Projeto[] = [];

  get planejamentosPorCategoria(): PlanejamentosPorCategoria[] {
    const grupos = new Map<number, PlanejamentosPorCategoria>();
    for (const planejamento of this.planejamentos) {
      const categoriaId = planejamento.categoria?.id ?? 0;
      const categoriaNome = planejamento.categoria?.nome ?? 'SEM CATEGORIA';
      const categoriaCor = planejamento.categoria?.cor ?? '#64748B';
      const grupo = grupos.get(categoriaId) ?? {
        categoriaId,
        categoriaNome,
        categoriaCor,
        itens: [],
      };
      grupo.itens.push(planejamento);
      grupos.set(categoriaId, grupo);
    }
    return [...grupos.values()].sort((a, b) =>
      a.categoriaNome.localeCompare(b.categoriaNome, 'pt-BR'));
  }

  get totalMaterias(): number {
    return this.todasAsMaterias().length;
  }

  get totalAssuntos(): number {
    return this.todasAsMaterias().reduce(
      (total, materia) => total
        + materia.grupos.reduce((subtotal, grupo) => subtotal + grupo.assuntos.length, 0),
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
    const modo = this.planejamento?.modoAcompanhamento || 'ASSUNTOS';
    return modo === 'ASSUNTOS' || modo === 'HIBRIDO';
  }

  get acompanhaMateriais(): boolean {
    const modo = this.planejamento?.modoAcompanhamento || 'ASSUNTOS';
    return modo === 'MATERIAIS' || modo === 'HIBRIDO';
  }

  get rotuloModoAcompanhamento(): string {
    return {
      ASSUNTOS: 'Acompanhamento por assuntos',
      MATERIAIS: 'Acompanhamento por materiais',
      HIBRIDO: 'Acompanhamento híbrido',
      PROJETO: 'Acompanhamento orientado a projeto',
    }[this.planejamento?.modoAcompanhamento || 'ASSUNTOS'];
  }

  materialAcompanhado(vinculo: PlanejamentoMaterialVinculo): boolean {
    return vinculo.acompanhamentoPorEtapas
      ?? ((this.planejamento?.modoAcompanhamento === 'MATERIAIS')
        || (this.planejamento?.modoAcompanhamento === 'HIBRIDO'
          && vinculo.modo === 'DIRECIONADO'));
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
          if (planejamento.modoAcompanhamento === 'PROJETO') {
            return EMPTY;
          }
          this.carregarProjetosRelacionados(id);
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

  recarregarPlanejamento(): void {
    if (this.planejamento?.id) this.carregarPlanejamento(this.planejamento.id);
  }

  private carregarProjetosRelacionados(planejamentoId: number): void {
    this.projetoService.listar().subscribe({
      next: projetos => {
        this.projetosRelacionados = projetos.filter(projeto =>
          projeto.planejamentos.some(item => item.id === planejamentoId));
        this.cdr.detectChanges();
      },
      error: erro => console.error('Erro ao carregar projetos relacionados:', erro),
    });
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
