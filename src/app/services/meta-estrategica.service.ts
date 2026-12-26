import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export type PeriodicidadeEstrategica = 'MENSAL' | 'TRIMESTRAL' | 'SEMESTRAL' | 'ANUAL';
export type StatusEstrategico = 'NAO_INICIADA' | 'EM_ANDAMENTO' | 'ALCANCADA' | 'CANCELADA';
export interface MetaEstrategicaPayload {
  nome: string;
  descricao: string | null;
  categoriaId: number;
  periodicidade: PeriodicidadeEstrategica;
  periodoReferencia: string;
  status: StatusEstrategico;
  observacoes: string | null;
}
export interface MetaEstrategica extends MetaEstrategicaPayload {
  id: number;
  categoriaNome: string;
  categoriaCor: string;
}

@Injectable({ providedIn: 'root' })
export class MetaEstrategicaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/metas-estrategicas`;
  listar(periodicidade: PeriodicidadeEstrategica, referencia: string, categoriaId: number | null): Observable<MetaEstrategica[]> {
    let params = new HttpParams().set('periodicidade', periodicidade).set('referencia', referencia);
    if (categoriaId != null) params = params.set('categoriaId', categoriaId);
    return this.http.get<MetaEstrategica[]>(this.apiUrl, { params });
  }
  criar(dados: MetaEstrategicaPayload): Observable<MetaEstrategica> {
    return this.http.post<MetaEstrategica>(this.apiUrl, dados);
  }
  atualizar(id: number, dados: MetaEstrategicaPayload): Observable<MetaEstrategica> {
    return this.http.put<MetaEstrategica>(`${this.apiUrl}/${id}`, dados);
  }
  atualizarStatus(id: number, status: StatusEstrategico): Observable<MetaEstrategica> {
    return this.http.put<MetaEstrategica>(`${this.apiUrl}/${id}/status`, { status });
  }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.apiUrl}/${id}`); }
}
