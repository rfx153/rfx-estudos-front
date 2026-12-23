import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface TipoMaterial {
  id: number;
  nome: string;
}

export interface Material {
  id?: number;
  tipoMaterial?: TipoMaterial | null;
  nome: string;
  link?: string | null;
  descricao?: string | null;
  ativo?: boolean;
  dataCadastro?: string;
}

export interface MaterialRequest {
  tipoMaterialId: number;
  nome: string;
  link?: string | null;
  descricao?: string | null;
}

export type MaterialItemTipo =
  | 'PARTE'
  | 'CAPITULO'
  | 'SECAO'
  | 'AULA'
  | 'VIDEO'
  | 'ATIVIDADE'
  | 'OUTRO';

export interface MaterialItem {
  id: number;
  itemPaiId?: number | null;
  tipo: MaterialItemTipo;
  nome: string;
  ordem: number;
  descricao?: string | null;
  link?: string | null;
  duracaoMinutos?: number | null;
  subetapas: MaterialItem[];
}

export interface MaterialItemRequest {
  itemPaiId?: number | null;
  tipo: MaterialItemTipo;
  nome: string;
  ordem?: number | null;
  descricao?: string | null;
  link?: string | null;
  duracaoMinutos?: number | null;
}

@Injectable({ providedIn: 'root' })
export class MaterialService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/materiais`;
  private readonly tiposUrl = `${environment.apiUrl}/tipos-material`;
  private tiposCache$?: Observable<TipoMaterial[]>;

  listar(nome?: string, tipoMaterialId?: number | null, incluirInativos = false): Observable<Material[]> {
    let params = new HttpParams();
    if (nome?.trim()) params = params.set('nome', nome.trim());
    if (tipoMaterialId != null) params = params.set('tipoMaterialId', tipoMaterialId);
    if (incluirInativos) params = params.set('incluirInativos', true);
    return this.http.get<Material[]>(this.apiUrl, { params });
  }

  listarTipos(): Observable<TipoMaterial[]> {
    if (!this.tiposCache$) {
      this.tiposCache$ = this.http
        .get<TipoMaterial[]>(this.tiposUrl)
        .pipe(shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.tiposCache$;
  }

  criar(dados: MaterialRequest): Observable<Material> {
    return this.http.post<Material>(this.apiUrl, dados);
  }

  atualizar(id: number, dados: MaterialRequest): Observable<Material> {
    return this.http.put<Material>(`${this.apiUrl}/${id}`, dados);
  }

  inativar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  listarEstrutura(materialId: number): Observable<MaterialItem[]> {
    return this.http.get<MaterialItem[]>(`${this.apiUrl}/${materialId}/estrutura`);
  }

  criarItem(materialId: number, dados: MaterialItemRequest): Observable<MaterialItem> {
    return this.http.post<MaterialItem>(`${this.apiUrl}/${materialId}/itens`, dados);
  }

  atualizarItem(
    materialId: number,
    itemId: number,
    dados: MaterialItemRequest,
  ): Observable<MaterialItem> {
    return this.http.put<MaterialItem>(`${this.apiUrl}/${materialId}/itens/${itemId}`, dados);
  }

  inativarItem(materialId: number, itemId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${materialId}/itens/${itemId}`);
  }
}
