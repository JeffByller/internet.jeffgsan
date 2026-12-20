# Como a internet funciona (internet.jeffgsan.com.br)

Jogo público e gratuito em pixel art que explica, **de forma muito simples**, como a internet funciona. A pessoa cria
a conta (nome + usuário + senha, sem e-mail), anda por uma cidade e entra em 9 estações: Sua casa, DHCP, IP estático,
DNS, VLAN, IPv4 e IPv6, O provedor (com os setores de um provedor), Rede de redes (operadoras, IX, cabo submarino) e
A nuvem. Cada estação tem texto curto, uma analogia, uma mini-animação ("Veja acontecendo") e carimba o passaporte.
Tem também o passeio guiado "Como um site chega até você", em que um pacote anda pela avenida. **Não há prova, nota,
avaliador, mentor, ranking nem painel de gestão**, e é para continuar assim: raso de propósito.

Nasceu como uma cópia enxuta da "Trilha Redes e Infra" (projeto interno, outro repositório), mas é **independente**:
nada de conteúdo, nome, rede ou dado daquela empresa aqui.

## Stack

- **Flask 3 + gunicorn**, **SQLite** num volume (`/dados/internet.db`, WAL). Sem Postgres, Redis ou Nginx próprio.
- Jogo: **Phaser 3 + TypeScript + Vite** em `mundo/src`, compilado no estágio Node do `Dockerfile` (saída em
  `app/static/mundo/`, achada pelo manifest do Vite). Nada de CDN. A arte é toda desenhada em código (`arte.ts`).
- Conteúdo: `conteudo/estacoes.json` (estações, atores e passos da animação, setores do provedor, passeio). O app relê
  o arquivo quando ele muda. Os ids das estações são fixos: o lugar de cada uma na cidade está em `LUGAR`
  (`mundo/src/cidade.ts`). Estação nova = entrada no JSON + lugar no `LUGAR` + ajuste no teste de ids.

## Onde fica cada coisa

| Arquivo | O que faz |
|---|---|
| `app/app.py` | Telas (`/`, `/entrar`, `/cadastro`, `/conta`, `/mundo`), API (`/api/mundo`, `/api/visita`, `/api/avatar`), `/saude`, CSRF, cabeçalhos de segurança, limites |
| `app/templates/`, `app/static/style.css` | Telas Jinja (CSS puro) |
| `mundo/src/cidade.ts` | Planta: avenida da praça (sul) até a nuvem (norte), estações dos dois lados, mar a oeste, A* |
| `mundo/src/cenas/Cidade.ts` | Cena: tilemap, boneco, câmera, fibra nos postes com luz, seta para a próxima estação, passeio |
| `mundo/src/painel.ts`, `animacao.ts` | Painel da estação (texto, analogia, animação, setores, carimbo), passaporte, ajuda, tela final |
| `mundo/src/hud.ts`, `passeio.ts`, `tour.ts`, `perfil.ts` | HUD, legenda do passeio, boas-vindas (localStorage `internet-tour-v1`), avatar |

Teclas: setas/WASD, `E` entrar, `P` passaporte, `G` passeio, `V` cidade inteira, `U` avatar, `H` ajuda.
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
- Público: nada de nome de empresa real, operadora real, pessoa real, cliente, IP ou ASN reais. Exemplos só com
  192.168.x (rede de casa), 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32, AS64496–AS64511 e
  `example.com` (o teste confere IPs, ASNs e ausência de links).
- `.env` (SECRET_KEY) nunca vai para o git. O banco (`internet.db`) tem hash de senha: não sai do servidor.
- Texto do JSON vai para o HTML sempre com `esc()` (o conteúdo é nosso, mas o hábito fica).
- Todo POST leva CSRF (`csrf_campo()` nos forms, `X-CSRF-Token` no fetch).
- Acessibilidade: tudo funciona sem andar (passaporte → "Ler aqui"), painéis com foco/Esc, `prefers-reduced-motion`.

## Deploy

Ver `DEPLOY.md` (Cloud Verteron 2, `/opt/internet.jeffgsan`, atrás do `nginx-landing`). Atualizar: `git pull && docker compose up -d --build` no servidor.
