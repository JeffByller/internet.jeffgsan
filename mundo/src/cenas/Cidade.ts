// A cidade: chão em tilemap, as estações (prédios e postes com caixa), o boneco, os cabos (drop, fibra nos postes,
// backbone nas torres, cabo submarino) com luz correndo, a seta para a próxima estação e o passeio guiado.
// Andar: setas/WASD ou clique; entrar: E/Enter/Espaço ou clique. A casa abre a cena Casa (por dentro).
import Phaser from 'phaser';
import { TILE, T, pintarAvatar } from '../arte';
import { montarPlanta, caminho, type Cabo, type Planta, type Predio, type TipoCabo } from '../cidade';
import { api } from '../api';
import { estado } from '../estado';
import { ponte } from '../ponte';
import type { Roteiro } from '../tipos';

const VELOCIDADE = 120;          // px por segundo (teclado)
const PILOTO = 260;              // indo sozinho até um prédio (clique ou "Ir até lá")
const PERTO = 26;                // distância da porta para poder entrar

interface Visual { predio: Predio; img: Phaser.GameObjects.Image; selo: Phaser.GameObjects.Image; rotulo: Phaser.GameObjects.Text }
const CABO: Record<TipoCabo, { cor: number; w: number; sag: number; pulso: number; tracejado?: boolean }> = {
  drop: { cor: 0xf4f4f4, w: 1, sag: 4, pulso: 0xffd23f },
  fibra: { cor: 0x1f1f24, w: 1.5, sag: 6, pulso: 0xffd23f },
  backbone: { cor: 0x2d3a8c, w: 2, sag: 10, pulso: 0x9fd8ff },
  chao: { cor: 0xf28c28, w: 2, sag: 0, pulso: 0xffd23f, tracejado: true },
  submarino: { cor: 0x16324f, w: 2, sag: 0, pulso: 0x9fd8ff, tracejado: true },
};
interface Trajeto { pts: Phaser.Math.Vector2[]; acum: number[]; total: number }

function trajeto(pts: Phaser.Math.Vector2[]): Trajeto {
  const acum = [0];
  for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + pts[i].distance(pts[i - 1]));
  return { pts, acum, total: acum[acum.length - 1] };
}

function pontoEm(tr: Trajeto, d: number): Phaser.Math.Vector2 {
  let i = 1;
  while (i < tr.acum.length - 1 && tr.acum[i] < d) i++;
  const a = tr.pts[i - 1], b = tr.pts[i];
  const seg = tr.acum[i] - tr.acum[i - 1] || 1;
  return a.clone().lerp(b, Phaser.Math.Clamp((d - tr.acum[i - 1]) / seg, 0, 1));
}

export class Cidade extends Phaser.Scene {
  private planta!: Planta;
  private jogador!: Phaser.Physics.Arcade.Sprite;
  private teclas!: Record<string, Phaser.Input.Keyboard.Key>;
  private visuais = new Map<string, Visual>();
  private perto: Predio | null = null;
  private aviso!: Phaser.GameObjects.Text;
  private seta!: Phaser.GameObjects.Image;
  private alvo!: Phaser.GameObjects.Image;
  private rota: { x: number; y: number }[] = [];
  private aoChegar: (() => void) | null = null;
  private olhando: 'frente' | 'costas' | 'lado' = 'frente';
  private visao = false;
  private pulsos: { tr: Trajeto; t: number; vel: number; img: Phaser.GameObjects.Image }[] = [];
  private passeio: { p: Roteiro; i: number; pacote: Phaser.GameObjects.Image; anel: Phaser.GameObjects.Image; andando: boolean; tween?: Phaser.Tweens.Tween } | null = null;

  constructor() { super('Cidade'); }

  create() {
    this.planta = montarPlanta();
    const p = this.planta;
    const Wpx = p.largura * TILE, Hpx = p.altura * TILE;

    const mapa = this.make.tilemap({ data: p.chao, tileWidth: TILE, tileHeight: TILE });
    const tiles = mapa.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!;
    mapa.createLayer(0, tiles, 0, 0)!.setDepth(-10);
    const bloqueio = this.make.tilemap({ data: p.livre.map(l => l.map(v => (v ? -1 : T.bloqueio))), tileWidth: TILE, tileHeight: TILE });
    const tb = bloqueio.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!;
    const camadaBloqueio = bloqueio.createLayer(0, tb, 0, 0)!.setVisible(false);
    camadaBloqueio.setCollision(T.bloqueio);

    for (const pl of p.placas) {
      this.add.text(pl.x, pl.y, pl.texto, {
        fontFamily: 'system-ui, sans-serif', fontSize: '9px', fontStyle: 'bold', color: '#ffffff',
        backgroundColor: '#2b2140', padding: { x: 4, y: 2 },
      }).setResolution(4).setDepth(5);
    }
    for (const d of p.decoracao) {
      const img = this.add.image(d.x, d.y, d.chave).setOrigin(0.5, 1).setDepth(d.chave === 'nuvem-ceu' ? 7600 : d.y);
      if (d.chave === 'nuvem-ceu' && !estado.calmo)
        this.tweens.add({ targets: img, x: d.x + 10, duration: 4000 + (d.x % 7) * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.desenharRede();
    for (const pr of p.predios) this.criarPredio(pr);

    pintarAvatar(this, 'boneco-pessoa', estado.dados.pessoa.avatar);
    this.jogador = this.physics.add.sprite(p.inicio.x, p.inicio.y, 'boneco-pessoa', 0).setOrigin(0.5, 1);
    this.jogador.body!.setSize(10, 6).setOffset(3, 10);
    this.jogador.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, 0, Wpx, Hpx);
    this.physics.add.collider(this.jogador, camadaBloqueio);
    this.alvo = this.add.image(0, 0, 'alvo').setVisible(false).setDepth(1);
    this.seta = this.add.image(0, 0, 'seta').setDepth(9500).setVisible(false);
    this.aviso = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#2b2140', backgroundColor: '#ffffffee', padding: { x: 4, y: 2 },
    }).setResolution(4).setOrigin(0.5, 0).setDepth(9600).setVisible(false);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, Wpx, Hpx).setRoundPixels(true);
    cam.startFollow(this.jogador, true, estado.calmo ? 1 : 0.12, estado.calmo ? 1 : 0.12);
    this.ajustarZoom();
    this.scale.on('resize', () => this.ajustarZoom());
    ponte.aoCriarCidade(p);

    const k = this.input.keyboard!;
    this.teclas = k.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    k.on('keydown', (ev: KeyboardEvent) => {
      if (ponte.bloqueado || (ev.target as HTMLElement)?.closest?.('input, textarea, select, button, a')) return;
      if (['e', 'E', 'Enter', ' '].includes(ev.key) && this.perto) { ev.preventDefault(); this.entrar(this.perto); }
      if (ev.key === 'v' || ev.key === 'V') this.alternarVisao();
    });
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer, sobre: Phaser.GameObjects.GameObject[]) => {
      if (ponte.bloqueado || sobre.length) return;
      if (this.visao) this.alternarVisao();
      this.caminharAte({ x: ptr.worldX, y: ptr.worldY });
    });

    ponte.irParaEstacao = id => this.irParaEstacao(id);
    ponte.casa.entrar = depois => this.entrarNaCasa(depois);
    ponte.celebrar = id => this.celebrar(id);
    ponte.festa = () => this.festa();
    ponte.roteiro = { iniciar: r => this.iniciarPasseio(r), proximo: () => this.proximoPasso(), sair: () => this.sairPasseio() };
    ponte.repintarAvatar = () => pintarAvatar(this, 'boneco-pessoa', estado.dados.pessoa.avatar);
    ponte.alternarVisao = () => this.alternarVisao();
    estado.ouvir(() => this.atualizarSelos());
    this.atualizarSelos();
  }

  private rotulo(x: number, y: number, texto: string) {
    return this.add.text(x, y, texto, {
      fontFamily: 'system-ui, sans-serif', fontSize: '8px', fontStyle: 'bold', color: '#2b2140',
      backgroundColor: '#ffffffdd', padding: { x: 3, y: 1 },
    }).setResolution(4).setOrigin(0.5, 1).setDepth(8000);
  }

  /** Postes, torres e cabos (aéreos com barriga; no chão tracejados), com pulsos de luz correndo. */
  private desenharRede() {
    const p = this.planta;
    for (const pt of p.postes) this.add.image(pt.x, pt.y, pt.tipo).setOrigin(0.5, 1).setDepth(pt.y);
    for (const c of p.cabos) this.desenharCabo(c);
  }

  private desenharCabo(c: Cabo) {
    const e = CABO[c.tipo];
    const g = this.add.graphics().setDepth(e.sag ? 7000 : -5);
    g.lineStyle(e.w, e.cor, e.tracejado ? 0.7 : 1);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 1; i < c.pts.length; i++) {
      const a = new Phaser.Math.Vector2(c.pts[i - 1].x, c.pts[i - 1].y), b = new Phaser.Math.Vector2(c.pts[i].x, c.pts[i].y);
      const curva = new Phaser.Curves.QuadraticBezier(a, new Phaser.Math.Vector2((a.x + b.x) / 2, (a.y + b.y) / 2 + e.sag), b);
      const seg = curva.getPoints(e.sag ? 10 : 1);
      if (e.tracejado) for (let k = 0; k < seg.length - 1; k++) this.tracejar(g, seg[k], seg[k + 1]);
      else curva.draw(g, 10);
      pts.push(...(i === 1 ? seg : seg.slice(1)));
    }
    if (estado.calmo) return;
    const tr = trajeto(pts);
    const n = Math.max(1, Math.round(tr.total / 260));
    for (let i = 0; i < n; i++)
      this.pulsos.push({ tr, t: (tr.total / n) * i, vel: 70, img: this.add.image(0, 0, 'pulso').setTint(e.pulso).setDepth(7001) });
  }

  private tracejar(g: Phaser.GameObjects.Graphics, a: Phaser.Math.Vector2, b: Phaser.Math.Vector2) {
    const d = a.distance(b), passos = Math.floor(d / 8);
    for (let k = 0; k < passos; k++) {
      const p = a.clone().lerp(b, k / passos), q = a.clone().lerp(b, Math.min(1, (k + 0.5) / passos));
      g.lineBetween(p.x, p.y, q.x, q.y);
    }
  }

  private criarPredio(pr: Predio) {
    const img = this.add.image(pr.x, pr.y, pr.poste ?? `predio-${pr.estilo}`).setOrigin(0.5, 1).setDepth(pr.y);
    const alto = img.height;
    if (!pr.poste) this.add.text(pr.x, pr.y - 25, pr.icone, { fontSize: '8px' }).setResolution(4).setOrigin(0.5).setDepth(pr.y + 1);
    const rotulo = this.rotulo(pr.x, pr.y - alto - 1, pr.nome);
    const selo = this.add.image(pr.x + 24, pr.y - alto - 6, 'balao-feito').setDepth(9000).setVisible(false);
    img.setInteractive({ useHandCursor: true }).on('pointerdown',
      (_: unknown, __: unknown, ___: unknown, ev: Phaser.Types.Input.EventData) => {
        if (ponte.bloqueado) return;
        ev.stopPropagation();
        if (this.visao) this.alternarVisao();
        this.caminharAte(pr.porta, () => this.entrar(pr));
      });
    ponte.predios.set(pr.id, pr);
    this.visuais.set(pr.id, { predio: pr, img, selo, rotulo });
  }

  /** Selo verde nas estações já carimbadas; a casa mostra quantas de dentro já foram. */
  private atualizarSelos() {
    const c = estado.casa();
    for (const v of this.visuais.values()) {
      if (v.predio.id === 'casa') {
        v.selo.setVisible(c.total > 0 && c.feitas === c.total);
        v.rotulo.setText(`${v.predio.nome} · ${c.feitas}/${c.total}`);
      } else v.selo.setVisible(estado.visitou(v.predio.estacao));
    }
  }

  /** Prédio onde a estação fica (as de dentro da casa ficam na casa). */
  private predioDa(estacao: string): Predio | undefined {
    const e = estado.estacao(estacao);
    if (!e) return undefined;
    if (e.onde === 'casa') return ponte.predios.get('casa');
    return [...ponte.predios.values()].find(p => p.estacao === estacao);
  }

  private irParaEstacao(id: string) {
    const e = estado.estacao(id);
    if (!e) return;
    if (e.onde === 'casa' && ponte.casa.ativa) { ponte.casa.irAte(id); return; }
    if (ponte.casa.ativa) ponte.casa.sair();
    const pr = this.predioDa(id);
    if (!pr) return;
    if (this.visao) this.alternarVisao();
    this.caminharAte(pr.porta, () => (e.onde === 'casa' ? this.entrarNaCasa(id) : this.entrar(pr)));
  }

  private entrarNaCasa(depois?: string) {
    if (!this.sys.isActive()) return;
    this.rota = [];
    this.jogador.setVelocity(0, 0);
    api.evento('casa');
    this.scene.launch('Casa', { depois });
    this.scene.pause();
  }

  // ---------------------------------------------------------------- passeio guiado

  private centro(id: string) {
    const pr = ponte.predios.get(id);
    return pr ? new Phaser.Math.Vector2(pr.x, pr.y - (pr.poste ? 34 : 30)) : null;
  }

  /** O pacote sai da porta, anda pelas ruas (A*) e entra na porta do próximo lugar. */
  private trajetoEntre(a: string, b: string): Trajeto {
    const pa = ponte.predios.get(a)!, pb = ponte.predios.get(b)!;
    const t = (p: { x: number; y: number }) => ({ x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) });
    const meio = caminho(this.planta.livre, t(pa.porta), t(pb.porta)).map(q => new Phaser.Math.Vector2(q.x, q.y));
    return trajeto([this.centro(a)!, new Phaser.Math.Vector2(pa.porta.x, pa.porta.y), ...meio, this.centro(b)!]);
  }

  private iniciarPasseio(r: Roteiro) {
    this.sairPasseio(false);
    const passos = r.passos.filter(s => ponte.predios.has(s.onde));
    if (passos.length < 2) return;
    if (this.visao) this.alternarVisao();
    this.rota = [];
    this.jogador.setVelocity(0, 0);
    ponte.bloqueado = true;
    const c = this.centro(passos[0].onde)!;
    const anel = this.add.image(c.x, c.y, 'alvo').setScale(2.5).setDepth(9700);
    const pacote = this.add.image(c.x, c.y, 'pacote').setDepth(9701);
    if (!estado.calmo) this.tweens.add({ targets: anel, scale: 3.4, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
    this.passeio = { p: { ...r, passos }, i: 0, pacote, anel, andando: false };
    this.cameras.main.startFollow(pacote, true, estado.calmo ? 1 : 0.08, estado.calmo ? 1 : 0.08);
    this.mostrarPasso();
  }

  private mostrarPasso() {
    const p = this.passeio!;
    const s = p.p.passos[p.i];
    ponte.aoPasso(p.i, p.p.passos.length, ponte.predios.get(s.onde)?.nome ?? s.onde, s.texto);
  }

  private proximoPasso() {
    const p = this.passeio;
    if (!p || p.andando) return;
    if (p.i >= p.p.passos.length - 1) { this.sairPasseio(true, true); return; }
    const tr = this.trajetoEntre(p.p.passos[p.i].onde, p.p.passos[p.i + 1].onde);
    const chegar = () => {
      p.andando = false;
      p.i++;
      const c = this.centro(p.p.passos[p.i].onde)!;
      p.anel.setPosition(c.x, c.y);
      this.mostrarPasso();
    };
    if (estado.calmo) {
      const c = tr.pts[tr.pts.length - 1];
      p.pacote.setPosition(c.x, c.y);
      chegar();
      return;
    }
    p.andando = true;
    const obj = { d: 0 };
    p.tween = this.tweens.add({
      targets: obj, d: tr.total, duration: Math.max(600, (tr.total / 320) * 1000), ease: 'Sine.easeInOut',
      onUpdate: () => { const v = pontoEm(tr, obj.d); p.pacote.setPosition(v.x, v.y); },
      onComplete: chegar,
    });
  }

  private sairPasseio(avisar = true, completo = false) {
    const p = this.passeio;
    if (!p) return;
    this.tweens.killTweensOf(p.anel);
    p.tween?.stop();
    p.pacote.destroy();
    p.anel.destroy();
    this.passeio = null;
    this.cameras.main.startFollow(this.jogador, true, estado.calmo ? 1 : 0.12, estado.calmo ? 1 : 0.12);
    ponte.bloqueado = false;
    if (avisar) ponte.aoFimRoteiro(completo);
  }

  // ---------------------------------------------------------------- efeitos

  private festa() {
    if (estado.calmo) return;
    const j = this.jogador;
    for (let k = 0; k < 3; k++)
      this.time.delayedCall(k * 350, () => {
        const em = this.add.particles(j.x + (k - 1) * 40, j.y - 60 - k * 10, 'ponto', {
          speed: { min: 60, max: 170 }, lifespan: 1100, gravityY: 120, scale: { start: 1.2, end: 0 },
          tint: [0xffd23f, 0x57d98a, 0x4aa3df, 0xff6b9a, 0xb892ff], emitting: false,
        }).setDepth(9800);
        em.explode(50);
        this.time.delayedCall(1700, () => em.destroy());
      });
  }

  private celebrar(estacao: string) {
    const pr = this.predioDa(estacao);
    const v = pr ? this.visuais.get(pr.id) : undefined;
    if (!v || estado.calmo) return;
    const em = this.add.particles(v.predio.x, v.predio.y - 40, 'ponto', {
      speed: { min: 50, max: 140 }, angle: { min: 200, max: 340 }, lifespan: 900, gravityY: 180, scale: { start: 1, end: 0 },
      tint: [0xffd23f, 0x57d98a, 0x4aa3df, 0xff6b9a], emitting: false,
    }).setDepth(9800);
    em.explode(40);
    this.time.delayedCall(1500, () => em.destroy());
    this.tweens.add({ targets: v.img, scaleY: 1.06, duration: 120, yoyo: true, repeat: 1 });
  }

  // ---------------------------------------------------------------- câmera e movimento

  alternarVisao() {
    const cam = this.cameras.main;
    this.visao = !this.visao;
    if (this.visao) {
      const Wpx = this.planta.largura * TILE, Hpx = this.planta.altura * TILE;
      cam.stopFollow();
      cam.removeBounds();
      cam.setZoom(Math.min(this.scale.width / Wpx, (this.scale.height - 60) / Hpx));
      cam.centerOn(Wpx / 2, Hpx / 2 - 30 / cam.zoom);
    } else {
      cam.setBounds(0, 0, this.planta.largura * TILE, this.planta.altura * TILE);
      cam.startFollow(this.jogador, true, estado.calmo ? 1 : 0.12, estado.calmo ? 1 : 0.12);
      this.ajustarZoom();
    }
    ponte.emVisao(this.visao);
  }

  private ajustarZoom() {
    if (this.visao) return;
    const w = this.scale.width;
    this.cameras.main.setZoom(w < 600 ? 1.5 : w < 1100 ? 2 : 2.25);
  }

  caminharAte(destino: { x: number; y: number }, aoChegar?: () => void) {
    const de = { x: Math.floor(this.jogador.x / TILE), y: Math.floor((this.jogador.y - 2) / TILE) };
    const para = { x: Math.floor(destino.x / TILE), y: Math.floor(destino.y / TILE) };
    this.rota = caminho(this.planta.livre, de, para);
    this.aoChegar = aoChegar ?? null;
    if (!this.rota.length) {
      if (aoChegar && Math.hypot(this.jogador.x - destino.x, this.jogador.y - destino.y) < PERTO * 2) aoChegar();
      this.aoChegar = null;
      return;
    }
    const fim = this.rota[this.rota.length - 1];
    this.alvo.setPosition(fim.x, fim.y + 4).setVisible(true);
  }

  private entrar(pr: Predio) {
    this.rota = [];
    this.jogador.setVelocity(0, 0);
    if (pr.id === 'casa') this.entrarNaCasa();
    else ponte.abrirEstacao(pr.estacao);
  }

  update(_t: number, delta: number) {
    const j = this.jogador;
    const passo = (PILOTO * Math.min(delta, 100)) / 1000;
    let vx = 0, vy = 0;
    const k = this.teclas;
    if (!ponte.bloqueado) {
      if (k.LEFT.isDown || k.A.isDown) vx -= 1;
      if (k.RIGHT.isDown || k.D.isDown) vx += 1;
      if (k.UP.isDown || k.W.isDown) vy -= 1;
      if (k.DOWN.isDown || k.S.isDown) vy += 1;
    }
    if (vx || vy) {
      this.rota = [];
      this.aoChegar = null;
      this.alvo.setVisible(false);
    } else if (this.rota.length && !ponte.bloqueado) {
      while (this.rota.length > 1 && Math.hypot(this.rota[0].x - j.x, this.rota[0].y - (j.y - 3)) <= Math.max(6, passo)) this.rota.shift();
      const prox = this.rota[0];
      const dx = prox.x - j.x, dy = prox.y - (j.y - 3);
      if (Math.hypot(dx, dy) <= Math.max(6, passo)) {
        if (this.rota.length === 1) j.setPosition(prox.x, prox.y + 3);
        this.rota.shift();
        if (!this.rota.length) {
          this.alvo.setVisible(false);
          const fn = this.aoChegar;
          this.aoChegar = null;
          j.setVelocity(0, 0);
          fn?.();
        }
      } else { vx = dx; vy = dy; }
    }
    const len = Math.hypot(vx, vy);
    if (len) {
      const v = this.rota.length ? PILOTO : VELOCIDADE;
      j.setVelocity((vx / len) * v, (vy / len) * v);
      this.olhando = Math.abs(vx) > Math.abs(vy) ? 'lado' : vy < 0 ? 'costas' : 'frente';
      if (this.olhando === 'lado') j.setFlipX(vx < 0);
      j.anims.play(`pessoa-${this.olhando}`, true);
    } else {
      j.setVelocity(0, 0);
      j.anims.stop();
      j.setFrame({ frente: 0, costas: 3, lado: 6 }[this.olhando]);
    }
    j.setDepth(j.y);
    for (const pu of this.pulsos) {
      pu.t = (pu.t + (pu.vel * Math.min(delta, 100)) / 1000) % pu.tr.total;
      const v = pontoEm(pu.tr, pu.t);
      pu.img.setPosition(v.x, v.y);
    }

    let melhor: Predio | null = null, dMin = PERTO;
    for (const pr of this.visuais.values()) {
      const d = Math.hypot(pr.predio.porta.x - j.x, pr.predio.porta.y - j.y);
      if (d < dMin) { dMin = d; melhor = pr.predio; }
    }
    if (melhor !== this.perto) {
      this.perto = melhor;
      if (melhor) this.aviso.setText(melhor.id === 'casa' ? 'E · Entrar na sua casa'
        : `E · ${melhor.poste ? 'Ver' : 'Entrar'}: ${melhor.nome}${estado.visitou(melhor.estacao) ? ' ✓' : ''}`);
      this.aviso.setVisible(!!melhor);
    }
    if (this.perto) this.aviso.setPosition(j.x, j.y + 3);

    // seta: aponta para a próxima estação sem carimbo quando ela está longe
    const prox = estado.proxima();
    const pr = prox ? this.predioDa(prox.id) : undefined;
    if (pr && !this.passeio && Math.hypot(pr.porta.x - j.x, pr.porta.y - j.y) > 140) {
      const ang = Phaser.Math.Angle.Between(j.x, j.y - 8, pr.porta.x, pr.porta.y);
      this.seta.setVisible(true).setPosition(j.x + Math.cos(ang) * 22, j.y - 8 + Math.sin(ang) * 22).setRotation(ang + Math.PI / 2);
    } else this.seta.setVisible(false);
  }
}
