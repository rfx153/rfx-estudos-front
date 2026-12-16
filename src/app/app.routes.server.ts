import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    // Credentials exist only in the browser, so private app routes are client rendered.
    renderMode: RenderMode.Client
  }
];
