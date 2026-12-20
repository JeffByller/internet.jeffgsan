# 1) o jogo (Phaser + TypeScript + Vite) é compilado aqui; a imagem final não leva Node
FROM node:22-alpine AS jogo
WORKDIR /r/mundo
COPY mundo/package.json mundo/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY mundo/ ./
RUN npm run build

# 2) o app
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && useradd --system --uid 1000 --home /app app \
 && mkdir -p /dados && chown app /dados
COPY app/ /app/
COPY conteudo/ /app/conteudo/
COPY --from=jogo /r/app/static/mundo/ /app/static/mundo/
ENV PYTHONUNBUFFERED=1 DADOS_DIR=/dados
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/saude')" || exit 1
# SQLite: 2 workers x 4 threads bastam para algumas centenas de pessoas (WAL deixa ler enquanto um grava)
CMD ["gunicorn", "-w", "2", "--threads", "4", "--forwarded-allow-ips", "*", "-b", "0.0.0.0:8000", "app:app"]
