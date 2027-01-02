import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Registro, RegistroService } from '../../services/registro.service';
import { classeDesempenho } from '../../shared/desempenho';
import { DiaCalendario, StudyCalendarComponent } from '../../shared/study-calendar/study-calendar';

type AbaAcompanhamento = 'desempenho' | 'tempo-estudo' | 'tipo-estudo' | 'calendario';
type TipoPeriodo = 'hoje' | 'semana' | 'mes' | 'ano' | 'total' | 'personalizado';

interface ResumoMateria {
  nome: string;
  minutos: number;
  questoes: number;
  acertos: number;
  percentualAcertos: number;
  percentualTempo: number;
  percentualTotal: number;
  cor: string;
}

interface ResumoAssunto {
  nome: string;
  materia: string;
  questoes: number;
  acertos: number;
  percentualAcertos: number;
}

interface SegmentoMateria {
  nome: string;
  minutos: number;
  altura: number;
  cor: string;
}

interface ResumoDia {
  data: string;
  rotulo: string;
  minutos: number;
  percentual: number;
  segmentos: SegmentoMateria[];
}

interface ResumoSemanaDesempenho {
  inicio: Date;
  rotulo: string;
  questoes: number;
  percentual: number | null;
  x: number;
  y: number;
  linhaAnterior: boolean;
  yAnterior: number;
}

interface TreemapMateria {
  nome: string;
  rotulo: string;
  valor: number;
  percentual: number;
  x: number;
  y: number;
  largura: number;
  altura: number;
  intensidade: number;
  mostrarRotulo: boolean;
  tamanhoFonte: number;
}

interface RetanguloTreemap {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

interface ResumoTipo {
  nome: string;
  quantidade: number;
  minutos: number;
  percentual: number;
}

@Component({
  selector: 'app-acompanhamento',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StudyCalendarComponent],
  templateUrl: './acompanhamento.html',
  styleUrl: './acompanhamento.css'
})
export class AcompanhamentoComponent implements OnInit {
  private registroService = inject(RegistroService);
  private cdr = inject(ChangeDetectorRef);

  abaAtiva: AbaAcompanhamento = 'desempenho';
  carregando = true;
  carregandoHistoricoCompleto = false;
  mensagemErro = '';
  todosRegistros: Registro[] = [];
  registros: Registro[] = [];
  periodoAtivo: TipoPeriodo = 'semana';
  dataReferencia = new Date();
  inicioPeriodo: Date | null = null;
  fimPeriodo: Date | null = null;
  inicioPersonalizado = '';
  fimPersonalizado = '';
  mesCalendarioReferencia = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  diasCalendario: DiaCalendario[] = [];

  totalMinutos = 0;
  totalQuestoes = 0;
  totalAcertos = 0;
  percentualAcertos = 0;
  totalMaterias = 0;
  materias: ResumoMateria[] = [];
  melhoresMaterias: ResumoMateria[] = [];
  materiasParaMelhorar: ResumoMateria[] = [];
  assuntosParaMelhorar: ResumoAssunto[] = [];
  melhoresAssuntos: ResumoAssunto[] = [];
  semanasDesempenho: ResumoSemanaDesempenho[] = [];
  semanaSelecionada: ResumoSemanaDesempenho | null = null;
  modoDistribuicaoDisciplina: 'tempo' | 'questoes' = 'tempo';
  distribuicaoDisciplinas: TreemapMateria[] = [];
  dias: ResumoDia[] = [];
  tipos: ResumoTipo[] = [];
  private readonly coresMaterias = [
    '#1677ff', '#22c55e', '#f97316', '#8b5cf6', '#e11d48', '#14b8a6',
    '#eab308', '#0ea5e9', '#a855f7', '#84cc16', '#f43f5e', '#6366f1'
  ];
  private readonly limiteCarregamentoInicial = 300;
  private historicoCompletoCarregado = false;
  readonly classeDesempenho = classeDesempenho;

  ngOnInit(): void {
    this.definirPeriodo('semana');
    this.carregarDados();
  }

  selecionarAba(aba: AbaAcompanhamento): void {
    this.abaAtiva = aba;
    if (aba === 'calendario') {
      this.garantirDadosDoCalendario();
    }
  }

  navegarMesCalendario(direcao: -1 | 1): void {
    this.mesCalendarioReferencia = new Date(
      this.mesCalendarioReferencia.getFullYear(),
      this.mesCalendarioReferencia.getMonth() + direcao,
      1
    );
    this.garantirDadosDoCalendario();
  }

  get rotuloMesCalendario(): string {
    const texto = this.mesCalendarioReferencia.toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric'
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  selecionarPeriodo(periodo: TipoPeriodo): void {
    this.periodoAtivo = periodo;

    if (periodo === 'personalizado') {
      this.inicioPersonalizado = this.inicioPeriodo ? this.dataLocal(this.inicioPeriodo) : this.dataLocal(new Date());
      this.fimPersonalizado = this.fimPeriodo ? this.dataLocal(this.fimPeriodo) : this.inicioPersonalizado;
      this.aplicarPeriodoPersonalizado();
      return;
    }

    if (periodo === 'hoje') this.dataReferencia = new Date();
    this.definirPeriodo(periodo);
    this.garantirDadosDoPeriodo();
  }

  navegarPeriodo(direcao: -1 | 1): void {
    if (this.periodoAtivo === 'hoje' || this.periodoAtivo === 'total' || !this.inicioPeriodo || !this.fimPeriodo) return;

    if (this.periodoAtivo === 'semana') {
      this.dataReferencia = this.adicionarDias(this.dataReferencia, direcao * 7);
      this.definirPeriodo('semana');
    } else if (this.periodoAtivo === 'mes') {
      this.dataReferencia = new Date(
        this.dataReferencia.getFullYear(),
        this.dataReferencia.getMonth() + direcao,
        1
      );
      this.definirPeriodo('mes');
    } else if (this.periodoAtivo === 'ano') {
      this.dataReferencia = new Date(this.dataReferencia.getFullYear() + direcao, 0, 1);
      this.definirPeriodo('ano');
    } else {
      const duracao = this.diferencaEmDias(this.inicioPeriodo, this.fimPeriodo) + 1;
      this.inicioPeriodo = this.adicionarDias(this.inicioPeriodo, direcao * duracao);
      this.fimPeriodo = this.adicionarDias(this.fimPeriodo, direcao * duracao);
      this.inicioPersonalizado = this.dataLocal(this.inicioPeriodo);
      this.fimPersonalizado = this.dataLocal(this.fimPeriodo);
    }

    this.garantirDadosDoPeriodo();
  }

  aplicarPeriodoPersonalizado(): void {
    const inicio = this.dataDeCampo(this.inicioPersonalizado);
    const fim = this.dataDeCampo(this.fimPersonalizado);
    if (!inicio || !fim) return;

    this.inicioPeriodo = inicio <= fim ? inicio : fim;
    this.fimPeriodo = inicio <= fim ? fim : inicio;
    this.inicioPersonalizado = this.dataLocal(this.inicioPeriodo);
    this.fimPersonalizado = this.dataLocal(this.fimPeriodo);
    this.garantirDadosDoPeriodo();
  }

  get rotuloPeriodo(): string {
    if (this.periodoAtivo === 'total') return 'Todo o período';
    if (!this.inicioPeriodo || !this.fimPeriodo) return 'Período não definido';

    if (this.periodoAtivo === 'hoje') return `Hoje, ${this.dataCurta(this.inicioPeriodo)}`;
    if (this.periodoAtivo === 'mes') {
      const texto = this.inicioPeriodo.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      return texto.charAt(0).toUpperCase() + texto.slice(1);
    }
    if (this.periodoAtivo === 'ano') return String(this.inicioPeriodo.getFullYear());

    return `${this.dataCurta(this.inicioPeriodo)} a ${this.dataCurta(this.fimPeriodo)}`;
  }

  get descricaoGrafico(): string {
    if (this.periodoAtivo === 'hoje') return 'Hoje';
    if (this.periodoAtivo === 'semana') return 'Dias da semana';
    if (this.periodoAtivo === 'mes') return 'Dias do mês';
    return 'Evolução no período';
  }

  get temDadosDesempenhoSemanal(): boolean {
    return this.semanasDesempenho.some(semana => semana.percentual !== null);
  }

  get graficoDesempenhoDiario(): boolean {
    return this.periodoAtivo === 'hoje';
  }

  get tituloGraficoDesempenho(): string {
    return this.graficoDesempenhoDiario ? 'Desempenho por dia' : 'Desempenho por semana';
  }

  get descricaoGraficoDesempenho(): string {
    return this.graficoDesempenhoDiario
      ? 'Aproveitamento ponderado pelas questões dos últimos 12 dias, incluindo hoje.'
      : 'Aproveitamento ponderado pelas questões das últimas 12 semanas.';
  }

  get ariaGraficoDesempenho(): string {
    return this.graficoDesempenhoDiario
      ? 'Gráfico de aproveitamento diário nos últimos 12 dias, incluindo hoje'
      : 'Gráfico de aproveitamento semanal nas últimas 12 semanas';
  }

  get mensagemGraficoDesempenhoVazio(): string {
    return this.graficoDesempenhoDiario
      ? 'Registre questões para acompanhar sua evolução diária.'
      : 'Registre questões para acompanhar sua evolução semanal.';
  }

  alternarDistribuicaoDisciplina(modo: 'tempo' | 'questoes'): void {
    this.modoDistribuicaoDisciplina = modo;
    this.atualizarTreemapDisciplinas();
  }

  formatarValorDistribuicao(valor: number): string {
    return this.modoDistribuicaoDisciplina === 'tempo'
      ? this.formatarTempo(valor)
      : `${valor} ${valor === 1 ? 'questão' : 'questões'}`;
  }

  selecionarSemana(semana: ResumoSemanaDesempenho): void {
    this.semanaSelecionada = this.semanaSelecionada === semana ? null : semana;
  }

  posicaoTooltipSemana(semana: ResumoSemanaDesempenho): { x: number; y: number } {
    return {
      x: Math.max(48, Math.min(730, semana.x - 56)),
      y: semana.y > 105 ? semana.y - 58 : semana.y + 18
    };
  }

  prefixoPontoDesempenho(): string {
    return this.graficoDesempenhoDiario ? 'Dia' : 'Semana de';
  }

  formatarTempo(minutos: number): string {
    const horas = Math.floor(minutos / 60);
    const minutosRestantes = minutos % 60;

    if (!horas) return `${minutosRestantes}min`;
    if (!minutosRestantes) return `${horas}h`;
    return `${horas}h ${String(minutosRestantes).padStart(2, '0')}min`;
  }

  formatarIndice(indice: number): string {
    return String(indice + 1).padStart(2, '0');
  }

  tempoParaMinutos(tempo?: string): number {
    if (!tempo) return 0;
    const [horas = '0', minutos = '0', segundos = '0'] = tempo.split(':');
    return Number(horas) * 60 + Number(minutos) + (Number(segundos) >= 30 ? 1 : 0);
  }

  private carregarDados(): void {
    this.registroService.listarRecentes(this.limiteCarregamentoInicial).subscribe({
      next: registros => {
        this.todosRegistros = this.ordenarRegistros(registros);
        this.historicoCompletoCarregado = registros.length < this.limiteCarregamentoInicial;
        this.aplicarFiltroPeriodo();
        this.atualizarCalendario();
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: erro => {
        console.error('Erro ao carregar acompanhamento:', erro);
        this.mensagemErro = 'Não foi possível carregar os dados de acompanhamento.';
        this.carregando = false;
        this.cdr.detectChanges();
      }
    });
  }

  private calcularResumos(): void {
    this.totalMinutos = this.registros.reduce(
      (total, registro) => total + this.tempoParaMinutos(registro.tempoEstudado),
      0
    );
    this.totalQuestoes = this.registros.reduce((total, registro) => total + (registro.questoesFeitas || 0), 0);
    this.totalAcertos = this.registros.reduce((total, registro) => total + (registro.questoesAcertadas || 0), 0);
    this.percentualAcertos = this.totalQuestoes
      ? Math.round((this.totalAcertos / this.totalQuestoes) * 100)
      : 0;

    this.materias = this.criarResumoMaterias();
    this.totalMaterias = this.materias.length;
    this.atualizarTreemapDisciplinas();
    this.atualizarRankingsMaterias();
    this.atualizarRankingAssuntos();
    this.semanaSelecionada = null;
    this.semanasDesempenho = this.criarResumoSemanasDesempenho();
    this.dias = this.criarResumoDias();
    this.tipos = this.criarResumoTipos();
  }

  private criarResumoMaterias(): ResumoMateria[] {
    const mapa = new Map<string, Omit<ResumoMateria, 'percentualAcertos' | 'percentualTempo' | 'percentualTotal' | 'cor'>>();

    this.registros.forEach(registro => {
      const nome = registro.materia?.nome || 'Sem matéria';
      const resumo = mapa.get(nome) ?? { nome, minutos: 0, questoes: 0, acertos: 0 };
      resumo.minutos += this.tempoParaMinutos(registro.tempoEstudado);
      resumo.questoes += registro.questoesFeitas || 0;
      resumo.acertos += registro.questoesAcertadas || 0;
      mapa.set(nome, resumo);
    });

    const maiorTempo = Math.max(...Array.from(mapa.values()).map(item => item.minutos), 0);
    return Array.from(mapa.values())
      .map(item => ({
        ...item,
        percentualAcertos: item.questoes ? Math.round((item.acertos / item.questoes) * 100) : 0,
        percentualTempo: maiorTempo ? Math.round((item.minutos / maiorTempo) * 100) : 0,
        percentualTotal: this.totalMinutos ? Math.round((item.minutos / this.totalMinutos) * 1000) / 10 : 0,
        cor: this.corDaMateria(item.nome)
      }))
      .sort((a, b) => b.minutos - a.minutos);
  }

  private atualizarRankingsMaterias(): void {
    const ranking = this.materias
      .filter(materia => materia.questoes > 0)
      .sort((a, b) => b.percentualAcertos - a.percentualAcertos || b.questoes - a.questoes);
    const quantidade = Math.min(5, Math.ceil(ranking.length / 2));

    this.melhoresMaterias = ranking.slice(0, quantidade);
    this.materiasParaMelhorar = ranking.length > 1
      ? ranking.slice(quantidade).reverse().slice(0, 5)
      : [];
  }

  private atualizarRankingAssuntos(): void {
    const assuntos = new Map<number, ResumoAssunto>();
    this.registros.forEach(registro => {
      if (!registro.assunto || !registro.questoesFeitas) return;
      const assunto = registro.assunto;
      const resumo = assuntos.get(assunto.id) ?? {
        nome: assunto.nome,
        materia: registro.materia?.nome || assunto.materia?.nome || 'Sem matéria',
        questoes: 0,
        acertos: 0,
        percentualAcertos: 0
      };
      resumo.questoes += registro.questoesFeitas;
      resumo.acertos += registro.questoesAcertadas || 0;
      assuntos.set(assunto.id, resumo);
    });
    const ranking = Array.from(assuntos.values())
      .map(assunto => ({ ...assunto, percentualAcertos: Math.round(assunto.acertos / assunto.questoes * 100) }))
      .sort((a, b) => a.acertos / a.questoes - b.acertos / b.questoes || b.questoes - a.questoes || a.nome.localeCompare(b.nome));
    this.assuntosParaMelhorar = ranking.slice(0, 5);
    this.melhoresAssuntos = [...ranking]
      .sort((a, b) => b.acertos / b.questoes - a.acertos / a.questoes || b.questoes - a.questoes || a.nome.localeCompare(b.nome))
      .slice(0, 5);
  }

  private atualizarTreemapDisciplinas(): void {
    const itens = this.materias
      .map(materia => ({
        nome: materia.nome,
        valor: this.modoDistribuicaoDisciplina === 'tempo' ? materia.minutos : materia.questoes
      }))
      .filter(item => item.valor > 0)
      .sort((a, b) => b.valor - a.valor);
    const limiteItens = 16;

    if (itens.length > limiteItens) {
      const principais = itens.slice(0, limiteItens - 1);
      const outras = itens.slice(limiteItens - 1).reduce((total, item) => total + item.valor, 0);
      principais.push({ nome: 'Outras disciplinas', valor: outras });
      itens.splice(0, itens.length, ...principais.sort((a, b) => b.valor - a.valor));
    }

    const total = itens.reduce((soma, item) => soma + item.valor, 0);
    if (!total) {
      this.distribuicaoDisciplinas = [];
      return;
    }

    const larguraTotal = 1000;
    const alturaTotal = 560;
    const maiorValor = Math.max(...itens.map(item => item.valor));
    let retangulo: RetanguloTreemap = { x: 0, y: 0, largura: larguraTotal, altura: alturaTotal };
    let pendentes = itens.map(item => ({
      ...item,
      area: (item.valor / total) * larguraTotal * alturaTotal,
      intensidade: 24 + Math.round((item.valor / maiorValor) * 36)
    }));
    const posicionados: Array<typeof pendentes[number] & { x: number; y: number; largura: number; altura: number }> = [];

    while (pendentes.length && retangulo.largura > 0 && retangulo.altura > 0) {
      const menorLado = Math.min(retangulo.largura, retangulo.altura);
      const faixa: typeof pendentes = [pendentes[0]];
      let indiceFaixa = 1;
      while (indiceFaixa < pendentes.length) {
        const proximaFaixa = [...faixa, pendentes[indiceFaixa]];
        if (this.piorProporcaoTreemap(proximaFaixa, menorLado) > this.piorProporcaoTreemap(faixa, menorLado)) break;
        faixa.push(pendentes[indiceFaixa]);
        indiceFaixa++;
      }

      const areaFaixa = faixa.reduce((soma, item) => soma + item.area, 0);
      if (retangulo.largura >= retangulo.altura) {
        const larguraFaixa = areaFaixa / retangulo.altura;
        let y = retangulo.y;
        faixa.forEach(item => {
          const altura = larguraFaixa ? item.area / larguraFaixa : 0;
          posicionados.push({ ...item, x: retangulo.x, y, largura: larguraFaixa, altura });
          y += altura;
        });
        retangulo = { ...retangulo, x: retangulo.x + larguraFaixa, largura: retangulo.largura - larguraFaixa };
      } else {
        const alturaFaixa = areaFaixa / retangulo.largura;
        let x = retangulo.x;
        faixa.forEach(item => {
          const largura = alturaFaixa ? item.area / alturaFaixa : 0;
          posicionados.push({ ...item, x, y: retangulo.y, largura, altura: alturaFaixa });
          x += largura;
        });
        retangulo = { ...retangulo, y: retangulo.y + alturaFaixa, altura: retangulo.altura - alturaFaixa };
      }
      pendentes = pendentes.slice(faixa.length);
    }

    this.distribuicaoDisciplinas = posicionados.map(item => {
      const x = item.x + 4;
      const y = item.y + 4;
      const largura = Math.max(0, item.largura - 8);
      const altura = Math.max(0, item.altura - 8);
      const mostrarRotulo = largura >= 82 && altura >= 54;
      return {
        nome: item.nome,
        rotulo: item.nome.length > 15 ? `${item.nome.slice(0, 13)}…` : item.nome,
        valor: item.valor,
        percentual: Math.round((item.valor / total) * 1000) / 10,
        x,
        y,
        largura,
        altura,
        intensidade: item.intensidade,
        mostrarRotulo,
        tamanhoFonte: Math.max(11, Math.min(18, largura / Math.max(6, item.nome.length)))
      };
    });
  }

  private piorProporcaoTreemap(itens: Array<{ area: number }>, lado: number): number {
    if (!itens.length) return Number.POSITIVE_INFINITY;
    const soma = itens.reduce((total, item) => total + item.area, 0);
    const menor = Math.min(...itens.map(item => item.area));
    const maior = Math.max(...itens.map(item => item.area));
    const ladoQuadrado = lado * lado;
    return Math.max(
      (ladoQuadrado * maior) / (soma * soma),
      (soma * soma) / (ladoQuadrado * menor)
    );
  }

  private criarResumoSemanasDesempenho(): ResumoSemanaDesempenho[] {
    if (this.graficoDesempenhoDiario) return this.criarResumoDiasDesempenho();

    const hoje = new Date();
    const fimReferencia = this.fimPeriodo ?? this.dataReferencia;
    const referencia = fimReferencia > hoje ? hoje : fimReferencia;
    const segundaAtual = this.inicioDaSemana(referencia);
    const primeiraSemana = this.adicionarDias(segundaAtual, -7 * 11);
    const acumulados = new Map<string, { questoes: number; acertos: number }>();

    this.todosRegistros.forEach(registro => {
      const data = this.dataDeCampo(registro.dataEstudo?.substring(0, 10) ?? '');
      if (!data) return;
      const segunda = this.inicioDaSemana(data);
      if (segunda < primeiraSemana || segunda > segundaAtual) return;

      const chave = this.dataLocal(segunda);
      const acumulado = acumulados.get(chave) ?? { questoes: 0, acertos: 0 };
      acumulado.questoes += registro.questoesFeitas || 0;
      acumulado.acertos += registro.questoesAcertadas || 0;
      acumulados.set(chave, acumulado);
    });

    return Array.from({ length: 12 }, (_, indice) => {
      const inicio = this.adicionarDias(primeiraSemana, indice * 7);
      const chave = this.dataLocal(inicio);
      const acumulado = acumulados.get(chave) ?? { questoes: 0, acertos: 0 };
      const percentual = acumulado.questoes
        ? Math.round((acumulado.acertos / acumulado.questoes) * 100)
        : null;
      const anterior = indice ? acumulados.get(this.dataLocal(this.adicionarDias(inicio, -7))) : undefined;
      const percentualAnterior = anterior?.questoes
        ? Math.round((anterior.acertos / anterior.questoes) * 100)
        : null;

      return {
        inicio,
        rotulo: inicio.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        questoes: acumulado.questoes,
        percentual,
        x: 58 + indice * 66,
        y: percentual === null ? 244 : 244 - percentual * 1.9,
        linhaAnterior: percentual !== null && percentualAnterior !== null,
        yAnterior: percentualAnterior === null ? 244 : 244 - percentualAnterior * 1.9
      };
    });
  }

  private criarResumoDiasDesempenho(): ResumoSemanaDesempenho[] {
    const agora = new Date();
    const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    const primeiroDia = this.adicionarDias(hoje, -11);
    const acumulados = new Map<string, { questoes: number; acertos: number }>();

    this.todosRegistros.forEach(registro => {
      const data = this.dataDeCampo(registro.dataEstudo?.substring(0, 10) ?? '');
      if (!data || data < primeiroDia || data > hoje) return;

      const chave = this.dataLocal(data);
      const acumulado = acumulados.get(chave) ?? { questoes: 0, acertos: 0 };
      acumulado.questoes += registro.questoesFeitas || 0;
      acumulado.acertos += registro.questoesAcertadas || 0;
      acumulados.set(chave, acumulado);
    });

    return Array.from({ length: 12 }, (_, indice) => {
      const inicio = this.adicionarDias(primeiroDia, indice);
      const acumulado = acumulados.get(this.dataLocal(inicio)) ?? { questoes: 0, acertos: 0 };
      const percentual = acumulado.questoes
        ? Math.round((acumulado.acertos / acumulado.questoes) * 100)
        : null;
      const anterior = indice ? acumulados.get(this.dataLocal(this.adicionarDias(inicio, -1))) : undefined;
      const percentualAnterior = anterior?.questoes
        ? Math.round((anterior.acertos / anterior.questoes) * 100)
        : null;

      return {
        inicio,
        rotulo: inicio.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        questoes: acumulado.questoes,
        percentual,
        x: 58 + indice * 66,
        y: percentual === null ? 244 : 244 - percentual * 1.9,
        linhaAnterior: percentual !== null && percentualAnterior !== null,
        yAnterior: percentualAnterior === null ? 244 : 244 - percentualAnterior * 1.9
      };
    });
  }

  private inicioDaSemana(data: Date): Date {
    const deslocamentoAteSegunda = data.getDay() === 0 ? -6 : 1 - data.getDay();
    return this.adicionarDias(data, deslocamentoAteSegunda);
  }

  private criarResumoDias(): ResumoDia[] {
    const minutosPorDia = new Map<string, number>();
    const minutosPorMateriaEDia = new Map<string, Map<string, number>>();
    this.registros.forEach(registro => {
      const data = registro.dataEstudo?.substring(0, 10);
      if (!data) return;
      const minutos = this.tempoParaMinutos(registro.tempoEstudado);
      const materia = registro.materia?.nome || 'Sem matéria';
      minutosPorDia.set(data, (minutosPorDia.get(data) ?? 0) + minutos);
      const materiasDoDia = minutosPorMateriaEDia.get(data) ?? new Map<string, number>();
      materiasDoDia.set(materia, (materiasDoDia.get(materia) ?? 0) + minutos);
      minutosPorMateriaEDia.set(data, materiasDoDia);
    });

    const inicio = this.inicioPeriodo ?? this.dataDoPrimeiroRegistro() ?? new Date();
    const fim = this.fimPeriodo ?? this.dataDoUltimoRegistro() ?? inicio;
    const quantidadeDias = this.diferencaEmDias(inicio, fim) + 1;
    const agruparPorMes = quantidadeDias > 62;
    const datas = agruparPorMes ? this.criarMeses(inicio, fim) : this.criarDias(inicio, fim);

    const dias = datas.map(data => {
      const dataChave = this.dataLocal(data);
      let minutos = 0;
      const materiasDoPeriodo = new Map<string, number>();
      if (agruparPorMes) {
        const prefixo = dataChave.substring(0, 7);
        minutos = Array.from(minutosPorDia.entries())
          .filter(([chave]) => chave.startsWith(prefixo))
          .reduce((total, [, valor]) => total + valor, 0);
        Array.from(minutosPorMateriaEDia.entries())
          .filter(([chave]) => chave.startsWith(prefixo))
          .forEach(([, materias]) => materias.forEach((valor, nome) => {
            materiasDoPeriodo.set(nome, (materiasDoPeriodo.get(nome) ?? 0) + valor);
          }));
      } else {
        minutos = minutosPorDia.get(dataChave) ?? 0;
        minutosPorMateriaEDia.get(dataChave)?.forEach((valor, nome) => materiasDoPeriodo.set(nome, valor));
      }

      return {
        data: dataChave,
        rotulo: agruparPorMes
          ? data.toLocaleDateString('pt-BR', { month: 'short', year: quantidadeDias > 370 ? '2-digit' : undefined })
          : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        minutos,
        percentual: 0,
        segmentos: Array.from(materiasDoPeriodo.entries())
          .map(([nome, tempo]) => ({ nome, minutos: tempo, altura: 0, cor: this.corDaMateria(nome) }))
          .sort((a, b) => b.minutos - a.minutos)
      };
    });
    const maiorTempo = Math.max(...dias.map(dia => dia.minutos), 0);

    return dias.map(dia => ({
      ...dia,
      percentual: maiorTempo ? Math.round((dia.minutos / maiorTempo) * 100) : 0,
      segmentos: dia.segmentos.map(segmento => ({
        ...segmento,
        altura: maiorTempo ? (segmento.minutos / maiorTempo) * 100 : 0
      }))
    }));
  }

  private criarResumoTipos(): ResumoTipo[] {
    const mapa = new Map<string, Omit<ResumoTipo, 'percentual'>>();
    this.registros.forEach(registro => {
      const nome = registro.tipoRegistro?.nome || 'Não informado';
      const resumo = mapa.get(nome) ?? { nome, quantidade: 0, minutos: 0 };
      resumo.quantidade += 1;
      resumo.minutos += this.tempoParaMinutos(registro.tempoEstudado);
      mapa.set(nome, resumo);
    });

    return Array.from(mapa.values())
      .map(item => ({
        ...item,
        percentual: this.totalMinutos ? Math.round((item.minutos / this.totalMinutos) * 100) : 0
      }))
      .sort((a, b) => b.minutos - a.minutos);
  }

  private definirPeriodo(periodo: Exclude<TipoPeriodo, 'personalizado'>): void {
    const ano = this.dataReferencia.getFullYear();
    const mes = this.dataReferencia.getMonth();

    if (periodo === 'hoje') {
      this.inicioPeriodo = new Date(ano, mes, this.dataReferencia.getDate());
      this.fimPeriodo = new Date(ano, mes, this.dataReferencia.getDate());
    } else if (periodo === 'semana') {
      const diaDaSemana = this.dataReferencia.getDay();
      const deslocamentoAteSegunda = diaDaSemana === 0 ? -6 : 1 - diaDaSemana;
      this.inicioPeriodo = this.adicionarDias(this.dataReferencia, deslocamentoAteSegunda);
      this.fimPeriodo = this.adicionarDias(this.inicioPeriodo, 6);
    } else if (periodo === 'mes') {
      this.inicioPeriodo = new Date(ano, mes, 1);
      this.fimPeriodo = new Date(ano, mes + 1, 0);
    } else if (periodo === 'ano') {
      this.inicioPeriodo = new Date(ano, 0, 1);
      this.fimPeriodo = new Date(ano, 11, 31);
    } else {
      this.inicioPeriodo = null;
      this.fimPeriodo = null;
    }
  }

  private aplicarFiltroPeriodo(): void {
    this.registros = this.todosRegistros.filter(registro => {
      const data = registro.dataEstudo?.substring(0, 10);
      if (!data || this.periodoAtivo === 'total') return this.periodoAtivo === 'total';
      const inicio = this.inicioPeriodo ? this.dataLocal(this.inicioPeriodo) : '';
      const fim = this.fimPeriodo ? this.dataLocal(this.fimPeriodo) : '';
      return data >= inicio && data <= fim;
    });
    this.calcularResumos();
  }

  private garantirDadosDoPeriodo(): void {
    if (!this.precisaCarregarHistoricoCompleto()) {
      this.aplicarFiltroPeriodo();
      return;
    }

    this.carregarHistoricoCompleto();
  }

  private garantirDadosDoCalendario(): void {
    if (this.historicoCompletoCarregado || !this.todosRegistros.length) {
      this.atualizarCalendario();
      return;
    }

    const registroMaisAntigo = this.todosRegistros.at(-1)?.dataEstudo?.substring(0, 10);
    const inicioMes = this.dataLocal(new Date(
      this.mesCalendarioReferencia.getFullYear(),
      this.mesCalendarioReferencia.getMonth(),
      1
    ));
    if (registroMaisAntigo && inicioMes < registroMaisAntigo) {
      this.carregarHistoricoCompleto();
      return;
    }

    this.atualizarCalendario();
  }

  private atualizarCalendario(): void {
    const ano = this.mesCalendarioReferencia.getFullYear();
    const mes = this.mesCalendarioReferencia.getMonth();
    const primeiroDia = new Date(ano, mes, 1);
    const ultimoDia = new Date(ano, mes + 1, 0);
    const inicioGrade = this.adicionarDias(primeiroDia, -primeiroDia.getDay());
    const fimGrade = this.adicionarDias(ultimoDia, 6 - ultimoDia.getDay());
    const hoje = this.dataLocal(new Date());
    const resumos = new Map<string, {
      quantidade: number;
      minutos: number;
      questoes: number;
      acertos: number;
      registros: Registro[];
    }>();

    this.todosRegistros.forEach(registro => {
      const data = registro.dataEstudo?.substring(0, 10);
      if (!data) return;
      const resumo = resumos.get(data) ?? { quantidade: 0, minutos: 0, questoes: 0, acertos: 0, registros: [] };
      resumo.quantidade += 1;
      resumo.minutos += this.tempoParaMinutos(registro.tempoEstudado);
      resumo.questoes += registro.questoesFeitas || 0;
      resumo.acertos += registro.questoesAcertadas || 0;
      resumo.registros.push(registro);
      resumos.set(data, resumo);
    });

    this.diasCalendario = this.criarDias(inicioGrade, fimGrade).map(data => {
      const dataChave = this.dataLocal(data);
      const mesAtual = data.getMonth() === mes;
      const resumo = mesAtual ? resumos.get(dataChave) : undefined;
      return {
        data: dataChave,
        dia: data.getDate(),
        mesAtual,
        hoje: dataChave === hoje,
        quantidade: resumo?.quantidade ?? 0,
        minutos: resumo?.minutos ?? 0,
        questoes: resumo?.questoes ?? 0,
        acertos: resumo?.acertos ?? 0,
        registros: [...(resumo?.registros ?? [])].sort(
          (a, b) => (a.horarioInicio ?? '').localeCompare(b.horarioInicio ?? '')
        )
      };
    });
  }

  private precisaCarregarHistoricoCompleto(): boolean {
    if (this.historicoCompletoCarregado || this.carregandoHistoricoCompleto) return false;
    if (this.periodoAtivo === 'total' || this.periodoAtivo === 'ano') return true;
    if (!this.inicioPeriodo || !this.todosRegistros.length) return false;

    const registroMaisAntigo = this.todosRegistros.at(-1)?.dataEstudo?.substring(0, 10);
    return !!registroMaisAntigo && this.dataLocal(this.inicioPeriodo) < registroMaisAntigo;
  }

  private carregarHistoricoCompleto(): void {
    if (this.carregandoHistoricoCompleto) return;

    this.carregandoHistoricoCompleto = true;
    this.carregando = true;
    this.registroService.listarTodos().subscribe({
      next: registros => {
        this.todosRegistros = this.ordenarRegistros(registros);
        this.historicoCompletoCarregado = true;
        this.carregandoHistoricoCompleto = false;
        this.aplicarFiltroPeriodo();
        this.atualizarCalendario();
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: erro => {
        console.error('Erro ao carregar histórico completo:', erro);
        this.mensagemErro = 'Não foi possível carregar o histórico completo.';
        this.carregandoHistoricoCompleto = false;
        this.carregando = false;
        this.cdr.detectChanges();
      }
    });
  }

  private ordenarRegistros(registros: Registro[]): Registro[] {
    return [...registros].sort((a, b) => {
      const dataA = `${a.dataEstudo ?? ''}T${a.horarioInicio ?? '00:00:00'}`;
      const dataB = `${b.dataEstudo ?? ''}T${b.horarioInicio ?? '00:00:00'}`;
      return dataB.localeCompare(dataA);
    });
  }

  private criarDias(inicio: Date, fim: Date): Date[] {
    const dias: Date[] = [];
    for (let data = new Date(inicio); data <= fim; data = this.adicionarDias(data, 1)) {
      dias.push(data);
    }
    return dias;
  }

  private criarMeses(inicio: Date, fim: Date): Date[] {
    const meses: Date[] = [];
    let data = new Date(inicio.getFullYear(), inicio.getMonth(), 1);
    const limite = new Date(fim.getFullYear(), fim.getMonth(), 1);
    while (data <= limite) {
      meses.push(data);
      data = new Date(data.getFullYear(), data.getMonth() + 1, 1);
    }
    return meses;
  }

  private dataDoPrimeiroRegistro(): Date | null {
    const data = this.todosRegistros.at(-1)?.dataEstudo;
    return data ? this.dataDeCampo(data.substring(0, 10)) : null;
  }

  private dataDoUltimoRegistro(): Date | null {
    const data = this.todosRegistros[0]?.dataEstudo;
    return data ? this.dataDeCampo(data.substring(0, 10)) : null;
  }

  private adicionarDias(data: Date, quantidade: number): Date {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate() + quantidade);
  }

  private diferencaEmDias(inicio: Date, fim: Date): number {
    const inicioUtc = Date.UTC(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
    const fimUtc = Date.UTC(fim.getFullYear(), fim.getMonth(), fim.getDate());
    return Math.round((fimUtc - inicioUtc) / 86_400_000);
  }

  private dataDeCampo(valor: string): Date | null {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return ano && mes && dia ? new Date(ano, mes - 1, dia) : null;
  }

  private dataCurta(data: Date): string {
    return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  private corDaMateria(nome: string): string {
    let hash = 0;
    for (const caractere of nome) hash = (hash * 31 + caractere.charCodeAt(0)) | 0;
    return this.coresMaterias[Math.abs(hash) % this.coresMaterias.length];
  }

  private dataLocal(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
}
