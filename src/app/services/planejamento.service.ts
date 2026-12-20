import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../environments/environment.development';
import { Materia } from './materia.service';
import { Assunto } from './registro.service';
import { TipoRegistro } from './registro.service';
import { Material, MaterialItemTipo } from './material.service';
import { Categoria } from './categoria.service';
import type { Projeto } from './projeto.service';

export interface Planejamento {
  id?: number;
  nome: string;
  descricao?: string | null;
  dataFimPrevista?: string | null;
  ativo?: boolean;
  modoAcompanhamento?: PlanejamentoModoAcompanhamento;
  categoria?: Categoria;
  projeto?: Projeto | null;
}

export type PlanejamentoProjetoEtapaStatus = 'NAO_INICIADA' | 'EM_ANDAMENTO' | 'CONCLUIDA';

export interface PlanejamentoProjetoTarefa {
  id: number;
  titulo: string;
  descricao?: string | null;
  ordem: number;
  dataFim?: string | null;
  concluida: boolean;
  concluidaEm?: string | null;
  criadoEm: string;
}

export interface PlanejamentoProjetoEtapa {
  id: number;
  nome: string;
  descricao?: string | null;
  ordem: number;
  dataFim?: string | null;
  status: PlanejamentoProjetoEtapaStatus;
  criadoEm: string;
  tarefas: PlanejamentoProjetoTarefa[];
}

export type PlanejamentoModoAcompanhamento = 'ASSUNTOS' | 'MATERIAIS' | 'HIBRIDO' | 'PROJETO';

export interface PlanejamentoMateria {
  id?: number;
  planejamento?: Planejamento;
  materia: Materia;
  planejamentoGrupoMateria?: PlanejamentoGrupoMateria | null;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoMateriaDTO {
  materiaId: number;
  planejamentoGrupoMateriaId?: number | null;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoGrupoMateria {
  id?: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoGrupoMateriaDTO {
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export type PlanejamentoGrupoAssuntoTipo = 'ASSUNTO' | 'BLOCO';

export interface PlanejamentoGrupoAssunto {
  id?: number;
  tipo: PlanejamentoGrupoAssuntoTipo;
  nome?: string | null;
  peso?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoGrupoAssuntoDTO {
  tipo: PlanejamentoGrupoAssuntoTipo;
  nome?: string | null;
  peso?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoGrupoAssuntoItem {
  id?: number;
  assunto: Assunto;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoGrupoAssuntoItemDTO {
  assuntoId: number;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoItemEtapa {
  id?: number;
  tipoRegistro: TipoRegistro;
  ordem?: number | null;
  concluida?: boolean | null;
  concluidaManualmente?: boolean | null;
  iniciada?: boolean | null;
  dataConcluida?: string | null;
}

export interface PlanejamentoItemEtapaDTO {
  tipoRegistroId: number;
  ordem?: number | null;
  iniciada?: boolean;
  concluida?: boolean;
  concluidaManualmente?: boolean;
}

export interface PlanejamentoReordenacaoDTO {
  itens: Array<{ id: number; ordem: number }>;
}

export interface PlanejamentoAproveitamento {
  assuntoId: number;
  questoesFeitas: number;
  questoesAcertadas: number;
}

export interface PlanejamentoEstrutura {
  grupos: PlanejamentoEstruturaGrupo[];
  itens: PlanejamentoEstruturaItem[];
  etapas: PlanejamentoEstruturaEtapa[];
}

export interface PlanejamentoEstruturaGrupo {
  id: number;
  planejamentoMateriaId: number;
  tipo: PlanejamentoGrupoAssuntoTipo;
  nome?: string | null;
  peso?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoEstruturaItem {
  id: number;
  grupoId: number;
  assuntoId: number;
  assuntoNome: string;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
}

export interface PlanejamentoEstruturaEtapa {
  id: number;
  itemId: number;
  tipoRegistroId: number;
  tipoRegistroNome: string;
  ordem?: number | null;
  iniciada: boolean;
  concluida: boolean;
  dataConcluida?: string | null;
}

export interface PlanejamentoDestinoRegistro {
  planejamentoMateriaId: number;
  etapaId?: number | null;
  planejamentoNome: string;
  blocoMateriaNome?: string | null;
  materiaNome: string;
  materiaOrdem?: number | null;
  grupoAssuntoNome?: string | null;
}

export interface PlanejamentoAssuntoOpcao {
  itemId: number;
  assuntoId: number;
  assuntoNome: string;
  grupoId: number;
  grupoNome?: string | null;
}

export interface PlanejamentoMaterialVinculo {
  vinculoId: number;
  material: Material;
  nivel: 'PLANEJAMENTO' | 'MATERIA' | 'ASSUNTO';
  planejamentoMateriaId: number | null;
  materiaNome: string | null;
  itemId?: number | null;
  assuntoId?: number | null;
  assuntoNome?: string | null;
  tipoRegistro?: TipoRegistro | null;
  modo: PlanejamentoMaterialModo;
  etapas: PlanejamentoMaterialEtapa[];
  acompanhamentoPorEtapas: boolean;
}

export type PlanejamentoMaterialModo = 'APOIO' | 'DIRECIONADO';

export interface PlanejamentoMaterialEtapa {
  id: number;
  materialItemId?: number | null;
  itemPaiId?: number | null;
  tipo?: MaterialItemTipo | null;
  nome: string;
  ordem: number;
  concluida: boolean;
  dataConclusao?: string | null;
}

export interface PlanejamentoMaterialEtapaDTO {
  materialItemId?: number | null;
  nome?: string | null;
  ordem?: number | null;
  concluida?: boolean;
}

export type TipoDiscursiva =
  | 'REDACAO'
  | 'ESTUDO_DE_CASO'
  | 'QUESTAO_ABERTA'
  | 'PECA_PRATICA'
  | 'OUTRO';

export interface QuestaoDiscursiva {
  id?: number;
  planejamento: Planejamento;
  planejamentoMateria: PlanejamentoMateria;
  tema: string;
  enunciado?: string | null;
  tipo: TipoDiscursiva;
  notaMaxima?: number | null;
  ordem?: number | null;
  observacoes?: string | null;
  ativa?: boolean;
}

export interface QuestaoDiscursivaDTO {
  tema: string;
  enunciado?: string | null;
  tipo: TipoDiscursiva;
  planejamentoMateriaId: number;
  notaMaxima?: number | null;
  ordem?: number | null;
  observacoes?: string | null;
}

export interface CorrecaoDiscursivaResumo {
  id: number;
  questaoDiscursivaId: number;
  registroId: number;
  dataRegistro: string;
  notaObtida: number;
  notaMaxima: number;
  nomeCorretor: string;
  feedback?: string | null;
  ordem: number;
}

@Injectable({ providedIn: 'root' })
export class PlanejamentoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/planejamentos`;
  private cache$?: Observable<Planejamento[]>;

  listarTodos(): Observable<Planejamento[]> {
    if (!this.cache$) {
      this.cache$ = this.http.get<Planejamento[]>(this.apiUrl).pipe(shareReplay(1));
    }

    return this.cache$;
  }

  listarPorCategoria(categoriaId: number): Observable<Planejamento[]> {
    return this.http.get<Planejamento[]>(this.apiUrl, {
      params: new HttpParams().set('categoriaId', categoriaId),
    });
  }

  buscarPorId(id: number): Observable<Planejamento> {
    return this.http.get<Planejamento>(`${this.apiUrl}/${id}`);
  }

  listarAproveitamentos(planejamentoId: number): Observable<PlanejamentoAproveitamento[]> {
    return this.http.get<PlanejamentoAproveitamento[]>(
      `${this.apiUrl}/${planejamentoId}/aproveitamentos`,
    );
  }

  buscarEstrutura(planejamentoId: number): Observable<PlanejamentoEstrutura> {
    return this.http.get<PlanejamentoEstrutura>(
      `${this.apiUrl}/${planejamentoId}/estrutura`,
    );
  }

  criar(planejamento: Planejamento): Observable<Planejamento> {
    return this.http
      .post<Planejamento>(this.apiUrl, planejamento)
      .pipe(tap(() => this.limparCache()));
  }

  atualizar(id: number, planejamento: Planejamento): Observable<Planejamento> {
    return this.http
      .put<Planejamento>(`${this.apiUrl}/${id}`, planejamento)
      .pipe(tap(() => this.limparCache()));
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(tap(() => this.limparCache()));
  }

  listarEtapasProjeto(planejamentoId: number): Observable<PlanejamentoProjetoEtapa[]> {
    return this.http.get<PlanejamentoProjetoEtapa[]>(`${this.apiUrl}/${planejamentoId}/etapas-projeto`);
  }

  adicionarEtapaProjeto(planejamentoId: number, dados: Partial<PlanejamentoProjetoEtapa>): Observable<PlanejamentoProjetoEtapa> {
    return this.http.post<PlanejamentoProjetoEtapa>(`${this.apiUrl}/${planejamentoId}/etapas-projeto`, dados);
  }

  atualizarEtapaProjeto(planejamentoId: number, etapaId: number, dados: Partial<PlanejamentoProjetoEtapa>): Observable<PlanejamentoProjetoEtapa> {
    return this.http.put<PlanejamentoProjetoEtapa>(`${this.apiUrl}/${planejamentoId}/etapas-projeto/${etapaId}`, dados);
  }

  excluirEtapaProjeto(planejamentoId: number, etapaId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${planejamentoId}/etapas-projeto/${etapaId}`);
  }

  adicionarTarefaProjeto(planejamentoId: number, etapaId: number, dados: Partial<PlanejamentoProjetoTarefa>): Observable<PlanejamentoProjetoEtapa> {
    return this.http.post<PlanejamentoProjetoEtapa>(`${this.apiUrl}/${planejamentoId}/etapas-projeto/${etapaId}/tarefas`, dados);
  }

  atualizarTarefaProjeto(planejamentoId: number, etapaId: number, tarefaId: number, dados: Partial<PlanejamentoProjetoTarefa>): Observable<PlanejamentoProjetoEtapa> {
    return this.http.put<PlanejamentoProjetoEtapa>(`${this.apiUrl}/${planejamentoId}/etapas-projeto/${etapaId}/tarefas/${tarefaId}`, dados);
  }

  excluirTarefaProjeto(planejamentoId: number, etapaId: number, tarefaId: number): Observable<PlanejamentoProjetoEtapa> {
    return this.http.delete<PlanejamentoProjetoEtapa>(`${this.apiUrl}/${planejamentoId}/etapas-projeto/${etapaId}/tarefas/${tarefaId}`);
  }

  listarGruposMaterias(planejamentoId: number): Observable<PlanejamentoGrupoMateria[]> {
    return this.http.get<PlanejamentoGrupoMateria[]>(
      `${this.apiUrl}/${planejamentoId}/grupos-materias`,
    );
  }

  adicionarGrupoMateria(
    planejamentoId: number,
    dados: PlanejamentoGrupoMateriaDTO,
  ): Observable<PlanejamentoGrupoMateria> {
    return this.http.post<PlanejamentoGrupoMateria>(
      `${this.apiUrl}/${planejamentoId}/grupos-materias`,
      dados,
    );
  }

  atualizarGrupoMateria(
    planejamentoId: number,
    id: number,
    dados: PlanejamentoGrupoMateriaDTO,
  ): Observable<PlanejamentoGrupoMateria> {
    return this.http.put<PlanejamentoGrupoMateria>(
      `${this.apiUrl}/${planejamentoId}/grupos-materias/${id}`,
      dados,
    );
  }

  reordenarGruposMaterias(
    planejamentoId: number,
    dados: PlanejamentoReordenacaoDTO,
  ): Observable<void> {
    return this.http.put<void>(
      `${this.apiUrl}/${planejamentoId}/grupos-materias/ordem`,
      dados,
    );
  }

  excluirGrupoMateria(planejamentoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${planejamentoId}/grupos-materias/${id}`);
  }

  listarMaterias(planejamentoId: number): Observable<PlanejamentoMateria[]> {
    return this.http.get<PlanejamentoMateria[]>(`${this.apiUrl}/${planejamentoId}/materias`);
  }

  listarDiscursivas(
    planejamentoId: number,
    incluirInativas = false,
  ): Observable<QuestaoDiscursiva[]> {
    const url = `${this.apiUrl}/${planejamentoId}/discursivas`;
    return this.http.get<QuestaoDiscursiva[]>(
      incluirInativas ? `${url}?incluirInativas=true` : url,
    );
  }

  listarCorrecoesDiscursivas(
    planejamentoId: number,
  ): Observable<CorrecaoDiscursivaResumo[]> {
    return this.http.get<CorrecaoDiscursivaResumo[]>(
      `${this.apiUrl}/${planejamentoId}/discursivas/correcoes`,
    );
  }

  adicionarCorrecaoDiscursiva(
    planejamentoId: number,
    questaoId: number,
    dados: {
      notaObtida: number;
      notaMaxima: number;
      nomeCorretor: string;
      feedback?: string | null;
    },
  ): Observable<CorrecaoDiscursivaResumo> {
    return this.http.post<CorrecaoDiscursivaResumo>(
      `${this.apiUrl}/${planejamentoId}/discursivas/${questaoId}/correcoes`,
      dados,
    );
  }

  criarDiscursiva(
    planejamentoId: number,
    dados: QuestaoDiscursivaDTO,
  ): Observable<QuestaoDiscursiva> {
    return this.http.post<QuestaoDiscursiva>(
      `${this.apiUrl}/${planejamentoId}/discursivas`,
      dados,
    );
  }

  atualizarDiscursiva(
    planejamentoId: number,
    id: number,
    dados: QuestaoDiscursivaDTO,
  ): Observable<QuestaoDiscursiva> {
    return this.http.put<QuestaoDiscursiva>(
      `${this.apiUrl}/${planejamentoId}/discursivas/${id}`,
      dados,
    );
  }

  excluirDiscursiva(planejamentoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${planejamentoId}/discursivas/${id}`);
  }

  listarMateriaisDoPlanejamento(planejamentoId: number): Observable<PlanejamentoMaterialVinculo[]> {
    return this.http.get<PlanejamentoMaterialVinculo[]>(
      `${this.apiUrl}/${planejamentoId}/materiais`,
    );
  }

  vincularMaterialNoPlanejamento(
    planejamentoId: number,
    materialId: number,
    tipoRegistroId?: number | null,
  ): Observable<PlanejamentoMaterialVinculo> {
    return this.http.post<PlanejamentoMaterialVinculo>(
      `${this.apiUrl}/${planejamentoId}/materiais`,
      { materialId, tipoRegistroId: tipoRegistroId ?? null },
    );
  }

  removerMaterialDoPlanejamento(planejamentoId: number, vinculoId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}`);
  }

  atualizarModoMaterial(
    planejamentoId: number,
    vinculoId: number,
    modo: PlanejamentoMaterialModo,
  ): Observable<PlanejamentoMaterialVinculo> {
    return this.http.put<PlanejamentoMaterialVinculo>(
      `${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}/modo`,
      { modo },
    );
  }

  atualizarTipoRegistroMaterial(
    planejamentoId: number,
    vinculoId: number,
    tipoRegistroId: number | null,
  ): Observable<PlanejamentoMaterialVinculo> {
    return this.http.put<PlanejamentoMaterialVinculo>(
      `${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}/tipo-registro`,
      { tipoRegistroId },
    );
  }

  listarEtapasMaterial(
    planejamentoId: number,
    vinculoId: number,
  ): Observable<PlanejamentoMaterialEtapa[]> {
    return this.http.get<PlanejamentoMaterialEtapa[]>(
      `${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}/etapas`,
    );
  }

  criarEtapaMaterial(
    planejamentoId: number,
    vinculoId: number,
    dados: PlanejamentoMaterialEtapaDTO,
  ): Observable<PlanejamentoMaterialEtapa> {
    return this.http.post<PlanejamentoMaterialEtapa>(
      `${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}/etapas`,
      dados,
    );
  }

  atualizarEtapaMaterial(
    planejamentoId: number,
    vinculoId: number,
    etapaId: number,
    dados: PlanejamentoMaterialEtapaDTO,
  ): Observable<PlanejamentoMaterialEtapa> {
    return this.http.put<PlanejamentoMaterialEtapa>(
      `${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}/etapas/${etapaId}`,
      dados,
    );
  }

  removerEtapaMaterial(
    planejamentoId: number,
    vinculoId: number,
    etapaId: number,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${planejamentoId}/materiais/${vinculoId}/etapas/${etapaId}`,
    );
  }

  listarMateriaisDaMateria(
    planejamentoId: number,
    planejamentoMateriaId: number,
  ): Observable<PlanejamentoMaterialVinculo[]> {
    return this.http.get<PlanejamentoMaterialVinculo[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/materiais`,
    );
  }

  vincularMaterialNaMateria(
    planejamentoId: number,
    planejamentoMateriaId: number,
    materialId: number,
    tipoRegistroId?: number | null,
  ): Observable<PlanejamentoMaterialVinculo> {
    return this.http.post<PlanejamentoMaterialVinculo>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/materiais`,
      { materialId, tipoRegistroId: tipoRegistroId ?? null },
    );
  }

  removerMaterialDaMateria(
    planejamentoId: number,
    planejamentoMateriaId: number,
    vinculoId: number,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/materiais/${vinculoId}`,
    );
  }

  listarAssuntosDaMateria(
    planejamentoId: number,
    planejamentoMateriaId: number,
  ): Observable<PlanejamentoAssuntoOpcao[]> {
    return this.http.get<PlanejamentoAssuntoOpcao[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/assuntos`,
    );
  }

  listarMateriaisDoAssunto(
    planejamentoId: number,
    planejamentoMateriaId: number,
    itemId: number,
  ): Observable<PlanejamentoMaterialVinculo[]> {
    return this.http.get<PlanejamentoMaterialVinculo[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/assuntos/${itemId}/materiais`,
    );
  }

  vincularMaterialNoAssunto(
    planejamentoId: number,
    planejamentoMateriaId: number,
    itemId: number,
    materialId: number,
    tipoRegistroId?: number | null,
  ): Observable<PlanejamentoMaterialVinculo> {
    return this.http.post<PlanejamentoMaterialVinculo>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/assuntos/${itemId}/materiais`,
      { materialId, tipoRegistroId: tipoRegistroId ?? null },
    );
  }

  removerMaterialDoAssunto(
    planejamentoId: number,
    planejamentoMateriaId: number,
    itemId: number,
    vinculoId: number,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/assuntos/${itemId}/materiais/${vinculoId}`,
    );
  }

  listarMateriaisDisponiveis(
    planejamentoId: number,
    planejamentoMateriaId: number,
    itemId: number,
  ): Observable<Material[]> {
    return this.http.get<Material[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/assuntos/${itemId}/materiais-disponiveis`,
    );
  }

  buscarMateria(planejamentoId: number, id: number): Observable<PlanejamentoMateria> {
    return this.http.get<PlanejamentoMateria>(`${this.apiUrl}/${planejamentoId}/materias/${id}`);
  }

  adicionarMateria(
    planejamentoId: number,
    dados: PlanejamentoMateriaDTO,
  ): Observable<PlanejamentoMateria> {
    return this.http.post<PlanejamentoMateria>(`${this.apiUrl}/${planejamentoId}/materias`, dados);
  }

  atualizarMateria(
    planejamentoId: number,
    id: number,
    dados: PlanejamentoMateriaDTO,
  ): Observable<PlanejamentoMateria> {
    return this.http.put<PlanejamentoMateria>(
      `${this.apiUrl}/${planejamentoId}/materias/${id}`,
      dados,
    );
  }

  reordenarMaterias(
    planejamentoId: number,
    dados: PlanejamentoReordenacaoDTO,
  ): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${planejamentoId}/materias/ordem`, dados);
  }

  excluirMateria(planejamentoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${planejamentoId}/materias/${id}`);
  }

  listarGrupos(
    planejamentoId: number,
    planejamentoMateriaId: number,
  ): Observable<PlanejamentoGrupoAssunto[]> {
    return this.http.get<PlanejamentoGrupoAssunto[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos`,
    );
  }

  buscarGrupo(
    planejamentoId: number,
    planejamentoMateriaId: number,
    id: number,
  ): Observable<PlanejamentoGrupoAssunto> {
    return this.http.get<PlanejamentoGrupoAssunto>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${id}`,
    );
  }

  adicionarGrupo(
    planejamentoId: number,
    planejamentoMateriaId: number,
    dados: PlanejamentoGrupoAssuntoDTO,
  ): Observable<PlanejamentoGrupoAssunto> {
    return this.http.post<PlanejamentoGrupoAssunto>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos`,
      dados,
    );
  }

  atualizarGrupo(
    planejamentoId: number,
    planejamentoMateriaId: number,
    id: number,
    dados: PlanejamentoGrupoAssuntoDTO,
  ): Observable<PlanejamentoGrupoAssunto> {
    return this.http.put<PlanejamentoGrupoAssunto>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${id}`,
      dados,
    );
  }

  reordenarGrupos(
    planejamentoId: number,
    planejamentoMateriaId: number,
    dados: PlanejamentoReordenacaoDTO,
  ): Observable<void> {
    return this.http.put<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/ordem`,
      dados,
    );
  }

  excluirGrupo(
    planejamentoId: number,
    planejamentoMateriaId: number,
    id: number,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${id}`,
    );
  }

  listarItens(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
  ): Observable<PlanejamentoGrupoAssuntoItem[]> {
    return this.http.get<PlanejamentoGrupoAssuntoItem[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens`,
    );
  }

  buscarItem(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    id: number,
  ): Observable<PlanejamentoGrupoAssuntoItem> {
    return this.http.get<PlanejamentoGrupoAssuntoItem>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${id}`,
    );
  }

  adicionarItem(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    dados: PlanejamentoGrupoAssuntoItemDTO,
  ): Observable<PlanejamentoGrupoAssuntoItem> {
    return this.http.post<PlanejamentoGrupoAssuntoItem>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens`,
      dados,
    );
  }

  atualizarItem(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    id: number,
    dados: PlanejamentoGrupoAssuntoItemDTO,
  ): Observable<PlanejamentoGrupoAssuntoItem> {
    return this.http.put<PlanejamentoGrupoAssuntoItem>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${id}`,
      dados,
    );
  }

  reordenarItens(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    dados: PlanejamentoReordenacaoDTO,
  ): Observable<void> {
    return this.http.put<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/ordem`,
      dados,
    );
  }

  excluirItem(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    id: number,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${id}`,
    );
  }

  listarEtapas(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    itemId: number,
  ): Observable<PlanejamentoItemEtapa[]> {
    return this.http.get<PlanejamentoItemEtapa[]>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${itemId}/etapas`,
    );
  }

  buscarEtapa(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    itemId: number,
    id: number,
  ): Observable<PlanejamentoItemEtapa | null> {
    return this.http.get<PlanejamentoItemEtapa | null>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${itemId}/etapas/${id}`,
    );
  }

  adicionarEtapa(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    itemId: number,
    dados: PlanejamentoItemEtapaDTO,
  ): Observable<PlanejamentoItemEtapa> {
    return this.http.post<PlanejamentoItemEtapa>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${itemId}/etapas`,
      dados,
    );
  }

  atualizarEtapa(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    itemId: number,
    id: number,
    dados: PlanejamentoItemEtapaDTO,
  ): Observable<PlanejamentoItemEtapa> {
    return this.http.put<PlanejamentoItemEtapa>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${itemId}/etapas/${id}`,
      dados,
    );
  }

  excluirEtapa(
    planejamentoId: number,
    planejamentoMateriaId: number,
    grupoId: number,
    itemId: number,
    id: number,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${planejamentoId}/materias/${planejamentoMateriaId}/grupos/${grupoId}/itens/${itemId}/etapas/${id}`,
    );
  }

  buscarEtapaPorAssunto(
    planejamentoId: number,
    assuntoId: number,
    tipoRegistroId: number,
  ): Observable<PlanejamentoItemEtapa> {
    return this.http.get<PlanejamentoItemEtapa>(
      `${this.apiUrl}/${planejamentoId}/etapas-por-assunto?assuntoId=${assuntoId}&tipoRegistroId=${tipoRegistroId}`,
    );
  }

  listarDestinosRegistro(
    planejamentoId: number,
    assuntoId: number,
    tipoRegistroId: number,
  ): Observable<PlanejamentoDestinoRegistro[]> {
    return this.http.get<PlanejamentoDestinoRegistro[]>(
      `${this.apiUrl}/${planejamentoId}/destinos-registro?assuntoId=${assuntoId}&tipoRegistroId=${tipoRegistroId}`,
    );
  }

  adicionarEtapaPorAssunto(
    planejamentoId: number,
    assuntoId: number,
    tipoRegistroId: number,
    planejamentoMateriaId?: number,
    planejamentoGrupoAssuntoItemId?: number,
  ): Observable<PlanejamentoItemEtapa> {
    return this.http.post<PlanejamentoItemEtapa>(
      `${this.apiUrl}/${planejamentoId}/etapas-por-assunto`,
      { assuntoId, tipoRegistroId, planejamentoMateriaId, planejamentoGrupoAssuntoItemId },
    );
  }

  private limparCache(): void {
    this.cache$ = undefined;
  }
}
