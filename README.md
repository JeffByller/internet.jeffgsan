# Como a internet funciona

Joguinho em pixel art que mostra, de um jeito simples, como a internet funciona. Você anda por uma cidade e passa por
estações: sua casa, DHCP, IP fixo, DNS, VLAN, IPv4/IPv6, o provedor e seus setores, as operadoras e a nuvem.

- Rodar: `cp .env.exemplo .env` (gere a SECRET_KEY; no PC use `COOKIE_SEGURO=0` e `ATRAS_DE_PROXY=0`) e depois
  `docker compose up -d --build`. O jogo abre em http://127.0.0.1:8095.
- Testes: `sh scripts/testes.sh`
- Como o projeto é feito: `AGENTS.md` (também `CLAUDE.md`). Publicação: `DEPLOY.md`.
