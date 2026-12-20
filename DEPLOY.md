# Deploy: internet.jeffgsan.com.br (Cloud Verteron 2)

Repositório: https://github.com/JeffByller/internet.jeffgsan (público). No servidor: `/opt/internet.jeffgsan`.

## 2. DNS

Registro `A` de `internet.jeffgsan.com.br` → `38.225.236.42` (Cloud Verteron 2), no DNS onde o domínio está delegado.

## 3. Servidor

```sh
# na VPS (pasta sugerida; siga o padrão que já existir lá)
git clone https://github.com/JeffByller/internet.jeffgsan.git /opt/internet.jeffgsan && cd /opt/internet.jeffgsan
cp .env.exemplo .env
python3 -c "import secrets; print(secrets.token_hex(32))"   # cole em SECRET_KEY no .env
chmod 600 .env
# confira se a porta 8095 está livre (ss -ltn); se não, troque PORTA no .env
docker compose up -d --build
curl -s http://127.0.0.1:8095/saude      # {"ok":true}
```

Valores do `.env` em produção: `BIND=127.0.0.1`, `COOKIE_SEGURO=1` e `ATRAS_DE_PROXY=1` (são os padrões).

## 4. Nginx (nginx-landing) + HTTPS

Na Cloud Verteron 2, as portas 80 e 443 são do container `nginx-landing` (`/opt/nginx-landing`, sem git; cada site é
um bloco em `nginx/default.conf`). Ele já restaura o IP real que vem da Cloudflare (`real_ip_header CF-Connecting-IP`
no `nginx.conf`). Ele fala com este app pela rede Docker `internet_net`: ela está em `networks` no
`docker-compose.yml` do nginx-landing, e na hora foi ligada com `docker network connect internet_net nginx-landing`.

Depois que o DNS resolve, basta `sh /opt/internet.jeffgsan/scripts/ativar-https.sh` no servidor: emite o certificado,
acrescenta o bloco 443 (`deploy/nginx-internet-443.conf`) e recarrega. O bloco 80 já está no nginx-landing.

Certificado: Let's Encrypt por webroot (`certbot certonly --webroot -w /var/www/certbot -d internet.jeffgsan.com.br`),
igual aos outros sites. O bloco 443 só entra depois que o certificado existe (sem ele o `nginx -t` falha). Recarregar
com `docker exec nginx-landing nginx -t && docker exec nginx-landing nginx -s reload`.

O DNS do domínio está na **HostGator** (NS `dns3`/`dns4.hostgator.com.br` no registro.br), não na Cloudflare: o
registro `internet` precisa estar onde o domínio está delegado.

## 5. Conferir

- `https://internet.jeffgsan.com.br/`: a página inicial lista as 17 estações.
- Criar uma conta, entrar no jogo, abrir uma estação, carimbar e recarregar a página: o carimbo continua lá.
- `docker logs internet-jeffgsan` sem erro.

## 6. Backup

O único dado é o volume `dados` (`/dados/internet.db`). Exemplo de backup diário por cron no host:

```sh
docker exec internet-jeffgsan python -c "import sqlite3; s=sqlite3.connect('/dados/internet.db'); d=sqlite3.connect('/dados/backup.db'); s.backup(d)"
docker cp internet-jeffgsan:/dados/backup.db /opt/internet.jeffgsan/backups/internet-$(date +%F).db
```

## 7. Atualizar depois

```sh
cd /opt/internet.jeffgsan && git pull && docker compose up -d --build
```

## 8. Observabilidade (opcional)

O ecossistema tem Grafana central na Cloud Verteron. `/saude` serve para um probe de disponibilidade. O app não
exporta métricas próprias.
