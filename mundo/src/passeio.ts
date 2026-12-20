// Legenda do passeio guiado ("Como um site chega até você"): o pacote anda pela avenida de estação em estação
// e aqui aparece o que acontece em cada passo. Espaço/Enter/→ avança, Esc sai.
import { toast } from './hud';
import { ponte } from './ponte';
import type { Passeio } from './tipos';
import { el, esc } from './util';

let caixa: HTMLElement;
let atual: Passeio | null = null;

export function montarPasseio(raiz: HTMLElement) {
  caixa = el('section', { class: 'passeio', hidden: '', 'aria-live': 'polite', 'aria-label': 'Passeio guiado' });
  raiz.append(caixa);
  ponte.aoPasso = (i, total, onde, texto) => {
    const fim = i === total - 1;
    caixa.innerHTML = `
      <header><b>🚚 ${esc(atual?.nome ?? '')}</b><span>passo ${i + 1} de ${total}</span></header>
      <p><span class="onde">📍 ${esc(onde)}</span> ${esc(texto)}</p>
      <div class="passeio-acoes"><button type="button" class="botao" data-prox>${fim ? 'Terminar ✓' : 'Próximo ▶'}</button>
        <button type="button" class="botao secundario" data-sair>Sair (Esc)</button></div>`;
    caixa.querySelector('[data-prox]')!.addEventListener('click', () => ponte.passeio.proximo());
    caixa.querySelector('[data-sair]')!.addEventListener('click', () => ponte.passeio.sair());
    (caixa.querySelector('[data-prox]') as HTMLButtonElement).focus({ preventScroll: true });
  };
  ponte.aoFimPasseio = completo => {
    if (atual && completo) toast(`📦 Passeio completo! Agora você viu o caminho inteiro.`, 'grande');
    atual = null;
    caixa.hidden = true;
    ponte.focarJogo();
  };
  document.addEventListener('keydown', ev => {
    if (caixa.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ponte.passeio.sair(); }
    else if ((ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowRight') && !(ev.target as Element | null)?.closest?.('button')) {
      ev.preventDefault();
      ponte.passeio.proximo();
    }
  });
}

export function iniciarPasseio(p: Passeio) {
  atual = p;
  caixa.hidden = false;
  ponte.passeio.iniciar(p);
}
