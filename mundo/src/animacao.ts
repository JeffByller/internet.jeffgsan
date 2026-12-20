// Mini-animação de cada estação, em HTML: os personagens (atores) lado a lado e um envelope com o rótulo da
// mensagem indo de um para o outro, com a legenda do passo. ▶ toca tudo; ◀ ▶ vão passo a passo.
// Sem movimento (prefers-reduced-motion): o envelope só aparece no destino.
import { estado } from './estado';
import type { Estacao } from './tipos';
import { esc } from './util';

export function montarAnimacao(lugar: HTMLElement, e: Estacao): () => void {
  lugar.innerHTML = `
    <div class="anim" style="--n:${e.atores.length}">
      <div class="anim-palco">
        ${e.atores.map(a => `<div class="anim-ator" data-ator="${esc(a.id)}"><span class="anim-ic" aria-hidden="true">${esc(a.icone)}</span><span>${esc(a.nome)}</span></div>`).join('')}
        <div class="anim-pacote" hidden></div>
      </div>
      <p class="anim-legenda" aria-live="polite">Aperte ▶ para ver a conversa acontecendo.</p>
      <div class="anim-controles">
        <button type="button" class="botao secundario" data-ant aria-label="Passo anterior">◀</button>
        <button type="button" class="botao" data-tocar>▶ Ver acontecendo</button>
        <button type="button" class="botao secundario" data-prox aria-label="Próximo passo">▶</button>
        <span class="anim-conta"></span>
      </div>
    </div>`;
  const palco = lugar.querySelector<HTMLElement>('.anim-palco')!;
  const pacote = lugar.querySelector<HTMLElement>('.anim-pacote')!;
  const legenda = lugar.querySelector<HTMLElement>('.anim-legenda')!;
  const conta = lugar.querySelector<HTMLElement>('.anim-conta')!;
  let i = -1;
  let tocando = false;
  let timer = 0;
  let anim: Animation | null = null;
  let vivo = true;

  const centro = (id: string) => {
    const a = palco.querySelector<HTMLElement>(`[data-ator="${CSS.escape(id)}"] .anim-ic`);
    if (!a) return { x: 0, y: 0 };
    const pr = palco.getBoundingClientRect(), r = a.getBoundingClientRect();
    return { x: r.left - pr.left + r.width / 2, y: r.top - pr.top + r.height / 2 };
  };

  const mostrar = (k: number, animar: boolean) => {
    i = Math.max(0, Math.min(e.passos.length - 1, k));
    const p = e.passos[i];
    palco.querySelectorAll('.anim-ator').forEach(a => a.classList.toggle('ativo', [p.de, p.para].includes((a as HTMLElement).dataset.ator!)));
    legenda.textContent = p.texto;
    conta.textContent = `passo ${i + 1} de ${e.passos.length}`;
    pacote.hidden = false;
    pacote.textContent = `✉️ ${p.msg}`;
    const a = centro(p.de), b = centro(p.para);
    const w = pacote.offsetWidth, h = pacote.offsetHeight;
    const pos = (c: { x: number; y: number }) => `translate(${c.x - w / 2}px, ${c.y - h / 2 - 34}px)`;
    anim?.cancel();
    if (animar && !estado.calmo) {
      anim = pacote.animate([{ transform: pos(a) }, { transform: pos(b) }], { duration: 1100, easing: 'ease-in-out', fill: 'forwards' });
    } else {
      pacote.style.transform = pos(b);
      anim = null;
    }
  };

  const parar = () => {
    tocando = false;
    clearTimeout(timer);
    lugar.querySelector('[data-tocar]')!.textContent = '▶ Ver acontecendo';
  };
  const tocar = () => {
    if (!vivo) return;
    if (tocando) { parar(); return; }
    tocando = true;
    lugar.querySelector('[data-tocar]')!.textContent = '⏸ Pausar';
    const seguir = (k: number) => {
      if (!tocando || !vivo) return;
      if (k >= e.passos.length) { parar(); return; }
      mostrar(k, true);
      timer = window.setTimeout(() => seguir(k + 1), estado.calmo ? 3500 : 3200);
    };
    seguir(i >= e.passos.length - 1 ? 0 : i + 1);
  };
  lugar.querySelector('[data-tocar]')!.addEventListener('click', tocar);
  lugar.querySelector('[data-prox]')!.addEventListener('click', () => { parar(); mostrar(i + 1, true); });
  lugar.querySelector('[data-ant]')!.addEventListener('click', () => { parar(); mostrar(i - 1, false); });
  return () => { vivo = false; parar(); anim?.cancel(); };
}
