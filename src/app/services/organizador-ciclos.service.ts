import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface OrganizadorCicloItem {
  cicloId: number;
  cicloNome: string;
  categoriaNome: string;
  cicloAtivo: boolean;
  concluido: boolean;
  cicloItemId?: number | null;
  materiaNome?: string | null;
}
export interface OrganizadorCiclos {
  id: number;
  nome: string;
  itens: OrganizadorCicloItem[];
}
export interface OrganizadorCiclosDados {
  nome: string;
  itens: { cicloId: number; concluido: boolean }[];
}

@Injectable({ providedIn: 'root' })
export class OrganizadorCiclosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/organizadores-ciclos`;
  listar(): Observable<OrganizadorCiclos[]> { return this.http.get<OrganizadorCiclos[]>(this.url); }
  criar(dados: OrganizadorCiclosDados): Observable<OrganizadorCiclos> { return this.http.post<OrganizadorCiclos>(this.url, dados); }
  atualizar(id: number, dados: OrganizadorCiclosDados): Observable<OrganizadorCiclos> {
    return this.http.put<OrganizadorCiclos>(`${this.url}/${id}`, dados);
  }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
}
