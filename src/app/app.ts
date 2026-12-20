import { Component, HostListener, OnInit, PLATFORM_ID, effect, inject, signal, ViewEncapsulation } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { PerfilService } from './services/perfil.service';
import { AuthService } from './services/auth.service';
import { environment } from '../environments/environment.development';
import { NzIconModule, NzIconService } from 'ng-zorro-antd/icon';
import {
  AimOutline,
  AppstoreOutline,
  BankOutline,
  BarChartOutline,
  BellOutline,
  BookOutline,
  CalendarOutline,
  CheckOutline,
  DeploymentUnitOutline,
  ExperimentOutline,
  HistoryOutline,
  HomeOutline,
  PlusOutline,
  PauseCircleOutline,
  PlayCircleOutline,
  ReadOutline,
  ReloadOutline,
  SettingOutline,
  StopOutline,
  SyncOutline,
  UndoOutline,
  UnorderedListOutline,
  UserAddOutline,
  EyeInvisibleOutline,
  EyeOutline,
} from '@ant-design/icons-angular/icons';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NzIconModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
  encapsulation: ViewEncapsulation.None
})
export class App {
  private platformId = inject(PLATFORM_ID);
  private iconService = inject(NzIconService);
  protected readonly perfil = inject(PerfilService);
  protected readonly auth = inject(AuthService);
  protected readonly authEnabled = environment.authEnabled;
  private readonly router = inject(Router);

  protected readonly title = signal('rfx-estudos-front');
  modoEscuro = false;
  menuAberto = false;
  seletorAberto = false;
  menuRecolhido = false;
  isLoginRoute = false;

  constructor() {
    this.iconService.addIcon(
      AimOutline,
      AppstoreOutline,
      BankOutline,
      BarChartOutline,
      BellOutline,
      BookOutline,
      CalendarOutline,
      CheckOutline,
      DeploymentUnitOutline,
      ExperimentOutline,
      HistoryOutline,
      HomeOutline,
      PlusOutline,
      PauseCircleOutline,
      PlayCircleOutline,
      ReadOutline,
      ReloadOutline,
      SettingOutline,
      StopOutline,
      SyncOutline,
      UndoOutline,
      UnorderedListOutline,
      UserAddOutline,
      EyeInvisibleOutline,
      EyeOutline,
    );

    effect(() => {
      const cor = this.perfil.categoriaAtiva()?.cor || '#2563EB';
      if (this.estaNoBrowser()) {
        document.documentElement.style.setProperty('--accent', cor);
      }
    });
  }

  ngOnInit(): void {
    this.isLoginRoute = this.router.url.startsWith('/login');
    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(event => {
      this.isLoginRoute = (event as NavigationEnd).urlAfterRedirects.startsWith('/login');
    });
    if (!this.authEnabled || this.auth.estaAutenticado()) this.perfil.inicializar();
    if (this.authEnabled && this.auth.estaAutenticado() && !this.auth.sessao()) {
      this.auth.atualizarSessao().subscribe({ error: () => undefined });
    }
    if (!this.estaNoBrowser()) return;

    const preferenciaSalva = localStorage.getItem('rfx-theme');
    this.modoEscuro = preferenciaSalva
      ? preferenciaSalva === 'dark'
      : window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    this.menuRecolhido = localStorage.getItem('rfx-sidebar-collapsed') === 'true';

    this.aplicarTema();
  }

  alternarTema(): void {
    this.modoEscuro = !this.modoEscuro;
    this.aplicarTema();
  }

  alternarMenu(): void {
    this.menuAberto = !this.menuAberto;
  }

  fecharMenu(): void {
    this.menuAberto = false;
    this.seletorAberto = false;
  }

  alternarMenuRecolhido(): void {
    this.menuRecolhido = !this.menuRecolhido;
    this.seletorAberto = false;
    if (this.estaNoBrowser()) {
      localStorage.setItem('rfx-sidebar-collapsed', String(this.menuRecolhido));
    }
  }

  alternarSeletor(): void {
    if (!this.perfil.pronto()) return;
    if (this.menuRecolhido) {
      this.menuRecolhido = false;
      if (this.estaNoBrowser()) {
        localStorage.setItem('rfx-sidebar-collapsed', 'false');
      }
      this.seletorAberto = true;
      return;
    }
    this.seletorAberto = !this.seletorAberto;
  }

  selecionarPerfil(valor: string): void {
    this.seletorAberto = false;
    this.alterarPerfil(valor);
  }

  alterarPerfil(valor: string): void {
    if (!this.perfil.selecionar(valor) || !this.estaNoBrowser()) return;
    window.location.reload();
  }

  @HostListener('document:click')
  fecharSeletor(): void {
    this.seletorAberto = false;
  }

  @HostListener('document:keydown.escape')
  fecharSeletorComEscape(): void {
    this.seletorAberto = false;
  }

  private aplicarTema(): void {
    if (!this.estaNoBrowser()) return;

    document.documentElement.classList.toggle('dark-theme', this.modoEscuro);
    localStorage.setItem('rfx-theme', this.modoEscuro ? 'dark' : 'light');
  }

  private estaNoBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }
}
