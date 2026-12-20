# Deploy: internet.jeffgsan.com.br (Cloud Verteron 2)

Situação em 20/12/2026: a aplicação está pronta e foi testada no PC (testes verdes e o jogo rodando em container),
mas **nunca foi publicada**. Ainda não há repositório remoto. Este roteiro é para a IA ou pessoa que fizer o deploy.
Confira cada passo no servidor antes de executar: não conheço o estado atual da VPS.

## 1. Repositório

Criar o repositório no GitHub da conta **JeffByller** (ex.: `JeffByller/internet-jeffgsan`, privado). A pasta fica em
`~/Documentos/ambiente-jeffbyller/`, então o git já usa a identidade e a chave da JeffByller (`includeIf`).
Fazer o commit inicial e o push. Se o ecossistema usa o `jxt-hub`, avaliar se este projeto entra no manifesto dele
ou fica de fora, como o sysmauad.

## 2. DNS

Registro `A` (e `AAAA`, se a VPS tiver IPv6) de `internet.jeffgsan.com.br` apontando para o IP da Cloud Verteron 2.

## 3. Servidor

```sh
# na VPS (pasta sugerida; siga o padrão que já existir lá)
git clone <repo> /opt/internet-jeffgsan && cd /opt/internet-jeffgsan
cp .env.exemplo .env
python3 -c "import secrets; print(secrets.token_hex(32))"   # cole em SECRET_KEY no .env
chmod 600 .env
# confira se a porta 8095 está livre (ss -ltn); se não, troque PORTA no .env
docker compose up -d --build
curl -s http://127.0.0.1:8095/saude      # {"ok":true}
```

Valores do `.env` em produção: `BIND=127.0.0.1`, `COOKIE_SEGURO=1` e `ATRAS_DE_PROXY=1` (são os padrões).

## 4. Nginx do host + HTTPS

A VPS já atende o site institucional e o UniFi: use o Nginx (ou o proxy) **que já existe**, só com um server novo.
Não mexa nos outros sites.

```nginx
server {
    listen 80;
    server_name internet.jeffgsan.com.br;
    location / {
        proxy_pass http://127.0.0.1:8095;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;     # sobrescreve: o limite por IP confia nele
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        client_max_body_size 1m;
    }
    location /static/ {
        proxy_pass http://127.0.0.1:8095;
        proxy_set_header Host $host;
        gzip on; gzip_types text/css application/javascript application/json;
    }
}
```

Depois: `certbot --nginx -d internet.jeffgsan.com.br`, que gera o 443 e o redirecionamento.
Sem HTTPS o login não funciona, porque o cookie é `Secure`.

## 5. Conferir

- `https://internet.jeffgsan.com.br/`: a página inicial lista as 9 estações.
- Criar uma conta, entrar no jogo, abrir uma estação, carimbar e recarregar a página: o carimbo continua lá.
- `docker logs internet-jeffgsan` sem erro.

## 6. Backup

O único dado é o volume `dados` (`/dados/internet.db`). Exemplo de backup diário por cron no host:

```sh
docker exec internet-jeffgsan python -c "import sqlite3; s=sqlite3.connect('/dados/internet.db'); d=sqlite3.connect('/dados/backup.db'); s.backup(d)"
docker cp internet-jeffgsan:/dados/backup.db /opt/internet-jeffgsan/backups/internet-$(date +%F).db
```

## 7. Atualizar depois

```sh
cd /opt/internet-jeffgsan && git pull && docker compose up -d --build
```

## 8. Observabilidade (opcional)

O ecossistema tem Grafana central na Cloud Verteron. `/saude` serve para um probe de disponibilidade. O app não
exporta métricas próprias.
