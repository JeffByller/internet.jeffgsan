// Pixel art do mundo, desenhada em código (sem arquivo de imagem de terceiro): chão, ruas, árvores, prédios,
// o boneco e os balões. Tudo em texturas do Phaser criadas no Boot. Tile de 16 px; a câmera amplia sem borrar.
import Phaser from 'phaser';
import type { Avatar } from './tipos';

export const TILE = 16;

/** Índices do tileset do chão (ordem das peças na textura "tiles"). */
export const T = {
  grama: 0, grama2: 1, grama3: 2, concreto: 3, nuvem: 4, rua: 5, terra: 6, lab: 7, praca: 8, calcada: 9,
  ruaFibra: 10, gramaEscura: 11, ruaLan: 12, bloqueio: 13, agua: 14, areia: 15, madeira: 16, parede: 17, tapete: 18, porta: 19,
} as const;
const N_TILES = 20;

type Ctx = CanvasRenderingContext2D;

function rng(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ret(ctx: Ctx, x: number, y: number, w: number, h: number, cor: string) {
  ctx.fillStyle = cor;
  ctx.fillRect(x, y, w, h);
}

/** Pontinhos de textura num retângulo (grama, terra, concreto). */
function salpicar(ctx: Ctx, ox: number, oy: number, cores: string[], n: number, semente: number) {
  const r = rng(semente);
  for (let i = 0; i < n; i++) ret(ctx, ox + Math.floor(r() * TILE), oy + Math.floor(r() * TILE), 1, 1, cores[i % cores.length]);
}

function desenharTiles(cena: Phaser.Scene) {
  // desenha numa tela de rascunho e depois copia cada peça com 1 px repetido em volta (extrusão):
  // sem isso, com zoom não inteiro, a peça vizinha do atlas vaza como um risco fino entre os tiles
  const rascunho = document.createElement('canvas');
  rascunho.width = TILE * N_TILES;
  rascunho.height = TILE;
  const ctx = rascunho.getContext('2d')!;
  const peca = (i: number, fn: (ox: number) => void) => fn(i * TILE);

  peca(T.grama, o => { ret(ctx, o, 0, 16, 16, '#7cc56b'); salpicar(ctx, o, 0, ['#6db35d', '#8fd47c'], 18, 1); });
  peca(T.grama2, o => { ret(ctx, o, 0, 16, 16, '#7cc56b'); salpicar(ctx, o, 0, ['#6db35d', '#8fd47c', '#5fa352'], 24, 2);
    ret(ctx, o + 4, 9, 1, 2, '#4f9446'); ret(ctx, o + 5, 8, 1, 3, '#4f9446'); });
  peca(T.grama3, o => { ret(ctx, o, 0, 16, 16, '#7cc56b'); salpicar(ctx, o, 0, ['#6db35d'], 12, 3);
    ret(ctx, o + 10, 4, 2, 2, '#f7e26b'); ret(ctx, o + 3, 12, 2, 2, '#f4a3c0'); });
  peca(T.concreto, o => { ret(ctx, o, 0, 16, 16, '#c9ced6'); ret(ctx, o, 15, 16, 1, '#b4bac4'); ret(ctx, o + 15, 0, 1, 16, '#b4bac4');
    salpicar(ctx, o, 0, ['#bfc5ce', '#d4d8de'], 10, 4); });
  peca(T.nuvem, o => { ret(ctx, o, 0, 16, 16, '#bfe3f7'); salpicar(ctx, o, 0, ['#d7eefb', '#ffffff'], 16, 5); });
  peca(T.rua, o => { ret(ctx, o, 0, 16, 16, '#5b6270'); salpicar(ctx, o, 0, ['#545b68', '#646b79'], 14, 6); });
  peca(T.terra, o => { ret(ctx, o, 0, 16, 16, '#c9a46b'); salpicar(ctx, o, 0, ['#b8925a', '#d6b47e'], 20, 7); });
  peca(T.lab, o => { ret(ctx, o, 0, 16, 16, '#e9e2d4'); ret(ctx, o, 0, 8, 8, '#ddd4c2'); ret(ctx, o + 8, 8, 8, 8, '#ddd4c2'); });
  peca(T.praca, o => { ret(ctx, o, 0, 16, 16, '#d8c8a8'); ret(ctx, o, 7, 16, 1, '#c3b290'); ret(ctx, o + 7, 0, 1, 7, '#c3b290');
    ret(ctx, o + 15, 8, 1, 8, '#c3b290'); ret(ctx, o, 15, 16, 1, '#c3b290'); });
  peca(T.calcada, o => { ret(ctx, o, 0, 16, 16, '#d9dde3'); ret(ctx, o, 15, 16, 1, '#c3c8d0'); ret(ctx, o + 15, 0, 1, 16, '#c3c8d0'); });
  peca(T.ruaFibra, o => { ret(ctx, o, 0, 16, 16, '#5b6270'); salpicar(ctx, o, 0, ['#545b68'], 10, 8);
    ret(ctx, o + 7, 2, 2, 5, '#f28c28'); ret(ctx, o + 7, 10, 2, 5, '#f28c28'); });
  peca(T.gramaEscura, o => { ret(ctx, o, 0, 16, 16, '#5f9e55'); salpicar(ctx, o, 0, ['#558f4c', '#6aab60'], 20, 9); });
  peca(T.ruaLan, o => { ret(ctx, o, 0, 16, 16, '#8a8f9a'); salpicar(ctx, o, 0, ['#80858f'], 10, 10);
    ret(ctx, o + 7, 3, 2, 3, '#4aa3df'); ret(ctx, o + 7, 10, 2, 3, '#4aa3df'); });
  peca(T.bloqueio, o => { ret(ctx, o, 0, 16, 16, '#000000'); });
  peca(T.agua, o => { ret(ctx, o, 0, 16, 16, '#3d8fd1'); salpicar(ctx, o, 0, ['#4a9ddc', '#3584c4'], 16, 11);
    ret(ctx, o + 2, 5, 5, 1, '#8fcaf2'); ret(ctx, o + 9, 11, 5, 1, '#8fcaf2'); });
  peca(T.madeira, o => { ret(ctx, o, 0, 16, 16, '#c08a55'); for (const y of [3, 7, 11, 15]) ret(ctx, o, y, 16, 1, '#a8733f');
    ret(ctx, o + 5, 0, 1, 4, '#a8733f'); ret(ctx, o + 12, 4, 1, 4, '#a8733f'); ret(ctx, o + 3, 8, 1, 4, '#a8733f'); ret(ctx, o + 10, 12, 1, 4, '#a8733f'); });
  peca(T.parede, o => { ret(ctx, o, 0, 16, 16, '#e8dcc8'); ret(ctx, o, 0, 16, 3, '#6b4a2c'); ret(ctx, o, 13, 16, 3, '#cdbfa6'); });
  peca(T.tapete, o => { ret(ctx, o, 0, 16, 16, '#7fa7d9'); salpicar(ctx, o, 0, ['#729bce', '#8cb2e2'], 20, 13); });
  peca(T.porta, o => { ret(ctx, o, 0, 16, 16, '#7a4b2a'); ret(ctx, o, 0, 16, 2, '#5a3820'); ret(ctx, o + 2, 6, 12, 1, '#5a3820'); });
  peca(T.areia, o => { ret(ctx, o, 0, 16, 16, '#ecd9a0'); salpicar(ctx, o, 0, ['#dcc78c', '#f6e6b6'], 18, 12); });

  const P = TILE + 2;
  const tex = cena.textures.createCanvas('tiles', P * N_TILES, P)!;
  const dst = tex.getContext();
  for (let i = 0; i < N_TILES; i++) {
    const sx = i * TILE, dx = i * P + 1;
    dst.drawImage(rascunho, sx, 0, TILE, TILE, dx, 1, TILE, TILE);
    dst.drawImage(rascunho, sx, 0, TILE, 1, dx, 0, TILE, 1);                       // cima
    dst.drawImage(rascunho, sx, TILE - 1, TILE, 1, dx, TILE + 1, TILE, 1);          // baixo
    dst.drawImage(dst.canvas, dx, 0, 1, P, dx - 1, 0, 1, P);                        // esquerda
    dst.drawImage(dst.canvas, dx + TILE - 1, 0, 1, P, dx + TILE, 0, 1, P);          // direita
  }
  tex.refresh();
}

/** Boneco 16x16: frente, costas e lado (o lado esquerdo é o direito espelhado), parado e dois passos. */
const CORPO_FRENTE = [
  '................',
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kssessessk...',
  '...kssssssssk...',
  '....kssssssk....',
  '...kcccccccck...',
  '..ksccccccccsk..',
  '..ksccccccccsk..',
  '..kkCCCCCCCCkk..',
  '....kppppppk....',
];
const CORPO_COSTAS = [
  '................',
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '....kssssssk....',
  '...kcccccccck...',
  '..ksccccccccsk..',
  '..ksccccccccsk..',
  '..kkCCCCCCCCkk..',
  '....kppppppk....',
];
const CORPO_LADO = [
  '................',
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhssssk...',
  '...khhhsssesk...',
  '...khhssssssk...',
  '....kssssssk....',
  '....kcccccck....',
  '....kccccsck....',
  '....kccccsck....',
  '....kCCCCCCk....',
  '....kppppppk....',
];
const PERNAS_FRENTE = [
  ['....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....'],
  ['....kppkkppk....', '...kbbk...kbk...', '...kkk.....k....'],
  ['....kppkkppk....', '....kbk...kbbk..', '....k.....kkk...'],
];
const PERNAS_LADO = [
  ['....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....'],
  ['...kppk..kppk...', '..kbbk....kbbk..', '..kkk......kkk..'],
  ['....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....'],
];

export interface Paleta { h: string; s: string; c: string; C: string; p: string; b: string }
const PALETAS: Record<string, Paleta> = {
  pessoa: { h: '#5a3a22', s: '#f2c29b', c: '#1f9d8b', C: '#16786a', p: '#2f3b66', b: '#3a2a20' },
};

function desenharBoneco(ctx: Ctx, ox: number, corpo: string[], pernas: string[], pal: Paleta & { a?: string; A?: string }) {
  const cores: Record<string, string> = { k: '#2b2140', e: '#2b2140', ...pal };
  [...corpo, ...pernas].forEach((linha, y) => {
    [...linha].forEach((ch, x) => { if (cores[ch]) ret(ctx, ox + x, y, 1, 1, cores[ch]); });
  });
}

const escurecer = (hex: string, f = 0.78) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)
  .toString(16).padStart(2, '0')).join('');

/** O corpo do boneco com o corte de cabelo e o acessório do avatar (a = cor do acessório, A = mais escura). */
function vestir(grade: string[], vista: 'frente' | 'costas' | 'lado', av: Avatar): string[] {
  const g = grade.map(l => [...l]);
  const por = (y: number, xs: number[], ch: string) => xs.forEach(x => { if (g[y]) g[y][x] = ch; });
  const faixa = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (av.corte === 'careca') g.forEach((l, y) => { if (y > 1) l.forEach((c, x) => { if (c === 'h') l[x] = 's'; }); });
  if (av.corte === 'longo') {
    if (vista === 'frente') for (const y of [6, 7, 8, 9]) por(y, [3, 12], 'h');
    if (vista === 'costas') for (const y of [7, 8, 9]) por(y, faixa(4, 11), 'h');
    if (vista === 'lado') for (const y of [7, 8, 9]) por(y, [4], 'h');
  }
  if (av.acessorio === 'bone') {
    por(1, faixa(4, 11), 'a'); por(2, faixa(4, 11), 'a');
    if (vista === 'frente') por(3, faixa(3, 12), 'A');
    if (vista === 'lado') por(3, faixa(8, 13), 'A');
  }
  if (av.acessorio === 'oculos') {
    if (vista === 'frente') por(5, [5, 7, 8, 10], 'a');
    if (vista === 'lado') por(5, [9, 11], 'a');
  }
  if (av.acessorio === 'fone') {
    por(1, faixa(4, 11), 'a');
    if (vista === 'lado') por(4, [7], 'a'), por(5, [7], 'a');
    else for (const y of [4, 5]) por(y, [3, 12], 'a');
  }
  return g.map(l => l.join(''));
}

/** Desenha (ou redesenha, no lugar) a folha de um avatar: 9 quadros como a do boneco padrão. */
export function pintarAvatar(cena: Phaser.Scene, chave: string, av: Avatar) {
  const nova = !cena.textures.exists(chave);
  const tex = nova ? cena.textures.createCanvas(chave, 16 * 9, 16)! : cena.textures.get(chave) as Phaser.Textures.CanvasTexture;
  desenharAvatar(tex.getContext(), av);
  tex.refresh();
  if (nova) {
    for (let i = 0; i < 9; i++) tex.add(i, 0, i * 16, 0, 16, 16);
    // outros avatares (não o "boneco-pessoa", que já tem as animações pessoa-*) ganham as suas
    if (chave !== 'boneco-pessoa') for (const [v, fr] of [['frente', [1, 0, 2, 0]], ['costas', [4, 3, 5, 3]], ['lado', [7, 6, 7, 6]]] as const)
      cena.anims.create({ key: `${chave}-${v}`, frames: cena.anims.generateFrameNumbers(chave, { frames: [...fr] }), frameRate: 8, repeat: -1 });
  }
}

/** Os 9 quadros do avatar num canvas 144x16 (também a prévia do perfil, ampliada). */
export function desenharAvatar(ctx: CanvasRenderingContext2D, av: Avatar) {
  const pal = { h: av.cabelo, s: av.pele, c: av.camisa, C: escurecer(av.camisa), p: av.calca, b: '#3a2a20',
                a: av.cor_acessorio, A: escurecer(av.cor_acessorio, 0.7) };
  ctx.clearRect(0, 0, 16 * 9, 16);
  const [f, c, l] = [vestir(CORPO_FRENTE, 'frente', av), vestir(CORPO_COSTAS, 'costas', av), vestir(CORPO_LADO, 'lado', av)];
  for (let i = 0; i < 3; i++) {
    desenharBoneco(ctx, i * 16, f, PERNAS_FRENTE[i], pal);
    desenharBoneco(ctx, (3 + i) * 16, c, PERNAS_FRENTE[i], pal);
    desenharBoneco(ctx, (6 + i) * 16, l, PERNAS_LADO[i], pal);
  }
}

/** Folha do boneco: 9 quadros (frente 0-2, costas 3-5, lado 6-8). */
function desenharFolha(cena: Phaser.Scene, chave: string, pal: Paleta) {
  const tex = cena.textures.createCanvas(chave, 16 * 9, 16)!;
  const ctx = tex.getContext();
  for (let i = 0; i < 3; i++) {
    desenharBoneco(ctx, i * 16, CORPO_FRENTE, PERNAS_FRENTE[i], pal);
    desenharBoneco(ctx, (3 + i) * 16, CORPO_COSTAS, PERNAS_FRENTE[i], pal);
    desenharBoneco(ctx, (6 + i) * 16, CORPO_LADO, PERNAS_LADO[i], pal);
  }
  tex.refresh();
  for (let i = 0; i < 9; i++) tex.add(i, 0, i * 16, 0, 16, 16);
}

export type Estilo = 'internet' | 'provedor' | 'transporte' | 'acesso' | 'cliente' | 'interna' | 'praca' | 'torre'
  | 'servidores' | 'bd' | 'ia' | 'estagio' | 'acs' | 'redes' | 'operadora' | 'estacao';

interface FormaPredio { parede: string; sombra: string; telhado: string; janela: string; forma: 'casa' | 'galpao' | 'vidro' | 'quiosque' | 'torre' }
const ESTILOS: Record<Estilo, FormaPredio> = {
  internet: { parede: '#8fc7ef', sombra: '#6aa6d1', telhado: '#e9f5fd', janela: '#ffffff', forma: 'vidro' },
  provedor: { parede: '#7d8794', sombra: '#646d79', telhado: '#4c535d', janela: '#57e389', forma: 'galpao' },
  transporte: { parede: '#a77b52', sombra: '#8a623d', telhado: '#6b4a2c', janela: '#f7e26b', forma: 'galpao' },
  acesso: { parede: '#f2a541', sombra: '#d48a2c', telhado: '#8c4f1a', janela: '#fff3c4', forma: 'quiosque' },
  cliente: { parede: '#e9d8b4', sombra: '#d1bf98', telhado: '#c4473a', janela: '#9fd8ff', forma: 'casa' },
  interna: { parede: '#f4f4f0', sombra: '#d9d9d2', telhado: '#3f8f5a', janela: '#9fd8ff', forma: 'casa' },
  praca: { parede: '#f1e3c6', sombra: '#d9c9a7', telhado: '#2f6db5', janela: '#9fd8ff', forma: 'casa' },
  torre: { parede: '#5b4a8b', sombra: '#473a70', telhado: '#f7c948', janela: '#ffe9a3', forma: 'torre' },
  servidores: { parede: '#3f7f8c', sombra: '#326570', telhado: '#24474f', janela: '#57e389', forma: 'galpao' },
  bd: { parede: '#8d6cc0', sombra: '#7356a3', telhado: '#4d3775', janela: '#ffd166', forma: 'galpao' },
  ia: { parede: '#e07aa8', sombra: '#c2608c', telhado: '#7a2f55', janela: '#b8f2ff', forma: 'vidro' },
  estagio: { parede: '#f4f4f0', sombra: '#d9d9d2', telhado: '#3f8f5a', janela: '#9fd8ff', forma: 'casa' },
  acs: { parede: '#b44fb3', sombra: '#923e91', telhado: '#5e255d', janela: '#ffd6ff', forma: 'galpao' },
  redes: { parede: '#7d8794', sombra: '#646d79', telhado: '#4c535d', janela: '#57e389', forma: 'galpao' },
  operadora: { parede: '#34507a', sombra: '#283f61', telhado: '#a9c7ea', janela: '#bfe3ff', forma: 'vidro' },
  estacao: { parede: '#3a8f8a', sombra: '#2d716d', telhado: '#1f4e4b', janela: '#9ff5e9', forma: 'galpao' },
};

/** Altura (px acima da base) onde o cabo prende no poste e na torre. */
export const TOPO_POSTE = 37;
export const TOPO_TORRE = 53;
export const PREDIO_W = 64;
export const PREDIO_H = 64;

function desenharPredio(cena: Phaser.Scene, estilo: Estilo) {
  const e = ESTILOS[estilo];
  const alto = e.forma === 'torre';
  const W = PREDIO_W, H = alto ? 112 : PREDIO_H;
  const tex = cena.textures.createCanvas(`predio-${estilo}`, W, H)!;
  const ctx = tex.getContext();
  const k = '#2b2140';
  const base = H - 4;                       // linha do chão
  const topoParede = alto ? 20 : 24;
  // sombra no chão
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(6, base - 1, W - 8, 4);
  // parede
  ret(ctx, 6, topoParede, W - 12, base - topoParede, k);
  ret(ctx, 7, topoParede + 1, W - 14, base - topoParede - 2, e.parede);
  ret(ctx, W - 14, topoParede + 1, 7, base - topoParede - 2, e.sombra);
  // telhado
  if (e.forma === 'casa') {
    for (let y = 0; y < 18; y++) {
      const m = Math.round(y * 1.65);
      ret(ctx, 30 - m, topoParede - 18 + y, 4 + 2 * m, 1, y === 0 ? k : e.telhado);
      ret(ctx, 29 - m, topoParede - 18 + y, 1, 1, k);
      ret(ctx, 34 + m, topoParede - 18 + y, 1, 1, k);
    }
    ret(ctx, 2, topoParede - 1, W - 4, 2, k);
  } else if (e.forma === 'galpao') {
    ret(ctx, 4, topoParede - 8, W - 8, 9, k);
    ret(ctx, 5, topoParede - 7, W - 10, 7, e.telhado);
    for (let x = 8; x < W - 8; x += 6) ret(ctx, x, topoParede - 7, 1, 7, e.sombra);
  } else if (e.forma === 'vidro' || e.forma === 'torre') {
    ret(ctx, 5, topoParede - 4, W - 10, 5, k);
    ret(ctx, 6, topoParede - 3, W - 12, 3, e.telhado);
    if (alto) { ret(ctx, 30, 2, 4, topoParede - 6, k); ret(ctx, 31, 3, 2, topoParede - 8, e.telhado); ret(ctx, 29, 0, 6, 4, '#ff5a5a'); }
    if (estilo === 'operadora') {
      // antena de rádio e parabólica no teto
      ret(ctx, 14, topoParede - 16, 2, 12, k); ret(ctx, 12, topoParede - 17, 6, 2, '#ff5a5a');
      ctx.fillStyle = k; ctx.beginPath(); ctx.ellipse(46, topoParede - 9, 7, 5, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9eef5'; ctx.beginPath(); ctx.ellipse(46, topoParede - 9, 6, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      ret(ctx, 45, topoParede - 5, 2, 4, k);
    }
  } else {
    ret(ctx, 2, topoParede - 6, W - 4, 7, k);
    for (let x = 3; x < W - 3; x += 8) ret(ctx, x, topoParede - 5, 4, 5, e.telhado), ret(ctx, x + 4, topoParede - 5, 4, 5, '#ffffff');
  }
  // janelas (vidro: faixas; data center: luzinhas de rack)
  const linhas = alto ? 6 : 2;
  for (let l = 0; l < linhas; l++) {
    const y = topoParede + 5 + l * 12;
    if (e.forma === 'galpao') {
      for (let x = 11; x < W - 14; x += 9) {
        ret(ctx, x, y, 6, 8, k);
        ret(ctx, x + 1, y + 1, 4, 6, '#2b3440');
        ret(ctx, x + 2, y + 2, 1, 1, e.janela); ret(ctx, x + 2, y + 4, 1, 1, '#ff6b6b'); ret(ctx, x + 3, y + 5, 1, 1, e.janela);
      }
    } else {
      for (const x of [11, W - 21]) {
        ret(ctx, x, y, 10, 8, k);
        ret(ctx, x + 1, y + 1, 8, 6, e.janela);
        ret(ctx, x + 1, y + 1, 3, 2, '#ffffff');
      }
    }
  }
  // porta e placa
  ret(ctx, W / 2 - 6, base - 15, 12, 15, k);
  ret(ctx, W / 2 - 5, base - 14, 10, 14, '#7a4b2a');
  ret(ctx, W / 2 + 2, base - 8, 1, 2, '#f7e26b');
  ret(ctx, W / 2 - 9, base - 27, 18, 11, k);
  ret(ctx, W / 2 - 8, base - 26, 16, 9, '#fffdf5');
  tex.refresh();
}

function desenharDecoracao(cena: Phaser.Scene) {
  const k = '#2b2140';
  let tex = cena.textures.createCanvas('arvore', 16, 24)!;
  let ctx = tex.getContext();
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(3, 21, 10, 3);
  ret(ctx, 7, 14, 3, 8, '#6b4a2c');
  for (const [x, y, w, h] of [[3, 3, 10, 12], [2, 6, 12, 7], [5, 1, 6, 3]]) ret(ctx, x, y, w, h, k);
  for (const [x, y, w, h] of [[4, 4, 8, 10], [3, 7, 10, 5], [6, 2, 4, 2]]) ret(ctx, x, y, w, h, '#3f9a4a');
  ret(ctx, 5, 5, 3, 3, '#5cbf5f'); ret(ctx, 9, 9, 2, 2, '#2f7a39');
  tex.refresh();

  tex = cena.textures.createCanvas('cerca', 16, 16)!;
  ctx = tex.getContext();
  for (const x of [1, 7, 13]) ret(ctx, x, 4, 2, 11, '#8a5a35');
  ret(ctx, 0, 6, 16, 2, '#a8703f'); ret(ctx, 0, 11, 16, 2, '#a8703f');
  tex.refresh();

  tex = cena.textures.createCanvas('fonte', 40, 30)!;
  ctx = tex.getContext();
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(20, 25, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k; ctx.beginPath(); ctx.ellipse(20, 21, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9c2b8'; ctx.beginPath(); ctx.ellipse(20, 20, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4aa3df'; ctx.beginPath(); ctx.ellipse(20, 19, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ret(ctx, 12, 18, 4, 1, '#a9dcff'); ret(ctx, 24, 20, 5, 1, '#a9dcff');
  ret(ctx, 17, 6, 6, 13, k); ret(ctx, 18, 7, 4, 12, '#dcd6cc');
  ret(ctx, 15, 4, 10, 3, k); ret(ctx, 16, 5, 8, 1, '#dcd6cc');
  ret(ctx, 19, 0, 2, 5, '#a9dcff'); ret(ctx, 15, 2, 2, 2, '#a9dcff'); ret(ctx, 23, 2, 2, 2, '#a9dcff');
  tex.refresh();

  tex = cena.textures.createCanvas('banco', 18, 12)!;
  ctx = tex.getContext();
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(1, 10, 16, 2);
  ret(ctx, 0, 0, 18, 4, k); ret(ctx, 1, 1, 16, 2, '#a8703f');
  ret(ctx, 0, 5, 18, 3, k); ret(ctx, 1, 5, 16, 2, '#c58a52');
  ret(ctx, 2, 8, 2, 3, k); ret(ctx, 14, 8, 2, 3, k);
  tex.refresh();

  tex = cena.textures.createCanvas('flor', 8, 6)!;
  ctx = tex.getContext();
  ret(ctx, 1, 3, 6, 3, '#2f7a39'); ret(ctx, 1, 1, 2, 2, '#ff6b9a'); ret(ctx, 5, 0, 2, 2, '#ffd23f'); ret(ctx, 3, 2, 2, 2, '#ffffff');
  tex.refresh();

  // poste de concreto com cruzeta (o cabo prende na cruzeta, TOPO_POSTE acima da base)
  tex = cena.textures.createCanvas('poste', 14, 42)!;
  ctx = tex.getContext();
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(3, 40, 8, 2);
  ret(ctx, 5, 4, 4, 38, k); ret(ctx, 6, 5, 2, 36, '#b9bec6'); ret(ctx, 7, 5, 1, 36, '#9aa0a9');
  ret(ctx, 0, 4, 14, 3, k); ret(ctx, 1, 5, 12, 1, '#8a8f98');
  for (const x of [1, 11]) ret(ctx, x, 2, 2, 2, '#e9eef5');
  ret(ctx, 5, 30, 4, 3, '#f7c948');                      // plaquinha de identificação
  tex.refresh();

  // torre de transmissão (cabos de longa distância das operadoras)
  tex = cena.textures.createCanvas('torre', 26, 60)!;
  ctx = tex.getContext();
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(3, 57, 20, 3);
  ctx.strokeStyle = k; ctx.lineWidth = 1;
  const torre = (cor: string, d: number) => {
    ctx.strokeStyle = cor; ctx.beginPath();
    ctx.moveTo(4 + d, 59); ctx.lineTo(11 + d, 8); ctx.moveTo(22 + d, 59); ctx.lineTo(15 + d, 8);
    for (let y = 56; y > 10; y -= 8) {
      const a = 4 + ((59 - y) * 7) / 51, b = 22 - ((59 - y) * 7) / 51;
      const y2 = y - 8, a2 = 4 + ((59 - y2) * 7) / 51, b2 = 22 - ((59 - y2) * 7) / 51;
      ctx.moveTo(a + d, y); ctx.lineTo(b2 + d, y2); ctx.moveTo(b + d, y); ctx.lineTo(a2 + d, y2);
    }
    ctx.stroke();
  };
  torre('#2b2140', 0.5); torre('#9aa3ae', 0);
  ret(ctx, 1, 6, 24, 2, k); ret(ctx, 5, 2, 16, 2, k); ret(ctx, 12, 0, 2, 8, k); ret(ctx, 12, 0, 2, 2, '#ff5a5a');
  tex.refresh();

  // tampa da caixa de passagem do duto subterrâneo
  tex = cena.textures.createCanvas('tampa', 12, 8)!;
  ctx = tex.getContext();
  ret(ctx, 0, 0, 12, 8, k); ret(ctx, 1, 1, 10, 6, '#7d8794'); ret(ctx, 2, 2, 8, 1, '#98a2b3'); ret(ctx, 2, 4, 8, 1, '#98a2b3');
  ret(ctx, 5, 3, 2, 2, '#f28c28');
  tex.refresh();

  // nós da rede de acesso que ficam no poste: CEO (emenda), splitter e CTO (atendimento)
  const posteNo = (chave: string, caixa: (c: Ctx) => void) => {
    const t = cena.textures.createCanvas(chave, 40, 48)!;
    const c = t.getContext();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(13, 46, 14, 2);
    ret(c, 18, 10, 4, 38, k); ret(c, 19, 11, 2, 36, '#b9bec6'); ret(c, 20, 11, 1, 36, '#9aa0a9');
    ret(c, 13, 10, 14, 3, k); ret(c, 14, 11, 12, 1, '#8a8f98');
    caixa(c);
    t.refresh();
  };
  posteNo('no-ceo', c => {
    // caixa de emenda (cilindro preto) com a reserva técnica do cabo enrolada
    c.strokeStyle = '#1b1b22'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(11, 26, 7, 6, 0, 0, Math.PI * 2); c.stroke();
    ret(c, 22, 15, 9, 20, k); ret(c, 23, 16, 7, 18, '#30343c'); ret(c, 24, 17, 2, 16, '#4a505b'); ret(c, 22, 34, 9, 2, k);
    ret(c, 24, 20, 5, 2, '#f28c28');
  });
  posteNo('no-splitter', c => {
    ret(c, 22, 16, 12, 12, k); ret(c, 23, 17, 10, 10, '#d9dde3'); ret(c, 24, 18, 8, 2, '#f28c28');
    for (const x of [24, 27, 30]) ret(c, x, 28, 1, 6, '#1b1b22');
  });
  posteNo('no-cto', c => {
    ret(c, 22, 15, 14, 16, k); ret(c, 23, 16, 12, 14, '#2f9e6a'); ret(c, 24, 17, 10, 3, '#57d98a');
    for (let i = 0; i < 4; i++) ret(c, 24 + i * 3, 31, 1, 4 + i, '#f4f4f4');
    ret(c, 25, 22, 8, 5, '#fffdf5');
  });

  // nuvem do céu (em cima da nuvem/datacenter)
  tex = cena.textures.createCanvas('nuvem-ceu', 34, 16)!;
  ctx = tex.getContext();
  ctx.fillStyle = '#ffffff';
  for (const [x, y, r] of [[9, 10, 6], [17, 7, 7], [25, 10, 6], [13, 12, 5], [22, 12, 5]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#dbeefa'; ctx.fillRect(5, 13, 24, 2);
  tex.refresh();


  // pulso de luz que corre nos cabos
  tex = cena.textures.createCanvas('pulso', 6, 6)!;
  ctx = tex.getContext();
  ret(ctx, 2, 0, 2, 6, '#ffffff88'); ret(ctx, 0, 2, 6, 2, '#ffffff88'); ret(ctx, 1, 1, 4, 4, '#ffffffcc'); ret(ctx, 2, 2, 2, 2, '#ffffff');
  tex.refresh();

  // balões em cima dos prédios
  const balao = (chave: string, fundo: string, desenho: (c: Ctx) => void) => {
    const t = cena.textures.createCanvas(chave, 12, 14)!;
    const c = t.getContext();
    ret(c, 1, 0, 10, 11, k); ret(c, 0, 1, 12, 9, k); ret(c, 5, 11, 2, 2, k);
    ret(c, 1, 1, 10, 9, fundo); ret(c, 2, 0, 8, 1, k);
    desenho(c);
    t.refresh();
  };
  balao('balao-agora', '#ffd23f', c => { ret(c, 5, 2, 2, 5, k); ret(c, 5, 8, 2, 1, k); });
  balao('balao-depois', '#e4e7ec', c => { ret(c, 3, 5, 1, 1, k); ret(c, 6, 5, 1, 1, k); ret(c, 9, 5, 1, 1, k); });
  balao('balao-feito', '#57d98a', c => { ret(c, 3, 5, 1, 1, k); ret(c, 4, 6, 1, 1, k); ret(c, 5, 7, 1, 1, k);
    ret(c, 6, 6, 1, 1, k); ret(c, 7, 5, 1, 1, k); ret(c, 8, 4, 1, 1, k); ret(c, 9, 3, 1, 1, k); });
  balao('balao-avaliar', '#b892ff', c => { ret(c, 4, 2, 4, 1, k); ret(c, 8, 3, 1, 2, k); ret(c, 6, 5, 2, 1, k);
    ret(c, 6, 6, 1, 1, k); ret(c, 6, 8, 1, 1, k); });

  // portão de grade na frente do prédio (nível que ainda não abriu)
  tex = cena.textures.createCanvas('portao', 30, 18)!;
  ctx = tex.getContext();
  ret(ctx, 0, 2, 3, 16, k); ret(ctx, 27, 2, 3, 16, k); ret(ctx, 1, 3, 1, 14, '#8a8f98'); ret(ctx, 28, 3, 1, 14, '#8a8f98');
  ret(ctx, 3, 4, 24, 2, k); ret(ctx, 3, 14, 24, 2, k);
  for (let x = 5; x < 26; x += 4) ret(ctx, x, 4, 2, 12, '#5b6270');
  ret(ctx, 12, 7, 6, 6, k); ret(ctx, 13, 8, 4, 4, '#f7c948');
  tex.refresh();

  // pacote do passeio guiado
  tex = cena.textures.createCanvas('pacote', 14, 10)!;
  ctx = tex.getContext();
  ret(ctx, 0, 0, 14, 10, k); ret(ctx, 1, 1, 12, 8, '#ffd23f');
  for (let i = 0; i < 5; i++) { ret(ctx, 1 + i, 1 + i, 1, 1, '#b8860b'); ret(ctx, 12 - i, 1 + i, 1, 1, '#b8860b'); }
  tex.refresh();

  tex = cena.textures.createCanvas('cadeado', 12, 12)!;
  ctx = tex.getContext();
  ret(ctx, 3, 0, 6, 2, k); ret(ctx, 2, 1, 2, 5, k); ret(ctx, 8, 1, 2, 5, k);
  ret(ctx, 1, 5, 10, 7, k); ret(ctx, 2, 6, 8, 5, '#f7c948'); ret(ctx, 5, 7, 2, 3, k);
  tex.refresh();

  tex = cena.textures.createCanvas('seta', 12, 12)!;
  ctx = tex.getContext();
  for (let y = 0; y < 12; y++) {
    const w = y < 7 ? y * 2 + 1 : 4;
    const x = 6 - Math.floor(w / 2);
    ret(ctx, Math.max(x - 1, 0), y, Math.min(w + 2, 12), 1, k);
    ret(ctx, x, y, w, 1, '#ffd23f');
  }
  tex.refresh();

  tex = cena.textures.createCanvas('ponto', 4, 4)!;
  ctx = tex.getContext();
  ret(ctx, 0, 0, 4, 4, '#ffffff');
  tex.refresh();

  tex = cena.textures.createCanvas('alvo', 12, 6)!;
  ctx = tex.getContext();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(6, 3, 5, 2, 0, 0, Math.PI * 2); ctx.stroke();
  tex.refresh();
}

/** Móveis e equipamentos de dentro da casa-laboratório (origem embaixo, no centro). */
function desenharCasa(cena: Phaser.Scene, k: string) {
  const tela = (chave: string, w: number, h: number, fn: (c: Ctx) => void) => {
    const t = cena.textures.createCanvas(chave, w, h)!;
    fn(t.getContext());
    t.refresh();
  };
  const sombra = (c: Ctx, w: number, h: number) => { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(2, h - 3, w - 4, 3); };
  tela('prateleira', 30, 22, c => { sombra(c, 30, 22); ret(c, 2, 8, 26, 3, k); ret(c, 3, 9, 24, 1, '#a8703f'); ret(c, 4, 11, 2, 10, k); ret(c, 24, 11, 2, 10, k); });
  tela('mesa', 34, 20, c => { sombra(c, 34, 20); ret(c, 1, 4, 32, 5, k); ret(c, 2, 5, 30, 3, '#c58a52'); ret(c, 3, 9, 3, 10, k); ret(c, 28, 9, 3, 10, k); });
  tela('rack-lab', 26, 34, c => { sombra(c, 26, 34); ret(c, 1, 0, 24, 33, k); ret(c, 2, 1, 22, 31, '#3b4656'); for (let y = 6; y < 30; y += 6) ret(c, 3, y, 20, 1, '#2b3440'); });
  tela('sofa', 46, 24, c => { sombra(c, 46, 24); ret(c, 1, 4, 44, 18, k); ret(c, 2, 5, 42, 6, '#5b7bd5'); ret(c, 2, 11, 42, 9, '#4c69bd'); ret(c, 2, 5, 5, 15, '#3f5aa6'); ret(c, 39, 5, 5, 15, '#3f5aa6'); });
  tela('tv', 34, 26, c => { sombra(c, 34, 26); ret(c, 1, 0, 32, 20, k); ret(c, 3, 2, 28, 16, '#1d3557'); ret(c, 5, 4, 10, 3, '#457b9d'); ret(c, 14, 20, 6, 4, k); });
  tela('cama', 34, 44, c => { sombra(c, 34, 44); ret(c, 1, 2, 32, 40, k); ret(c, 2, 3, 30, 38, '#f1f3f5'); ret(c, 4, 5, 26, 8, '#ffffff'); ret(c, 2, 18, 30, 23, '#e07a5f'); });
  tela('planta', 12, 20, c => { sombra(c, 12, 20); ret(c, 3, 12, 6, 7, '#a8703f'); ret(c, 1, 2, 10, 10, '#2f7a39'); ret(c, 3, 0, 6, 4, '#3f9a4a'); });
  // equipamentos (a cena desenha os LEDs por cima, conforme a configuração)
  tela('eq-ont', 22, 18, c => { ret(c, 2, 0, 2, 7, k); ret(c, 18, 0, 2, 7, k); ret(c, 0, 6, 22, 11, k); ret(c, 1, 7, 20, 9, '#f8f9fa'); ret(c, 1, 14, 20, 2, '#dee2e6'); });
  tela('eq-onu', 18, 12, c => { ret(c, 0, 1, 18, 11, k); ret(c, 1, 2, 16, 9, '#f8f9fa'); ret(c, 1, 9, 16, 2, '#dee2e6'); });
  tela('eq-roteador', 24, 18, c => { for (const x of [3, 11, 19]) ret(c, x, 0, 2, 8, k); ret(c, 0, 7, 24, 11, k); ret(c, 1, 8, 22, 9, '#2b2f38'); ret(c, 2, 9, 5, 2, '#e03131'); });
  tela('eq-telefone', 22, 14, c => { ret(c, 0, 4, 10, 10, k); ret(c, 1, 5, 8, 8, '#f8f9fa'); ret(c, 11, 2, 11, 12, k); ret(c, 12, 6, 9, 7, '#495057'); ret(c, 11, 2, 11, 3, '#343a40'); });
  tela('eq-switch', 24, 8, c => { ret(c, 0, 0, 24, 8, k); ret(c, 1, 1, 22, 6, '#495057'); for (let x = 3; x < 21; x += 3) ret(c, x, 3, 2, 2, '#212529'); });
  tela('eq-dhcp', 16, 18, c => { ret(c, 0, 0, 16, 18, k); ret(c, 1, 1, 14, 16, '#3f4a5a'); ret(c, 3, 3, 10, 2, '#2b3440'); ret(c, 3, 7, 10, 2, '#2b3440'); });
  tela('eq-web', 16, 26, c => { ret(c, 0, 0, 16, 26, k); ret(c, 1, 1, 14, 24, '#2b3440'); for (let y = 4; y < 22; y += 4) ret(c, 3, y, 10, 2, '#3f4a5a'); });
  tela('eq-pc', 30, 24, c => { ret(c, 0, 0, 20, 15, k); ret(c, 1, 1, 18, 12, '#1d3557'); ret(c, 8, 15, 4, 4, k); ret(c, 4, 19, 12, 2, k);
    ret(c, 22, 4, 8, 20, k); ret(c, 23, 5, 6, 18, '#495057'); });
  tela('eq-notebook', 22, 14, c => { ret(c, 2, 0, 18, 11, k); ret(c, 3, 1, 16, 9, '#1d3557'); ret(c, 0, 11, 22, 3, k); ret(c, 1, 11, 20, 2, '#adb5bd'); });
  tela('quadro', 26, 20, c => { ret(c, 0, 0, 26, 18, '#8a5a32'); ret(c, 2, 2, 22, 14, '#d9b98a');
    ret(c, 4, 4, 7, 5, '#fff3bf'); ret(c, 13, 4, 8, 6, '#ffffff'); ret(c, 6, 10, 9, 5, '#c3fae8'); ret(c, 17, 11, 5, 4, '#ffd8a8');
    for (const [x, y] of [[7, 4], [17, 4], [10, 10], [19, 11]]) ret(c, x, y, 2, 2, '#e03131'); });
  tela('caixas', 30, 22, c => { sombra(c, 30, 22); ret(c, 2, 8, 26, 3, k); ret(c, 4, 11, 2, 10, k); ret(c, 24, 11, 2, 10, k);
    for (const [x, y, w, h, cor] of [[3, 0, 8, 8, '#c08a55'], [12, 2, 7, 6, '#d9a066'], [20, 1, 7, 7, '#b07a45'], [6, 13, 9, 7, '#d9a066'], [16, 14, 7, 6, '#c08a55']] as const) {
      ret(c, x, y, w, h, k); ret(c, x + 1, y + 1, w - 2, h - 2, cor); ret(c, x + 1, y + Math.floor(h / 2), w - 2, 1, '#8a5a32'); } });
  tela('cartaz', 30, 22, c => { ret(c, 0, 0, 30, 20, k); ret(c, 1, 1, 28, 18, '#fff3bf'); ret(c, 3, 3, 24, 3, '#f08c00');
    ret(c, 3, 8, 16, 2, '#495057'); ret(c, 3, 12, 20, 2, '#495057'); ret(c, 3, 16, 12, 1, '#495057'); });
  tela('telao', 60, 30, c => { ret(c, 0, 0, 60, 28, k); ret(c, 2, 2, 56, 24, '#0b1d33'); ret(c, 28, 28, 4, 2, k); });
  tela('porta-casa', 32, 8, c => { ret(c, 0, 0, 32, 8, '#7a4b2a'); ret(c, 2, 2, 28, 4, '#a0663a'); ret(c, 14, 3, 4, 2, '#ffd23f'); });
  tela('eq-celular', 8, 12, c => { ret(c, 0, 0, 8, 12, k); ret(c, 1, 1, 6, 9, '#1d3557'); });
  tela('eq-impressora', 22, 16, c => { ret(c, 3, 0, 16, 5, k); ret(c, 4, 1, 14, 4, '#ffffff'); ret(c, 0, 4, 22, 11, k); ret(c, 1, 5, 20, 9, '#ced4da');
    ret(c, 4, 11, 14, 2, '#495057'); ret(c, 16, 7, 3, 2, '#2f9e44'); });
  tela('eq-ap', 18, 10, c => { ret(c, 0, 2, 18, 8, k); ret(c, 1, 3, 16, 6, '#f8f9fa'); ret(c, 7, 5, 4, 2, '#4aa3df'); ret(c, 8, 0, 2, 3, k); });
}

export function criarArte(cena: Phaser.Scene) {
  desenharTiles(cena);
  for (const [chave, pal] of Object.entries(PALETAS)) desenharFolha(cena, `boneco-${chave}`, pal);
  (Object.keys(ESTILOS) as Estilo[]).forEach(e => desenharPredio(cena, e));
  desenharDecoracao(cena);
  desenharCasa(cena, '#2b2140');
  for (const chave of Object.keys(PALETAS)) {
    const a = cena.anims;
    a.create({ key: `${chave}-frente`, frames: a.generateFrameNumbers(`boneco-${chave}`, { frames: [1, 0, 2, 0] }), frameRate: 8, repeat: -1 });
    a.create({ key: `${chave}-costas`, frames: a.generateFrameNumbers(`boneco-${chave}`, { frames: [4, 3, 5, 3] }), frameRate: 8, repeat: -1 });
    a.create({ key: `${chave}-lado`, frames: a.generateFrameNumbers(`boneco-${chave}`, { frames: [7, 6, 7, 6] }), frameRate: 8, repeat: -1 });
  }
}

export { rng };
