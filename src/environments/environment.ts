export const environment = {
  production: true,
  authEnabled: true,
  // O Vercel encaminha /api para o Render. Além de simplificar as chamadas,
  // isso mantém o cookie de sessão no mesmo domínio visto pelo navegador.
  apiUrl: '/api'
};
