import os
import re
import sys
import tempfile

import pytest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("DADOS_DIR", tempfile.mkdtemp(prefix="internet-teste-"))
os.environ.setdefault("CONTEUDO", os.path.join(RAIZ, "conteudo", "estacoes.json"))
os.environ["COOKIE_SEGURO"] = "0"
os.environ["SECRET_KEY"] = "teste"
sys.path.insert(0, os.path.join(RAIZ, "app"))

import app as modulo  # noqa: E402


class Cliente:
    """Cliente de teste que manda o token CSRF sozinho (sem_csrf=True testa a proteção)."""

    def __init__(self, c):
        self.c = c

    def token(self):
        with self.c.session_transaction() as s:
            if "csrf" not in s:
                s["csrf"] = "tok"
            return s["csrf"]

    def get(self, *a, **kw):
        return self.c.get(*a, **kw)

    def post(self, url, data=None, json=None, sem_csrf=False, **kw):
        if sem_csrf:
            return self.c.post(url, data=data, json=json, **kw)
        t = self.token()
        if json is not None:
            return self.c.post(url, json=json, headers={"X-CSRF-Token": t}, **kw)
        return self.c.post(url, data={**(data or {}), "csrf": t}, **kw)


@pytest.fixture
def app_():
    modulo.app.config.update(TESTING=True)
    with modulo.app.app_context():
        con = modulo.db()
        con.execute("DELETE FROM visita")
        con.execute("DELETE FROM pessoa")
        con.execute("DELETE FROM tentativa")
        con.commit()
    return modulo.app


@pytest.fixture
def cliente(app_):
    return Cliente(app_.test_client())


@pytest.fixture
def logado(cliente):
    r = cliente.post("/cadastro", data={"nome": "Maria", "login": "maria", "senha": "senha-boa-1", "senha2": "senha-boa-1"})
    assert r.status_code == 302 and r.headers["Location"].endswith("/mundo")
    return cliente


def texto(r):
    return re.sub(r"\s+", " ", r.get_data(as_text=True))
