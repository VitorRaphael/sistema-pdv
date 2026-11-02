"""Backtest da base de comparação do card "Visão Geral" do app do dono (2026-11-02).

Pergunta: o mês atual (dias 1..N) deve ser comparado com a média de quantos meses, e o recorte
deve ser por "dias 1..N" ou alinhado ao dia da semana? Mede o erro (MAPE) de cada base em prever
o acumulado do mês em N dias. SÓ LEITURA. Gere o CSV antes (dia, vendas, valor), por exemplo:

    sqlite3 -readonly -csv ~/.gestor_comercial_teste/gestor_comercial.db \
      "select date(c.fechada_em), count(*), round(sum(p.v),2) from comandas c
       join (select comanda_id, sum(valor) v from pagamentos group by 1) p on p.comanda_id=c.id
       where c.status='FECHADA' group by 1 order by 1;" > dias.csv

e rode `python tools/backtest_comparativo.py` na pasta do CSV. ATENÇÃO: no banco de TESTE os dados
são GERADOS (tools/ambiente_de_teste.py); repita com o histórico real antes de decidir de vez.
"""
import csv, statistics as st
from datetime import date, timedelta
from collections import defaultdict
v={}; n={}
for d,q,t in csv.reader(open('dias.csv')):
    y,m,dd=map(int,d.split('-')); v[date(y,m,dd)]=float(t); n[date(y,m,dd)]=int(q)
meses=sorted({(d.year,d.month) for d in v})
def dias(ym):
    y,m=ym; d=date(y,m,1); out=[]
    while d.month==m: out.append(d); d+=timedelta(1)
    return out
cheios=[ym for ym in meses if ym not in [(2025,11),(2026,11)]]
print("meses cheios:",cheios[0],"->",cheios[-1],len(cheios))
def mtd(ym,N,serie=v): return sum(serie.get(d,0) for d in dias(ym)[:N])
def tipo(d): return d.weekday()  # 0..6
def baseline_simples(ym,N,k):
    i=cheios.index(ym); prev=cheios[max(0,i-k):i] if k else cheios[:i]
    return st.mean(mtd(p,N) for p in prev), len(prev)
def baseline_semana(ym,N,k):
    i=cheios.index(ym); prev=cheios[max(0,i-k):i] if k else cheios[:i]
    media=defaultdict(list)
    for p in prev:
        for d in dias(p): media[tipo(d)].append(v.get(d,0))
    m={t:st.mean(x) for t,x in media.items()}
    return sum(m[tipo(d)] for d in dias(ym)[:N]), len(prev)
def erro(f,teste,Ns,k):
    es=[]
    for ym in teste:
        for N in Ns:
            b,_=f(ym,N,k); real=mtd(ym,N)
            es.append(abs(b-real)/real)
    return st.mean(es)
Ns=[2,3,5,7,10,14,21,28]
for rotulo,teste in [("Jun-Out/2026 (5 meses; todas as janelas disponíveis)",cheios[-5:]),("Mar-Out/2026 (8 meses; janelas 2 e 3)",cheios[-8:])]:
    print("\n==",rotulo)
    for nome,f in [("dias 1..N",baseline_simples),("por dia da semana",baseline_semana)]:
        for k,rk in [(2,"2m"),(3,"3m"),(6,"6m"),(0,"todo")]:
            if rotulo.startswith("Mar") and k in (6,0): continue
            print(f"{nome:18} {rk:5} MAPE geral {erro(f,teste,Ns,k)*100:5.1f}%  | N=2:{erro(f,teste,[2],k)*100:5.1f}  N=7:{erro(f,teste,[7],k)*100:5.1f}  N=14:{erro(f,teste,[14],k)*100:5.1f}  N=28:{erro(f,teste,[28],k)*100:5.1f}")
# falso alarme: vermelho/verde fora de +-10% quando nada mudou (comparando contra media 3m por dia da semana e simples)
print("\n== % dos casos em que a % passaria de ±10% (mês normal, sem mudança real), base 3 meses, Mar-Out")
for nome,f in [("dias 1..N",baseline_simples),("por dia da semana",baseline_semana)]:
    linha=[]
    for N in [2,3,5,7,10,14,21,28]:
        c=0;tot=0
        for ym in cheios[-8:]:
            b,_=f(ym,N,3); real=mtd(ym,N); tot+=1
            if abs(real/b-1)>0.10: c+=1
        linha.append(f"N={N}:{c}/{tot}")
    print(nome.ljust(18)," ".join(linha))
# efeito dia da semana
tot=defaultdict(list)
for d,x in v.items(): tot[d.weekday()].append(x)
print("\nmédia por dia da semana (seg..dom):",[round(st.mean(tot[i])) for i in range(7)])
print("dias sem venda no período:",sum(1 for ym in cheios for d in dias(ym) if d not in v))
