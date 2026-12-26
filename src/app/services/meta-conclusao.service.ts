import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export type MetaConclusaoVinculo =
  | 'SEM_VINCULO'
  | 'PLANEJAMENTO'
  | 'MATERIA'
  | 'ASSUNTO'
  | 'MATERIAL'
  | 'PROJETO'
  | 'ETAPA_PROJETO'
  | 'MATERIA_PLANEJAMENTO'
  | 'ASSUNTO_PLANEJAMENTO'
  | 'ITEM_MATERIAL'
  | 'MATERIAL_PLANEJAMENTO'
  | 'ETAPA_MATERIAL_PLANEJAMENTO'
  | 'BLOCO_ASSUNTOS_PLANEJAMENTO'
  | 'ETAPA_ASSUNTO_PLANEJAMENTO'
  | 'ETAPA_PLANEJAMENTO'
  | 'TAREFA_PLANEJAMENTO'
  | 'TAREFA_PROJETO';

export interface MetaConclusaoCaminho {
  chave: string;
  nome: string;
  rotulo: string;
  tipoVinculo: MetaConclusaoVinculo | null;
  id: number | null;
}

export interface MetaConclusaoPayload {
  nome: string;
  categoriaId: number;
  descricao: string | null;
  dataInicio: string;
  dataLimite: string | null;
  tipoVinculo: MetaConclusaoVinculo;
  vinculoId: number | null;
}

export interface MetaConclusao extends MetaConclusaoPayload {
  id: number;
  categoriaNome: string;
  categoriaCor: string;
  concluida: boolean;
  vinculoNome: string | null;
  vinculoRotulo?: string | null;
  contextoTipo?: MetaConclusaoVinculo;
  contextoId?: number | null;
  contextoNome?: string | null;
}

export interface MetaConclusaoDestino {
  tipoVinculo: MetaConclusaoVinculo;
  id: number | null;
  nome: string;
  rotulo: string;
  caminho?: MetaConclusaoCaminho[];
  contextoTipo?: MetaConclusaoVinculo;
  contextoId?: number | null;
  contextoNome?: string | null;
}

export interface MetaConclusaoPrazo {
  chave: string;
  origem: 'Planejamento' | 'Projeto' | 'Meta';
  categoriaId: number;
  categoriaNome: string;
  dataPrevista: string;
  concluidoNaOrigem: boolean;
  item: MetaConclusaoDestino;
  metas: MetaConclusao[];
}

export interface MetaConclusaoOpcao {
  id: number;
  nome: string;
}

@Injectable({ providedIn: 'root' })
export class MetaConclusaoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/metas-conclusao`;

  listar(): Observable<MetaConclusao[]> {
    return this.http.get<MetaConclusao[]>(this.apiUrl);
  }

  listarPrazos(categoriaId?: number): Observable<MetaConclusaoPrazo[]> {
    const params = categoriaId == null ? undefined : new HttpParams().set('categoriaId', categoriaId);
    return this.http.get<MetaConclusaoPrazo[]>(`${this.apiUrl}/prazos`, { params });
  }

  consultarPrazoItem(tipo: MetaConclusaoVinculo, id: number, categoriaId: number): Observable<{ dataPrevista: string | null }> {
    const params = new HttpParams().set('tipoVinculo', tipo).set('vinculoId', id).set('categoriaId', categoriaId);
    return this.http.get<{ dataPrevista: string | null }>(`${this.apiUrl}/prazo-item`, { params });
  }

  listarOpcoes(
    tipoVinculo: MetaConclusaoVinculo,
    categoriaId: number,
  ): Observable<MetaConclusaoOpcao[]> {
    const params = new HttpParams().set('tipoVinculo', tipoVinculo).set('categoriaId', categoriaId);
    return this.http.get<MetaConclusaoOpcao[]>(`${this.apiUrl}/opcoes`, { params });
  }

  criar(payload: MetaConclusaoPayload): Observable<MetaConclusao> {
    return this.http.post<MetaConclusao>(this.apiUrl, payload);
  }

  listarConteudos(
    contextoTipo: MetaConclusaoVinculo,
    contextoId: number,
    categoriaId: number,
  ): Observable<MetaConclusaoDestino[]> {
    const params = new HttpParams()
      .set('contextoTipo', contextoTipo)
      .set('contextoId', contextoId)
      .set('categoriaId', categoriaId);
    return this.http.get<MetaConclusaoDestino[]>(`${this.apiUrl}/conteudos`, { params });
  }

  atualizar(id: number, payload: MetaConclusaoPayload): Observable<MetaConclusao> {
    return this.http.put<MetaConclusao>(`${this.apiUrl}/${id}`, payload);
  }

  atualizarConclusao(id: number, concluida: boolean): Observable<MetaConclusao> {
    return this.http.put<MetaConclusao>(`${this.apiUrl}/${id}/conclusao`, { concluida });
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
