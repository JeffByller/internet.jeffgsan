# Como a internet funciona (internet.jeffgsan.com.br)

Jogo público e gratuito em pixel art que explica, **de forma muito simples**, como a internet funciona. A pessoa cria
a conta (nome + usuário + senha, sem e-mail) e segue o caminho físico da internet em 17 estações:
- **dentro da casa** (cena `Casa`, uma rede local de verdade): a rede da casa, ONT, roteador, Wi-Fi, DHCP (celular),
  IP fixo (impressora), VLAN (switch) e IPv4/IPv6 (notebook), com cabos e Wi-Fi desenhados e as **mensagens andando**
  entre os aparelhos (`fluxos_casa`: DHCP, abrir um site, imprimir, VLAN);
- **na cidade**: o drop até a CTO no poste, a fibra pelos postes até a caixa de emenda, o provedor (empresa, com os
  setores) e o datacenter com o DNS, o backbone nas torres até a internet: PTT (IX.br), provedores de conteúdo
  (Netflix, Google/YouTube, Meta...), operadora de trânsito com o cabo submarino e a nuvem.
Cada estação tem texto curto, uma analogia, uma mini-animação ("Veja acontecendo") e carimba o passaporte.
Tem também o passeio guiado "Como um site chega até você", em que um pacote anda da casa até a nuvem e volta. **Não há prova, nota,
avaliador, mentor, ranking nem painel de gestão**, e é para continuar assim: raso de propósito.

Nasceu como uma cópia enxuta da "Trilha Redes e Infra" (projeto interno, outro repositório), mas é **independente**:
nada de conteúdo, nome, rede ou dado daquela empresa aqui.

## Stack

- **Flask 3 + gunicorn**, **SQLite** num volume (`/dados/internet.db`, WAL). Sem Postgres, Redis ou Nginx próprio.
- Jogo: **Phaser 3 + TypeScript + Vite** em `mundo/src`, compilado no estágio Node do `Dockerfile` (saída em
  `app/static/mundo/`, achada pelo manifest do Vite). Nada de CDN. A arte é toda desenhada em código (`arte.ts`).
- Conteúdo: `conteudo/estacoes.json` (estações, atores e passos da animação, setores do provedor, passeio). O app relê
  o arquivo quando ele muda. Cada estação tem `onde` (`casa` ou `cidade`). As de dentro ficam num objeto de `OBJS`
  (`mundo/src/casa.ts`); as da cidade, num prédio ou poste de `PREDIOS`/`POSTES_NO` (`mundo/src/cidade.ts`). O
  passeio usa os ids de lugar da cidade; os `fluxos_casa`, os objetos da casa, e cada passo tem que ser vizinho do
  anterior pelas `LIGACOES` (o teste confere). Estação nova = JSON + lugar + ajuste no teste de ids.

## Onde fica cada coisa

| Arquivo | O que faz |
|---|---|
| `app/app.py` | Telas (`/`, `/entrar`, `/cadastro`, `/conta`, `/mundo`), API (`/api/mundo`, `/api/visita`, `/api/avatar`), `/saude`, CSRF, cabeçalhos de segurança, limites |
| `app/templates/`, `app/static/style.css` | Telas Jinja (CSS puro) |
| `mundo/src/cidade.ts` | Planta: bairro com a casa (sul), postes com CTO e caixa de emenda, provedor + datacenter + DNS, torres, internet (norte) com PTT/conteúdo/operadora/nuvem, mar a oeste, cabos, A* |
| `mundo/src/casa.ts`, `cenas/Casa.ts`, `cenas/Dentro.ts` | A casa por dentro: cômodos, aparelhos, cabos/Wi-Fi e o pacote andando nos fluxos |
| `mundo/src/cenas/Cidade.ts` | Cena: tilemap, boneco, câmera, cabos com luz, seta para a próxima estação, passeio, entrada na casa |
| `mundo/src/painel.ts`, `animacao.ts` | Painel da estação (texto, analogia, animação, setores, carimbo), passaporte, ajuda, tela final |
| `mundo/src/hud.ts`, `roteiro.ts`, `tour.ts`, `perfil.ts` | HUD (barra "dentro da casa"), legenda do passeio e das mensagens da casa, boas-vindas (localStorage `internet-tour-v2`), avatar |

Teclas: setas/WASD, `E` entrar, `P` passaporte, `G` passeio, `M` mensagens da casa, `V` cidade inteira, `U` avatar, `H` ajuda.
`/mundo?debug=1` expõe `window.__jogo`, `__estado` e `__ponte`.

## Desenvolver e testar

```sh
sh scripts/testes.sh                 # build do jogo (tsc + vite, em container) + pytest; MUNDO=0 pula o build
cp .env.exemplo .env                 # e gere a SECRET_KEY; para testar no PC sem HTTPS: COOKIE_SEGURO=0 e ATRAS_DE_PROXY=0
docker compose up -d --build         # http://127.0.0.1:8095
```

Não precisa de Node nem Python no PC: tudo roda em container (`node:22-alpine`, `python:3.12-slim`).

## Regras

- Texto para leigos: frases curtas, analogia do dia a dia, mas **tecnicamente correto**.
- Público: nada de operadora real, pessoa real, cliente, IP ou ASN reais. Empresa real só como **exemplo** nas
  estações `conteudo` (Netflix, Google/YouTube, Meta, Amazon, Cloudflare, Akamai) e `ptt` (IX.br/NIC.br); o teste
  barra essas marcas nas outras estações. Exemplos só com
  192.168.x (rede de casa), 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32, AS64496–AS64511 e
  `example.com` (o teste confere IPs, ASNs e ausência de links).
- `.env` (SECRET_KEY) nunca vai para o git. O banco (`internet.db`) tem hash de senha: não sai do servidor.
- Texto do JSON vai para o HTML sempre com `esc()` (o conteúdo é nosso, mas o hábito fica).
- Todo POST leva CSRF (`csrf_campo()` nos forms, `X-CSRF-Token` no fetch).
- Acessibilidade: tudo funciona sem andar (passaporte → "Ler aqui"), painéis com foco/Esc, `prefers-reduced-motion`.

## Deploy

Ver `DEPLOY.md` (Cloud Verteron 2, `/opt/internet.jeffgsan`, atrás do `nginx-jeffgsan`). Atualizar: `git pull && docker compose up -d --build` no servidor.

## Métricas (Grafana JXT, dash 06)

- `GET /metricas` (formato Prometheus) só responde a quem fala direto com o contêiner por uma rede interna do Docker.
  Quem vem pela internet passa pelo Nginx, que manda `X-Forwarded-For`, e leva 404. Não pôr senha, hash nem IP ali.
- Métricas `internet_jogo_*`: contas, ativos (5m/1h/24h/7d/30d), carimbos por estação, faixas de progresso, quem
  terminou, eventos do jogo (`evento`: casa, passeio, passeio_fim, fluxo, estacao) e a tabela por jogador (nome e
  usuário, só no Grafana privado). O jogo manda `ping` a cada minuto com a aba visível (vira "jogando agora").
- No servidor, `.env` tem `COMPOSE_FILE=docker-compose.yml:deploy/compose-agente.yml`: o contêiner entra na rede
  `jxt-obs-agent_obs-agent` e o vmagent da cloud2verteron coleta (`agent/scrape-cloud2verteron.yml` do repo
  grafana-jxtdigital). A dash é `grafana/dashboards/06-jogo-internet.json` naquele repo.

