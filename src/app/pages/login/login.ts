import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PerfilService } from '../../services/perfil.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly perfil = inject(PerfilService);

  usuario = '';
  senha = '';
  carregando = false;
  erro = '';

  entrar(): void {
    if (this.carregando) return;
    this.carregando = true;
    this.erro = '';

    this.auth.login(this.usuario.trim(), this.senha).subscribe({
      next: () => {
        this.perfil.recarregar();
        void this.router.navigateByUrl('/');
      },
      error: (erro: { status?: number }) => {
        if (erro.status === 401) {
          this.erro = 'Usuário ou senha incorretos.';
        } else if (erro.status === 404) {
          this.erro = 'O backend ainda não foi atualizado para aceitar login.';
        } else {
          this.erro = 'Não foi possível conectar à RFX Estudos. Tente novamente.';
        }
        this.carregando = false;
      },
    });
  }
}
