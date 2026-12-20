// HUD em HTML: o passaporte (quantas estações carimbadas), botões e avisos.
import { estado } from './estado';
import { abrirAjuda, abrirFluxos, abrirPassaporte, comecarPasseio } from './painel';
import { abrirPerfil } from './perfil';
import { ponte } from './ponte';
import { csrf, el, esc } from './util';

let progresso: HTMLButtonElement;
let avisos: HTMLDivElement;

export function montarHud(raiz: HTMLElement, urls: { conta: string; sair: string }) {
  const topo = el('header', { class: 'hud-topo' });
  progresso = el('button', { type: 'button', class: 'hud-passaporte', title: 'Meu passaporte (P)' });
  const acoes = el('div', { class: 'hud-acoes' });
  const bPasseio = el('button', { type: 'button', class: 'hud-botao', title: 'Passeio guiado: como um site chega até você (G)' }, '🚚 <span>Passeio</span>');
  const bVisao = el('button', { type: 'button', class: 'hud-botao', title: 'Ver a cidade inteira (V)', 'aria-pressed': 'false' }, '🧭 <span>Cidade</span>');
  const bPerfil = el('button', { type: 'button', class: 'hud-botao', title: 'Meu avatar (U)' }, '👤 <span>Avatar</span>');
  const bAjuda = el('button', { type: 'button', class: 'hud-botao', title: 'Como jogar (H)' }, '❔ <span>Ajuda</span>');
  const sair = el('form', { method: 'post', action: urls.sair, class: 'hud-sair' },
    `<input type="hidden" name="csrf" value="${esc(csrf())}"><button class="hud-botao">🚪 <span>Sair</span></button>`);
  acoes.append(bPasseio, bVisao, bPerfil, bAjuda, el('a', { class: 'hud-botao', href: urls.conta, title: 'Minha conta' }, '⚙️ <span>Conta</span>'), sair);
  topo.append(el('span', { class: 'hud-marca' }, '🌐 <b>Como a internet funciona</b>'), progresso, acoes);
  avisos = el('div', { class: 'hud-avisos', 'aria-live': 'polite' });
  const dica = el('p', { class: 'hud-dica' }, 'Setas/WASD ou clique para andar · <kbd>E</kbd> entrar · <kbd>P</kbd> passaporte · <kbd>G</kbd> passeio · <kbd>H</kbd> ajuda');
  // barra de quando a pessoa está dentro da casa
  const barraCasa = el('div', { class: 'casa-barra', hidden: '' },
    '🏠 <b>Dentro da sua casa</b> <button type="button" class="hud-botao" data-fluxos>📨 Ver a mensagem (M)</button> <button type="button" class="hud-botao" data-rua>🚪 Voltar para a rua</button>');
  barraCasa.querySelector('[data-fluxos]')!.addEventListener('click', abrirFluxos);
  barraCasa.querySelector('[data-rua]')!.addEventListener('click', () => ponte.casa.sair());
  ponte.aoCasa = dentro => { barraCasa.hidden = !dentro; bVisao.hidden = dentro; raiz.classList.toggle('dentro', dentro); };
  raiz.append(topo, avisos, dica, barraCasa);
  setTimeout(() => dica.classList.add('some'), 12000);

  progresso.addEventListener('click', abrirPassaporte);
  bPasseio.addEventListener('click', comecarPasseio);
  bVisao.addEventListener('click', () => ponte.alternarVisao());
  bPerfil.addEventListener('click', abrirPerfil);
  bAjuda.addEventListener('click', abrirAjuda);
  ponte.emVisao = ligada => bVisao.setAttribute('aria-pressed', String(ligada));
  document.addEventListener('keydown', ev => {
    if (ponte.bloqueado || ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as Element | null)?.closest?.('input, textarea, select')) return;
    const k = ev.key.toLowerCase();
    if (k === 'p') abrirPassaporte();
    else if (k === 'g') comecarPasseio();
    else if (k === 'm') abrirFluxos();
    else if (k === 'u') abrirPerfil();
    else if (k === 'h' || k === '?') abrirAjuda();
  });
  estado.ouvir(desenhar);
  desenhar();
}

function desenhar() {
  const total = estado.estacoes.length;
  const feitas = estado.estacoes.filter(e => estado.visitou(e.id)).length;
  const pct = total ? Math.round((100 * feitas) / total) : 0;
  progresso.innerHTML = `🛂 <b>Passaporte</b> <span class="hud-barra" aria-hidden="true"><span style="width:${pct}%"></span></span>
    <span class="hud-conta">${feitas}/${total}</span>`;
  progresso.setAttribute('aria-label', `Passaporte: ${feitas} de ${total} estações carimbadas`);
}

export function toast(texto: string, tipo: '' | 'erro' | 'grande' = '') {
  const t = el('div', { class: `aviso ${tipo}` }, esc(texto));
  avisos.append(t);
  setTimeout(() => t.classList.add('saindo'), tipo === 'grande' ? 6000 : 3500);
  setTimeout(() => t.remove(), tipo === 'grande' ? 6600 : 4100);
}
