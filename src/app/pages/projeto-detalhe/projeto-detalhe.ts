import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';
import { Categoria, CategoriaService } from '../../services/categoria.service';
import { Material, MaterialService } from '../../services/material.service';
import { Materia, MateriaService } from '../../services/materia.service';
import { PerfilService } from '../../services/perfil.service';
import { Planejamento, PlanejamentoService } from '../../services/planejamento.service';
import { EtapaStatus, Projeto, ProjetoEtapa, ProjetoRequest, ProjetoService, ProjetoTarefa } from '../../services/projeto.service';

type AbaProjeto = 'visao-geral' | 'etapas' | 'conexoes' | 'registros';
type ModalProjeto = 'projeto' | 'etapa' | 'tarefa' | 'hora' | 'observacao' | 'link' | null;

@Component({
  selector: 'app-projeto-detalhe', standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './projeto-detalhe.html', styleUrl: './projeto-detalhe.css',
})
export class ProjetoDetalheComponent implements OnInit {
  private readonly service = inject(ProjetoService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly materiaService = inject(MateriaService);
  private readonly materialService = inject(MaterialService);
  private readonly planejamentoService = inject(PlanejamentoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly message = inject(NzMessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly perfil = inject(PerfilService);

  projeto?: Projeto;
  categorias: Categoria[] = [];
  materias: Materia[] = [];
  materiais: Material[] = [];
  planejamentos: Planejamento[] = [];
  carregando = true;
  salvando = false;
  carregandoConexoes = false;
  abaAtiva: AbaProjeto = 'visao-geral';
  modalAtivo: ModalProjeto = null;
  etapasExpandidas = new Set<number>();
  etapaArrastada?: number;

  form: ProjetoRequest = this.novoProjeto();
  etapaForm = this.novaEtapa();
  tarefaForm = this.novaTarefa();
  etapaDaTarefaId?: number;
  horaForm = { data: this.hoje(), horas: 1, descricao: '' };
  observacaoForm = '';
  linkForm = { titulo: '', url: '' };
  buscaPlanejamento = '';
  buscaMaterial = '';
  planejamentoSelecionadoId: number | null = null;
  materialSelecionadoId: number | null = null;

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(parametros => {
      const aba = parametros.get('aba');
      this.abaAtiva = this.abaValida(aba) ? aba : 'visao-geral';
      if (this.abaAtiva === 'conexoes' && this.projeto) this.carregarConexoes();
    });
    this.categoriaService.listarTodas().subscribe({
      next: categorias => {
        this.categorias = categorias;
        if (!this.projeto && this.form.categoriaId) this.carregarMateriasDaCategoria(false);
        this.cdr.markForCheck();
      },
      error: () => this.message.error('Não foi possível carregar as categorias.'),
    });
    const parametro = this.route.snapshot.paramMap.get('id');
    const id = parametro && parametro !== 'novo' ? Number(parametro) : null;
    if (id) this.carregar(id);
    else { this.form.categoriaId = this.perfil.categoriaId; this.carregando = false; }
  }

  carregar(id: number): void {
    this.service.buscar(id).pipe(finalize(() => { this.carregando = false; this.cdr.markForCheck(); })).subscribe({
      next: projeto => {
        this.atualizarProjeto(projeto);
        this.materias = projeto.materias;
        this.materiais = projeto.materiais;
        this.planejamentos = projeto.planejamentos;
        this.preencherForm(projeto);
        if (projeto.etapas[0]) this.etapasExpandidas.add(projeto.etapas[0].id);
        if (this.abaAtiva === 'conexoes') this.carregarConexoes();
      },
      error: () => { this.message.error('Projeto não encontrado.'); this.router.navigate(['/projetos']); },
    });
  }

  selecionarAba(aba: AbaProjeto): void {
    this.abaAtiva = aba;
    this.router.navigate([], { relativeTo: this.route, queryParams: aba === 'visao-geral' ? {} : { aba }, replaceUrl: true });
    if (aba === 'conexoes') this.carregarConexoes();
  }

  abrirEdicaoProjeto(): void {
    if (!this.projeto) return;
    this.preencherForm(this.projeto);
    this.carregarMateriasDaCategoria(false);
    this.modalAtivo = 'projeto';
  }

  salvarProjeto(): void {
    if (!this.form.nome.trim()) { this.message.warning('Informe o nome do projeto.'); return; }
    if (this.form.categoriaId == null) { this.message.warning('Escolha a categoria do projeto.'); return; }
    if (this.form.dataInicio && this.form.dataFim && this.form.dataFim < this.form.dataInicio) {
      this.message.warning('A previsão de conclusão deve ser posterior à data inicial.'); return;
    }
    const criando = !this.projeto;
    this.salvando = true;
    const requisicao = criando ? this.service.criar(this.dadosProjeto()) : this.service.atualizar(this.projeto!.id, this.dadosProjeto());
    requisicao.pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); })).subscribe({
      next: projeto => {
        this.atualizarProjeto(projeto); this.preencherForm(projeto); this.fecharModal();
        this.message.success(criando ? 'Projeto criado.' : 'Projeto atualizado.');
        if (criando) this.router.navigate(['/projetos', projeto.id], { replaceUrl: true });
      },
      error: () => this.message.error('Não foi possível salvar o projeto.'),
    });
  }

  categoriaAlterada(): void {
    this.form.materiaIds = [];
    this.form.planejamentoIds = [];
    this.carregarMateriasDaCategoria(true);
  }

  abrirEtapa(etapa?: ProjetoEtapa): void {
    this.etapaForm = etapa ? {
      id: etapa.id, nome: etapa.nome, descricao: etapa.descricao || '', dataFim: etapa.dataFim || '',
      status: etapa.status, estimativaHoras: etapa.estimativaMinutos ? etapa.estimativaMinutos / 60 : null,
    } : this.novaEtapa();
    this.modalAtivo = 'etapa';
  }

  salvarEtapa(): void {
    if (!this.projeto || !this.etapaForm.nome.trim()) { this.message.warning('Informe o nome da etapa.'); return; }
    const dados: Partial<ProjetoEtapa> = {
      nome: this.etapaForm.nome.trim(), descricao: this.etapaForm.descricao.trim() || null,
      dataFim: this.etapaForm.dataFim || null, status: this.etapaForm.status,
      estimativaMinutos: this.etapaForm.estimativaHoras ? Math.round(this.etapaForm.estimativaHoras * 60) : null,
    };
    this.salvando = true;
    const requisicao = this.etapaForm.id
      ? this.service.atualizarEtapa(this.projeto.id, this.etapaForm.id, dados)
      : this.service.adicionarEtapa(this.projeto.id, dados);
    requisicao.pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); })).subscribe({
      next: projeto => {
        this.atualizarProjeto(projeto);
        const criada = projeto.etapas.find(item => item.nome === dados.nome);
        if (criada) this.etapasExpandidas.add(criada.id);
        this.fecharModal(); this.message.success('Etapa salva.');
      },
      error: () => this.message.error('Não foi possível salvar a etapa.'),
    });
  }

  excluirEtapa(etapa: ProjetoEtapa): void {
    if (!this.projeto || !confirm(`Excluir a etapa "${etapa.nome}" e suas tarefas?`)) return;
    this.service.excluirEtapa(this.projeto.id, etapa.id).subscribe({
      next: projeto => { this.atualizarProjeto(projeto); this.message.success('Etapa excluída.'); },
      error: () => this.message.error('Não foi possível excluir a etapa.'),
    });
  }

  alternarEtapa(etapa: ProjetoEtapa): void {
    if (!this.projeto) return;
    this.service.atualizarEtapa(this.projeto.id, etapa.id, {
      nome: etapa.nome, descricao: etapa.descricao, dataFim: etapa.dataFim,
      estimativaMinutos: etapa.estimativaMinutos,
      status: etapa.status === 'CONCLUIDA' ? 'NAO_INICIADA' : 'CONCLUIDA',
    }).subscribe({ next: projeto => this.atualizarProjeto(projeto), error: () => this.message.error('Não foi possível atualizar a etapa.') });
  }

  alternarExpansao(etapaId: number): void {
    if (this.etapasExpandidas.has(etapaId)) this.etapasExpandidas.delete(etapaId);
    else this.etapasExpandidas.add(etapaId);
  }
  etapaExpandida(etapaId: number): boolean { return this.etapasExpandidas.has(etapaId); }

  abrirTarefa(etapa: ProjetoEtapa, tarefa?: ProjetoTarefa): void {
    this.etapaDaTarefaId = etapa.id;
    this.tarefaForm = tarefa ? {
      id: tarefa.id, nome: tarefa.nome, descricao: tarefa.descricao || '', dataFim: tarefa.dataFim || '', status: tarefa.status,
    } : this.novaTarefa();
    this.modalAtivo = 'tarefa';
  }

  salvarTarefa(): void {
    if (!this.projeto || !this.etapaDaTarefaId || !this.tarefaForm.nome.trim()) {
      this.message.warning('Informe o nome da tarefa.'); return;
    }
    const dados: Partial<ProjetoTarefa> = {
      nome: this.tarefaForm.nome.trim(), descricao: this.tarefaForm.descricao.trim() || null,
      dataFim: this.tarefaForm.dataFim || null, status: this.tarefaForm.status,
    };
    this.salvando = true;
    const requisicao = this.tarefaForm.id
      ? this.service.atualizarTarefa(this.projeto.id, this.etapaDaTarefaId, this.tarefaForm.id, dados)
      : this.service.adicionarTarefa(this.projeto.id, this.etapaDaTarefaId, dados);
    requisicao.pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); })).subscribe({
      next: projeto => { this.atualizarProjeto(projeto); this.fecharModal(); this.message.success('Tarefa salva.'); },
      error: () => this.message.error('Não foi possível salvar a tarefa.'),
    });
  }

  alternarTarefa(etapa: ProjetoEtapa, tarefa: ProjetoTarefa): void {
    if (!this.projeto) return;
    this.service.atualizarTarefa(this.projeto.id, etapa.id, tarefa.id, {
      nome: tarefa.nome, descricao: tarefa.descricao, dataFim: tarefa.dataFim,
      status: tarefa.status === 'CONCLUIDA' ? 'NAO_INICIADA' : 'CONCLUIDA',
    }).subscribe({ next: projeto => this.atualizarProjeto(projeto), error: () => this.message.error('Não foi possível atualizar a tarefa.') });
  }

  excluirTarefa(etapa: ProjetoEtapa, tarefa: ProjetoTarefa): void {
    if (!this.projeto || !confirm(`Excluir a tarefa "${tarefa.nome}"?`)) return;
    this.service.excluirTarefa(this.projeto.id, etapa.id, tarefa.id).subscribe({
      next: projeto => this.atualizarProjeto(projeto), error: () => this.message.error('Não foi possível excluir a tarefa.'),
    });
  }

  iniciarArraste(index: number): void { this.etapaArrastada = index; }
  soltarEtapa(indice: number): void {
    if (!this.projeto || this.etapaArrastada == null || this.etapaArrastada === indice) return;
    const etapas = [...this.projeto.etapas];
    const [movida] = etapas.splice(this.etapaArrastada, 1);
    etapas.splice(indice, 0, movida);
    this.etapaArrastada = undefined;
    this.service.reordenarEtapas(this.projeto.id, etapas.map(item => item.id)).subscribe({
      next: projeto => this.atualizarProjeto(projeto), error: () => this.message.error('Não foi possível reordenar as etapas.'),
    });
  }

  tarefasConcluidas(etapa: ProjetoEtapa): number { return etapa.tarefas.filter(item => item.status === 'CONCLUIDA').length; }
  progressoEtapa(etapa: ProjetoEtapa): number {
    return etapa.tarefas.length ? Math.round(this.tarefasConcluidas(etapa) * 100 / etapa.tarefas.length) : 0;
  }
  proximaTarefa(etapa: ProjetoEtapa): ProjetoTarefa | undefined { return etapa.tarefas.find(item => item.status !== 'CONCLUIDA'); }

  carregarConexoes(): void {
    if (!this.projeto || this.carregandoConexoes) return;
    this.carregandoConexoes = true;
    forkJoin({
      planejamentos: this.planejamentoService.listarPorCategoria(this.projeto.categoria.id),
      materiais: this.materialService.listar(),
    }).pipe(finalize(() => { this.carregandoConexoes = false; this.cdr.markForCheck(); })).subscribe({
      next: ({ planejamentos, materiais }) => {
        this.planejamentos = this.mesclarPorId(this.planejamentos, planejamentos);
        this.materiais = this.mesclarPorId(this.materiais, materiais);
      },
      error: () => this.message.error('Não foi possível carregar as opções de conexão.'),
    });
  }

  get planejamentosDisponiveis(): Planejamento[] {
    const vinculados = new Set(this.projeto?.planejamentos.map(item => item.id));
    const termo = this.buscaPlanejamento.trim().toLocaleLowerCase();
    return this.planejamentos.filter(item => !vinculados.has(item.id) && (!termo || item.nome.toLocaleLowerCase().includes(termo)));
  }
  get materiaisDisponiveis(): Material[] {
    const vinculados = new Set(this.projeto?.materiais.map(item => item.id));
    const termo = this.buscaMaterial.trim().toLocaleLowerCase();
    return this.materiais.filter(item => !vinculados.has(item.id) && (!termo || item.nome.toLocaleLowerCase().includes(termo)));
  }

  vincularPlanejamento(): void {
    if (!this.planejamentoSelecionadoId) return;
    this.atualizarVinculos({ planejamentoIds: [...this.form.planejamentoIds, this.planejamentoSelecionadoId] });
    this.planejamentoSelecionadoId = null;
  }
  removerPlanejamento(id: number): void { this.atualizarVinculos({ planejamentoIds: this.form.planejamentoIds.filter(item => item !== id) }); }
  vincularMaterial(): void {
    if (!this.materialSelecionadoId) return;
    this.atualizarVinculos({ materialIds: [...this.form.materialIds, this.materialSelecionadoId] });
    this.materialSelecionadoId = null;
  }
  removerMaterial(id: number): void { this.atualizarVinculos({ materialIds: this.form.materialIds.filter(item => item !== id) }); }

  abrirModal(modal: 'hora' | 'observacao' | 'link'): void {
    if (modal === 'hora') this.horaForm = { data: this.hoje(), horas: 1, descricao: '' };
    if (modal === 'observacao') this.observacaoForm = '';
    if (modal === 'link') this.linkForm = { titulo: '', url: '' };
    this.modalAtivo = modal;
  }

  adicionarHora(): void {
    if (!this.projeto || !this.horaForm.data || this.horaForm.horas <= 0) return;
    this.salvando = true;
    this.service.adicionarHora(this.projeto.id, {
      data: this.horaForm.data, minutos: Math.round(this.horaForm.horas * 60), descricao: this.horaForm.descricao.trim() || null,
    }).pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); })).subscribe({
      next: projeto => { this.atualizarProjeto(projeto); this.fecharModal(); },
      error: () => this.message.error('Não foi possível registrar as horas.'),
    });
  }
  excluirHora(id: number): void { if (this.projeto) this.service.excluirHora(this.projeto.id, id).subscribe(projeto => this.atualizarProjeto(projeto)); }

  adicionarObservacao(): void {
    if (!this.projeto || !this.observacaoForm.trim()) return;
    this.salvando = true;
    this.service.adicionarObservacao(this.projeto.id, this.observacaoForm.trim())
      .pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: projeto => { this.atualizarProjeto(projeto); this.fecharModal(); }, error: () => this.message.error('Não foi possível adicionar a observação.') });
  }
  excluirObservacao(id: number): void { if (this.projeto) this.service.excluirObservacao(this.projeto.id, id).subscribe(projeto => this.atualizarProjeto(projeto)); }

  adicionarLink(): void {
    if (!this.projeto || !this.linkForm.titulo.trim() || !/^https?:\/\//i.test(this.linkForm.url)) {
      this.message.warning('Informe um título e uma URL http(s) válida.'); return;
    }
    this.salvando = true;
    this.service.adicionarLink(this.projeto.id, { titulo: this.linkForm.titulo.trim(), url: this.linkForm.url.trim() })
      .pipe(finalize(() => { this.salvando = false; this.cdr.markForCheck(); }))
      .subscribe({ next: projeto => { this.atualizarProjeto(projeto); this.fecharModal(); }, error: () => this.message.error('Não foi possível adicionar o link.') });
  }
  excluirLink(id: number): void { if (this.projeto) this.service.excluirLink(this.projeto.id, id).subscribe(projeto => this.atualizarProjeto(projeto)); }

  fecharModal(): void {
    if (this.modalAtivo === 'projeto' && this.projeto) this.preencherForm(this.projeto);
    this.modalAtivo = null;
  }
  statusProjeto(status: Projeto['status']): string {
    return ({ NAO_INICIADO: 'Não iniciado', EM_ANDAMENTO: 'Em andamento', PAUSADO: 'Pausado', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado' })[status];
  }
  statusEtapa(status: EtapaStatus): string { return ({ NAO_INICIADA: 'Não iniciada', EM_ANDAMENTO: 'Em andamento', CONCLUIDA: 'Concluída' })[status]; }
  formatarMinutos(minutos: number): string {
    const horas = Math.floor(minutos / 60), restantes = minutos % 60;
    return horas ? `${horas}h${restantes ? ` ${restantes}min` : ''}` : `${restantes}min`;
  }

  private atualizarVinculos(alteracao: Partial<Pick<ProjetoRequest, 'planejamentoIds' | 'materialIds'>>): void {
    if (!this.projeto) return;
    const dados = { ...this.dadosProjeto(), ...alteracao };
    this.service.atualizar(this.projeto.id, dados).subscribe({
      next: projeto => { this.atualizarProjeto(projeto); this.preencherForm(projeto); this.message.success('Conexões atualizadas.'); },
      error: () => this.message.error('Não foi possível atualizar as conexões.'),
    });
  }

  private carregarMateriasDaCategoria(limpar: boolean): void {
    if (!this.form.categoriaId) return;
    if (limpar) this.materias = [];
    this.materiaService.listarPorCategoria(this.form.categoriaId).subscribe({
      next: materias => { this.materias = this.mesclarPorId(this.materias, materias); this.cdr.markForCheck(); },
      error: () => this.message.error('Não foi possível carregar as matérias.'),
    });
  }
  private dadosProjeto(): ProjetoRequest {
    return { ...this.form, nome: this.form.nome.trim(), objetivo: this.form.objetivo?.trim() || null, dataInicio: this.form.dataInicio || null, dataFim: this.form.dataFim || null };
  }
  private preencherForm(projeto: Projeto): void {
    this.form = {
      categoriaId: projeto.categoria.id, nome: projeto.nome, objetivo: projeto.objetivo || '',
      dataInicio: projeto.dataInicio || '', dataFim: projeto.dataFim || '', status: projeto.status,
      prioridade: projeto.prioridade, materiaIds: projeto.materias.map(item => item.id!),
      materialIds: projeto.materiais.map(item => item.id!), planejamentoIds: projeto.planejamentos.map(item => item.id!),
    };
  }
  private atualizarProjeto(projeto: Projeto): void {
    projeto.etapas = projeto.etapas.map(etapa => ({ ...etapa, tarefas: etapa.tarefas || [] }));
    this.projeto = projeto;
    this.cdr.markForCheck();
  }
  private mesclarPorId<T extends { id?: number }>(atuais: T[], novos: T[]): T[] {
    const itens = new Map<number, T>();
    [...atuais, ...novos].forEach(item => { if (item.id != null) itens.set(item.id, item); });
    return [...itens.values()];
  }
  private abaValida(aba: string | null): aba is AbaProjeto {
    return aba === 'visao-geral' || aba === 'etapas' || aba === 'conexoes' || aba === 'registros';
  }
  private novoProjeto(): ProjetoRequest {
    return { categoriaId: null, nome: '', objetivo: '', dataInicio: '', dataFim: '', status: 'NAO_INICIADO', prioridade: 'MEDIA', materiaIds: [], materialIds: [], planejamentoIds: [] };
  }
  private novaEtapa(): { id?: number; nome: string; descricao: string; dataFim: string; status: EtapaStatus; estimativaHoras: number | null } {
    return { nome: '', descricao: '', dataFim: '', status: 'NAO_INICIADA', estimativaHoras: null };
  }
  private novaTarefa(): { id?: number; nome: string; descricao: string; dataFim: string; status: EtapaStatus } {
    return { nome: '', descricao: '', dataFim: '', status: 'NAO_INICIADA' };
  }
  private hoje(): string {
    const data = new Date();
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
}
