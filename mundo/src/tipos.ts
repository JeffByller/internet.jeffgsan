// Formato do que o Flask devolve em /api/mundo (conteudo/estacoes.json + progresso da pessoa).

export interface Ator { id: string; nome: string; icone: string }
export interface Passo { de: string; para: string; msg: string; texto: string }
export interface Item { nome: string; icone: string; faz: string }
export interface Estacao {
  id: string; ordem: number; onde: 'casa' | 'cidade'; nome: string; icone: string; resumo: string; texto: string[];
  analogia: string; atores: Ator[]; passos: Passo[]; curiosidade: string; setores?: Item[]; exemplos?: Item[];
}
/** Passeio da cidade: "lugar" = id de um prédio da cidade. */
export interface Passeio { nome: string; passos: { lugar: string; texto: string }[] }
/** A mensagem andando dentro da casa: "objeto" = id de um objeto da casa (casa.ts). */
export interface FluxoCasa { id: string; nome: string; icone: string; passos: { objeto: string; texto: string }[] }
/** Roteiro já normalizado para a legenda (cidade ou casa). */
export interface Roteiro { nome: string; icone: string; passos: { onde: string; texto: string }[] }
/** Escolhas do avatar (valores fixos, validados no servidor em AVATAR_OPCOES). */
export interface Avatar { pele: string; cabelo: string; corte: string; camisa: string; calca: string; acessorio: string; cor_acessorio: string }
export interface DadosMundo {
  pessoa: { nome: string; avatar: Avatar };
  estacoes: Estacao[];
  passeio: Passeio | null;
  fluxos_casa: FluxoCasa[];
  visitadas: string[];
}
