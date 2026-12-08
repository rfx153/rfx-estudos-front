import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';
import { Categoria, CategoriaService } from '../../services/categoria.service';
import { Material, MaterialService } from '../../services/material.service';
import { Materia, MateriaService } from '../../services/materia.service';
import { PerfilService } from '../../services/perfil.service';
import { Planejamento, PlanejamentoService } from '../../services/planejamento.service';
import { EtapaStatus, Projeto, ProjetoEtapa, ProjetoRequest, ProjetoService } from '../../services/projeto.service';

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
  etapaArrastada?: number;
  conexoesAbertas = { materias: false, planejamentos: false, materiais: false };
  conexoesCarregadas = { materias: false, planejamentos: false, materiais: false };
  carregandoConexoes = { materias: false, planejamentos: false, materiais: false };

  form: ProjetoRequest = { categoriaId: null, nome: '', objetivo: '', dataInicio: '', dataFim: '', status: 'NAO_INICIADO', prioridade: 'MEDIA', materiaIds: [], materialIds: [], planejamentoIds: [] };
  etapa = this.novaEtapa();
  hora = { data: this.hoje(), horas: 1, descricao: '' };
  link = { titulo: '', url: '' };
  observacao = '';

  ngOnInit(): void {
    const parametro = this.route.snapshot.paramMap.get('id');
    const id = parametro && parametro !== 'novo' ? Number(parametro) : null;
    if (id) {
      this.carregar(id);
    } else {
      this.form.categoriaId = this.perfil.categoriaId;
      this.carregando = false;
    }

    this.categoriaService.listarTodas().subscribe({
      next: categorias => {
        this.categorias = categorias;
        this.cdr.markForCheck();
      },
      error: () => {
        this.message.error('Não foi possível carregar as categorias.');
        this.cdr.markForCheck();
      },
    });
  }

  carregar(id: number): void {
    this.service.buscar(id).pipe(finalize(() => {
      this.carregando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: projeto => {
        this.projeto = projeto;
        this.materias = projeto.materias;
        this.materiais = projeto.materiais;
        this.planejamentos = projeto.planejamentos;
        this.preencherForm(projeto);
      },
      error: () => { this.message.error('Projeto não encontrado.'); this.router.navigate(['/projetos']); },
    });
  }

  salvar(): void {
    if (!this.form.nome.trim()) { this.message.warning('Informe o nome do projeto.'); return; }
    if (this.form.categoriaId == null) { this.message.warning('Escolha a categoria do projeto, inclusive Sem categoria quando necessário.'); return; }
    if (this.form.dataInicio && this.form.dataFim && this.form.dataFim < this.form.dataInicio) { this.message.warning('A data final deve ser posterior à data inicial.'); return; }
    const dados = { ...this.form, nome: this.form.nome.trim(), objetivo: this.form.objetivo?.trim() || null, dataInicio: this.form.dataInicio || null, dataFim: this.form.dataFim || null };
    const criando = !this.projeto;
    this.salvando = true;
    const req = criando ? this.service.criar(dados) : this.service.atualizar(this.projeto!.id, dados);
    req.pipe(finalize(() => {
      this.salvando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: projeto => {
        this.projeto = projeto; this.preencherForm(projeto); this.message.success('Projeto salvo.');
        if (criando) this.router.navigate(['/projetos', projeto.id], { replaceUrl: true });
      },
      error: () => this.message.error('Não foi possível salvar. Confira categoria, matérias e datas.'),
    });
  }

  categoriaAlterada(): void {
    this.form.materiaIds = [];
    this.form.planejamentoIds = [];
    this.materias = [];
    this.planejamentos = [];
    this.conexoesAbertas.materias = false;
    this.conexoesAbertas.planejamentos = false;
    this.conexoesCarregadas.materias = false;
    this.conexoesCarregadas.planejamentos = false;
  }

  get materiasFiltradas(): Materia[] {
    if (!this.form.categoriaId) return [];
    return this.materias.filter(m => m.categorias?.some(c => c.id === this.form.categoriaId));
  }

  get planejamentosFiltrados(): Planejamento[] {
    return this.form.categoriaId ? this.planejamentos.filter(p => p.categoria?.id === this.form.categoriaId) : [];
  }

  get categoriaSelecionada(): Categoria | undefined {
    return this.categorias.find(categoria => categoria.id === this.form.categoriaId);
  }

  vinculado(campo: 'materiaIds' | 'materialIds' | 'planejamentoIds', id: number): boolean {
    return this.form[campo].includes(id);
  }

  alternarVinculo(campo: 'materiaIds' | 'materialIds' | 'planejamentoIds', id: number): void {
    const selecionados = new Set(this.form[campo]);
    if (selecionados.has(id)) selecionados.delete(id); else selecionados.add(id);
    this.form[campo] = [...selecionados];
  }

  alternarConexao(tipo: 'materias' | 'planejamentos' | 'materiais'): void {
    this.conexoesAbertas[tipo] = !this.conexoesAbertas[tipo];
    if (this.conexoesAbertas[tipo] && !this.conexoesCarregadas[tipo]) {
      this.carregarConexao(tipo);
    }
  }

  private carregarConexao(tipo: 'materias' | 'planejamentos' | 'materiais'): void {
    if ((tipo === 'materias' || tipo === 'planejamentos') && this.form.categoriaId == null) {
      this.message.warning('Escolha uma categoria primeiro.');
      this.conexoesAbertas[tipo] = false;
      return;
    }

    this.carregandoConexoes[tipo] = true;
    if (tipo === 'materias') {
      this.carregarItensConexao(tipo, this.materiaService.listarPorCategoria(this.form.categoriaId!),
        itens => this.materias = this.mesclarPorId(this.materias, itens));
      return;
    }
    if (tipo === 'planejamentos') {
      this.carregarItensConexao(tipo, this.planejamentoService.listarPorCategoria(this.form.categoriaId!),
        itens => this.planejamentos = this.mesclarPorId(this.planejamentos, itens));
      return;
    }
    this.carregarItensConexao(tipo, this.materialService.listar(),
      itens => this.materiais = this.mesclarPorId(this.materiais, itens));
  }

  private carregarItensConexao<T extends { id?: number }>(
    tipo: 'materias' | 'planejamentos' | 'materiais',
    requisicao: Observable<T[]>,
    atualizar: (itens: T[]) => void,
  ): void {
    requisicao.pipe(finalize(() => {
      this.carregandoConexoes[tipo] = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: itens => {
        atualizar(itens);
        this.conexoesCarregadas[tipo] = true;
      },
      error: () => this.message.error(`Não foi possível carregar ${tipo}.`),
    });
  }

  private mesclarPorId<T extends { id?: number }>(atuais: T[], novos: T[]): T[] {
    const itens = new Map<number, T>();
    [...atuais, ...novos].forEach(item => { if (item.id != null) itens.set(item.id, item); });
    return [...itens.values()];
  }

  salvarEtapa(): void {
    if (!this.projeto || !this.etapa.nome.trim()) { this.message.warning('Informe o nome da etapa.'); return; }
    const dados: Partial<ProjetoEtapa> = { nome: this.etapa.nome.trim(), descricao: this.etapa.descricao.trim() || null, dataFim: this.etapa.dataFim || null, status: this.etapa.status, estimativaMinutos: this.etapa.estimativaHoras ? Math.round(this.etapa.estimativaHoras * 60) : null };
    const req = this.etapa.id ? this.service.atualizarEtapa(this.projeto.id, this.etapa.id, dados) : this.service.adicionarEtapa(this.projeto.id, dados);
    req.subscribe({ next: p => { this.atualizarProjeto(p); this.etapa = this.novaEtapa(); this.message.success('Etapa salva.'); }, error: () => this.message.error('Não foi possível salvar a etapa.') });
  }

  editarEtapa(etapa: ProjetoEtapa): void {
    this.etapa = { id: etapa.id, nome: etapa.nome, descricao: etapa.descricao || '', dataFim: etapa.dataFim || '', status: etapa.status, estimativaHoras: etapa.estimativaMinutos ? etapa.estimativaMinutos / 60 : null };
  }

  alternarConclusao(etapa: ProjetoEtapa): void {
    if (!this.projeto) return;
    this.service.atualizarEtapa(this.projeto.id, etapa.id, { ...etapa, status: etapa.status === 'CONCLUIDA' ? 'NAO_INICIADA' : 'CONCLUIDA' }).subscribe({
      next: p => this.atualizarProjeto(p), error: () => this.message.error('Não foi possível atualizar a etapa.'),
    });
  }

  excluirEtapa(etapa: ProjetoEtapa): void {
    if (!this.projeto || !confirm(`Excluir a etapa "${etapa.nome}"?`)) return;
    this.service.excluirEtapa(this.projeto.id, etapa.id).subscribe({ next: p => this.atualizarProjeto(p), error: () => this.message.error('Não foi possível excluir.') });
  }

  iniciarArraste(index: number): void { this.etapaArrastada = index; }
  soltarEtapa(indice: number): void {
    if (!this.projeto || this.etapaArrastada == null || this.etapaArrastada === indice) return;
    const etapas = [...this.projeto.etapas]; const [movida] = etapas.splice(this.etapaArrastada, 1); etapas.splice(indice, 0, movida); this.etapaArrastada = undefined;
    this.service.reordenarEtapas(this.projeto.id, etapas.map(e => e.id)).subscribe({ next: p => this.atualizarProjeto(p), error: () => this.message.error('Não foi possível reordenar.') });
  }

  adicionarHora(): void {
    if (!this.projeto || !this.hora.data || this.hora.horas <= 0) return;
    this.service.adicionarHora(this.projeto.id, { data: this.hora.data, minutos: Math.round(this.hora.horas * 60), descricao: this.hora.descricao.trim() || null }).subscribe({
      next: p => { this.atualizarProjeto(p); this.hora = { data: this.hoje(), horas: 1, descricao: '' }; }, error: () => this.message.error('Não foi possível registrar as horas.'),
    });
  }
  excluirHora(id: number): void { if (this.projeto) this.service.excluirHora(this.projeto.id, id).subscribe(p => this.atualizarProjeto(p)); }

  adicionarLink(): void {
    if (!this.projeto || !this.link.titulo.trim() || !/^https?:\/\//i.test(this.link.url)) { this.message.warning('Informe título e uma URL http(s) válida.'); return; }
    this.service.adicionarLink(this.projeto.id, { titulo: this.link.titulo.trim(), url: this.link.url.trim() }).subscribe({ next: p => { this.atualizarProjeto(p); this.link = { titulo: '', url: '' }; }, error: () => this.message.error('Não foi possível adicionar o link.') });
  }
  excluirLink(id: number): void { if (this.projeto) this.service.excluirLink(this.projeto.id, id).subscribe(p => this.atualizarProjeto(p)); }

  adicionarObservacao(): void {
    if (!this.projeto || !this.observacao.trim()) return;
    this.service.adicionarObservacao(this.projeto.id, this.observacao.trim()).subscribe({ next: p => { this.atualizarProjeto(p); this.observacao = ''; }, error: () => this.message.error('Não foi possível adicionar a observação.') });
  }
  excluirObservacao(id: number): void { if (this.projeto) this.service.excluirObservacao(this.projeto.id, id).subscribe(p => this.atualizarProjeto(p)); }

  get historico() { return this.projeto?.historicoEtapas || []; }
  formatarMinutos(minutos: number): string { const h = Math.floor(minutos / 60), m = minutos % 60; return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`; }
  tempoRegistro(tempo?: string): string {
    if (!tempo) return '0min';
    const [h, m, s] = tempo.split(':').map(Number);
    return this.formatarMinutos(h * 60 + m + (s >= 30 ? 1 : 0));
  }
  statusEtapa(status: EtapaStatus): string { return ({ NAO_INICIADA: 'Não iniciada', EM_ANDAMENTO: 'Em andamento', CONCLUIDA: 'Concluída' })[status]; }

  private preencherForm(p: Projeto): void { this.form = { categoriaId: p.categoria.id, nome: p.nome, objetivo: p.objetivo || '', dataInicio: p.dataInicio || '', dataFim: p.dataFim || '', status: p.status, prioridade: p.prioridade, materiaIds: p.materias.map(m => m.id!), materialIds: p.materiais.map(m => m.id!), planejamentoIds: p.planejamentos.map(item => item.id!) }; }
  private atualizarProjeto(p: Projeto): void { this.projeto = p; this.cdr.markForCheck(); }
  private hoje(): string {
    const data = new Date();
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
  novaEtapa(): { id?: number; nome: string; descricao: string; dataFim: string; status: EtapaStatus; estimativaHoras: number | null } { return { nome: '', descricao: '', dataFim: '', status: 'NAO_INICIADA', estimativaHoras: null }; }
}
