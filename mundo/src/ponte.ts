// Ponte entre as cenas (Phaser) e a interface em HTML (HUD e painéis), sem um importar o outro.
import type { Planta, Predio } from './cidade';
import type { Roteiro } from './tipos';

export const ponte = {
  /** a interface está com um painel aberto: o boneco não anda pelo teclado */
  bloqueado: false,
  predios: new Map<string, Predio>(),
  /** anda até a estação (na cidade ou dentro da casa) e abre */
  irParaEstacao: (_id: string) => {},
  abrirEstacao: (_id: string) => {},
  celebrar: (_estacao: string) => {},
  festa: () => {},
  focarJogo: () => {},
  alternarVisao: () => {},
  emVisao: (_ligada: boolean) => {},
  aoCriarCidade: (_planta: Planta) => {},
  repintarAvatar: () => {},
  // roteiro guiado: a cena ativa (cidade ou casa) anda com a mensagem; a legenda em HTML conta cada passo
  roteiro: { iniciar: (_r: Roteiro) => {}, proximo: () => {}, sair: () => {} },
  aoPasso: (_i: number, _total: number, _onde: string, _texto: string) => {},
  aoFimRoteiro: (_completo: boolean) => {},
  tour: () => {},
  // casa por dentro
  casa: { ativa: false, entrar: (_depois?: string) => {}, sair: () => {}, irAte: (_estacao: string) => {} },
  aoCasa: (_dentro: boolean) => {},
};
