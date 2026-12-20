// Planta da cidade: uma avenida que sobe da praça (onde a pessoa nasce) até a nuvem, com as estações dos dois
// lados, em ordem de visita (casa → DHCP → IP fixo → DNS → VLAN → IPv4/IPv6 → provedor → operadoras → nuvem).
// Tudo em tiles de 16 px; a planta diz o chão, onde dá para andar e onde fica cada prédio.
import { TILE, T, rng, type Estilo } from './arte';
import type { Estacao } from './tipos';

export interface Predio {
  id: string;
  nome: string;
  icone: string;
  estilo: Estilo;
  x: number; y: number;                 // centro da base (px)
  porta: { x: number; y: number };      // ponto em frente à porta (onde o boneco para)
}
export interface Placa { x: number; y: number; texto: string }
export interface Decoracao { chave: string; x: number; y: number }
export interface Planta {
  largura: number; altura: number;      // em tiles
  chao: number[][];
  livre: boolean[][];
  predios: Predio[];
  placas: Placa[];
  decoracao: Decoracao[];
  postes: { x: number; y: number }[];   // fibra aérea subindo a avenida
  submarino: { x: number; y: number }[];
  inicio: { x: number; y: number };
}

const W = 80, H = 68;
export const AV = 40;                    // avenida: tiles AV-1 e AV (o centro dela é AV * TILE)
const ESQ = 22, DIR = 58;
/** Onde fica cada estação: coluna (tile) e linha da base do prédio. */
const LUGAR: Record<string, { x: number; base: number; estilo: Estilo }> = {
  casa: { x: DIR, base: 58, estilo: 'cliente' },
  dhcp: { x: ESQ, base: 58, estilo: 'interna' },
  'ip-fixo': { x: DIR, base: 48, estilo: 'praca' },
  dns: { x: ESQ, base: 48, estilo: 'bd' },
  vlan: { x: DIR, base: 38, estilo: 'acs' },
  enderecos: { x: ESQ, base: 38, estilo: 'transporte' },
  provedor: { x: DIR, base: 28, estilo: 'provedor' },
  operadoras: { x: ESQ, base: 28, estilo: 'operadora' },
  nuvem: { x: AV, base: 14, estilo: 'internet' },
};
const BAIRROS: [number, string][] = [
  [54, '🏡 A rede da sua casa'], [44, '🏘️ Endereços e nomes'], [34, '🏙️ Redes separadas e endereços'],
  [24, '🏢 Provedor e operadoras'], [17, '☁️ A nuvem'],
];

export function montarPlanta(estacoes: Estacao[]): Planta {
  const sorte = rng(7);
  const chao: number[][] = [], livre: boolean[][] = [];
  for (let y = 0; y < H; y++) {
    chao.push([]); livre.push([]);
    for (let x = 0; x < W; x++) {
      const r = sorte();
      chao[y].push(r < 0.08 ? T.grama3 : r < 0.3 ? T.grama2 : T.grama);
      livre[y].push(x > 0 && y > 0 && x < W - 1 && y < H - 1);
    }
  }
  const pintar = (x0: number, y0: number, w: number, h: number, t: number) => {
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++)
      for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) chao[y][x] = t;
  };
  const bloquear = (x0: number, y0: number, w: number, h: number) => {
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++)
      for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) livre[y][x] = false;
  };

  // céu da nuvem no topo e o mar a oeste (os cabos submarinos chegam por ele)
  pintar(26, 1, 28, 15, T.nuvem);
  pintar(0, 0, 9, 40, T.agua);
  bloquear(0, 0, 9, 40);
  pintar(9, 0, 1, 40, T.areia);
  // praça (sul) e avenida
  pintar(31, 60, 18, 6, T.praca);
  pintar(AV - 1, 15, 2, 46, T.rua);
  const placas: Placa[] = [{ x: 32 * TILE, y: 64 * TILE + 4, texto: '🌐 Praça de partida: suba a avenida!' }];
  for (const [y, texto] of BAIRROS) placas.push({ x: (AV + 2) * TILE, y: y * TILE, texto });

  const predios: Predio[] = [];
  for (const e of estacoes) {
    const l = LUGAR[e.id];
    if (!l) continue;
    if (e.id !== 'nuvem') {
      // rua do prédio até a avenida, na frente da porta
      const [a, b] = l.x < AV ? [l.x, AV] : [AV, l.x];
      pintar(a - 1, l.base, b - a + 2, 2, T.rua);
      pintar(l.x - 3, l.base - 5, 6, 5, l.estilo === 'provedor' || l.estilo === 'operadora' ? T.concreto : T.calcada);
    }
    bloquear(l.x - 2, l.base - 4, 4, 4);
    predios.push({ id: e.id, nome: e.nome, icone: e.icone, estilo: l.estilo,
                   x: l.x * TILE, y: l.base * TILE, porta: { x: l.x * TILE, y: (l.base + 1) * TILE } });
  }

  // enfeites: árvores longe das ruas e dos prédios; bancos e fonte na praça; nuvens no céu
  const decoracao: Decoracao[] = [
    { chave: 'fonte', x: 45 * TILE, y: 64 * TILE }, { chave: 'banco', x: 34 * TILE, y: 62 * TILE }, { chave: 'banco', x: 47 * TILE, y: 61 * TILE },
    { chave: 'nuvem-ceu', x: 31 * TILE, y: 5 * TILE }, { chave: 'nuvem-ceu', x: 49 * TILE, y: 4 * TILE }, { chave: 'nuvem-ceu', x: 36 * TILE, y: 3 * TILE },
  ];
  const ocupado = (x: number, y: number) => {
    for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      const t = chao[y + dy]?.[x + dx];
      if (t === undefined || ![T.grama, T.grama2, T.grama3].includes(t as 0 | 1 | 2) || !livre[y + dy][x + dx]) return true;
    }
    return false;
  };
  for (let i = 0; i < 260; i++) {
    const x = 2 + Math.floor(sorte() * (W - 4)), y = 2 + Math.floor(sorte() * (H - 4));
    if (!ocupado(x, y)) decoracao.push({ chave: sorte() < 0.8 ? 'arvore' : 'flor', x: x * TILE + 8, y: (y + 1) * TILE });
  }

  // fibra aérea: postes do lado da avenida, da praça até a nuvem
  const postes: { x: number; y: number }[] = [];
  for (let y = 60; y >= 16; y -= 5) postes.push({ x: (AV + 1) * TILE + 10, y: y * TILE });
  const op = LUGAR.operadoras;
  const submarino = [{ x: (op.x - 2) * TILE, y: (op.base - 1) * TILE }, { x: 12 * TILE, y: (op.base - 1) * TILE },
                     { x: 12 * TILE, y: 12 * TILE }, { x: 2 * TILE, y: 12 * TILE }];
  return { largura: W, altura: H, chao, livre, predios, placas, decoracao, postes, submarino, inicio: { x: AV * TILE, y: 62 * TILE } };
}

export function caminho(livre: boolean[][], de: { x: number; y: number }, para: { x: number; y: number }): { x: number; y: number }[] {
  const H = livre.length, W = livre[0].length;
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && livre[y][x];
  let alvo = para;
  if (!ok(alvo.x, alvo.y)) {
    // destino bloqueado (ex.: clicou num prédio): o tile livre mais perto
    let melhor: { x: number; y: number } | null = null, dMin = Infinity;
    for (let r = 1; r < 8 && !melhor; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const x = para.x + dx, y = para.y + dy;
          if (ok(x, y) && dx * dx + dy * dy < dMin) { dMin = dx * dx + dy * dy; melhor = { x, y }; }
        }
    if (!melhor) return [];
    alvo = melhor;
  }
  if (!ok(de.x, de.y)) return [];
  const chave = (x: number, y: number) => y * W + x;
  const g = new Map<number, number>([[chave(de.x, de.y), 0]]);
  const veio = new Map<number, number>();
  const aberto = new Heap();
  aberto.por(0, de.x, de.y);
  const h = (x: number, y: number) => Math.hypot(x - alvo.x, y - alvo.y);
  const fechado = new Set<number>();
  let passos = 0;
  while (aberto.tamanho && passos++ < 80000) {
    const [, x, y] = aberto.tirar();
    const k = chave(x, y);
    if (fechado.has(k)) continue;
    fechado.add(k);
    if (x === alvo.x && y === alvo.y) {
      const res: { x: number; y: number }[] = [];
      let c = k;
      while (veio.has(c)) { res.push({ x: (c % W) * TILE + 8, y: Math.floor(c / W) * TILE + 8 }); c = veio.get(c)!; }
      return res.reverse();
    }
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (!ok(nx, ny) || (dx && dy && (!ok(x + dx, y) || !ok(x, y + dy)))) continue;
        const nk = chave(nx, ny);
        const ng = g.get(k)! + (dx && dy ? 1.414 : 1);
        if (ng < (g.get(nk) ?? Infinity)) {
          g.set(nk, ng);
          veio.set(nk, k);
          aberto.por(ng + h(nx, ny), nx, ny);
        }
      }
  }
  return [];
}

/** Fila de prioridade (heap binário de mínimo) para o A*. */
class Heap {
  private itens: [number, number, number][] = [];
  get tamanho() { return this.itens.length; }
  por(f: number, x: number, y: number) {
    const a = this.itens;
    a.push([f, x, y]);
    let i = a.length - 1;
    while (i > 0) {
      const pai = (i - 1) >> 1;
      if (a[pai][0] <= a[i][0]) break;
      [a[pai], a[i]] = [a[i], a[pai]];
      i = pai;
    }
  }
  tirar(): [number, number, number] {
    const a = this.itens;
    const topo = a[0];
    const ult = a.pop()!;
    if (a.length) {
      a[0] = ult;
      let i = 0;
      for (;;) {
        const e = 2 * i + 1, d = e + 1;
        let m = i;
        if (e < a.length && a[e][0] < a[m][0]) m = e;
        if (d < a.length && a[d][0] < a[m][0]) m = d;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return topo;
  }
}
