import { Routes } from '@angular/router';
import { RegistroListaComponent } from './pages/registro-lista/registro-lista';
// Vamos criar esse componente de visualização logo abaixo
import { VisualizarRegistrosComponent } from './pages/visualizar-registros/visualizar-registros';
import { MateriaListaComponent } from './pages/materia-lista/materia-lista';
import { InicioComponent } from './pages/inicio/inicio';
import { PlanejamentoDetalheComponent } from './pages/planejamento-detalhe/planejamento-detalhe';
import { PlanejamentoVisualizacaoComponent } from './pages/planejamento-visualizacao/planejamento-visualizacao';
import { MetodologiaComponent } from './pages/metodologia/metodologia';
import { CaminhoComponent } from './pages/caminho/caminho';
import { ManifestoComponent } from './pages/manifesto/manifesto';
import { MetasComponent } from './pages/metas/metas';
import { CiclosComponent } from './pages/ciclos/ciclos';
import { CicloVisualizacaoComponent } from './pages/ciclo-visualizacao/ciclo-visualizacao';
import { AcompanhamentoComponent } from './pages/acompanhamento/acompanhamento';
import { MaterialListaComponent } from './pages/material-lista/material-lista';
import { ProjetoListaComponent } from './pages/projeto-lista/projeto-lista';
import { ProjetoDetalheComponent } from './pages/projeto-detalhe/projeto-detalhe';
import { LoginComponent } from './pages/login/login';
import { UsuariosComponent } from './pages/usuarios/usuarios';
import { adminGuard, authChildGuard, guestGuard } from './services/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  {
    path: '',
    canActivateChild: [authChildGuard],
    children: [
      { path: '', component: InicioComponent },
      { path: 'novo-registro', component: RegistroListaComponent },
      { path: 'visualizar-registros', component: VisualizarRegistrosComponent },
      { path: 'planejamentos', redirectTo: 'planejamento', pathMatch: 'full' },
      { path: 'planejamentos/novo', component: PlanejamentoDetalheComponent },
      { path: 'planejamentos/:id', component: PlanejamentoDetalheComponent },
      { path: 'planejamento', component: PlanejamentoVisualizacaoComponent },
      { path: 'planejamento/:id', component: PlanejamentoVisualizacaoComponent },
      { path: 'metodologia', component: MetodologiaComponent },
      { path: 'caminho', component: CaminhoComponent },
      { path: 'manifesto', component: ManifestoComponent },
      { path: 'metas', component: MetasComponent },
      { path: 'ciclos', component: CicloVisualizacaoComponent },
      { path: 'ciclos/editar', component: CiclosComponent },
      { path: 'ciclos/:id', component: CicloVisualizacaoComponent },
      { path: 'materias', component: MateriaListaComponent },
      { path: 'materiais', component: MaterialListaComponent },
      { path: 'usuarios', component: UsuariosComponent, canActivate: [adminGuard] },
      { path: 'acompanhamento', component: AcompanhamentoComponent },
      { path: 'projetos', component: ProjetoListaComponent },
      { path: 'projetos/novo', component: ProjetoDetalheComponent },
      { path: 'projetos/:id', component: ProjetoDetalheComponent },
      { path: '**', redirectTo: '' },
    ],
  },
];
