import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { timeout } from 'rxjs';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { Registro, RegistroService, ResumoPainelCategoria } from '../../services/registro.service';
import { MetaDiariaResumo, MetaDiariaService } from '../../services/meta-diaria.service';
import { MetaSemanalResumo, MetaSemanalService } from '../../services/meta-semanal.service';
import { MetaMensalResumo, MetaMensalService } from '../../services/meta-mensal.service';
import { Categoria, CategoriaService } from '../../services/categoria.service';
import { PerfilService } from '../../services/perfil.service';
import { AuthService } from '../../services/auth.service';
import { RegistroDetalhesModalComponent } from '../../shared/registro-detalhes-modal/registro-detalhes-modal';
import { classeDesempenho } from '../../shared/desempenho';
import { ProjetosResumoComponent } from '../../shared/projetos-resumo/projetos-resumo';
import { TarefasDiariasComponent } from './tarefas-diarias/tarefas-diarias';

interface AtividadeEstudadaHoje {
  id: number | string;
  nome: string;
  assunto: string;
  horario: string;
  duracao: string;
  tipo: string;
  questoesFeitas: number;
  questoesAcertadas: number;
  percentualAcertos: string;
  registro: Registro;
}

interface AtalhoEstudo {
  nome: string;
  descricao: string;
  url: string;
  icone: string;
}

interface ResumoDiaEstudo {
  data: string;
  rotulo: string;
  descricao: string;
  minutos: number;
  altura: number;
  hoje: boolean;
}

interface AreaDesenvolvimento {
  id: number;
  nome: string;
  descricao: string;
  icone: string;
  cor: string;
  ativo: boolean;
  minutosSemana: number;
  metaSemanaMinutos: number;
  percentualMeta: number;
  percentualDistribuicao: number;
}

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [CommonModule, NzCardModule, NzSpinModule, RegistroDetalhesModalComponent, ProjetosResumoComponent, TarefasDiariasComponent],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css'
})
export class InicioComponent implements OnInit {
  private registroService = inject(RegistroService);
  private metaDiariaService = inject(MetaDiariaService);
  private metaSemanalService = inject(MetaSemanalService);
  private metaMensalService = inject(MetaMensalService);
  private categoriaService = inject(CategoriaService);
  protected readonly perfil = inject(PerfilService);
  protected readonly auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  readonly classeDesempenho = classeDesempenho;

  carregando = true;
  horasEstudadasHoje = '0h 00min';
  questoesFeitasHoje = 0;
  percentualAcertosHoje = '0%';
  materiasEstudadasHoje = 0;
  atividadesHoje: AtividadeEstudadaHoje[] = [];
  detalhesVisiveis = false;
  detalhesTitulo = 'Detalhes do estudo';
  registrosSelecionados: Registro[] = [];
  private periodoSaudacao = 'Bom dia';
  perfilVisivel = false;
  metaDiariaHoje: MetaDiariaResumo | null = null;
  metasDiariasVisiveis = false;
  carregandoResumoSemanal = true;
  possuiEstudosResumoSemanal = false;
  resumoSemanalVisivel = false;
  resumoUltimosSeteDias: ResumoDiaEstudo[] = [];
  carregandoPainelGeral = false;
  carregandoCategoriasGeral = false;
  carregandoMetasSemanaisGeral = false;
  carregandoMetasMensaisGeral = false;
  carregandoMetaDiaria = true;
  erroHoje = false;
  erroMetaDiaria = false;
  erroPainelGeral = false;
  erroCategoriasGeral = false;
  erroMetasSemanaisGeral = false;
  erroMetasMensaisGeral = false;
  private categoriasGeral: Categoria[] = [];
  private resumoGeral: ResumoPainelCategoria[] = [];
  private metasSemanaisGeral: MetaSemanalResumo[] = [];
  private metasMensaisGeral: MetaMensalResumo[] = [];
  dataPainelGeral = '';
  minutosSemanaGeral = 0;
  metaSemanaGeral = 0;
  questoesSemanaGeral = 0;
  metaQuestoesSemanaGeral = 0;
  minutosMesGeral = 0;
  metaMesGeral = 0;
  questoesMesGeral = 0;
  metaQuestoesMesGeral = 0;
  metasAtingidasGeral = 0;
  totalMetasGeral = 0;
  areasDesenvolvimento: AreaDesenvolvimento[] = [];
  distribuicaoGradiente = 'conic-gradient(#e2e8f0 0 100%)';
  atalhosEstudo: AtalhoEstudo[] = [
    {
      nome: 'Estratégia novo',
      descricao: 'Abrir painel novo',
      url: 'https://concursos.estrategia.com/inicio?from=sidebar',
      icone: 'EN'
    },
    {
      nome: 'Estratégia antigo',
      descricao: 'Abrir dashboard de cursos',
      url: 'https://www.estrategiaconcursos.com.br/app/',
      icone: 'EA'
    },
    {
      nome: 'Tec Concursos',
      descricao: 'Resolver questões',
      url: 'https://www.tecconcursos.com.br/',
      icone: 'TC'
    }
  ];

  ngOnInit(): void {
    this.definirSaudacao();
    this.dataPainelGeral = this.formatarDataExtenso(new Date());
    this.resumoUltimosSeteDias = this.criarResumoUltimosSeteDias();
    this.carregarResumoDeHoje();
    this.carregarMetaDiariaDeHoje();
    if (this.perfil.geral) {
      this.carregarPainelGeral();
    }
  }

  get nomeUsuario(): string {
    return this.auth.sessao()?.nome?.trim()
      || this.auth.sessao()?.username?.trim()
      || 'Usuário';
  }

  get iniciaisUsuario(): string {
    const partes = this.nomeUsuario.split(/\s+/).filter(Boolean);
    if (!partes.length) return 'U';
    const selecionadas = partes.length === 1 ? partes : [partes[0], partes[partes.length - 1]];
    return selecionadas.map(parte => parte.charAt(0)).join('').toLocaleUpperCase('pt-BR');
  }

  get papelUsuario(): string {
    return this.auth.sessao()?.role === 'ADMIN' ? 'Administrador' : 'Estudante';
  }

  get saudacao(): string {
    return `${this.periodoSaudacao}, ${this.nomeUsuario}.`;
  }

  abrirCategoria(area: AreaDesenvolvimento): void {
    if (!area.ativo || !this.perfil.selecionar(String(area.id))) return;
    window.location.reload();
  }

  percentual(valor: number, meta: number): number {
    if (!meta) return 0;
    return Math.min(Math.round((valor / meta) * 100), 100);
  }

  alternarPerfil(): void {
    this.perfilVisivel = !this.perfilVisivel;
  }

  alternarResumoSemanal(): void {
    this.resumoSemanalVisivel = !this.resumoSemanalVisivel;
  }

  abrirDetalhesAtividade(atividade: AtividadeEstudadaHoje): void {
    this.detalhesTitulo = `${atividade.nome} — ${atividade.assunto}`;
    this.registrosSelecionados = [atividade.registro];
    this.detalhesVisiveis = true;
  }

  editarRegistro(registro: Registro): void {
    this.detalhesVisiveis = false;
    this.router.navigate(['/novo-registro'], { state: { registroParaEditar: registro } });
  }

  private carregarResumoDeHoje(): void {
    this.carregando = true;
    this.erroHoje = false;

    this.registroService.listarHoje().pipe(timeout(15000)).subscribe({
      next: registros => {
        // O endpoint pode usar o fuso do servidor. Como `dataEstudo` é um
        // LocalDate (YYYY-MM-DD), confirme o dia no fuso local do navegador.
        const hoje = this.formatarDataLocal(new Date());
        const registrosDeHoje = registros.filter(registro => registro.dataEstudo?.substring(0, 10) === hoje);
        const minutosEstudados = registrosDeHoje.reduce(
          (total, registro) => total + this.tempoParaMinutos(registro.tempoEstudado),
          0
        );

        this.horasEstudadasHoje = this.formatarMinutos(minutosEstudados);
        this.questoesFeitasHoje = registrosDeHoje.reduce(
          (total, registro) => total + (registro.questoesFeitas || 0),
          0
        );
        const questoesAcertadasHoje = registrosDeHoje.reduce(
          (total, registro) => total + (registro.questoesAcertadas || 0),
          0
        );
        this.percentualAcertosHoje = this.calcularPercentualAcertos(questoesAcertadasHoje, this.questoesFeitasHoje);
        this.materiasEstudadasHoje = new Set(
          registrosDeHoje
            .map(registro => registro.materia?.id ?? registro.materia?.nome)
            .filter(Boolean)
        ).size;
        this.atividadesHoje = this.criarAtividadesHoje(registrosDeHoje);

        this.carregando = false;
        this.cdr.detectChanges();
        if (!this.perfil.geral) {
          this.carregarResumoSemanalEmSegundoPlano();
        }
      },
      error: erro => {
        console.error('Erro ao carregar resumo de hoje:', erro);
        this.erroHoje = true;
        this.carregando = false;
        this.cdr.detectChanges();
        if (!this.perfil.geral) {
          this.carregarResumoSemanalEmSegundoPlano();
        }
      }
    });
  }

  private carregarPainelGeral(): void {
    this.erroPainelGeral = false;
    this.erroCategoriasGeral = false;
    this.erroMetasSemanaisGeral = false;
    this.erroMetasMensaisGeral = false;
    this.carregandoPainelGeral = true;
    this.carregandoCategoriasGeral = true;
    this.carregandoMetasSemanaisGeral = true;
    this.carregandoMetasMensaisGeral = true;
    const hoje = new Date();
    const inicioSemana = this.inicioDaSemana(hoje);
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    this.registroService.resumirPainel(this.formatarDataLocal(hoje)).pipe(timeout(15000)).subscribe({
      next: resumo => {
        this.resumoGeral = resumo;
        this.minutosSemanaGeral = resumo.reduce((total, item) => total + item.minutosSemana, 0);
        this.minutosMesGeral = resumo.reduce((total, item) => total + item.minutosMes, 0);
        this.carregandoPainelGeral = false; this.atualizarAreas();
      },
      error: () => { this.erroPainelGeral = true; this.carregandoPainelGeral = false; this.cdr.markForCheck(); },
    });
    this.categoriaService.listarTodas(true).pipe(timeout(15000)).subscribe({
      next: categorias => { this.categoriasGeral = categorias; this.carregandoCategoriasGeral = false; this.atualizarAreas(); },
      error: () => { this.erroCategoriasGeral = true; this.carregandoCategoriasGeral = false; this.cdr.markForCheck(); },
    });
    this.metaSemanalService.resumir(this.formatarDataLocal(inicioSemana)).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.metasSemanaisGeral = metas;
        this.metaSemanaGeral = metas.reduce((total, meta) => total + (meta.metaMinutos ?? 0), 0);
        this.questoesSemanaGeral = metas.reduce((total, meta) => total + meta.questoesRealizadas, 0);
        this.metaQuestoesSemanaGeral = metas.reduce((total, meta) => total + (meta.metaQuestoes ?? 0), 0);
        this.carregandoMetasSemanaisGeral = false; this.atualizarMetasAtingidas(); this.atualizarAreas();
      },
      error: () => { this.erroMetasSemanaisGeral = true; this.carregandoMetasSemanaisGeral = false; this.cdr.markForCheck(); },
    });
    this.metaMensalService.resumir(this.formatarDataLocal(inicioMes)).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.metasMensaisGeral = metas;
        this.metaMesGeral = metas.reduce((total, meta) => total + (meta.metaMinutos ?? 0), 0);
        this.questoesMesGeral = metas.reduce((total, meta) => total + meta.questoesRealizadas, 0);
        this.metaQuestoesMesGeral = metas.reduce((total, meta) => total + (meta.metaQuestoes ?? 0), 0);
        this.carregandoMetasMensaisGeral = false; this.atualizarMetasAtingidas(); this.cdr.markForCheck();
      },
      error: () => { this.erroMetasMensaisGeral = true; this.carregandoMetasMensaisGeral = false; this.cdr.markForCheck(); },
    });
  }

  tentarNovamentePainel(): void {
    if (this.erroHoje) this.carregarResumoDeHoje();
    if (this.erroMetaDiaria) this.carregarMetaDiariaDeHoje();
    if (this.erroPainelGeral || this.erroCategoriasGeral || this.erroMetasSemanaisGeral || this.erroMetasMensaisGeral) {
      this.carregarPainelGeral();
    }
  }

  private atualizarAreas(): void {
    this.areasDesenvolvimento = this.criarAreasDesenvolvimento(this.categoriasGeral, this.resumoGeral, this.metasSemanaisGeral);
    this.distribuicaoGradiente = this.criarGradienteDistribuicao(this.areasDesenvolvimento);
    this.cdr.markForCheck();
  }

  private atualizarMetasAtingidas(): void {
    const metas = [...this.metasSemanaisGeral, ...this.metasMensaisGeral];
    this.totalMetasGeral = metas.length;
    this.metasAtingidasGeral = metas.filter(meta => this.metaPeriodoAtingida(meta)).length;
  }

  private criarAreasDesenvolvimento(
    categorias: Categoria[],
    resumo: ResumoPainelCategoria[],
    metasSemanais: Array<{
      categoriaId: number;
      categoriaNome: string;
      categoriaCor: string;
      metaMinutos: number | null;
      tempoRealizadoMinutos: number;
    }>,
  ): AreaDesenvolvimento[] {
    const categoriasPorId = new Map(categorias.map(categoria => [categoria.id, categoria]));
    metasSemanais.forEach(meta => {
      if (!categoriasPorId.has(meta.categoriaId)) {
        categoriasPorId.set(meta.categoriaId, {
          id: meta.categoriaId,
          nome: meta.categoriaNome,
          ativo: false,
          cor: meta.categoriaCor,
        });
      }
    });

    const minutosPorCategoria = new Map<number, number>();
    resumo.forEach(registro => {
      const categoriaId = registro.categoriaId;
      if (categoriaId == null) return;
      minutosPorCategoria.set(
        categoriaId,
        (minutosPorCategoria.get(categoriaId) ?? 0) + registro.minutosSemana,
      );
    });
    const metaPorCategoria = new Map(
      metasSemanais.map(meta => [meta.categoriaId, meta.metaMinutos ?? 0]),
    );
    const totalDistribuido = Array.from(minutosPorCategoria.values())
      .reduce((total, minutos) => total + minutos, 0);
    return Array.from(categoriasPorId.values())
      .filter(categoria => categoria.ativo
        || (minutosPorCategoria.get(categoria.id) ?? 0) > 0
        || metaPorCategoria.has(categoria.id))
      .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome))
      .map((categoria) => {
        const minutosSemana = minutosPorCategoria.get(categoria.id) ?? 0;
        const metaSemanaMinutos = metaPorCategoria.get(categoria.id) ?? 0;
        return {
          id: categoria.id,
          nome: categoria.nome,
          descricao: this.descricaoCategoria(categoria.nome),
          icone: this.iconeCategoria(categoria.nome),
          cor: categoria.cor || '#64748B',
          ativo: categoria.ativo,
          minutosSemana,
          metaSemanaMinutos,
          percentualMeta: this.percentual(minutosSemana, metaSemanaMinutos),
          percentualDistribuicao: totalDistribuido
            ? Math.round((minutosSemana / totalDistribuido) * 1000) / 10
            : 0,
        };
      });
  }

  private criarGradienteDistribuicao(areas: AreaDesenvolvimento[]): string {
    const comTempo = areas.filter(area => area.percentualDistribuicao > 0);
    if (!comTempo.length) return 'conic-gradient(#e2e8f0 0 100%)';

    let inicio = 0;
    const faixas = comTempo.map((area, indice) => {
      const fim = indice === comTempo.length - 1
        ? 100
        : Math.min(100, inicio + area.percentualDistribuicao);
      const faixa = `${area.cor} ${inicio}% ${fim}%`;
      inicio = fim;
      return faixa;
    });
    return `conic-gradient(${faixas.join(', ')})`;
  }

  private metaPeriodoAtingida(meta: {
    metaMinutos: number | null;
    tempoRealizadoMinutos: number;
    metaQuestoes: number | null;
    questoesRealizadas: number;
    metaPercentualAcertos: number | null;
    percentualAcertosRealizado: number | null;
  }): boolean {
    const criterios: boolean[] = [];
    if (meta.metaMinutos != null) criterios.push(meta.tempoRealizadoMinutos >= meta.metaMinutos);
    if (meta.metaQuestoes != null) criterios.push(meta.questoesRealizadas >= meta.metaQuestoes);
    if (meta.metaPercentualAcertos != null) {
      criterios.push(meta.percentualAcertosRealizado != null
        && meta.percentualAcertosRealizado >= meta.metaPercentualAcertos);
    }
    return criterios.length > 0 && criterios.every(Boolean);
  }


  private inicioDaSemana(data: Date): Date {
    const inicio = new Date(data.getFullYear(), data.getMonth(), data.getDate());
    const dia = inicio.getDay();
    inicio.setDate(inicio.getDate() - (dia === 0 ? 6 : dia - 1));
    return inicio;
  }

  private descricaoCategoria(nome: string): string {
    const descricoes: Record<string, string> = {
      CONCURSO: 'Preparação para concursos públicos',
      BASE: 'Fundamentos e formação geral',
      TECNOLOGIA: 'Desenvolvimento e especialização técnica',
      TRABALHO: 'Desenvolvimento profissional e projetos',
      'SEM CATEGORIA': 'Atividades ainda não organizadas',
    };
    return descricoes[nome.toUpperCase()] ?? 'Área de estudo e desenvolvimento';
  }

  private iconeCategoria(nome: string): string {
    const icones: Record<string, string> = {
      CONCURSO: '▣',
      BASE: '◎',
      TECNOLOGIA: '</>',
      TRABALHO: '▦',
      'SEM CATEGORIA': '—',
    };
    return icones[nome.toUpperCase()] ?? '•';
  }

  private formatarDataExtenso(data: Date): string {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(data).toUpperCase();
  }

  private carregarResumoSemanalEmSegundoPlano(): void {
    // O gráfico é complementar: aguarda a primeira pintura da página para
    // não disputar carregamento com os indicadores principais.
    setTimeout(() => {
      this.registroService.listarRecentes(100).subscribe({
        next: registros => {
          const minutosPorData = new Map<string, number>();
          const datasDoGrafico = new Set(this.criarResumoUltimosSeteDias().map(dia => dia.data));

          registros.forEach(registro => {
            const data = registro.dataEstudo?.substring(0, 10);
            if (!data || !datasDoGrafico.has(data)) return;

            minutosPorData.set(
              data,
              (minutosPorData.get(data) ?? 0) + this.tempoParaMinutos(registro.tempoEstudado)
            );
          });

          const maiorValor = Math.max(...Array.from(minutosPorData.values()), 0);
          this.resumoUltimosSeteDias = this.criarResumoUltimosSeteDias(minutosPorData, maiorValor);
          this.possuiEstudosResumoSemanal = maiorValor > 0;
          this.carregandoResumoSemanal = false;
          this.cdr.detectChanges();
        },
        error: erro => {
          console.error('Erro ao carregar resumo semanal:', erro);
          this.carregandoResumoSemanal = false;
          this.cdr.detectChanges();
        }
      });
    }, 200);
  }

  private criarResumoUltimosSeteDias(minutosPorData = new Map<string, number>(), maiorValor = 0): ResumoDiaEstudo[] {
    const hoje = new Date();
    const nomesDias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

    return Array.from({ length: 7 }, (_, indice) => {
      const data = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (6 - indice));
      const dataFormatada = this.formatarDataLocal(data);
      const minutos = minutosPorData.get(dataFormatada) ?? 0;

      return {
        data: dataFormatada,
        rotulo: indice === 6 ? 'hoje' : nomesDias[data.getDay()],
        descricao: `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`,
        minutos,
        altura: minutos && maiorValor ? Math.max(Math.round((minutos / maiorValor) * 100), 8) : 0,
        hoje: indice === 6
      };
    });
  }

  tempoResumido(minutos: number): string {
    if (minutos < 60) return `${minutos} min`;

    const horas = Math.floor(minutos / 60);
    const minutosRestantes = minutos % 60;
    return minutosRestantes ? `${horas}h ${minutosRestantes}min` : `${horas}h`;
  }

  percentualComoNumero(valor: string): number {
    return Number(valor.replace('%', '')) || 0;
  }

  private tempoParaMinutos(tempo?: string): number {
    if (!tempo) return 0;

    const [horas = '0', minutos = '0'] = tempo.split(':');
    return Number(horas) * 60 + Number(minutos);
  }

  formatarMinutos(totalMinutos: number): string {
    const horas = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;

    return `${horas}h ${String(minutos).padStart(2, '0')}min`;
  }

  alternarMetasDiarias(): void {
    this.metasDiariasVisiveis = !this.metasDiariasVisiveis;
  }

  private carregarMetaDiariaDeHoje(): void {
    this.carregandoMetaDiaria = true;
    this.erroMetaDiaria = false;
    const hoje = this.formatarDataLocal(new Date());
    this.metaDiariaService.resumir(hoje, hoje).pipe(timeout(15000)).subscribe({
      next: metas => {
        this.carregandoMetaDiaria = false;
        if (!metas.length) {
          this.metaDiariaHoje = null;
          this.cdr.detectChanges();
          return;
        }

        const metasPercentuais = metas.filter(meta => meta.metaPercentualAcertos != null);
        const pesoMetasPercentuais = metasPercentuais.reduce((total, meta) => total + (meta.metaQuestoes ?? 1), 0);
        const questoesRealizadas = metas.reduce((total, meta) => total + meta.questoesRealizadas, 0);
        const questoesAcertadas = metas.reduce((total, meta) => total + meta.questoesAcertadas, 0);
        this.metaDiariaHoje = {
          ...metas[0],
          categoriaId: metas.length === 1 ? metas[0].categoriaId : 0,
          categoriaNome: metas.length === 1 ? metas[0].categoriaNome : 'GERAL',
          metaMinutos: metas.some(meta => meta.metaMinutos != null)
            ? metas.reduce((total, meta) => total + (meta.metaMinutos ?? 0), 0)
            : null,
          metaQuestoes: metas.some(meta => meta.metaQuestoes != null)
            ? metas.reduce((total, meta) => total + (meta.metaQuestoes ?? 0), 0)
            : null,
          metaPercentualAcertos: pesoMetasPercentuais
            ? Math.round(metasPercentuais.reduce((total, meta) => total + meta.metaPercentualAcertos! * (meta.metaQuestoes ?? 1), 0) / pesoMetasPercentuais)
            : null,
          tempoRealizadoMinutos: metas.reduce((total, meta) => total + meta.tempoRealizadoMinutos, 0),
          questoesRealizadas,
          questoesAcertadas,
          percentualAcertosRealizado: questoesRealizadas
            ? Math.round((questoesAcertadas / questoesRealizadas) * 100)
            : null,
        };
        this.cdr.detectChanges();
      },
      error: erro => {
        console.error('Erro ao carregar meta diária:', erro);
        this.metaDiariaHoje = null;
        this.erroMetaDiaria = true;
        this.carregandoMetaDiaria = false;
        this.cdr.detectChanges();
      }
    });
  }

  private calcularPercentualAcertos(acertos: number, feitas: number): string {
    if (!feitas) return '0%';

    return `${Math.round((acertos / feitas) * 100)}%`;
  }

  private definirSaudacao(): void {
    const hora = new Date().getHours();

    if (hora >= 18) {
      this.periodoSaudacao = 'Boa noite';
      return;
    }

    if (hora >= 12) {
      this.periodoSaudacao = 'Boa tarde';
      return;
    }

    this.periodoSaudacao = 'Bom dia';
  }

  private formatarDataLocal(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
  }

  private criarAtividadesHoje(registros: Registro[]): AtividadeEstudadaHoje[] {
    return registros.map((registro, indice) => ({
      id: registro.id ?? `${registro.horarioInicio || 'sem-horario'}-${indice}`,
      nome: registro.materia?.nome || 'Matéria não informada',
      assunto: registro.assunto?.nome || 'Assunto não informado',
      horario: registro.horarioInicio?.substring(0, 5) || '--:--',
      duracao: registro.tempoEstudado
        ? this.tempoResumido(this.tempoParaMinutos(registro.tempoEstudado))
        : '0 min',
      tipo: registro.tipoRegistro?.nome || 'Estudo',
      questoesFeitas: registro.questoesFeitas || 0,
      questoesAcertadas: registro.questoesAcertadas || 0,
      percentualAcertos: this.calcularPercentualAcertos(
        registro.questoesAcertadas || 0,
        registro.questoesFeitas || 0
      ),
      registro
    }));
  }
}
