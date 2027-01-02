import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface MetaPessoalPayload {
  nome: string;
  descricao: string | null;
  dataLimite: string | null;
}

export interface MetaPessoal extends MetaPessoalPayload {
  id: number;
  concluida: boolean;
}

@Injectable({ providedIn: 'root' })
export class MetaPessoalService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/metas-pessoais`;
  listar(): Observable<MetaPessoal[]> { return this.http.get<MetaPessoal[]>(this.url); }
  criar(dados: MetaPessoalPayload): Observable<MetaPessoal> { return this.http.post<MetaPessoal>(this.url, dados); }
  atualizar(id: number, dados: MetaPessoalPayload): Observable<MetaPessoal> { return this.http.put<MetaPessoal>(`${this.url}/${id}`, dados); }
  atualizarConclusao(id: number, concluida: boolean): Observable<MetaPessoal> {
    return this.http.put<MetaPessoal>(`${this.url}/${id}/conclusao`, { concluida });
  }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
}
