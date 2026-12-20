// Tour do primeiro acesso: 5 cartões curtos por cima do jogo. Aparece uma vez (fica marcado no navegador) e volta
// pelo botão "Rever o tour" da ajuda. Teclado: Enter/→ avança, Esc pula.
import { ponte } from './ponte';
import { el, esc } from './util';

const CHAVE = 'internet-tour-v2';
const PASSOS: [string, string, string][] = [
  ['🌐', 'Bem-vindo à cidade da internet', 'Cada lugar é uma estação que explica um pedaço da internet, de um jeito simples. Comece entrando na sua casa (a rede de casa fica lá dentro) e siga a fibra pelos postes até o provedor e a nuvem. Os pontinhos de luz nos cabos são dados viajando.'],
  ['🧍', 'Este é você', 'Ande com as setas ou W A S D, ou clique/toque no chão. Na frente de um prédio, aperte E (ou clique nele) para entrar.'],
  ['🛂', 'Seu passaporte', 'Em cada estação você lê, vê a animação e ganha um carimbo. A seta amarela aponta a próxima. Não tem prova nem nota.'],
  ['🚚', 'Passeio guiado', 'O passeio (G) mostra um pacote saindo da sua casa até a nuvem e voltando com o site. Dentro da casa, M mostra a mensagem andando pelos cabos e pelo Wi-Fi.'],
];

let caixa: HTMLElement;

export function montarTour(raiz: HTMLElement) {
  caixa = el('section', { class: 'tour', hidden: '', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'tour-titulo' });
  raiz.append(caixa);
  ponte.tour = () => mostrar(0);
  let visto = false;
  try { visto = !!localStorage.getItem(CHAVE); } catch { visto = true; }
  if (!visto) setTimeout(() => mostrar(0), 900);
}

function mostrar(i: number) {
  if (i >= PASSOS.length) { fechar(); return; }
  const [icone, titulo, texto] = PASSOS[i];
  ponte.bloqueado = true;
  caixa.hidden = false;
  caixa.innerHTML = `
    <span class="tour-icone" aria-hidden="true">${icone}</span>
    <div><h2 id="tour-titulo">${esc(titulo)}</h2><p>${esc(texto)}</p>
      <div class="tour-rodape"><span class="tour-pontos" aria-label="passo ${i + 1} de ${PASSOS.length}">${PASSOS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
        <button type="button" class="botao secundario" data-pular>Pular</button>
        <button type="button" class="botao" data-prox>${i === PASSOS.length - 1 ? 'Bora jogar' : 'Próximo'}</button></div></div>`;
  caixa.querySelector('[data-prox]')!.addEventListener('click', () => mostrar(i + 1));
  caixa.querySelector('[data-pular]')!.addEventListener('click', fechar);
  caixa.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); fechar(); } };
  (caixa.querySelector('[data-prox]') as HTMLButtonElement).focus();
}

function fechar() {
  caixa.hidden = true;
  caixa.onkeydown = null;
  ponte.bloqueado = false;
  try { localStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento: aparece de novo, tudo bem */ }
  ponte.focarJogo();
}
