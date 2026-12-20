// Entrada do jogo: busca os dados, monta HUD e painéis (HTML) e sobe o Phaser.
import Phaser from 'phaser';
import './mundo.css';
import { api } from './api';
import { estado } from './estado';
import { montarHud } from './hud';
import { montarPainel } from './painel';
import { montarRoteiro } from './roteiro';
import { montarTour } from './tour';
import { ponte } from './ponte';
import { esc } from './util';
import { Boot } from './cenas/Boot';
import { Cidade } from './cenas/Cidade';
import { Casa } from './cenas/Casa';

async function iniciar() {
  const raiz = document.getElementById('mundo')!;
  const urls = JSON.parse(raiz.dataset.urls || '{}');
  try {
    estado.definir(await api.mundo());
  } catch (e) {
    raiz.querySelector('.carregando')!.innerHTML = `<p>Não deu para abrir a cidade agora: ${esc((e as Error).message)}</p>
      <p><a href="/">Voltar</a></p>`;
    return;
  }
  raiz.replaceChildren();
  const tela = document.createElement('div');
  tela.id = 'jogo';
  tela.setAttribute('role', 'application');
  tela.setAttribute('aria-label', 'Cidade da internet. Use as setas para andar e E para entrar; P abre o passaporte com todas as estações.');
  raiz.append(tela);
  montarPainel(raiz);
  montarHud(raiz, urls);
  montarRoteiro(raiz);
  // "está jogando agora": uma batida por minuto com a aba visível (vira o 'ativos 5m' do Grafana)
  setInterval(() => { if (document.visibilityState === 'visible') api.evento('ping'); }, 60_000);
  montarTour(raiz);

  const jogo = new Phaser.Game({
    type: Phaser.AUTO,
    parent: tela,
    backgroundColor: '#5f9e55',
    pixelArt: true,
    roundPixels: true,
    banner: false,
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    scene: [Boot, Cidade, Casa],
  });
  ponte.focarJogo = () => jogo.canvas?.focus();
  // ?debug=1: o jogo fica no console (window.__jogo) para investigar problemas
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __jogo: jogo, __estado: estado, __ponte: ponte });
  jogo.events.once('ready', () => { jogo.canvas.setAttribute('tabindex', '0'); jogo.canvas.focus(); });
}

iniciar();
