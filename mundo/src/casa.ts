// A casa por dentro: cômodos, onde fica cada objeto (e qual estação ele abre) e os cabos/Wi-Fi entre eles.
// A mensagem dos fluxos_casa (conteudo/estacoes.json) anda só entre objetos ligados aqui.
import { TILE } from './arte';

export const CASA_W = 30, CASA_H = 18;
/** porta de saída (2 tiles na parede de baixo) */
export const CASA_PORTA = { x: 22, y: CASA_H - 1 };

export type ObjId = 'quadro' | 'ont' | 'roteador' | 'switch' | 'impressora' | 'tv' | 'celular' | 'wifi' | 'notebook' | 'saida';
export interface Obj {
  id: ObjId; nome: string; textura: string;
  tx: number; ty: number;          // base do objeto (tile)
  uso: [number, number];           // onde o boneco para para usar (tile)
  estacao?: string;                // estação que abre (sem: só aparece nos fluxos)
}

export const OBJS: Obj[] = [
  { id: 'quadro', nome: 'A rede da casa', textura: 'quadro', tx: 25, ty: 11, uso: [25, 12], estacao: 'casa' },
  { id: 'ont', nome: 'ONT', textura: 'eq-ont', tx: 19, ty: 3, uso: [19, 4], estacao: 'ont' },
  { id: 'roteador', nome: 'Roteador', textura: 'eq-roteador', tx: 23, ty: 3, uso: [23, 4], estacao: 'roteador' },
  { id: 'switch', nome: 'Switch (VLAN)', textura: 'eq-switch', tx: 27, ty: 3, uso: [27, 4], estacao: 'vlan' },
  { id: 'impressora', nome: 'Impressora (IP fixo)', textura: 'eq-impressora', tx: 27, ty: 8, uso: [26, 7], estacao: 'ip-fixo' },
  { id: 'tv', nome: 'TV', textura: 'tv', tx: 6, ty: 3, uso: [6, 4] },
  { id: 'celular', nome: 'Celular (DHCP)', textura: 'eq-celular', tx: 11, ty: 7, uso: [11, 8], estacao: 'dhcp' },
  { id: 'wifi', nome: 'Wi-Fi', textura: 'eq-ap', tx: 8, ty: 11, uso: [8, 12], estacao: 'wifi' },
  { id: 'notebook', nome: 'Notebook (IPv4/IPv6)', textura: 'eq-notebook', tx: 4, ty: 15, uso: [4, 16], estacao: 'enderecos' },
];

/** Ligações: cabo (desenhado no chão), fibra (até a parede, para a rua) ou wifi (ondas, sem cabo). */
export const LIGACOES: [ObjId, ObjId, 'cabo' | 'fibra' | 'wifi'][] = [
  ['ont', 'saida', 'fibra'], ['ont', 'roteador', 'cabo'], ['roteador', 'switch', 'cabo'], ['switch', 'tv', 'cabo'],
  ['switch', 'impressora', 'cabo'], ['roteador', 'wifi', 'cabo'], ['roteador', 'celular', 'wifi'], ['wifi', 'notebook', 'wifi'],
];

/** Centro (px) de um objeto: onde o cabo prende e por onde a mensagem passa. */
export function centroObj(id: ObjId): { x: number; y: number } {
  if (id === 'saida') return { x: 19 * TILE + 8, y: 6 };       // furo da fibra na parede de cima, acima da ONT
  const o = OBJS.find(x => x.id === id)!;
  return { x: o.tx * TILE + 8, y: o.ty * TILE - 5 };
}

/** Caminho do cabo entre dois objetos (em L, pelo chão); wifi é reto. */
export function trechoObj(a: ObjId, b: ObjId): { x: number; y: number }[] {
  const lig = LIGACOES.find(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const pa = centroObj(a), pb = centroObj(b);
  if (!lig || lig[2] === 'wifi') return [pa, pb];
  if (lig[2] === 'fibra') return [pa, pb];
  // sai para baixo do equipamento, anda no chão e sobe no outro (cada cabo na sua faixa, para não se sobreporem)
  const chaoY = Math.max(pa.y, pb.y) + 8 + 5 * LIGACOES.indexOf(lig);
  return [pa, { x: pa.x, y: chaoY }, { x: pb.x, y: chaoY }, pb];
}
