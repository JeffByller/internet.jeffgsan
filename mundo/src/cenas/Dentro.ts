// Base das cenas "por dentro" de um prédio em que o boneco anda (Casa do cliente, Sede do provedor): piso e paredes
// em tiles, móveis que bloqueiam, colisão, andar por teclado ou clique (A*), o que está perto, porta de saída e a
// câmera (o prédio inteiro na tela quando cabe; no celular, seguindo o boneco). A cidade fica pausada embaixo.
import Phaser from 'phaser';
import { TILE, T } from '../arte';
import { caminho } from '../cidade';
import { ponte } from '../ponte';

const VEL = 90;
const PERTO = 22;
export type P = { x: number; y: number };
/** Lugar com que o boneco mexe: para em frente (uso, em tiles) e aperta E. */
export interface Ponto { id: string; uso: [number, number] }

export abstract class Dentro<Pt extends Ponto = Ponto> extends Phaser.Scene {
  protected jogador!: Phaser.Physics.Arcade.Sprite;
  protected livre: boolean[][] = [];
  protected segue = false;          // tela pequena: a câmera segue o boneco
  protected tempo = 0;
  private teclas!: Record<string, Phaser.Input.Keyboard.Key>;
  private rota: P[] = [];
  private aoChegar: (() => void) | null = null;
  private olhando: 'frente' | 'costas' | 'lado' = 'costas';
  private perto: Pt | 'saida' | null = null;

  protected abstract readonly W: number;
  protected abstract readonly H: number;
  /** porta de saída: 2 tiles na parede de baixo, a partir de x */
  protected abstract readonly porta: { x: number; y: number };
  protected abstract pontos(): Pt[];
  protected abstract usarPonto(p: Pt): void;
  protected abstract avisarPerto(p: Pt | 'saida' | null): void;
  /** depois de sair (a cena já parou e a cidade voltou) */
  protected abstract aoSair(): void;

  /** Piso: grade de tiles (com paredes); o que for parede não é livre. */
  protected montarPiso(chao: number[][]) {
    this.cameras.main.setBackgroundColor('#1b1530');
    this.livre = chao.map(l => l.map(t => t !== T.parede));
    chao[this.porta.y][this.porta.x] = T.porta;
    chao[this.porta.y][this.porta.x + 1] = T.porta;
    const mapa = this.make.tilemap({ data: chao, tileWidth: TILE, tileHeight: TILE });
    mapa.createLayer(0, mapa.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!, 0, 0)!.setDepth(-10);
  }

  /** Móvel de enfeite que bloqueia w x h tiles acima da linha ty. */
  protected movel(chave: string, tx: number, ty: number, w = 1, h = 1, dy = 0) {
    const img = this.add.image(tx * TILE + (w * TILE) / 2, ty * TILE + dy, chave).setOrigin(0.5, 1).setDepth(ty * TILE - 1);
    for (let y = ty - h; y < ty; y++) for (let x = tx; x < tx + w; x++) if (this.livre[y]) this.livre[y][x] = false;
    return img;
  }

  protected rotulo(x: number, y: number, texto: string, tam = 6, fundo = '#2b2140dd') {
    return this.add.text(x, y, texto, {
      fontFamily: 'system-ui, sans-serif', fontSize: `${tam}px`, color: '#ffffff', backgroundColor: fundo, padding: { x: 2, y: 1 },
    }).setResolution(4).setOrigin(0.5, 1).setDepth(9000);
  }

  protected comodo(x: number, y: number, t: string) {
    return this.add.text(x * TILE + 4, y * TILE + 2, t, {
      fontFamily: 'system-ui, sans-serif', fontSize: '7px', color: '#ffffff', backgroundColor: '#2b2140aa', padding: { x: 3, y: 1 },
    }).setResolution(4).setDepth(5);
  }

  /** Clique num objeto: anda até ele e usa. */
  protected clicavel(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, id: string) {
    obj.setInteractive({ useHandCursor: true }).on('pointerdown', (_: unknown, __: unknown, ___: unknown, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      if (!ponte.bloqueado) this.irAte(id);
    });
  }

  /** Chamar no fim do create(): porta, colisão, boneco, teclado, clique e câmera. */
  protected montarJogador() {
    const { porta, W, H } = this;
    this.add.image((porta.x + 1) * TILE, H * TILE, 'porta-casa').setOrigin(0.5, 1).setDepth(H * TILE);
    this.rotulo((porta.x + 1) * TILE, porta.y * TILE - 2, '🚪 Sair');
    for (let x = porta.x; x <= porta.x + 1; x++) this.livre[porta.y][x] = false;

    const bloq = this.make.tilemap({ data: this.livre.map(l => l.map(v => (v ? -1 : T.bloqueio))), tileWidth: TILE, tileHeight: TILE });
    const camada = bloq.createLayer(0, bloq.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!, 0, 0)!.setVisible(false);
    camada.setCollision(T.bloqueio);

    this.jogador = this.physics.add.sprite((porta.x + 1) * TILE, (porta.y - 3) * TILE + 12, 'boneco-pessoa', 3).setOrigin(0.5, 1);
    this.jogador.body!.setSize(10, 6).setOffset(3, 10);
    this.physics.world.setBounds(0, 0, W * TILE, H * TILE);
    this.jogador.setCollideWorldBounds(true);
    this.physics.add.collider(this.jogador, camada);
    this.rota = []; this.perto = null; this.olhando = 'costas'; this.tempo = 0;

    const k = this.input.keyboard!;
    this.teclas = k.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    k.on('keydown', (ev: KeyboardEvent) => {
      if (ponte.bloqueado || (ev.target as HTMLElement)?.closest?.('input, textarea, select, button, a')) return;
      if (['e', 'E', 'Enter', ' '].includes(ev.key) && this.perto) { ev.preventDefault(); this.usar(this.perto); }
    });
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer, sobre: Phaser.GameObjects.GameObject[]) => {
      if (ponte.bloqueado || sobre.length) return;
      const alvo = { x: Math.floor(ptr.worldX / TILE), y: Math.floor(ptr.worldY / TILE) };
      if (alvo.y === porta.y && alvo.x >= porta.x && alvo.x <= porta.x + 1)
        this.andarAte({ x: porta.x + 1, y: porta.y - 1 }, () => this.usar('saida'));
      else this.andarAte(alvo);
    });
    this.scale.on('resize', this.enquadrar, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.enquadrar, this));
    this.enquadrar();
  }

  /** o prédio inteiro na tela quando cabe; senão a câmera segue o boneco */
  protected enquadrar() {
    const cam = this.cameras.main;
    const w = this.scale.width, h = this.scale.height - 64 - 40;
    const Wpx = this.W * TILE, Hpx = this.H * TILE;
    const cabe = Math.min(w / (Wpx + 16), h / (Hpx + 16));
    const zoom = cabe >= 1.2 ? cabe : 1.7;
    cam.setZoom(zoom);
    this.segue = cabe < 1.2;
    if (!this.segue) { cam.removeBounds(); cam.stopFollow(); cam.centerOn(Wpx / 2, Hpx / 2 - (64 - 40) / 2 / zoom); }
    else { cam.setBounds(0, -64 / zoom, Wpx, Hpx + 104 / zoom); cam.startFollow(this.jogador, true, 0.15, 0.15); }
  }

  protected voltarCamera() {
    if (this.segue) this.cameras.main.startFollow(this.jogador, true, 0.15, 0.15);
  }

  irAte(id: string) {
    const p = this.pontos().find(x => x.id === id);
    if (p) this.andarAte({ x: p.uso[0], y: p.uso[1] }, () => this.usar(p));
  }

  private andarAte(alvo: P, aoChegar?: () => void) {
    const de = { x: Math.floor(this.jogador.x / TILE), y: Math.floor((this.jogador.y - 2) / TILE) };
    this.rota = caminho(this.livre, de, alvo);       // já vem em px (centro de cada tile)
    this.aoChegar = aoChegar ?? null;
    if (!this.rota.length && aoChegar) aoChegar();
  }

  private usar(alvo: Pt | 'saida') {
    this.rota = [];
    this.jogador.setVelocity(0, 0);
    if (alvo === 'saida') { this.sair(); return; }
    this.olhando = 'costas';
    this.usarPonto(alvo);
  }

  sair() {
    this.scene.stop();
    this.scene.resume('Cidade');
    this.aoSair();
  }

  update(_t: number, delta: number) {
    this.tempo += delta;
    const j = this.jogador;
    let vx = 0, vy = 0;
    const t = this.teclas;
    if (!ponte.bloqueado) {
      if (t.LEFT.isDown || t.A.isDown) vx -= 1;
      if (t.RIGHT.isDown || t.D.isDown) vx += 1;
      if (t.UP.isDown || t.W.isDown) vy -= 1;
      if (t.DOWN.isDown || t.S.isDown) vy += 1;
    }
    if (vx || vy) { this.rota = []; this.aoChegar = null; }
    else if (this.rota.length && !ponte.bloqueado) {
      const passo = (VEL * Math.min(delta, 100)) / 1000;
      const prox = this.rota[0];
      const dx = prox.x - j.x, dy = prox.y - (j.y - 3);
      if (Math.hypot(dx, dy) <= Math.max(4, passo)) {
        this.rota.shift();
        if (!this.rota.length) {
          j.setPosition(prox.x, prox.y + 3);
          const fn = this.aoChegar; this.aoChegar = null;
          j.setVelocity(0, 0);
          fn?.();
        }
      } else { vx = dx; vy = dy; }
    }
    const len = Math.hypot(vx, vy);
    if (len) {
      j.setVelocity((vx / len) * VEL, (vy / len) * VEL);
      this.olhando = Math.abs(vx) > Math.abs(vy) ? 'lado' : vy < 0 ? 'costas' : 'frente';
      if (this.olhando === 'lado') j.setFlipX(vx < 0);
      j.anims.play(`pessoa-${this.olhando}`, true);
    } else {
      j.setVelocity(0, 0);
      j.anims.stop();
      j.setFrame({ frente: 0, costas: 3, lado: 6 }[this.olhando]);
    }
    j.setDepth(j.y);

    let perto: Pt | 'saida' | null = null, dMin = PERTO;
    for (const p of this.pontos()) {
      const d = Math.hypot(j.x - (p.uso[0] * TILE + 8), j.y - 3 - (p.uso[1] * TILE + 8));
      if (d < dMin) { dMin = d; perto = p; }
    }
    if (Math.hypot(j.x - (this.porta.x + 1) * TILE, j.y - this.porta.y * TILE) < PERTO) perto = 'saida';
    if (perto !== this.perto) { this.perto = perto; this.avisarPerto(perto); }
  }
}
