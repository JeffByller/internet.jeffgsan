// Legenda dos roteiros guiados: o passeio da cidade ("Como um site chega até você") e as mensagens andando dentro
// da casa (fluxos_casa). A cena ativa anda com o pacote; aqui aparece o que acontece em cada passo.
// Espaço/Enter/→ avança, Esc sai.
import { api } from './api';
import { estado } from './estado';
import { toast } from './hud';
import { ponte } from './ponte';
import type { FluxoCasa, Roteiro } from './tipos';
import { el, esc } from './util';

let caixa: HTMLElement;
let atual: Roteiro | null = null;
let ehPasseio = false;

export function montarRoteiro(raiz: HTMLElement) {
  caixa = el('section', { class: 'passeio', hidden: '', 'aria-live': 'polite', 'aria-label': 'Passeio guiado' });
  raiz.append(caixa);
  ponte.aoPasso = (i, total, onde, texto) => {
    const fim = i === total - 1;
    caixa.innerHTML = `
      <header><b>${esc(atual?.icone ?? '🚚')} ${esc(atual?.nome ?? '')}</b><span>passo ${i + 1} de ${total}</span></header>
      <p><span class="onde">📍 ${esc(onde)}</span> ${esc(texto)}</p>
      <div class="passeio-acoes"><button type="button" class="botao" data-prox>${fim ? 'Terminar ✓' : 'Próximo ▶'}</button>
        <button type="button" class="botao secundario" data-sair>Sair (Esc)</button></div>`;
    caixa.querySelector('[data-prox]')!.addEventListener('click', () => ponte.roteiro.proximo());
    caixa.querySelector('[data-sair]')!.addEventListener('click', () => ponte.roteiro.sair());
    (caixa.querySelector('[data-prox]') as HTMLButtonElement).focus({ preventScroll: true });
  };
  ponte.aoFimRoteiro = completo => {
    if (atual && completo) {
      toast(`📦 ${atual.nome}: completo!`, 'grande');
      if (ehPasseio) api.evento('passeio_fim');
    }
    atual = null;
    caixa.hidden = true;
    ponte.focarJogo();
  };
  document.addEventListener('keydown', ev => {
    if (caixa.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ponte.roteiro.sair(); }
    else if ((ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowRight') && !(ev.target as Element | null)?.closest?.('button')) {
      ev.preventDefault();
      ponte.roteiro.proximo();
    }
  });
}

function iniciar(r: Roteiro) {
  atual = r;
  ehPasseio = false;
  caixa.hidden = false;
  ponte.roteiro.iniciar(r);
}

/** Passeio da cidade (sai da casa se estiver dentro). */
export function iniciarPasseio() {
  const p = estado.dados.passeio;
  if (!p) return;
  const r: Roteiro = { nome: p.nome, icone: '🚚', passos: p.passos.map(s => ({ onde: s.lugar, texto: s.texto })) };
  api.evento('passeio');
  const ir = () => { iniciar(r); ehPasseio = true; };
  if (ponte.casa.ativa) { ponte.casa.sair(); setTimeout(ir, 150); }
  else ir();
}

/** A mensagem andando dentro da casa (entra na casa se estiver fora). */
export function iniciarFluxoCasa(f: FluxoCasa) {
  api.evento('fluxo', f.id);
  const r: Roteiro = { nome: f.nome, icone: f.icone, passos: f.passos.map(s => ({ onde: s.objeto, texto: s.texto })) };
  if (ponte.casa.ativa) iniciar(r);
  else { ponte.casa.entrar(); setTimeout(() => iniciar(r), 400); }
}
