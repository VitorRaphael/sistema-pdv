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
