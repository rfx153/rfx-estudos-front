import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface NovoUsuario {
  username: string;
  nome: string;
  password: string;
}

export interface UsuarioCriado {
  id: number;
  username: string;
  nome: string;
  role: 'USER';
  ativo: boolean;
}

@Injectable({ providedIn: 'root' })
export class UsuarioAdminService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/admin/usuarios`;

  criar(usuario: NovoUsuario): Observable<UsuarioCriado> {
    return this.http.post<UsuarioCriado>(this.apiUrl, usuario);
  }
}
