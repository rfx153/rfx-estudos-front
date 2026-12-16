import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface MetaMensal {
  id: number;
  categoriaId: number;
  categoriaNome: string;
  mesReferencia: string;
  metaMinutos: number | null;
  metaQuestoes: number | null;
  metaPercentualAcertos: number | null;
}

export interface MetaMensalResumo extends MetaMensal {
  categoriaCor: string;
  tempoRealizadoMinutos: number;
  questoesRealizadas: number;
  questoesAcertadas: number;
  percentualAcertosRealizado: number | null;
}

export interface MetaMensalPayload {
  categoriaId?: number;
  mesReferencia: string;
  metaMinutos: number | null;
  metaQuestoes: number | null;
  metaPercentualAcertos: number | null;
}

@Injectable({ providedIn: 'root' })
export class MetaMensalService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/metas-mensais`;

  resumir(mesReferencia: string): Observable<MetaMensalResumo[]> {
    const params = new HttpParams().set('mesReferencia', mesReferencia);
    return this.http.get<MetaMensalResumo[]>(`${this.apiUrl}/resumo`, { params });
  }

  criar(payload: MetaMensalPayload): Observable<MetaMensal> {
    return this.http.post<MetaMensal>(this.apiUrl, payload);
  }

  atualizar(id: number, payload: MetaMensalPayload): Observable<MetaMensal> {
    return this.http.put<MetaMensal>(`${this.apiUrl}/${id}`, payload);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
