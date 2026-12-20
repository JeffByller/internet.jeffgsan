// Formato do que o Flask devolve em /api/mundo (conteudo/estacoes.json + progresso da pessoa).

export interface Ator { id: string; nome: string; icone: string }
export interface Passo { de: string; para: string; msg: string; texto: string }
export interface Setor { nome: string; icone: string; faz: string }
export interface Estacao {
  id: string; ordem: number; nome: string; icone: string; resumo: string; texto: string[]; analogia: string;
  atores: Ator[]; passos: Passo[]; curiosidade: string; setores?: Setor[];
}
export interface Passeio { nome: string; passos: { estacao: string; texto: string }[] }
/** Escolhas do avatar (valores fixos, validados no servidor em AVATAR_OPCOES). */
export interface Avatar { pele: string; cabelo: string; corte: string; camisa: string; calca: string; acessorio: string; cor_acessorio: string }
export interface DadosMundo {
  pessoa: { nome: string; avatar: Avatar };
  estacoes: Estacao[];
  passeio: Passeio | null;
  visitadas: string[];
}
