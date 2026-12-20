// Estado do jogo no navegador: os dados da API e quem quer saber quando eles mudam (cena e HUD).
import type { DadosMundo, Estacao } from './tipos';

type Ouvinte = (d: DadosMundo) => void;

class Estado {
  dados!: DadosMundo;
  private ouvintes: Ouvinte[] = [];
  readonly calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  definir(d: DadosMundo) {
    this.dados = d;
    this.ouvintes.forEach(fn => fn(d));
  }
  ouvir(fn: Ouvinte) { this.ouvintes.push(fn); }
  visitadas(lista: string[]) { this.definir({ ...this.dados, visitadas: lista }); }

  get estacoes(): Estacao[] { return [...this.dados.estacoes].sort((a, b) => a.ordem - b.ordem); }
  estacao(id: string) { return this.dados.estacoes.find(e => e.id === id); }
  visitou(id: string) { return this.dados.visitadas.includes(id); }
  get completo() { return this.estacoes.every(e => this.visitou(e.id)); }
  /** Próxima estação ainda sem carimbo, na ordem sugerida (a seta amarela aponta para ela). */
  proxima(): Estacao | undefined { return this.estacoes.find(e => !this.visitou(e.id)); }
}

export const estado = new Estado();
