// Planta da cidade, seguindo o caminho físico da internet: a casa (que se abre por dentro) no bairro, o drop até a
// CTO no poste, a fibra pelos postes até a caixa de emenda e o provedor (empresa + datacenter com o DNS), e dali o
// backbone (torres) até a internet: PTT, provedores de conteúdo, operadora com o cabo submarino e a nuvem.
// Tudo em tiles de 16 px; a planta diz o chão, onde dá para andar, os prédios e os cabos.
import { TILE, T, TOPO_POSTE, TOPO_TORRE, rng, type Estilo } from './arte';

export interface Predio {
  id: string;                           // lugar (o passeio usa estes ids)
  estacao: string;                      // estação que abre (a casa abre a cena por dentro)
  nome: string;
  icone: string;
  estilo: Estilo;
  x: number; y: number;                 // centro da base (px)
  porta: { x: number; y: number };      // ponto em frente à porta (onde o boneco para)
  poste?: string;                       // textura do poste com a caixa (CTO, CEO): não é prédio
}
export interface Placa { x: number; y: number; texto: string }
export interface Decoracao { chave: string; x: number; y: number }
export type TipoCabo = 'drop' | 'fibra' | 'backbone' | 'submarino' | 'chao';
export interface Cabo { tipo: TipoCabo; pts: { x: number; y: number }[] }
export interface Planta {
  largura: number; altura: number;      // em tiles
  chao: number[][];
  livre: boolean[][];
  predios: Predio[];
  placas: Placa[];
  decoracao: Decoracao[];
  postes: { x: number; y: number; tipo: 'poste' | 'torre' }[];
  cabos: Cabo[];
  inicio: { x: number; y: number };
}

const W = 96, H = 70;
export const AV = 62;                   // avenida: tiles AV-1 e AV
const RUA_BAIRRO = 61, RUA_PROVEDOR = 37, BULEVAR = 13;   // linhas das ruas (2 tiles de altura)
const BASE_NUVEM = BULEVAR - 1;

type Lugar = { id: string; estacao: string; nome: string; icone: string; estilo: Estilo; x: number; base: number };
const PREDIOS: Lugar[] = [
  { id: 'casa', estacao: 'casa', nome: 'Sua casa (entre!)', icone: '🏠', estilo: 'cliente', x: 30, base: RUA_BAIRRO },
  { id: 'provedor', estacao: 'provedor', nome: 'Provedor (empresa)', icone: '🏢', estilo: 'praca', x: 52, base: RUA_PROVEDOR },
  { id: 'datacenter', estacao: 'datacenter', nome: 'Datacenter do provedor', icone: '🗄️', estilo: 'provedor', x: 70, base: RUA_PROVEDOR },
  { id: 'dns', estacao: 'dns', nome: 'Servidor DNS', icone: '📒', estilo: 'servidores', x: 78, base: RUA_PROVEDOR },
  { id: 'operadoras', estacao: 'operadoras', nome: 'Operadora de trânsito', icone: '🕸️', estilo: 'operadora', x: 24, base: BASE_NUVEM },
  { id: 'netflix', estacao: 'conteudo', nome: 'Netflix', icone: '🎬', estilo: 'acs', x: 36, base: BASE_NUVEM },
  { id: 'google', estacao: 'conteudo', nome: 'Google / YouTube', icone: '🔎', estilo: 'ia', x: 46, base: BASE_NUVEM },
  { id: 'ptt', estacao: 'ptt', nome: 'PTT (IX.br)', icone: '🔀', estilo: 'estacao', x: AV, base: BASE_NUVEM },
  { id: 'meta', estacao: 'conteudo', nome: 'Meta', icone: '💬', estilo: 'bd', x: 76, base: BASE_NUVEM },
  { id: 'nuvem', estacao: 'nuvem', nome: 'A nuvem', icone: '☁️', estilo: 'internet', x: 87, base: BASE_NUVEM },
];
const VIZINHAS = [14, 20, 42, 48];
const POSTES_NO: { id: string; estacao: string; nome: string; icone: string; textura: string; x: number; y: number; porta: [number, number] }[] = [
  { id: 'cto', estacao: 'cto', nome: 'CTO (no poste)', icone: '📦', textura: 'no-cto', x: 35, y: 64, porta: [35, 62] },
  { id: 'ceo', estacao: 'ceo', nome: 'Caixa de emenda', icone: '🧰', textura: 'no-ceo', x: AV + 2, y: 50, porta: [AV, 50] },
];

export function montarPlanta(): Planta {
  const sorte = rng(11);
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

  // a internet lá em cima (céu), o mar a oeste, o terreno do provedor e as ruas
  pintar(14, 1, W - 15, 18, T.nuvem);
  pintar(0, 0, 11, 46, T.agua);
  bloquear(0, 0, 11, 46);
  pintar(11, 0, 1, 46, T.areia);
  pintar(46, 29, 38, 12, T.concreto);
  pintar(10, RUA_BAIRRO, AV - 9, 2, T.rua);
  pintar(AV - 1, BULEVAR, 2, RUA_BAIRRO - BULEVAR + 2, T.rua);
  pintar(48, RUA_PROVEDOR, 34, 2, T.rua);
  pintar(18, BULEVAR, 74, 2, T.rua);

  const predios: Predio[] = [];
  const decoracao: Decoracao[] = [];
  for (const l of PREDIOS) {
    bloquear(l.x - 2, l.base - 4, 4, 4);
    predios.push({ id: l.id, estacao: l.estacao, nome: l.nome, icone: l.icone, estilo: l.estilo,
                   x: l.x * TILE, y: l.base * TILE, porta: { x: l.x * TILE, y: (l.base + 1) * TILE } });
  }
  for (const vx of VIZINHAS) {
    bloquear(vx - 2, RUA_BAIRRO - 4, 4, 4);
    decoracao.push({ chave: 'predio-cliente', x: vx * TILE, y: RUA_BAIRRO * TILE });
  }
  for (const p of POSTES_NO) {
    bloquear(p.x, p.y - 1, 1, 1);
    predios.push({ id: p.id, estacao: p.estacao, nome: p.nome, icone: p.icone, estilo: 'acesso', poste: p.textura,
                   x: p.x * TILE + 8, y: p.y * TILE, porta: { x: p.porta[0] * TILE + 8, y: p.porta[1] * TILE + 8 } });
  }

  // ---- cabos
  const postes: Planta['postes'] = [];
  const topo = (x: number, y: number, tipo: 'poste' | 'torre' = 'poste') => ({ x, y: y - (tipo === 'torre' ? TOPO_TORRE : TOPO_POSTE) });
  const cto = predios.find(p => p.id === 'cto')!, ceo = predios.find(p => p.id === 'ceo')!;
  const dc = predios.find(p => p.id === 'datacenter')!, ptt = predios.find(p => p.id === 'ptt')!;
  const casa = predios.find(p => p.id === 'casa')!;
  // drop: da parede da casa até a CTO
  const drop = [{ x: casa.x + 22, y: casa.y - 30 }, topo(cto.x, cto.y)];
  // fibra: CTO → postes pela rua → sobe a avenida → caixa de emenda → datacenter (lá fica a OLT)
  const fibra = [topo(cto.x, cto.y)];
  for (let x = 40; x <= AV + 2; x += 6) { const px = x * TILE + 8; postes.push({ x: px, y: 64 * TILE, tipo: 'poste' }); fibra.push(topo(px, 64 * TILE)); }
  for (let y = 58; y > 50; y -= 6) { postes.push({ x: ceo.x, y: y * TILE, tipo: 'poste' }); fibra.push(topo(ceo.x, y * TILE)); }
  fibra.push(topo(ceo.x, ceo.y));
  postes.push({ x: ceo.x, y: 44 * TILE, tipo: 'poste' }); fibra.push(topo(ceo.x, 44 * TILE));
  fibra.push({ x: dc.x - 10, y: dc.y - 52 });
  // backbone: datacenter → torres → PTT, lá em cima
  const backbone = [{ x: dc.x + 10, y: dc.y - 52 }];
  for (const y of [28, 20]) { const t = { x: (AV + 4) * TILE, y: y * TILE }; postes.push({ ...t, tipo: 'torre' }); backbone.push(topo(t.x, t.y, 'torre')); }
  backbone.push({ x: ptt.x + 12, y: ptt.y - 50 });
  // na internet: todos ligados pelo bulevar (cabo no chão) e o cabo submarino até o mar
  const chaoNet = { tipo: 'chao' as TipoCabo, pts: [{ x: 24 * TILE, y: (BULEVAR + 2) * TILE + 4 }, { x: 87 * TILE, y: (BULEVAR + 2) * TILE + 4 }] };
  const op = predios.find(p => p.id === 'operadoras')!;
  const sub = { tipo: 'submarino' as TipoCabo, pts: [{ x: op.x - 30, y: op.y - 8 }, { x: 13 * TILE, y: op.y - 8 }, { x: 13 * TILE, y: 30 * TILE }, { x: 2 * TILE, y: 30 * TILE }] };
  // a mesma CTO atende as casas vizinhas da rua (cada uma com o seu drop)
  const dropsVizinhas = [20, 42].map(vx => ({ tipo: 'drop' as TipoCabo, pts: [{ x: vx * TILE + 22, y: RUA_BAIRRO * TILE - 30 }, topo(cto.x, cto.y)] }));
  const cabos: Cabo[] = [{ tipo: 'drop', pts: drop }, ...dropsVizinhas, { tipo: 'fibra', pts: fibra }, { tipo: 'backbone', pts: backbone }, chaoNet, sub];
  for (const p of postes) bloquear(Math.floor(p.x / TILE), Math.floor(p.y / TILE) - 1, 1, 1);

  const placas: Placa[] = [
    { x: 12 * TILE, y: 54 * TILE, texto: '🏡 Seu bairro: comece pela sua casa' },
    { x: 38 * TILE, y: 66 * TILE, texto: '🔌 A fibra do provedor, pelos postes' },
    { x: 47 * TILE, y: 30 * TILE, texto: '🏢 O provedor: empresa e datacenter' },
    { x: 16 * TILE, y: 2 * TILE, texto: '🌐 A internet: PTT, conteúdo, operadoras e a nuvem' },
  ];

  // enfeites: árvores longe das ruas e dos prédios; nuvens no céu
  for (const [x, y] of [[30, 4], [56, 3], [80, 5], [44, 6]]) decoracao.push({ chave: 'nuvem-ceu', x: x * TILE, y: y * TILE });
  const ocupado = (x: number, y: number) => {
    for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      const t = chao[y + dy]?.[x + dx];
      if (t === undefined || ![T.grama, T.grama2, T.grama3].includes(t as 0 | 1 | 2) || !livre[y + dy][x + dx]) return true;
    }
    return y >= 62 && y <= 66 && x >= 33 && x <= AV + 4;    // embaixo dos postes da fibra
  };
  for (let i = 0; i < 320; i++) {
    const x = 2 + Math.floor(sorte() * (W - 4)), y = 2 + Math.floor(sorte() * (H - 4));
    if (!ocupado(x, y)) decoracao.push({ chave: sorte() < 0.8 ? 'arvore' : 'flor', x: x * TILE + 8, y: (y + 1) * TILE });
  }
  return { largura: W, altura: H, chao, livre, predios, placas, decoracao, postes, cabos,
           inicio: { x: casa.porta.x, y: casa.porta.y + 8 } };
}

/** A* em grade (8 vizinhos, sem cortar quina). Devolve os centros dos tiles do caminho, sem o primeiro. */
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
