import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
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

@Injectable({ providedIn: 'root' })
export class MaterialService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/materiais`;
  private readonly tiposUrl = `${environment.apiUrl}/tipos-material`;

  listar(nome?: string, tipoMaterialId?: number | null, incluirInativos = false): Observable<Material[]> {
    let params = new HttpParams();
    if (nome?.trim()) params = params.set('nome', nome.trim());
    if (tipoMaterialId != null) params = params.set('tipoMaterialId', tipoMaterialId);
    if (incluirInativos) params = params.set('incluirInativos', true);
    return this.http.get<Material[]>(this.apiUrl, { params });
  }

  listarTipos(): Observable<TipoMaterial[]> {
    return this.http.get<TipoMaterial[]>(this.tiposUrl);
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
}
