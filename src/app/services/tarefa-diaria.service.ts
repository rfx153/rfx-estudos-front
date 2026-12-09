import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export type TarefaDiariaTipo = 'MATERIA' | 'PROJETO' | 'MATERIAL' | 'BLOCO_MATERIAS';

export interface TarefaDiariaCategoria {
  id: number;
  nome: string;
  cor: string;
}

export interface TarefaDiaria {
  id: number;
  data: string;
  horarioPrevisto?: string | null;
  concluida: boolean;
  tipo: TarefaDiariaTipo;
  entidadeId: number;
  nome: string;
  contexto?: string | null;
  categoria: TarefaDiariaCategoria;
}

export interface TarefasDiariasResumo {
  data: string;
  total: number;
  concluidas: number;
  pendentes: number;
  tarefas: TarefaDiaria[];
}

export interface TarefaDiariaRequest {
  categoriaId: number;
  data: string;
  horarioPrevisto?: string | null;
  tipo: TarefaDiariaTipo;
  entidadeId: number;
}

export interface TarefaDiariaBlocoOpcao {
  id: number;
  nome: string;
  planejamentoId: number;
  planejamentoNome: string;
  categoriaId: number;
}

@Injectable({ providedIn: 'root' })
export class TarefaDiariaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/tarefas-diarias`;

  resumir(data: string, categoriaId?: number | null): Observable<TarefasDiariasResumo> {
    let params = new HttpParams().set('data', data);
    if (categoriaId != null) params = params.set('categoriaId', categoriaId);
    return this.http.get<TarefasDiariasResumo>(this.apiUrl, {
      params,
    });
  }

  listarBlocos(categoriaId?: number | null): Observable<TarefaDiariaBlocoOpcao[]> {
    let params = new HttpParams();
    if (categoriaId != null) params = params.set('categoriaId', categoriaId);
    return this.http.get<TarefaDiariaBlocoOpcao[]>(`${this.apiUrl}/blocos-materias`, { params });
  }

  criar(dados: TarefaDiariaRequest): Observable<TarefaDiaria> {
    return this.http.post<TarefaDiaria>(this.apiUrl, dados);
  }

  atualizar(id: number, dados: TarefaDiariaRequest): Observable<TarefaDiaria> {
    return this.http.put<TarefaDiaria>(`${this.apiUrl}/${id}`, dados);
  }

  atualizarConclusao(id: number, concluida: boolean): Observable<TarefaDiaria> {
    return this.http.put<TarefaDiaria>(`${this.apiUrl}/${id}/conclusao`, { concluida });
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
