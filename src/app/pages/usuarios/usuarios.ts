import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';
import { UsuarioAdminService, UsuarioCriado } from '../../services/usuario-admin.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class UsuariosComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly usuarioService = inject(UsuarioAdminService);

  readonly formulario = this.formBuilder.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(150)]],
    username: ['', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(100),
      Validators.pattern(/^[A-Za-z0-9._-]+$/),
    ]],
    senha: ['', [Validators.required, Validators.minLength(8)]],
    confirmarSenha: ['', [Validators.required]],
  });

  salvando = false;
  mostrarSenha = false;
  erro = '';
  usuarioCriado: UsuarioCriado | null = null;

  salvar(): void {
    this.erro = '';
    this.usuarioCriado = null;

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const dados = this.formulario.getRawValue();
    if (dados.senha !== dados.confirmarSenha) {
      this.erro = 'As senhas informadas não são iguais.';
      return;
    }

    this.salvando = true;
    this.usuarioService.criar({
      nome: dados.nome.trim(),
      username: dados.username.trim(),
      password: dados.senha,
    }).pipe(
      finalize(() => this.salvando = false),
    ).subscribe({
      next: usuario => {
        this.usuarioCriado = usuario;
        this.formulario.reset();
      },
      error: (erro: HttpErrorResponse) => {
        if (erro.status === 409) {
          this.erro = 'Esse nome de usuário já está cadastrado.';
        } else if (erro.status === 400) {
          this.erro = 'Confira os dados informados e tente novamente.';
        } else if (erro.status === 403) {
          this.erro = 'Somente um administrador pode criar usuários.';
        } else {
          this.erro = 'Não foi possível criar o usuário. Tente novamente.';
        }
      },
    });
  }

  campoInvalido(campo: 'nome' | 'username' | 'senha' | 'confirmarSenha'): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.dirty || controle.touched);
  }
}
