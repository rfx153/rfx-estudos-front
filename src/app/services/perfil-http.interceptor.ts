import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, switchMap, take } from 'rxjs';
import { PerfilService } from './perfil.service';

const rotasFiltraveis = [
  /\/api\/materias\/?$/,
  /\/api\/planejamentos\/?$/,
  /\/api\/ciclos\/?$/,
  /\/api\/projetos\/?$/,
  /\/api\/registros\/?$/,
  /\/api\/registros\/(hoje|total|recentes)\/?$/,
  /\/api\/metas-(diarias|semanais|mensais)\/resumo\/?$/,
  /\/api\/metas-materias(\/resumo)?\/?$/,
  /\/api\/metas-conclusao(\/prazos)?\/?$/,
  /\/api\/tarefas-diarias(\/blocos-materias)?\/?$/,
];

const rotaMeta = /\/api\/metas-(diarias|semanais|mensais|materias|conclusao)(\/\d+)?\/?$/;
const rotaComCategoriaDireta = /\/api\/(registros|planejamentos|ciclos)(\/\d+)?\/?$/;
const rotaMateria = /\/api\/materias(\/\d+)?\/?$/;
const rotaTarefaDiaria = /\/api\/tarefas-diarias(\/\d+)?\/?$/;

export const perfilHttpInterceptor: HttpInterceptorFn = (requisicao, proximo) => {
  const perfil = inject(PerfilService);
  if (requisicao.url.includes('/api/categorias') || requisicao.url.includes('/api/auth/')) {
    return proximo(requisicao);
  }
  perfil.inicializar();

  const enviarComPerfil = () => {
    const categoria = perfil.categoriaAtiva();
    const mostrarTodas = requisicao.params.get('mostrarTodas') === 'true';

    if (requisicao.method === 'GET' && rotasFiltraveis.some(rota => rota.test(requisicao.url))) {
      const params = categoria && !mostrarTodas && !requisicao.params.has('categoriaId')
        ? requisicao.params.set('categoriaId', categoria.id)
        : requisicao.params;
      return proximo(requisicao.clone({ params }));
    }

    if (!['POST', 'PUT'].includes(requisicao.method) || !requisicao.body) {
      return proximo(requisicao);
    }

    const corpo = requisicao.body as Record<string, unknown>;
    if (rotaMeta.test(requisicao.url) && corpo['categoriaId'] == null && categoria) {
      return proximo(requisicao.clone({ body: { ...corpo, categoriaId: categoria.id } }));
    }

    if (rotaTarefaDiaria.test(requisicao.url)
        && corpo['tipo'] !== 'AVULSA'
        && corpo['categoriaId'] == null
        && categoria) {
      return proximo(requisicao.clone({ body: { ...corpo, categoriaId: categoria.id } }));
    }

    if (rotaComCategoriaDireta.test(requisicao.url) && corpo['categoria'] == null && categoria) {
      return proximo(requisicao.clone({
        body: { ...corpo, categoria: { id: categoria.id } },
      }));
    }

    if (rotaMateria.test(requisicao.url) && requisicao.method === 'POST') {
      const categorias = corpo['categorias'];
      if ((!Array.isArray(categorias) || !categorias.length) && categoria) {
        return proximo(requisicao.clone({
          body: { ...corpo, categorias: [{ id: categoria.id }] },
        }));
      }
    }

    return proximo(requisicao);
  };

  if (perfil.pronto()) {
    return enviarComPerfil();
  }

  return toObservable(perfil.pronto).pipe(
    filter(Boolean),
    take(1),
    switchMap(() => enviarComPerfil()),
  );
};
