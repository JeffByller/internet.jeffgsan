// A casa por dentro: sala, escritório, quarto e entrada, com a rede local de verdade (ONT, roteador, switch, Wi-Fi,
// impressora, TV, celular, notebook). Cada equipamento abre uma estação; os fluxos mostram a mensagem andando pelos
// cabos e pelo Wi-Fi. Andar, colisão, porta e câmera: cenas/Dentro.ts. A cidade fica pausada embaixo.
import Phaser from 'phaser';
import { TILE, T } from '../arte';
import { CASA_H, CASA_PORTA, CASA_W, LIGACOES, OBJS, centroObj, trechoObj, type Obj, type ObjId } from '../casa';
import { estado } from '../estado';
import { ponte } from '../ponte';
import type { Roteiro } from '../tipos';
import { Dentro } from './Dentro';

type Ponto = Obj & { id: string };

export class Casa extends Dentro<Ponto> {
  protected readonly W = CASA_W;
  protected readonly H = CASA_H;
  protected readonly porta = CASA_PORTA;
  private usaveis = OBJS.filter(o => o.estacao) as Ponto[];
  private selos = new Map<string, Phaser.GameObjects.Image>();
  private seta!: Phaser.GameObjects.Image;
  private aviso!: Phaser.GameObjects.Text;
  private pulsos: { pts: { x: number; y: number }[]; t: number; img: Phaser.GameObjects.Image }[] = [];
  private roteiro: { r: Roteiro; i: number; pacote: Phaser.GameObjects.Image; andando: boolean; tween?: Phaser.Tweens.Tween } | null = null;
  private ouvinte = () => this.atualizar();
  private depois: string | undefined;

  constructor() { super('Casa'); }

  init(dados: { depois?: string }) { this.depois = dados?.depois; }

  protected pontos() { return this.usaveis; }
  protected usarPonto(o: Ponto) { if (o.estacao) ponte.abrirEstacao(o.estacao); }
  protected avisarPerto(p: Ponto | 'saida' | null) {
    if (!this.aviso) return;
    const texto = p === 'saida' ? 'E · Sair para a rua' : p ? `E · ${p.nome}${p.estacao && estado.visitou(p.estacao) ? ' ✓' : ''}` : '';
    this.aviso.setText(texto).setVisible(!!texto);
  }
  protected aoSair() { ponte.casa.ativa = false; ponte.aoCasa(false); }
  sair() { this.sairRoteiro(false); super.sair(); }

  create() {
    const W = CASA_W, H = CASA_H;
    // paredes: em volta, x = 15 (sala | escritório) e y = 9 (em cima | embaixo), com vãos de passagem
    const vaos = new Set(['15,5', '15,6', '15,13', '15,14', '7,9', '8,9', '21,9', '22,9']);
    const chao: number[][] = [];
    for (let y = 0; y < H; y++) {
      chao.push([]);
      for (let x = 0; x < W; x++) {
        const parede = (x === 0 || x === W - 1 || y === 0 || y === H - 1 || x === 15 || y === 9) && !vaos.has(`${x},${y}`);
        chao[y].push(parede ? T.parede : x < 15 ? (y < 9 ? T.madeira : T.tapete) : (y < 9 ? T.lab : T.madeira));
      }
    }
    this.montarPiso(chao);

    this.movel('sofa', 5, 7, 3, 1);
    this.movel('planta', 1, 8);
    this.movel('mesa', 10, 7, 2, 1, 2);
    this.movel('mesa', 18, 3, 7, 1, 2);
    this.movel('mesa', 26, 3, 3, 1, 2);
    this.movel('cama', 11, 16, 3, 3);
    this.movel('mesa', 3, 15, 2, 1, 2);
    this.movel('planta', 28, 16);
    this.movel('prateleira', 17, 16, 2, 1);
    this.comodo(1, 1, 'Sala'); this.comodo(16, 1, 'Escritório'); this.comodo(1, 10, 'Quarto'); this.comodo(16, 10, 'Entrada');

    // cabos no chão, fibra até a parede e as ondas do Wi-Fi
    const g = this.add.graphics().setDepth(-5);
    for (const [a, b, tipo] of LIGACOES) {
      if (tipo === 'wifi') continue;
      const pts = trechoObj(a, b);
      g.lineStyle(2, tipo === 'fibra' ? 0xf2c94c : 0x4aa3df, 1);
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      for (const q of pts.slice(1)) g.lineTo(q.x, q.y);
      g.strokePath();
    }
    const furo = centroObj('saida');
    this.add.rectangle(furo.x, furo.y, 6, 6, 0x2b2140).setDepth(-4);
    this.rotulo(furo.x + 28, furo.y + 10, 'fibra para a rua ↑', 5, '#8a6d00dd');
    for (const id of ['roteador', 'wifi'] as ObjId[]) {
      const c = centroObj(id);
      for (let i = 0; i < 3; i++) {
        const onda = this.add.circle(c.x, c.y - 4, 6, 0x4aa3df, 0).setStrokeStyle(1, 0x4aa3df, 0.8).setDepth(8000);
        if (estado.calmo) { onda.setRadius(8 + i * 6).setAlpha(0.4); continue; }
        this.tweens.add({ targets: onda, radius: 30, alpha: 0, duration: 1800, delay: i * 600, repeat: -1 });
      }
    }

    // objetos
    for (const o of OBJS) {
      const img = this.add.image(o.tx * TILE + 8, o.ty * TILE, o.textura).setOrigin(0.5, 1).setDepth(o.ty * TILE + 1);
      if (this.livre[o.ty - 1]) this.livre[o.ty - 1][o.tx] = false;
      this.rotulo(o.tx * TILE + 8, o.ty * TILE - img.height - 2, o.nome);
      if (!o.estacao) continue;
      this.clicavel(img, o.id);
      this.selos.set(o.estacao, this.add.image(o.tx * TILE + 18, o.ty * TILE - img.height - 10, 'balao-feito').setScale(0.6).setDepth(9001).setVisible(false));
    }
    this.seta = this.add.image(0, 0, 'seta').setDepth(9500).setVisible(false).setScale(0.8).setFlipY(true);
    if (!estado.calmo) this.tweens.add({ targets: this.seta, y: '+=4', duration: 500, yoyo: true, repeat: -1 });
    this.aviso = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '7px', color: '#2b2140', backgroundColor: '#ffffffee', padding: { x: 3, y: 1 },
    }).setResolution(4).setOrigin(0.5, 0).setDepth(9600).setVisible(false);

    // luz correndo na fibra
    if (!estado.calmo) {
      const pts = trechoObj('saida', 'ont');
      for (let i = 0; i < 2; i++) this.pulsos.push({ pts, t: i * 0.5, img: this.add.image(0, 0, 'pulso').setTint(0xffd23f).setDepth(-3) });
    }

    this.montarJogador();
    ponte.casa.ativa = true;
    ponte.casa.irAte = estacao => { const o = this.usaveis.find(x => x.estacao === estacao); if (o) this.irAte(o.id); };
    ponte.casa.sair = () => this.sair();
    const daCidade = { ...ponte.roteiro };
    ponte.roteiro = { iniciar: r => this.iniciarRoteiro(r), proximo: () => this.proximoPasso(), sair: () => this.sairRoteiro() };
    this.events.once('shutdown', () => { ponte.roteiro = daCidade; estado.desouvir(this.ouvinte); });
    estado.ouvir(this.ouvinte);
    this.atualizar();
    ponte.aoCasa(true);
    if (this.depois) { const d = this.depois; this.time.delayedCall(250, () => ponte.casa.irAte(d)); }
  }

  private atualizar() {
    for (const [id, s] of this.selos) s.setVisible(estado.visitou(id));
    const prox = estado.proxima();
    const o = prox?.onde === 'casa' ? OBJS.find(x => x.estacao === prox.id) : undefined;
    if (o) this.seta.setVisible(true).setPosition(o.tx * TILE + 8, o.ty * TILE - 30);
    else this.seta.setVisible(false);
  }

  // ---------------------------------------------------------------- a mensagem andando pela casa

  private iniciarRoteiro(r: Roteiro) {
    this.sairRoteiro(false);
    const passos = r.passos.filter(p => p.onde === 'saida' || OBJS.some(o => o.id === p.onde));
    if (passos.length < 2) return;
    ponte.bloqueado = true;
    const c = centroObj(passos[0].onde as ObjId);
    const pacote = this.add.image(c.x, c.y - 8, 'pacote').setDepth(9701);
    this.roteiro = { r: { ...r, passos }, i: 0, pacote, andando: false };
    if (this.segue) this.cameras.main.startFollow(pacote, true, 0.1, 0.1);
    this.mostrarPasso();
  }

  private nomeDe(id: string) {
    return id === 'saida' ? 'Fibra saindo para a rua' : OBJS.find(o => o.id === id)?.nome ?? id;
  }

  private mostrarPasso() {
    const p = this.roteiro!;
    const s = p.r.passos[p.i];
    ponte.aoPasso(p.i, p.r.passos.length, this.nomeDe(s.onde), s.texto);
  }

  private proximoPasso() {
    const p = this.roteiro;
    if (!p || p.andando) return;
    if (p.i >= p.r.passos.length - 1) { this.sairRoteiro(true, true); return; }
    const pts = trechoObj(p.r.passos[p.i].onde as ObjId, p.r.passos[p.i + 1].onde as ObjId).map(q => ({ x: q.x, y: q.y - 8 }));
    const chegar = () => { p.andando = false; p.i++; this.mostrarPasso(); };
    const fim = pts[pts.length - 1];
    if (estado.calmo) { p.pacote.setPosition(fim.x, fim.y); chegar(); return; }
    p.andando = true;
    const total = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
    const obj = { d: 0 };
    p.tween = this.tweens.add({
      targets: obj, d: total, duration: Math.max(700, (total / 110) * 1000), ease: 'Sine.easeInOut',
      onUpdate: () => { const v = pontoNa(pts, obj.d); p.pacote.setPosition(v.x, v.y); },
      onComplete: chegar,
    });
  }

  private sairRoteiro(avisar = true, completo = false) {
    const p = this.roteiro;
    if (!p) return;
    p.tween?.stop();
    p.pacote.destroy();
    this.roteiro = null;
    ponte.bloqueado = false;
    this.voltarCamera();
    if (avisar) ponte.aoFimRoteiro(completo);
  }

  update(t: number, delta: number) {
    super.update(t, delta);
    this.aviso.setPosition(this.jogador.x, this.jogador.y + 2);
    for (const pu of this.pulsos) {
      pu.t = (pu.t + Math.min(delta, 100) / 1600) % 1;
      const total = Math.hypot(pu.pts[1].x - pu.pts[0].x, pu.pts[1].y - pu.pts[0].y);
      const v = pontoNa(pu.pts, pu.t * total);
      pu.img.setPosition(v.x, v.y);
    }
  }
}

function pontoNa(pts: { x: number; y: number }[], d: number) {
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (d <= seg || i === pts.length - 1) {
      const f = seg ? Math.min(1, d / seg) : 1;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f };
    }
    d -= seg;
  }
  return pts[pts.length - 1];
}
