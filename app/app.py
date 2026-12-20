"""Como a internet funciona: um joguinho em pixel art que explica a internet de um jeito simples.

A pessoa cria a conta, entra na casa (ONT, roteador, Wi-Fi, DHCP, IP fixo, VLAN, IPv4/IPv6) e segue a fibra pela
cidade: CTO, caixa de emenda, provedor e datacenter (DNS), PTT, provedores de conteúdo, operadoras e a nuvem. Cada
estação explica o assunto e carimba o passaporte. Não há prova nem nota.

Flask + SQLite (um arquivo em DADOS_DIR). O conteúdo das estações fica em conteudo/estacoes.json.
"""
import hashlib
import ipaddress
import json
import os
import re
import secrets
import sqlite3
import time
from datetime import datetime, timedelta
from functools import wraps
from zoneinfo import ZoneInfo

from flask import Flask, abort, flash, g, jsonify, redirect, render_template, request, session, url_for
from markupsafe import Markup
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

DADOS_DIR = os.environ.get("DADOS_DIR", "/dados")
CONTEUDO = os.environ.get("CONTEUDO", os.path.join(os.path.dirname(__file__), "conteudo", "estacoes.json"))
FUSO = ZoneInfo("America/Sao_Paulo")

LOGIN_OK = re.compile(r"[a-z0-9._-]{3,30}")
SENHA_MIN = 8
NOME_MAX = 40
CADASTRO_ABERTO = os.environ.get("CADASTRO_ABERTO", "1") == "1"
CADASTROS_POR_HORA = 5          # por IP: freia robô sem atrapalhar uma sala de aula inteira
ERROS_LOGIN = 10                # por IP em 15 minutos

AVATAR_OPCOES = {   # mesmas opções do mundo/src/perfil.ts
    "pele": ["#f2c29b", "#e0ac69", "#c98d62", "#8d5524", "#5c3a1e"],
    "cabelo": ["#2b2140", "#5a3a22", "#b5651d", "#e8b04a", "#9e9e9e", "#7a3b9c"],
    "corte": ["curto", "longo", "careca"],
    "camisa": ["#1f9d8b", "#1971c2", "#e0565b", "#f08c00", "#7a4cc2", "#2f9e44", "#343a40", "#d6336c"],
    "calca": ["#2f3b66", "#495057", "#6b4a2c", "#212529"],
    "acessorio": ["nenhum", "bone", "oculos", "fone"],
    "cor_acessorio": ["#e03131", "#1971c2", "#2f9e44", "#ffd23f", "#212529"],
}

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
app.config.update(
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SEGURO", "1") == "1",   # 0 só no teste local sem HTTPS
    PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 30,
)
if os.environ.get("ATRAS_DE_PROXY", "1") == "1":
    # o Nginx do servidor (HTTPS) fica na frente: confia no IP e no esquema que ele manda
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)


def agora():
    return datetime.now(FUSO).isoformat(timespec="seconds")


# ---------------------------------------------------------------- conteúdo

_conteudo = {"mtime": None, "dados": None}


def conteudo():
    """estacoes.json, relido quando o arquivo muda."""
    mtime = os.path.getmtime(CONTEUDO)
    if _conteudo["mtime"] != mtime:
        with open(CONTEUDO, encoding="utf-8") as f:
            _conteudo.update(mtime=mtime, dados=json.load(f))
    return _conteudo["dados"]


def ids_das_estacoes():
    return [e["id"] for e in conteudo()["estacoes"]]


# ---------------------------------------------------------------- banco

SCHEMA = """
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS pessoa (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    login TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '',
    criado_em TEXT NOT NULL,
    ultimo_acesso TEXT
);
-- estação visitada = carimbo no passaporte
CREATE TABLE IF NOT EXISTS visita (
    pessoa_id INTEGER NOT NULL REFERENCES pessoa(id) ON DELETE CASCADE,
    estacao TEXT NOT NULL,
    em TEXT NOT NULL,
    PRIMARY KEY (pessoa_id, estacao)
);
-- limites (cadastro e erro de login por IP); o IP fica só como hash e some depois de um dia
CREATE TABLE IF NOT EXISTS tentativa (
    tipo TEXT NOT NULL,
    chave TEXT NOT NULL,
    em REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS tentativa_idx ON tentativa (tipo, chave, em);
-- o que a pessoa faz no jogo (entrou na casa, passeio, mensagens, abriu estação): só para as métricas do Grafana.
-- Apagar a conta não apaga o evento (fica sem dono), para os totais não andarem para trás.
CREATE TABLE IF NOT EXISTS evento (
    pessoa_id INTEGER REFERENCES pessoa(id) ON DELETE SET NULL,
    tipo TEXT NOT NULL,
    detalhe TEXT NOT NULL DEFAULT '',
    em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS evento_idx ON evento (pessoa_id, em);
"""


def caminho_banco():
    return os.path.join(DADOS_DIR, "internet.db")


def db():
    if "db" not in g:
        con = sqlite3.connect(caminho_banco(), timeout=10)
        con.row_factory = sqlite3.Row
        con.execute("PRAGMA foreign_keys = ON")
        con.execute("PRAGMA busy_timeout = 5000")
        g.db = con
    return g.db


@app.teardown_appcontext
def fechar_banco(_exc):
    con = g.pop("db", None)
    if con is not None:
        con.close()


def iniciar_banco():
    os.makedirs(DADOS_DIR, exist_ok=True)
    con = sqlite3.connect(caminho_banco())
    con.executescript(SCHEMA)
    con.commit()
    con.close()


iniciar_banco()


# ---------------------------------------------------------------- segurança

def csrf_token():
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(32)
    return session["csrf"]


def csrf_campo():
    return Markup(f'<input type="hidden" name="csrf" value="{csrf_token()}">')


@app.before_request
def conferir_csrf():
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    enviado = request.form.get("csrf") or request.headers.get("X-CSRF-Token") or ""
    certo = session.get("csrf") or ""
    if not certo or not secrets.compare_digest(enviado, certo):
        if request.path.startswith("/api/"):
            return jsonify(erro="Sessão expirada. Recarregue a página."), 403
        flash("A página expirou. Tente de novo.", "erro")
        return redirect(request.path)


@app.after_request
def cabecalhos(resp):
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "same-origin")
    resp.headers.setdefault("X-Frame-Options", "DENY")
    resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    resp.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; "
        "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
    if request.path.startswith("/static/mundo/assets/") or (request.path.startswith("/static/") and request.args.get("v")):
        resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"   # nome com hash (Vite) ou ?v=
    elif not request.path.startswith("/static/"):
        resp.headers.setdefault("Cache-Control", "no-store")
    return resp


_hash_estatico = {}


@app.url_defaults
def versao_estatico(endpoint, values):
    """style.css?v=<hash>: o navegador guarda por um ano e pega o novo quando o arquivo muda."""
    if endpoint != "static" or "filename" not in values or values["filename"].startswith("mundo/"):
        return
    arq = os.path.join(app.static_folder, values["filename"])
    try:
        mtime = os.path.getmtime(arq)
    except OSError:
        return
    guardado = _hash_estatico.get(arq)
    if not guardado or guardado[0] != mtime:
        with open(arq, "rb") as f:
            guardado = (mtime, hashlib.sha256(f.read()).hexdigest()[:10])
        _hash_estatico[arq] = guardado
    values["v"] = guardado[1]


def ip_hash():
    ip = request.remote_addr or "?"
    return hashlib.sha256((app.secret_key + ip).encode()).hexdigest()[:24]


def tentativas(tipo, janela_s):
    con = db()
    con.execute("DELETE FROM tentativa WHERE em < ?", (time.time() - 86400,))
    return con.execute("SELECT COUNT(*) FROM tentativa WHERE tipo = ? AND chave = ? AND em > ?",
                       (tipo, ip_hash(), time.time() - janela_s)).fetchone()[0]


def anotar_tentativa(tipo):
    db().execute("INSERT INTO tentativa (tipo, chave, em) VALUES (?, ?, ?)", (tipo, ip_hash(), time.time()))
    db().commit()


# ---------------------------------------------------------------- quem está usando

def pessoa_atual():
    if "pessoa_id" not in session:
        return None
    if "pessoa" not in g:
        g.pessoa = db().execute("SELECT * FROM pessoa WHERE id = ?", (session["pessoa_id"],)).fetchone()
        if g.pessoa is None:
            session.clear()
    return g.pessoa


def exige_login(api=False):
    def deco(fn):
        @wraps(fn)
        def dentro(*a, **kw):
            if not pessoa_atual():
                if api:
                    return jsonify(erro="Entre de novo."), 401
                return redirect(url_for("entrar", proximo=request.path))
            return fn(*a, **kw)
        return dentro
    return deco


def tocar_acesso(pessoa):
    """Atualiza o último acesso (no máximo uma escrita por minuto por pessoa)."""
    if (pessoa["ultimo_acesso"] or "") < (datetime.now(FUSO) - timedelta(seconds=60)).isoformat(timespec="seconds"):
        db().execute("UPDATE pessoa SET ultimo_acesso = ? WHERE id = ?", (agora(), pessoa["id"]))
        db().commit()


def iniciar_sessao(pessoa_id):
    session.clear()
    session.permanent = True
    session["pessoa_id"] = pessoa_id
    db().execute("UPDATE pessoa SET ultimo_acesso = ? WHERE id = ?", (agora(), pessoa_id))
    db().commit()


@app.context_processor
def contexto():
    return {"eu": pessoa_atual(), "csrf_campo": csrf_campo, "csrf_token": csrf_token, "CADASTRO_ABERTO": CADASTRO_ABERTO}


def proximo_seguro(url):
    return url if url and url.startswith("/") and not url.startswith("//") and "\\" not in url else url_for("mundo")


# ---------------------------------------------------------------- telas

@app.route("/")
def inicio():
    if pessoa_atual():
        return redirect(url_for("mundo"))
    return render_template("inicio.html", estacoes=conteudo()["estacoes"])


@app.route("/entrar", methods=["GET", "POST"])
def entrar():
    if pessoa_atual():
        return redirect(url_for("mundo"))
    login = ""
    if request.method == "POST":
        login = request.form.get("login", "").strip().lower()
        senha = request.form.get("senha", "")
        if tentativas("login", 15 * 60) >= ERROS_LOGIN:
            flash("Muitas tentativas erradas. Espere uns minutos e tente de novo.", "erro")
        else:
            p = db().execute("SELECT * FROM pessoa WHERE login = ?", (login,)).fetchone()
            if p and check_password_hash(p["senha_hash"], senha):
                iniciar_sessao(p["id"])
                return redirect(proximo_seguro(request.args.get("proximo")))
            anotar_tentativa("login")
            flash("Usuário ou senha não conferem.", "erro")
    return render_template("entrar.html", login=login)


@app.route("/cadastro", methods=["GET", "POST"])
def cadastro():
    if not CADASTRO_ABERTO:
        abort(404)
    if pessoa_atual():
        return redirect(url_for("mundo"))
    f = {}
    if request.method == "POST":
        f = {k: request.form.get(k, "") for k in ("nome", "login", "senha", "senha2", "site")}
        nome = " ".join(f["nome"].split())[:NOME_MAX]
        login = f["login"].strip().lower()
        erro = None
        if f["site"]:                      # campo escondido: só robô preenche
            erro = "Não deu para criar a conta."
        elif len(nome) < 2:
            erro = "Escreva como quer ser chamado(a)."
        elif not LOGIN_OK.fullmatch(login):
            erro = "Usuário: de 3 a 30 letras minúsculas, números, ponto, hífen ou sublinhado."
        elif len(f["senha"]) < SENHA_MIN:
            erro = f"A senha precisa ter pelo menos {SENHA_MIN} caracteres."
        elif f["senha"] != f["senha2"]:
            erro = "As duas senhas não estão iguais."
        elif tentativas("cadastro", 3600) >= CADASTROS_POR_HORA:
            erro = "Muitas contas criadas daqui agora. Tente de novo mais tarde."
        elif db().execute("SELECT 1 FROM pessoa WHERE login = ?", (login,)).fetchone():
            erro = "Esse usuário já existe. Escolha outro."
        if erro:
            flash(erro, "erro")
        else:
            cur = db().execute("INSERT INTO pessoa (nome, login, senha_hash, criado_em) VALUES (?, ?, ?, ?)",
                               (nome, login, generate_password_hash(f["senha"]), agora()))
            db().commit()
            anotar_tentativa("cadastro")
            iniciar_sessao(cur.lastrowid)
            return redirect(url_for("mundo"))
    return render_template("cadastro.html", f=f)


@app.route("/sair", methods=["POST"])
def sair():
    session.clear()
    return redirect(url_for("inicio"))


@app.route("/conta", methods=["GET", "POST"])
@exige_login()
def conta():
    eu = pessoa_atual()
    if request.method == "POST":
        acao = request.form.get("acao")
        if not check_password_hash(eu["senha_hash"], request.form.get("senha_atual", "")):
            flash("Senha atual não confere.", "erro")
        elif acao == "senha":
            nova = request.form.get("senha", "")
            if len(nova) < SENHA_MIN or nova != request.form.get("senha2", ""):
                flash(f"A senha nova precisa ter {SENHA_MIN}+ caracteres e ser igual nos dois campos.", "erro")
            else:
                db().execute("UPDATE pessoa SET senha_hash = ? WHERE id = ?", (generate_password_hash(nova), eu["id"]))
                db().commit()
                flash("Senha trocada.", "ok")
        elif acao == "apagar":
            db().execute("DELETE FROM pessoa WHERE id = ?", (eu["id"],))
            db().commit()
            session.clear()
            flash("Sua conta e seu progresso foram apagados.", "ok")
            return redirect(url_for("inicio"))
        return redirect(url_for("conta"))
    return render_template("conta.html")


_manifesto = {"mtime": None, "dados": None}


def assets_do_mundo():
    """JS e CSS do jogo gerados pelo Vite (static/mundo/.vite/manifest.json), com hash no nome."""
    caminho = os.path.join(app.static_folder, "mundo", ".vite", "manifest.json")
    try:
        mtime = os.path.getmtime(caminho)
    except OSError:
        return None
    if _manifesto["mtime"] != mtime:
        with open(caminho, encoding="utf-8") as f:
            entrada = next((v for v in json.load(f).values() if v.get("isEntry")), None)
        _manifesto.update(mtime=mtime, dados={"js": "mundo/" + entrada["file"],
                                              "css": ["mundo/" + c for c in entrada.get("css", [])]} if entrada else None)
    return _manifesto["dados"]


@app.route("/mundo")
@exige_login()
def mundo():
    return render_template("mundo.html", assets=assets_do_mundo())


@app.route("/saude")
def saude():
    db().execute("SELECT 1").fetchone()
    return {"ok": True}


# ---------------------------------------------------------------- API do jogo

def avatar_de(pessoa):
    try:
        a = json.loads(pessoa["avatar"] or "{}")
    except (ValueError, TypeError):
        a = {}
    return {k: a[k] if a.get(k) in v else v[0] for k, v in AVATAR_OPCOES.items()}


def visitadas(pessoa_id):
    validas = set(ids_das_estacoes())
    return [r["estacao"] for r in db().execute(
        "SELECT estacao FROM visita WHERE pessoa_id = ? ORDER BY em", (pessoa_id,)) if r["estacao"] in validas]


@app.route("/api/mundo")
@exige_login(api=True)
def api_mundo():
    eu = pessoa_atual()
    tocar_acesso(eu)
    c = conteudo()
    return jsonify(pessoa={"nome": eu["nome"], "avatar": avatar_de(eu)},
                   estacoes=c["estacoes"], passeio=c.get("passeio"), fluxos_casa=c.get("fluxos_casa", []),
                   visitadas=visitadas(eu["id"]))


@app.route("/api/visita", methods=["POST"])
@exige_login(api=True)
def api_visita():
    dados = request.get_json(silent=True) or {}
    estacao = dados.get("estacao")
    if estacao not in ids_das_estacoes():
        return jsonify(erro="Estação desconhecida."), 400
    eu = pessoa_atual()
    if dados.get("feita", True):
        db().execute("INSERT OR IGNORE INTO visita (pessoa_id, estacao, em) VALUES (?, ?, ?)", (eu["id"], estacao, agora()))
    else:
        db().execute("DELETE FROM visita WHERE pessoa_id = ? AND estacao = ?", (eu["id"], estacao))
    db().commit()
    return jsonify(ok=True, visitadas=visitadas(eu["id"]))


@app.route("/api/avatar", methods=["POST"])
@exige_login(api=True)
def api_avatar():
    f = request.get_json(silent=True) or {}
    if any(k in f and f[k] not in v for k, v in AVATAR_OPCOES.items()):
        return jsonify(erro="Opção de avatar inválida."), 400
    av = {k: f.get(k, v[0]) for k, v in AVATAR_OPCOES.items()}
    eu = pessoa_atual()
    db().execute("UPDATE pessoa SET avatar = ? WHERE id = ?", (json.dumps(av), eu["id"]))
    db().commit()
    return jsonify(ok=True, avatar=av)


EVENTOS = {"ping", "casa", "passeio", "passeio_fim", "fluxo", "estacao"}
EVENTOS_POR_HORA = 300          # por pessoa: freia script batendo na API


@app.route("/api/evento", methods=["POST"])
@exige_login(api=True)
def api_evento():
    """Batida do jogo: 'ping' só marca que a pessoa está jogando; os outros viram métrica."""
    dados = request.get_json(silent=True) or {}
    tipo = dados.get("tipo")
    if tipo not in EVENTOS:
        return jsonify(erro="Evento desconhecido."), 400
    eu = pessoa_atual()
    tocar_acesso(eu)
    if tipo == "ping":
        return jsonify(ok=True)
    detalhe = str(dados.get("detalhe") or "")
    validos = {"estacao": set(ids_das_estacoes()),
               "fluxo": {f["id"] for f in conteudo().get("fluxos_casa", [])}}.get(tipo, set())
    if detalhe not in validos:
        detalhe = ""
    hora = (datetime.now(FUSO) - timedelta(hours=1)).isoformat(timespec="seconds")
    n = db().execute("SELECT COUNT(*) FROM evento WHERE pessoa_id = ? AND em > ?", (eu["id"], hora)).fetchone()[0]
    if n < EVENTOS_POR_HORA:
        db().execute("INSERT INTO evento (pessoa_id, tipo, detalhe, em) VALUES (?, ?, ?, ?)", (eu["id"], tipo, detalhe, agora()))
        db().commit()
    return jsonify(ok=True)


# ---------------------------------------------------------------- métricas (Prometheus) para o Grafana

JANELAS = {"5m": timedelta(minutes=5), "1h": timedelta(hours=1), "24h": timedelta(days=1), "7d": timedelta(days=7),
           "30d": timedelta(days=30)}
FAIXAS = [("0", 0, 0), ("1-4", 1, 4), ("5-8", 5, 8), ("9-12", 9, 12), ("13-16", 13, 16), ("todas", 17, 10**6)]
JOGADORES_MAX = 500             # tabela de jogadores: os que acessaram por último


REDES_INTERNAS = [ipaddress.ip_network(r) for r in
                  ("127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "::1/128", "fc00::/7")]


def acesso_interno():
    """/metricas só para quem fala direto com o contêiner pela rede do Docker (o coletor do Grafana). Quem vem
    pela internet passa pelo Nginx, que sempre manda X-Forwarded-For: esse leva 404."""
    if request.headers.get("X-Forwarded-For") or request.headers.get("X-Real-IP"):
        return False
    orig = request.environ.get("werkzeug.proxy_fix.orig", {}).get("REMOTE_ADDR") or request.remote_addr or ""
    try:
        ip = ipaddress.ip_address(orig)
    except ValueError:
        return False
    return any(ip in rede for rede in REDES_INTERNAS)


def _lbl(**kw):
    esc = lambda v: str(v).replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")
    return "{" + ",".join(f'{k}="{esc(v)}"' for k, v in kw.items()) + "}"


def _ts(iso):
    try:
        return int(datetime.fromisoformat(iso).timestamp())
    except (TypeError, ValueError):
        return 0


@app.route("/metricas")
def metricas():
    if not acesso_interno():
        abort(404)
    con = db()
    c = conteudo()
    estacoes = c["estacoes"]
    ids = [e["id"] for e in estacoes]
    casa_ids = {e["id"] for e in estacoes if e.get("onde") == "casa"}
    agora_dt = datetime.now(FUSO)
    linhas = []

    def m(nome, tipo, ajuda, valores):
        linhas.append(f"# HELP {nome} {ajuda}")
        linhas.append(f"# TYPE {nome} {tipo}")
        for lbl, v in valores:
            linhas.append(f"{nome}{lbl} {v}")

    pessoas = con.execute("SELECT id, nome, login, criado_em, ultimo_acesso FROM pessoa").fetchall()
    visitas = {}
    for r in con.execute("SELECT pessoa_id, estacao FROM visita"):
        if r["estacao"] in ids:
            visitas.setdefault(r["pessoa_id"], set()).add(r["estacao"])
    corte = {j: (agora_dt - d).isoformat(timespec="seconds") for j, d in JANELAS.items()}

    m("internet_jogo_contas", "gauge", "Contas criadas (existentes)", [("", len(pessoas))])
    m("internet_jogo_estacoes", "gauge", "Estacoes no jogo", [("", len(ids))])
    m("internet_jogo_contas_novas", "gauge", "Contas criadas na janela",
      [(_lbl(janela=j), sum(1 for p in pessoas if (p["criado_em"] or "") >= corte[j])) for j in JANELAS])
    m("internet_jogo_ativos", "gauge", "Pessoas com acesso na janela (jogo aberto manda ping a cada minuto)",
      [(_lbl(janela=j), sum(1 for p in pessoas if (p["ultimo_acesso"] or "") >= corte[j])) for j in JANELAS])
    m("internet_jogo_carimbos", "gauge", "Carimbos no passaporte (todas as pessoas)",
      [("", sum(len(v) for v in visitas.values()))])
    por_estacao = {i: 0 for i in ids}
    for v in visitas.values():
        for i in v:
            por_estacao[i] += 1
    m("internet_jogo_estacao_pessoas", "gauge", "Pessoas que carimbaram a estacao",
      [(_lbl(estacao=e["id"], nome=e["nome"], onde=e.get("onde", ""), ordem=f"{n + 1:02d}"), por_estacao[e["id"]])
       for n, e in enumerate(estacoes)])
    feitas = [len(visitas.get(p["id"], ())) for p in pessoas]
    m("internet_jogo_progresso_pessoas", "gauge", "Pessoas por quantidade de estacoes carimbadas",
      [(_lbl(ordem=str(n), faixa=f), sum(1 for x in feitas if a <= x <= b)) for n, (f, a, b) in enumerate(FAIXAS)])
    m("internet_jogo_concluiram", "gauge", "Pessoas que carimbaram todas as estacoes",
      [("", sum(1 for x in feitas if x >= len(ids)))])
    m("internet_jogo_casa_completa", "gauge", "Pessoas que carimbaram todas as estacoes da casa",
      [("", sum(1 for p in pessoas if casa_ids and casa_ids <= visitas.get(p["id"], set())))])
    eventos = con.execute("SELECT tipo, detalhe, COUNT(*) n FROM evento GROUP BY tipo, detalhe").fetchall()
    m("internet_jogo_eventos_total", "counter", "Eventos do jogo (casa, passeio, passeio_fim, fluxo, estacao)",
      [(_lbl(tipo=r["tipo"], detalhe=r["detalhe"]), r["n"]) for r in eventos])
    hora = time.time() - 3600
    m("internet_jogo_tentativas_1h", "gauge", "Cadastros e erros de login na ultima hora (por IP com hash)",
      [(_lbl(tipo=r["tipo"]), r["n"]) for r in con.execute(
          "SELECT tipo, COUNT(*) n FROM tentativa WHERE em > ? GROUP BY tipo", (hora,))])

    recentes = sorted(pessoas, key=lambda p: p["ultimo_acesso"] or "", reverse=True)[:JOGADORES_MAX]
    ev_pessoa = {r["pessoa_id"]: r["n"] for r in con.execute(
        "SELECT pessoa_id, COUNT(*) n FROM evento WHERE pessoa_id IS NOT NULL GROUP BY pessoa_id")}
    j = lambda p: _lbl(login=p["login"], nome=p["nome"])
    m("internet_jogo_jogador_estacoes", "gauge", "Estacoes carimbadas pela pessoa",
      [(j(p), len(visitas.get(p["id"], ()))) for p in recentes])
    m("internet_jogo_jogador_casa", "gauge", "Estacoes da casa carimbadas pela pessoa",
      [(j(p), len(visitas.get(p["id"], set()) & casa_ids)) for p in recentes])
    m("internet_jogo_jogador_eventos", "gauge", "Eventos de jogo da pessoa",
      [(j(p), ev_pessoa.get(p["id"], 0)) for p in recentes])
    m("internet_jogo_jogador_ultimo_acesso", "gauge", "Ultimo acesso (unix)",
      [(j(p), _ts(p["ultimo_acesso"])) for p in recentes])
    m("internet_jogo_jogador_criado", "gauge", "Conta criada em (unix)",
      [(j(p), _ts(p["criado_em"])) for p in recentes])
    return "\n".join(linhas) + "\n", 200, {"Content-Type": "text/plain; version=0.0.4; charset=utf-8",
                                            "Cache-Control": "no-store"}
