// Meu avatar: pele, cabelo, corte, camisa, calça e acessório, com prévia. Salvar grava no servidor e redesenha
// o boneco na hora.
import { api, ErroApi } from './api';
import { desenharAvatar } from './arte';
import { estado } from './estado';
import { toast } from './hud';
import { abrirCustom } from './painel';
import { ponte } from './ponte';
import type { Avatar } from './tipos';
import { esc } from './util';

// mesmas opções do servidor (AVATAR_OPCOES no app.py)
const OPCOES: { campo: keyof Avatar; rotulo: string; valores: [string, string][] }[] = [
  { campo: 'pele', rotulo: 'Pele', valores: [['#f2c29b', 'clara'], ['#e0ac69', 'média clara'], ['#c98d62', 'média'], ['#8d5524', 'morena'], ['#5c3a1e', 'escura']] },
  { campo: 'corte', rotulo: 'Cabelo', valores: [['curto', 'Curto'], ['longo', 'Longo'], ['careca', 'Careca']] },
  { campo: 'cabelo', rotulo: 'Cor do cabelo', valores: [['#2b2140', 'preto'], ['#5a3a22', 'castanho'], ['#b5651d', 'ruivo'], ['#e8b04a', 'loiro'], ['#9e9e9e', 'grisalho'], ['#7a3b9c', 'roxo']] },
  { campo: 'camisa', rotulo: 'Camisa', valores: [['#1f9d8b', 'verde-água'], ['#1971c2', 'azul'], ['#e0565b', 'vermelha'], ['#f08c00', 'laranja'], ['#7a4cc2', 'roxa'], ['#2f9e44', 'verde'], ['#343a40', 'preta'], ['#d6336c', 'rosa']] },
  { campo: 'calca', rotulo: 'Calça', valores: [['#2f3b66', 'jeans'], ['#495057', 'cinza'], ['#6b4a2c', 'marrom'], ['#212529', 'preta']] },
  { campo: 'acessorio', rotulo: 'Acessório', valores: [['nenhum', 'Nenhum'], ['bone', 'Boné'], ['oculos', 'Óculos'], ['fone', 'Fone']] },
  { campo: 'cor_acessorio', rotulo: 'Cor do acessório', valores: [['#e03131', 'vermelho'], ['#1971c2', 'azul'], ['#2f9e44', 'verde'], ['#ffd23f', 'amarelo'], ['#212529', 'preto']] },
];

export function abrirPerfil() {
  const av: Avatar = { ...estado.dados.pessoa.avatar };
  abrirCustom(corpo => {
    const p = estado.dados.pessoa;
    const feitas = estado.estacoes.filter(e => estado.visitou(e.id)).length;
    corpo.innerHTML = `
      <header class="painel-cabeca"><span class="painel-icone" aria-hidden="true">👤</span>
        <div><h2 id="painel-titulo">${esc(p.nome)}</h2><p class="painel-sub">🛂 ${feitas} de ${estado.estacoes.length} estações carimbadas</p></div></header>
      <div class="perfil">
        <div class="perfil-previa"><canvas width="56" height="16" aria-hidden="true"></canvas>
          <p class="mini">Assim é você andando pela cidade.</p></div>
        <form class="perfil-form">
          ${OPCOES.map(o => `<fieldset><legend>${o.rotulo}</legend>${o.valores.map(([v, nome]) => `
            <label class="perfil-op ${v.startsWith('#') ? 'cor' : ''}" title="${esc(nome)}">
              <input type="radio" name="${o.campo}" value="${esc(v)}" ${av[o.campo] === v ? 'checked' : ''}>
              ${v.startsWith('#') ? `<span style="background:${esc(v)}"></span><b class="sr">${esc(nome)}</b>` : esc(nome)}</label>`).join('')}</fieldset>`).join('')}
          <p><button class="botao">Salvar avatar</button></p>
        </form>
      </div>`;
    const canvas = corpo.querySelector('canvas')!;
    // prévia: frente, costas e lado (quadros 0, 3 e 6 da folha), com um respiro entre eles
    const folha = document.createElement('canvas');
    folha.width = 144; folha.height = 16;
    const previa = () => {
      desenharAvatar(folha.getContext('2d')!, av);
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 56, 16);
      [0, 3, 6].forEach((q, i) => ctx.drawImage(folha, q * 16, 0, 16, 16, i * 20, 0, 16, 16));
    };
    previa();
    const form = corpo.querySelector<HTMLFormElement>('.perfil-form')!;
    form.addEventListener('change', ev => {
      const i = ev.target as HTMLInputElement;
      (av as unknown as Record<string, string>)[i.name] = i.value;
      previa();
    });
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      try {
        const r = await api.avatar(av);
        estado.dados.pessoa.avatar = r.avatar;
        ponte.repintarAvatar();
        toast('👤 Avatar salvo!');
      } catch (e) { toast(e instanceof ErroApi ? e.message : 'Não deu para salvar agora.', 'erro'); }
    });
  });
}
