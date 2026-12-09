import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';
import { Categoria } from './categoria.service';
import { Materia } from './materia.service';
import { Material } from './material.service';
import type { Planejamento } from './planejamento.service';
import type { Registro } from './registro.service';

export type ProjetoStatus = 'NAO_INICIADO' | 'EM_ANDAMENTO' | 'PAUSADO' | 'CONCLUIDO' | 'CANCELADO';
export type ProjetoPrioridade = 'BAIXA' | 'MEDIA' | 'ALTA';
export type EtapaStatus = 'NAO_INICIADA' | 'EM_ANDAMENTO' | 'CONCLUIDA';

export interface ProjetoTarefa {
  id: number;
  nome: string;
  descricao?: string | null;
  ordem: number;
  dataFim?: string | null;
  status: EtapaStatus;
  concluidaEm?: string | null;
  criadoEm: string;
}

export interface ProjetoEtapa {
  id: number;
  nome: string;
  descricao?: string | null;
  ordem: number;
  dataFim?: string | null;
  status: EtapaStatus;
  estimativaMinutos?: number | null;
  concluidaEm?: string | null;
  criadoEm: string;
  tarefas: ProjetoTarefa[];
}

export interface ProjetoHora {
  id: number;
  data: string;
  minutos: number;
  descricao?: string | null;
  criadoEm: string;
}

export interface ProjetoLink {
  id: number;
  titulo: string;
  url: string;
  criadoEm: string;
}

export interface ProjetoObservacao {
  id: number;
  texto: string;
  criadoEm: string;
}

export interface ProjetoEtapaHistorico {
  id: number;
  etapaNome: string;
  concluidaEm: string;
}

export interface Projeto {
  id: number;
  categoria: Categoria;
  nome: string;
  objetivo?: string | null;
  dataInicio?: string | null;
  dataFim?: string | null;
  status: ProjetoStatus;
  prioridade: ProjetoPrioridade;
  materias: Materia[];
  materiais: Material[];
  planejamentos: Planejamento[];
  etapas: ProjetoEtapa[];
  horas: ProjetoHora[];
  links: ProjetoLink[];
  observacoes: ProjetoObservacao[];
  historicoEtapas: ProjetoEtapaHistorico[];
  registros: Registro[];
  progresso: number;
  minutosRegistros: number;
  totalMinutos: number;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ProjetoRequest {
  categoriaId: number | null;
  nome: string;
  objetivo?: string | null;
  dataInicio?: string | null;
  dataFim?: string | null;
  status: ProjetoStatus;
  prioridade: ProjetoPrioridade;
  materiaIds: number[];
  materialIds: number[];
  planejamentoIds: number[];
}

export interface ProjetoFiltros {
  categoriaId?: number | null;
  materiaId?: number | null;
  status?: ProjetoStatus | '';
  prazoAte?: string;
  nome?: string;
}

export interface ProjetoOpcao {
  id: number;
  nome: string;
  categoriaId: number;
}

@Injectable({ providedIn: 'root' })
export class ProjetoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/projetos`;

  listar(filtros: ProjetoFiltros = {}): Observable<Projeto[]> {
    let params = new HttpParams();
    if (filtros.categoriaId != null) params = params.set('categoriaId', filtros.categoriaId);
    if (filtros.materiaId != null) params = params.set('materiaId', filtros.materiaId);
    if (filtros.status) params = params.set('status', filtros.status);
    if (filtros.prazoAte) params = params.set('prazoAte', filtros.prazoAte);
    if (filtros.nome?.trim()) params = params.set('nome', filtros.nome.trim());
    return this.http.get<Projeto[]>(this.apiUrl, { params });
  }

  listarOpcoes(categoriaId?: number | null): Observable<ProjetoOpcao[]> {
    let params = new HttpParams();
    if (categoriaId != null) params = params.set('categoriaId', categoriaId);
    return this.http.get<ProjetoOpcao[]>(`${this.apiUrl}/opcoes`, { params });
  }

  buscar(id: number): Observable<Projeto> { return this.http.get<Projeto>(`${this.apiUrl}/${id}`); }
  criar(dados: ProjetoRequest): Observable<Projeto> { return this.http.post<Projeto>(this.apiUrl, dados); }
  atualizar(id: number, dados: ProjetoRequest): Observable<Projeto> { return this.http.put<Projeto>(`${this.apiUrl}/${id}`, dados); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.apiUrl}/${id}`); }

  adicionarEtapa(id: number, dados: Partial<ProjetoEtapa>): Observable<Projeto> {
    return this.http.post<Projeto>(`${this.apiUrl}/${id}/etapas`, dados);
  }
  atualizarEtapa(id: number, etapaId: number, dados: Partial<ProjetoEtapa>): Observable<Projeto> {
    return this.http.put<Projeto>(`${this.apiUrl}/${id}/etapas/${etapaId}`, dados);
  }
  reordenarEtapas(id: number, etapaIds: number[]): Observable<Projeto> {
    return this.http.put<Projeto>(`${this.apiUrl}/${id}/etapas/ordem`, { etapaIds });
  }
  excluirEtapa(id: number, etapaId: number): Observable<Projeto> {
    return this.http.delete<Projeto>(`${this.apiUrl}/${id}/etapas/${etapaId}`);
  }
  adicionarTarefa(id: number, etapaId: number, dados: Partial<ProjetoTarefa>): Observable<Projeto> {
    return this.http.post<Projeto>(`${this.apiUrl}/${id}/etapas/${etapaId}/tarefas`, dados);
  }
  atualizarTarefa(id: number, etapaId: number, tarefaId: number, dados: Partial<ProjetoTarefa>): Observable<Projeto> {
    return this.http.put<Projeto>(`${this.apiUrl}/${id}/etapas/${etapaId}/tarefas/${tarefaId}`, dados);
  }
  excluirTarefa(id: number, etapaId: number, tarefaId: number): Observable<Projeto> {
    return this.http.delete<Projeto>(`${this.apiUrl}/${id}/etapas/${etapaId}/tarefas/${tarefaId}`);
  }

  adicionarHora(id: number, dados: { data: string; minutos: number; descricao?: string | null }): Observable<Projeto> {
    return this.http.post<Projeto>(`${this.apiUrl}/${id}/horas`, dados);
  }
  excluirHora(id: number, registroId: number): Observable<Projeto> {
    return this.http.delete<Projeto>(`${this.apiUrl}/${id}/horas/${registroId}`);
  }
  adicionarLink(id: number, dados: { titulo: string; url: string }): Observable<Projeto> {
    return this.http.post<Projeto>(`${this.apiUrl}/${id}/links`, dados);
  }
  excluirLink(id: number, linkId: number): Observable<Projeto> {
    return this.http.delete<Projeto>(`${this.apiUrl}/${id}/links/${linkId}`);
  }
  adicionarObservacao(id: number, texto: string): Observable<Projeto> {
    return this.http.post<Projeto>(`${this.apiUrl}/${id}/observacoes`, { texto });
  }
  excluirObservacao(id: number, observacaoId: number): Observable<Projeto> {
    return this.http.delete<Projeto>(`${this.apiUrl}/${id}/observacoes/${observacaoId}`);
  }
}
