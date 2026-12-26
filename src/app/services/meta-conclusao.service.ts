import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export type MetaConclusaoVinculo =
  'SEM_VINCULO' | 'PLANEJAMENTO' | 'MATERIA' | 'ASSUNTO' | 'MATERIAL' | 'PROJETO' | 'ETAPA_PROJETO';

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
