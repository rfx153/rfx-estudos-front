import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment.development';
import { Categoria } from './categoria.service';
import { PerfilService } from './perfil.service';

// Interface para tipar os dados que vêm do Java
export interface Materia {
  id?: number;
  nome: string;
  ativo?: boolean;
  categorias?: Categoria[];
}

@Injectable({
  providedIn: 'root'
})
export class MateriaService {

// 🌍 URL dinâmica baseada no ambiente (Local ou Produção)
  private apiUrl = `${environment.apiUrl}/materias`;
  private materiasCache$?: Observable<Materia[]>;
  private materiasTodasCategoriasCache$?: Observable<Materia[]>;

  constructor(
    private http: HttpClient,
    private perfil: PerfilService,
  ) { }

  // Busca todas as matérias do banco
  listarTodas(recarregar = false): Observable<Materia[]> {
    if (recarregar) {
      this.limparCache();
    }

    if (!this.materiasCache$) {
      this.materiasCache$ = this.http.get<Materia[]>(this.apiUrl).pipe(shareReplay(1));
    }

    return this.materiasCache$;
  }

  listarTodasCategorias(recarregar = false): Observable<Materia[]> {
    if (recarregar) {
      this.materiasTodasCategoriasCache$ = undefined;
    }

    if (!this.materiasTodasCategoriasCache$) {
      this.materiasTodasCategoriasCache$ = this.http.get<Materia[]>(this.apiUrl, {
        params: new HttpParams().set('mostrarTodas', true),
      }).pipe(shareReplay(1));
    }

    return this.materiasTodasCategoriasCache$;
  }

  listarTodasIncluindoInativas(): Observable<Materia[]> {
    return this.http.get<Materia[]>(this.apiUrl, {
      params: { incluirInativas: true }
    });
  }

  listarPorCategoria(categoriaId: number): Observable<Materia[]> {
    return this.http.get<Materia[]>(this.apiUrl, {
      params: new HttpParams().set('categoriaId', categoriaId),
    });
  }

  // Envia uma nova matéria para salvar no banco
  criar(materia: Materia): Observable<Materia> {
    if (!materia.categorias?.length && this.perfil.geral) {
      return throwError(() => new Error('Selecione uma categoria antes de criar a matéria.'));
    }
    return this.http.post<Materia>(this.apiUrl, materia).pipe(tap(() => this.limparCache()));
  }

  atualizar(id: number, materia: Materia): Observable<Materia> {
    return this.http.put<Materia>(`${this.apiUrl}/${id}`, materia).pipe(tap(() => this.limparCache()));
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(tap(() => this.limparCache()));
  }

  private limparCache(): void {
    this.materiasCache$ = undefined;
    this.materiasTodasCategoriasCache$ = undefined;
  }
}
