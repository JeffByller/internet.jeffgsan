#!/bin/sh
# Roda NA Cloud Verteron 2, depois que internet.jeffgsan.com.br resolve para o servidor:
# emite o certificado (Let's Encrypt, webroot do nginx-landing), acrescenta o bloco 443 e recarrega o Nginx.
# Seguro de rodar de novo: não duplica o bloco nem reemite certificado válido.
set -e
DOMINIO=internet.jeffgsan.com.br
CONF=/opt/nginx-jeffgsan/nginx/default.conf
AQUI=$(cd "$(dirname "$0")/.." && pwd)

if ! python3 -c "import socket,sys; socket.gethostbyname(sys.argv[1])" "$DOMINIO" 2>/dev/null; then
  echo "O DNS de $DOMINIO ainda não resolve. Crie o registro A e tente de novo." >&2
  exit 1
fi
mkdir -p /var/www/certbot
certbot certonly --webroot -w /var/www/certbot -d "$DOMINIO" --non-interactive --agree-tos \
  --register-unsafely-without-email --keep-until-expiring
# na renovação automática o Nginx precisa recarregar para pegar o certificado novo
mkdir -p /etc/letsencrypt/renewal-hooks/deploy
cat > /etc/letsencrypt/renewal-hooks/deploy/recarregar-nginx-jeffgsan.sh <<'H'
#!/bin/sh
docker exec nginx-jeffgsan nginx -s reload
H
chmod +x /etc/letsencrypt/renewal-hooks/deploy/recarregar-nginx-jeffgsan.sh

if grep -q "ssl_certificate /etc/letsencrypt/live/$DOMINIO/" "$CONF"; then
  echo "Bloco 443 já está no nginx-jeffgsan."
else
  mkdir -p /root/backups/nginx-jeffgsan
  cp -a "$CONF" "/root/backups/nginx-jeffgsan/default.conf.$(date +%Y%m%d-%H%M%S)"
  printf '\n' >> "$CONF"
  cat "$AQUI/deploy/nginx-internet-443.conf" >> "$CONF"
fi
if ! docker exec nginx-jeffgsan nginx -t; then
  echo "nginx -t falhou: restaure o backup em /root/backups/nginx-jeffgsan/" >&2
  exit 1
fi
docker exec nginx-jeffgsan nginx -s reload
sleep 1
curl -s --resolve "$DOMINIO:443:127.0.0.1" "https://$DOMINIO/saude" && echo " <- https ok"
