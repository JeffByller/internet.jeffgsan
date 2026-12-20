// Ponte entre a cena (Phaser) e a interface em HTML (HUD e painéis), sem um importar o outro.
import type { Planta, Predio } from './cidade';
import type { Passeio } from './tipos';

export const ponte = {
  /** a interface está com um painel aberto: o boneco não anda pelo teclado */
  bloqueado: false,
  predios: new Map<string, Predio>(),
  irPara: (_id: string) => {},
  abrirPredio: (_p: Predio) => {},
  celebrar: (_id: string) => {},
  festa: () => {},
  focarJogo: () => {},
  alternarVisao: () => {},
  emVisao: (_ligada: boolean) => {},
  aoCriarCidade: (_planta: Planta) => {},
  repintarAvatar: () => {},
  // passeio guiado: a cena anda com o pacote pela avenida, a legenda em HTML conta cada passo
  passeio: { iniciar: (_p: Passeio) => {}, proximo: () => {}, sair: () => {} },
  aoPasso: (_i: number, _total: number, _onde: string, _texto: string) => {},
  aoFimPasseio: (_completo: boolean) => {},
  tour: () => {},
};
