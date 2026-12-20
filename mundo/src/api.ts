// Conversa com o Flask. Todo POST leva o token CSRF da página (meta csrf no mundo.html).
import type { Avatar, DadosMundo } from './tipos';
import { csrf } from './util';

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

async function chamar<T>(url: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    credentials: 'same-origin',
    headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf() },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (r.status === 401) {
    location.href = '/entrar?proximo=/mundo';
    throw new ErroApi(401, 'Sessão encerrada.');
  }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi(r.status, (dados as { erro?: string }).erro || `Erro ${r.status}`);
  return dados as T;
}

export const api = {
  mundo: () => chamar<DadosMundo>('/api/mundo'),
  avatar: (av: Avatar) => chamar<{ ok: boolean; avatar: Avatar }>('/api/avatar', 'POST', av),
  /** Batida para as métricas (fire-and-forget: erro aqui nunca atrapalha o jogo). */
  evento: (tipo: 'ping' | 'casa' | 'passeio' | 'passeio_fim' | 'fluxo' | 'estacao', detalhe = '') => {
    chamar('/api/evento', 'POST', { tipo, detalhe }).catch(() => {});
  },
  visita: (estacao: string, feita = true) => chamar<{ ok: boolean; visitadas: string[] }>('/api/visita', 'POST', { estacao, feita }),
};
