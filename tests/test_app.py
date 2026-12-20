import json
import os
import re

from conftest import RAIZ, texto


def conteudo():
    with open(os.path.join(RAIZ, "conteudo", "estacoes.json"), encoding="utf-8") as f:
        return json.load(f)


# ---------------------------------------------------------------- conteúdo

IDS = ["casa", "ont", "roteador", "wifi", "dhcp", "ip-fixo", "vlan", "enderecos",
       "cto", "ceo", "provedor", "datacenter", "dns", "ptt", "conteudo", "operadoras", "nuvem"]
# prédios da cidade (mundo/src/cidade.ts) e objetos da casa com as ligações (mundo/src/casa.ts)
LUGARES = {"casa", "cto", "ceo", "provedor", "datacenter", "dns", "ptt", "netflix", "google", "meta", "operadoras", "nuvem"}
LIGACOES = {frozenset(p) for p in [("ont", "saida"), ("ont", "roteador"), ("roteador", "switch"), ("switch", "tv"),
                                    ("switch", "impressora"), ("roteador", "wifi"), ("roteador", "celular"), ("wifi", "notebook")]}


def test_estacoes_tem_os_ids_e_campos_esperados():
    c = conteudo()
    assert [e["id"] for e in c["estacoes"]] == IDS
    for e in c["estacoes"]:
        assert e["onde"] == ("casa" if IDS.index(e["id"]) < 8 else "cidade"), e["id"]
        for campo in ("nome", "icone", "resumo", "texto", "analogia", "atores", "passos", "curiosidade"):
            assert e.get(campo), (e["id"], campo)
        atores = {a["id"] for a in e["atores"]}
        assert 2 <= len(atores) <= 4
        for p in e["passos"]:
            assert p["de"] in atores and p["para"] in atores, (e["id"], p)
    por_id = {e["id"]: e for e in c["estacoes"]}
    assert por_id["provedor"].get("setores") and por_id["conteudo"].get("exemplos")


def test_passeio_e_fluxos_da_casa_usam_lugares_que_existem():
    c = conteudo()
    lugares = [p["lugar"] for p in c["passeio"]["passos"]]
    assert set(lugares) <= LUGARES and lugares[0] == lugares[-1] == "casa"
    assert c["fluxos_casa"]
    for f in c["fluxos_casa"]:
        objs = [p["objeto"] for p in f["passos"]]
        for a, b in zip(objs, objs[1:]):
            assert frozenset((a, b)) in LIGACOES, (f["id"], a, b)


def test_conteudo_publico_sem_ip_real_nem_link():
    c = conteudo()
    bruto = json.dumps(c, ensure_ascii=False)
    assert "http://" not in bruto and "https://" not in bruto
    # IPv4 só privado (192.168.x) ou de documentação (192.0.2, 198.51.100, 203.0.113)
    for ip in re.findall(r"\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b", bruto):
        assert ip.startswith(("192.168.", "192.0.2.", "198.51.100.", "203.0.113.", "10.")), ip
    for asn in re.findall(r"AS(\d+)", bruto):
        assert 64496 <= int(asn) <= 64511, asn
    # nomes de empresas reais só onde fazem sentido (PTT e provedores de conteúdo)
    fora = json.dumps([e for e in c["estacoes"] if e["id"] not in ("conteudo", "ptt")], ensure_ascii=False)
    for marca in ("Netflix", "Google", "YouTube", "Meta", "Amazon", "Cloudflare", "Akamai"):
        assert marca not in fora, marca


# ---------------------------------------------------------------- telas e conta

def test_inicio_mostra_as_estacoes(cliente):
    r = cliente.get("/")
    assert r.status_code == 200
    assert "Como a internet funciona" in texto(r) and "DHCP" in texto(r)


def test_jogo_exige_login(cliente):
    r = cliente.get("/mundo")
    assert r.status_code == 302 and "/entrar" in r.headers["Location"]
    assert cliente.get("/api/mundo").status_code == 401


def test_cadastro_entra_e_valida(cliente):
    ruim = cliente.post("/cadastro", data={"nome": "Jo", "login": "A B", "senha": "12345678", "senha2": "12345678"})
    assert ruim.status_code == 200 and "Usuário" in texto(ruim)
    ok = cliente.post("/cadastro", data={"nome": "Jo", "login": "jo.silva", "senha": "12345678", "senha2": "12345678"})
    assert ok.status_code == 302
    assert cliente.get("/mundo").status_code == 200


def test_logado_vai_direto_para_o_jogo(logado):
    assert logado.get("/entrar").headers["Location"].endswith("/mundo")
    assert logado.get("/cadastro").headers["Location"].endswith("/mundo")


def test_cadastro_nao_repete_usuario(logado, app_):
    outro = app_.test_client()
    from conftest import Cliente
    c = Cliente(outro)
    r = c.post("/cadastro", data={"nome": "Outra", "login": "maria", "senha": "12345678", "senha2": "12345678"})
    assert "já existe" in texto(r)


def test_robo_no_campo_escondido_nao_cria_conta(cliente):
    r = cliente.post("/cadastro", data={"nome": "Robo", "login": "robo", "senha": "12345678", "senha2": "12345678", "site": "x"})
    assert r.status_code == 200
    assert cliente.post("/entrar", data={"login": "robo", "senha": "12345678"}).status_code == 200


def test_limite_de_cadastros_por_ip(app_):
    from conftest import Cliente
    for i in range(5):
        c = Cliente(app_.test_client())
        assert c.post("/cadastro", data={"nome": "Pe", "login": f"p{i}xx", "senha": "12345678", "senha2": "12345678"}).status_code == 302
    c = Cliente(app_.test_client())
    r = c.post("/cadastro", data={"nome": "Pe", "login": "p9xx", "senha": "12345678", "senha2": "12345678"})
    assert "Muitas contas" in texto(r)


def test_entrar_sair_e_senha_errada(logado):
    logado.post("/sair")
    assert logado.get("/mundo").status_code == 302
    assert "não conferem" in texto(logado.post("/entrar", data={"login": "maria", "senha": "errada!!"}))
    r = logado.post("/entrar?proximo=//malicioso.example", data={"login": "maria", "senha": "senha-boa-1"})
    assert r.status_code == 302 and r.headers["Location"].endswith("/mundo")


def test_bloqueia_depois_de_muitos_erros(cliente, logado):
    logado.post("/sair")
    for _ in range(10):
        cliente.post("/entrar", data={"login": "maria", "senha": "errada!!"})
    r = cliente.post("/entrar", data={"login": "maria", "senha": "senha-boa-1"})
    assert "Muitas tentativas" in texto(r)


def test_csrf_protege_post(logado):
    assert logado.post("/api/visita", json={"estacao": "dns"}, sem_csrf=True).status_code == 403
    assert logado.post("/sair", sem_csrf=True).status_code == 302
    assert logado.get("/mundo").status_code == 200        # o sair sem token não deslogou


def test_trocar_senha_e_apagar_conta(logado):
    r = logado.post("/conta", data={"acao": "senha", "senha_atual": "senha-boa-1", "senha": "nova-senha-2", "senha2": "nova-senha-2"})
    assert r.status_code == 302
    logado.post("/api/visita", json={"estacao": "casa"})
    logado.post("/conta", data={"acao": "apagar", "senha_atual": "nova-senha-2"})
    assert logado.get("/mundo").status_code == 302
    assert "não conferem" in texto(logado.post("/entrar", data={"login": "maria", "senha": "nova-senha-2"}))


# ---------------------------------------------------------------- API do jogo

def test_api_mundo_e_carimbos(logado):
    d = logado.get("/api/mundo").get_json()
    assert d["pessoa"]["nome"] == "Maria" and d["visitadas"] == []
    assert len(d["estacoes"]) == 17 and d["passeio"]["passos"] and d["fluxos_casa"]
    r = logado.post("/api/visita", json={"estacao": "dns"}).get_json()
    assert r["visitadas"] == ["dns"]
    logado.post("/api/visita", json={"estacao": "dns"})                     # de novo: não duplica
    assert logado.get("/api/mundo").get_json()["visitadas"] == ["dns"]
    assert logado.post("/api/visita", json={"estacao": "dns", "feita": False}).get_json()["visitadas"] == []
    assert logado.post("/api/visita", json={"estacao": "nao-existe"}).status_code == 400


def test_avatar_valida_opcoes(logado):
    assert logado.post("/api/avatar", json={"camisa": "#000001"}).status_code == 400
    r = logado.post("/api/avatar", json={"camisa": "#1971c2", "corte": "longo"}).get_json()
    assert r["avatar"]["camisa"] == "#1971c2"
    assert logado.get("/api/mundo").get_json()["pessoa"]["avatar"]["corte"] == "longo"


def test_cabecalhos_de_seguranca(cliente):
    r = cliente.get("/")
    assert "frame-ancestors 'none'" in r.headers["Content-Security-Policy"]
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert cliente.get("/saude").get_json() == {"ok": True}


def test_evento_e_metricas(logado):
    assert logado.post("/api/evento", json={"tipo": "casa"}).status_code == 200
    assert logado.post("/api/evento", json={"tipo": "estacao", "detalhe": "dns"}).status_code == 200
    assert logado.post("/api/evento", json={"tipo": "fluxo", "detalhe": "<script>"}).status_code == 200
    assert logado.post("/api/evento", json={"tipo": "ping"}).status_code == 200
    assert logado.post("/api/evento", json={"tipo": "hack"}).status_code == 400
    assert logado.post("/api/evento", json={"tipo": "casa"}, sem_csrf=True).status_code == 403
    logado.post("/api/visita", json={"estacao": "casa"})
    r = logado.get("/metricas")
    t = r.get_data(as_text=True)
    assert r.status_code == 200 and "text/plain" in r.headers["Content-Type"]
    assert "internet_jogo_contas 1" in t
    assert 'internet_jogo_ativos{janela="5m"} 1' in t
    assert 'internet_jogo_eventos_total{tipo="estacao",detalhe="dns"} 1' in t
    assert 'internet_jogo_eventos_total{tipo="fluxo",detalhe=""} 1' in t
    assert 'internet_jogo_estacao_pessoas{estacao="casa"' in t
    assert 'internet_jogo_jogador_casa{login=' in t
    assert 'tipo="ping"' not in t and "pbkdf2" not in t and "scrypt" not in t


def test_metricas_fechadas_para_quem_vem_pela_internet(cliente):
    assert cliente.get("/metricas", headers={"X-Forwarded-For": "203.0.113.9"}).status_code == 404
    assert cliente.get("/metricas", environ_base={"REMOTE_ADDR": "203.0.113.9"}).status_code == 404
