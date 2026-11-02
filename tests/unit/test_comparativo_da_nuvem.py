"""O comparativo do Início: mesmo recorte de dias, % e situação prontos."""

from datetime import date, datetime

from gestor_comercial.nuvem.comparativo import montar_comparativo


def _dia(faturamento: str, vendas: int, mesas: int) -> dict:
    return {"faturamento": faturamento, "vendas_fechadas": vendas, "mesas_atendidas": mesas}


def test_compara_so_os_dias_ate_hoje_em_cada_mes():
    docs = {
        date(2026, 11, 1): _dia("200.00", 4, 3),
        date(2026, 11, 2): _dia("100.00", 2, 2),
        date(2026, 10, 1): _dia("100.00", 2, 1),
        date(2026, 10, 2): _dia("100.00", 2, 1),
        date(2026, 10, 3): _dia("900.00", 9, 9),  # depois do recorte: não conta
    }
    doc = montar_comparativo(docs, date(2026, 11, 2), datetime(2026, 11, 2, 12))
    por_id = {m["id"]: m for m in doc["metricas"]}
    assert doc["ate_dia"] == 2 and doc["mes"] == "2026-11"
    fat = por_id["faturamento"]
    assert fat["atual"] == "300.00"
    assert fat["anteriores"][0] == {"mes": "2026-10", "valor": "200.00", "variacao_pct": "+50.0", "situacao": "MELHOROU"}
    assert por_id["mesas"]["atual"] == 5
    assert por_id["ticket_medio"]["atual"] == "50.00"  # 300 / 6


def test_mes_sem_base_nao_vira_porcentagem():
    docs = {date(2026, 11, 1): _dia("100.00", 1, 1)}
    doc = montar_comparativo(docs, date(2026, 11, 1), datetime(2026, 11, 1, 12))
    anterior = doc["metricas"][0]["anteriores"][0]
    assert anterior["variacao_pct"] is None and anterior["situacao"] == "SEM_BASE"


def test_consumo_do_mes_traz_assinatura_e_situacao():
    from decimal import Decimal as D

    from gestor_comercial.nuvem.consumo import montar_consumo_do_mes, situacao_da_retirada

    base = {"funcionario_id": 1, "nome": "Zé", "assinatura": '{"v":1}'}
    r = [
        {**base, "id": 1, "em": datetime(2026, 11, 2, 20), "valor": D("10"), "quitado": D("0"), "pendente": D("10")},
        {**base, "id": 2, "em": datetime(2026, 11, 3, 20), "valor": D("10"), "quitado": D("10"), "pendente": D("0")},
        {**base, "id": 3, "em": datetime(2026, 10, 3, 20), "valor": D("5"), "quitado": D("0"), "pendente": D("5")},
    ]
    doc = montar_consumo_do_mes(r, 2026, 11, datetime(2026, 11, 4))
    assert [x["id"] for x in doc["retiradas"]] == [2, 1]  # só o mês, a mais nova primeiro
    assert [x["situacao"] for x in doc["retiradas"]] == ["PAGO", "ABERTO"]
    assert doc["total"] == "20.00" and doc["em_aberto"] == "10.00"
    assert doc["retiradas"][0]["assinatura"] == '{"v":1}'
    assert situacao_da_retirada(D("10"), D("4")) == "PARCIAL"


def test_fotos_do_cardapio_saem_em_partes_com_o_nome_do_produto():
    from gestor_comercial.nuvem.cardapio import POR_PARTE, montar_partes

    fotos = [{"produto_id": i, "nome": f"Item {i:03d}", "categoria": "X", "foto": "QUJD"} for i in range(POR_PARTE + 5)]
    partes = montar_partes(fotos, datetime(2026, 11, 1))
    assert [p[0] for p in partes] == ["fotos-1", "fotos-2"]
    assert partes[0][1]["partes"] == 2 and len(partes[0][1]["produtos"]) == POR_PARTE
    assert partes[1][1]["produtos"][0]["nome"] == f"Item {POR_PARTE:03d}"
    assert montar_partes([], datetime(2026, 11, 1))[0][1]["produtos"] == []  # cardápio sem foto: um documento vazio


def test_nome_do_arquivo_e_o_nome_do_produto_sem_ambiguidade():
    from gestor_comercial.nuvem.cardapio import nome_do_arquivo

    usados: set[str] = set()
    assert nome_do_arquivo("Coca Cola 2,0L Zero", 1, usados) == "Coca_Cola_2_0L_Zero.jpg"
    assert nome_do_arquivo("Pão de Alho!", 2, usados) == "Pao_de_Alho.jpg"
    assert nome_do_arquivo("pão de alho", 3, usados) == "pao_de_alho-3.jpg"  # igual ao anterior, sem caixa: leva o id
    assert nome_do_arquivo("???", 4, usados) == "produto.jpg"


# --- a base: média dos últimos 3 meses, alinhada pelo dia da semana (2026-11-02) ---

from datetime import timedelta  # noqa: E402


def _historico(meses, por_dia_da_semana):
    """Um documento por dia dos `meses` (AAAA, M), valendo `por_dia_da_semana[weekday]` (0 = fecha)."""
    docs = {}
    for ano, mes in meses:
        dia = date(ano, mes, 1)
        while dia.month == mes:
            valor = por_dia_da_semana[dia.weekday()]
            if valor:
                docs[dia] = _dia(f"{valor:.2f}", 2, 2)
            dia += timedelta(days=1)
    return docs


SEMANA = [0, 100, 100, 100, 200, 300, 300]  # segunda fechada, sexta a domingo mais forte


def test_base_alinhada_pelo_dia_da_semana_nao_pelo_numero_do_dia():
    docs = _historico([(2026, 8), (2026, 9), (2026, 10)], SEMANA)
    # Novembro/2026 começa num domingo: dia 1 vale 300, não a média crua dos "dias 1 do mês".
    docs[date(2026, 11, 1)] = _dia("300.00", 2, 2)
    doc = montar_comparativo(docs, date(2026, 11, 1), datetime(2026, 11, 1, 12))
    fat = {m["id"]: m for m in doc["metricas"]}["faturamento"]
    assert fat["base"]["meses"] == 3
    assert fat["base"]["valor"] == "300.00"  # o domingo esperado


def test_antes_do_dia_7_so_valor_sem_porcentagem():
    docs = _historico([(2026, 8), (2026, 9), (2026, 10)], SEMANA)
    docs[date(2026, 11, 2)] = _dia("0.01", 1, 1)
    base = montar_comparativo(docs, date(2026, 11, 2), datetime(2026, 11, 2, 12))["metricas"][0]["base"]
    assert base["motivo"] == "POUCOS_DIAS" and base["variacao_pct"] is None and base["valor"] is not None


def test_dia_7_a_13_mostra_porcentagem_mas_sem_cor_e_do_dia_14_colore():
    docs = _historico([(2026, 8), (2026, 9), (2026, 10)], SEMANA)
    for dia in range(1, 15):
        quando = date(2026, 11, dia)
        docs[quando] = _dia("10.00", 1, 1)  # muito abaixo do esperado
    fat = lambda d: montar_comparativo(docs, d, datetime(2026, 11, 14, 12))["metricas"][0]["base"]  # noqa: E731
    sete = fat(date(2026, 11, 7))
    assert sete["variacao_pct"] is not None and sete["situacao"] == "IGUAL"
    catorze = fat(date(2026, 11, 14))
    assert catorze["situacao"] == "PIOROU"


def test_faixa_neutra_de_15_por_cento_nao_alarma():
    docs = _historico([(2026, 8), (2026, 9), (2026, 10)], SEMANA)
    for dia in range(1, 15):
        quando = date(2026, 11, dia)
        esperado = SEMANA[quando.weekday()]
        if esperado:
            docs[quando] = _dia(f"{esperado * 0.9:.2f}", 2, 2)  # 10% abaixo: dentro da faixa
    base = montar_comparativo(docs, date(2026, 11, 14), datetime(2026, 11, 14, 12))["metricas"][0]["base"]
    assert base["situacao"] == "IGUAL"


def test_pouco_historico_e_sem_historico():
    um_mes = _historico([(2026, 10)], SEMANA)
    um_mes[date(2026, 11, 8)] = _dia("100.00", 1, 1)
    base = montar_comparativo(um_mes, date(2026, 11, 8), datetime(2026, 11, 8, 12))["metricas"][0]["base"]
    assert base["meses"] == 1 and base["motivo"] == "POUCO_HISTORICO" and base["variacao_pct"] is None
    sozinho = {date(2026, 11, 8): _dia("100.00", 1, 1)}
    base = montar_comparativo(sozinho, date(2026, 11, 8), datetime(2026, 11, 8, 12))["metricas"][0]["base"]
    assert base["meses"] == 0 and base["motivo"] == "SEM_HISTORICO"


def test_mes_em_que_a_loja_comecou_no_meio_nao_entra_na_media():
    docs = _historico([(2026, 9), (2026, 10)], SEMANA)
    for dia in [d for d in docs if d.month == 9 and d.day < 20]:
        del docs[dia]  # a loja só abriu em 20/set: setembro é parcial
    docs[date(2026, 11, 8)] = _dia("100.00", 1, 1)
    base = montar_comparativo(docs, date(2026, 11, 8), datetime(2026, 11, 8, 12))["metricas"][0]["base"]
    assert base["meses"] == 1


def test_ticket_da_base_e_faturamento_sobre_vendas_do_esperado_nao_media_de_porcentagens():
    docs = _historico([(2026, 8), (2026, 9), (2026, 10)], SEMANA)
    docs[date(2026, 11, 10)] = _dia("100.00", 2, 2)
    ticket = {m["id"]: m for m in montar_comparativo(docs, date(2026, 11, 10), datetime(2026, 11, 10, 12))["metricas"]}["ticket_medio"]
    assert ticket["base"]["valor"] is not None
