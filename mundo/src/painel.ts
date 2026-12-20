// Painéis em HTML por cima do jogo: estação (explicação + animação + carimbo), lista de estações, ajuda e o
// passaporte completo. HTML de verdade para texto, leitor de tela e teclado; o boneco para enquanto um está aberto.
import { api, ErroApi } from './api';
import type { Predio } from './cidade';
import { estado } from './estado';
import { toast } from './hud';
import { iniciarPasseio } from './passeio';
import { ponte } from './ponte';
import type { Estacao } from './tipos';
import { el, esc } from './util';
import { montarAnimacao } from './animacao';

let fundo: HTMLDivElement;
let caixa: HTMLElement;
let corpo: HTMLDivElement;
let voltarFoco: HTMLElement | null = null;
let aoAtualizar: (() => void) | null = null;
let pararAnimacao: (() => void) | null = null;

export function montarPainel(raiz: HTMLElement) {
  fundo = el('div', { class: 'painel-fundo', hidden: '' });
  caixa = el('section', { class: 'painel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'painel-titulo', tabindex: '-1' });
  const fechar = el('button', { class: 'painel-fechar', type: 'button', 'aria-label': 'Fechar (Esc)' }, '×');
  corpo = el('div', { class: 'painel-corpo' });
  caixa.append(fechar, corpo);
  fundo.append(caixa);
  raiz.append(fundo);
  fechar.addEventListener('click', fecharPainel);
  fundo.addEventListener('mousedown', ev => { if (ev.target === fundo) fecharPainel(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !fundo.hidden) fecharPainel(); });
  estado.ouvir(() => aoAtualizar?.());
  ponte.abrirPredio = (p: Predio) => abrirEstacao(p.id);
}

/** Painel com conteúdo de fora (perfil): mesmo fundo, foco, Esc e atualização. */
export function abrirCustom(render: (c: HTMLDivElement) => void) {
  abrir(() => render(corpo));
}

function abrir(render: () => void) {
  if (fundo.hidden) voltarFoco = document.activeElement as HTMLElement;
  pararAnimacao?.();
  pararAnimacao = null;
  aoAtualizar = render;
  render();
  fundo.hidden = false;
  ponte.bloqueado = true;
  caixa.scrollTop = 0;
  caixa.focus();
}

export function fecharPainel() {
  pararAnimacao?.();
  pararAnimacao = null;
  fundo.hidden = true;
  aoAtualizar = null;
  ponte.bloqueado = false;
  (voltarFoco && document.body.contains(voltarFoco) ? voltarFoco : null)?.focus();
  ponte.focarJogo();
}

// ------------------------------------------------------------------ estação

export function abrirEstacao(id: string) {
  const e = estado.estacao(id);
  if (!e) return;
  abrir(() => renderEstacao(e));
}

function renderEstacao(e: Estacao) {
  pararAnimacao?.();
  const feita = estado.visitou(e.id);
  const lista = estado.estacoes;
  const i = lista.findIndex(x => x.id === e.id);
  const prox = lista[i + 1];
  corpo.innerHTML = `
    <header class="painel-cabeca"><span class="painel-icone" aria-hidden="true">${esc(e.icone)}</span>
      <div><h2 id="painel-titulo">${esc(e.nome)}</h2><p class="painel-sub">Estação ${i + 1} de ${lista.length} · ${esc(e.resumo)}</p></div></header>
    ${e.texto.map(p => `<p>${esc(p)}</p>`).join('')}
    <p class="analogia"><span aria-hidden="true">💡</span> ${esc(e.analogia)}</p>
    <h3 class="secao">Veja acontecendo</h3>
    <div class="anim-lugar"></div>
    ${e.setores?.length ? `<h3 class="secao">Quem trabalha num provedor</h3>
      <ul class="setores">${e.setores.map(s => `<li><span aria-hidden="true">${esc(s.icone)}</span><b>${esc(s.nome)}</b><small>${esc(s.faz)}</small></li>`).join('')}</ul>` : ''}
    <p class="curiosidade"><b>Você sabia?</b> ${esc(e.curiosidade)}</p>
    <div class="painel-rodape">
      ${feita ? '<span class="carimbo" aria-label="Estação carimbada">✅ Carimbada</span>'
              : '<button type="button" class="botao" data-carimbar>✅ Entendi! Carimbar o passaporte</button>'}
      ${prox ? `<button type="button" class="botao secundario" data-ir="${esc(prox.id)}">Próxima: ${esc(prox.icone)} ${esc(prox.nome)} ▶</button>` : ''}
    </div>`;
  pararAnimacao = montarAnimacao(corpo.querySelector('.anim-lugar')!, e);
  corpo.querySelector('[data-carimbar]')?.addEventListener('click', () => carimbar(e));
  corpo.querySelector<HTMLButtonElement>('[data-ir]')?.addEventListener('click', ev => irPara((ev.currentTarget as HTMLElement).dataset.ir!));
}

async function carimbar(e: Estacao) {
  const antes = estado.completo;
  try {
    const r = await api.visita(e.id);
    estado.visitadas(r.visitadas);
    ponte.celebrar(e.id);
    toast(`✅ ${e.nome}: carimbo no passaporte!`);
    if (!antes && estado.completo) {
      ponte.festa();
      abrir(renderCompleto);
    }
  } catch (err) {
    toast(err instanceof ErroApi ? err.message : 'Não deu para salvar agora.', 'erro');
  }
}

function irPara(id: string) {
  fecharPainel();
  ponte.irPara(id);
}

// ------------------------------------------------------------------ passaporte (lista), ajuda, final

export function abrirPassaporte() { abrir(renderPassaporte); }

function renderPassaporte() {
  const lista = estado.estacoes;
  const feitas = lista.filter(e => estado.visitou(e.id)).length;
  corpo.innerHTML = `
    <header class="painel-cabeca"><span class="painel-icone" aria-hidden="true">🛂</span>
      <div><h2 id="painel-titulo">Meu passaporte</h2><p class="painel-sub">${feitas} de ${lista.length} estações carimbadas</p></div></header>
    <p class="barra" aria-hidden="true"><span style="width:${Math.round((100 * feitas) / lista.length)}%"></span></p>
    <ol class="lista-estacoes">${lista.map(e => `
      <li class="${estado.visitou(e.id) ? 'feita' : ''}"><span class="ic" aria-hidden="true">${esc(e.icone)}</span>
        <span class="txt"><b>${esc(e.nome)}</b><small>${esc(e.resumo)}</small></span>
        <span class="acoes">${estado.visitou(e.id) ? '<span class="carimbo mini-carimbo" title="Carimbada">✅</span>' : ''}
          <button type="button" class="botao-link" data-ler="${esc(e.id)}">Ler aqui</button>
          <button type="button" class="botao-link" data-ir="${esc(e.id)}">Ir até lá</button></span></li>`).join('')}</ol>
    ${estado.dados.passeio ? `<p><button type="button" class="botao" data-passeio>🚚 Passeio: ${esc(estado.dados.passeio.nome)}</button></p>` : ''}`;
  corpo.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach(b => b.addEventListener('click', () => irPara(b.dataset.ir!)));
  corpo.querySelectorAll<HTMLButtonElement>('[data-ler]').forEach(b => b.addEventListener('click', () => abrirEstacao(b.dataset.ler!)));
  corpo.querySelector('[data-passeio]')?.addEventListener('click', comecarPasseio);
}

export function comecarPasseio() {
  if (!estado.dados.passeio) return;
  fecharPainel();
  iniciarPasseio(estado.dados.passeio);
}

export function abrirAjuda() {
  abrir(() => {
    corpo.innerHTML = `
      <header class="painel-cabeca"><span class="painel-icone" aria-hidden="true">❔</span>
        <div><h2 id="painel-titulo">Como jogar</h2><p class="painel-sub">Sem prova e sem nota: é só explorar.</p></div></header>
      <ul class="ajuda">
        <li>Ande com as <kbd>setas</kbd> ou <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, ou clique/toque no chão.</li>
        <li>Na frente de uma estação, aperte <kbd>E</kbd> (ou clique no prédio) para entrar.</li>
        <li>Leia, veja a animação e carimbe o passaporte. A seta amarela aponta a próxima estação.</li>
        <li><kbd>P</kbd> passaporte (dá para ler tudo sem andar) · <kbd>G</kbd> passeio guiado · <kbd>V</kbd> ver a cidade inteira · <kbd>U</kbd> avatar · <kbd>H</kbd> ajuda.</li>
      </ul>
      <p><button type="button" class="botao secundario" data-tour>Rever as boas-vindas</button></p>`;
    corpo.querySelector('[data-tour]')!.addEventListener('click', () => { fecharPainel(); ponte.tour(); });
  });
}

function renderCompleto() {
  corpo.innerHTML = `
    <div class="concluido">
      <p class="trofeu" aria-hidden="true">🏆</p>
      <h2 id="painel-titulo">Passaporte completo, ${esc(estado.dados.pessoa.nome)}!</h2>
      <p>Você passou por todas as estações: da sua casa até a nuvem. Agora você sabe o caminho que um site faz até o seu celular.</p>
      <p class="lista-botoes">${estado.dados.passeio ? '<button type="button" class="botao" data-passeio>🚚 Fazer o passeio completo</button>' : ''}
        <button type="button" class="botao secundario" data-fechar>Continuar explorando</button></p>
    </div>`;
  corpo.querySelector('[data-passeio]')?.addEventListener('click', comecarPasseio);
  corpo.querySelector('[data-fechar]')!.addEventListener('click', fecharPainel);
}
