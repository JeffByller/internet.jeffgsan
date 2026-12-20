// Desenha a arte (não há arquivos de imagem para baixar) e abre a cidade.
import Phaser from 'phaser';
import { criarArte } from '../arte';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    criarArte(this);
    this.scene.start('Cidade');
  }
}
