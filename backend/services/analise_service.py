import os


def gerar_analise(payload: dict) -> dict:
    """
    Retorna dict com:
      - texto:     parágrafo executivo
      - positivos: lista de empreendimentos T1 (favoráveis)
      - negativos: lista de empreendimentos T2/T3 (requerem atenção)
    Se ANTHROPIC_API_KEY estiver configurada, usa Claude para gerar o texto.
    """
    emps = payload.get("empreendimentos", [])
    positivos = sorted(
        [e for e in emps if e.get("tier") == "T1"],
        key=lambda x: x.get("atual", 0),
    )
    negativos = sorted(
        [e for e in emps if e.get("tier") in ("T2", "T3")],
        key=lambda x: -(x.get("atual") or 0),
    )

    api_key = os.getenv("ANTHROPIC_API_KEY")
    texto = _analise_claude(payload, api_key) if api_key else _analise_template(payload)

    return {
        "texto":     texto,
        "positivos": positivos,
        "negativos": negativos,
    }


# ──────────────────────────────────────────────
# Gerador via Claude API
# ──────────────────────────────────────────────

def _analise_claude(payload: dict, api_key: str) -> str:
    try:
        import anthropic
        client = anthropic.Anthropic(api_key=api_key)
        message = client.messages.create(
            model="claude-opus-4-6",
            max_tokens=500,
            messages=[{"role": "user", "content": _montar_prompt(payload)}],
        )
        return message.content[0].text
    except Exception:
        return _analise_template(payload)


def _montar_prompt(payload: dict) -> str:
    filtros  = payload.get("filtros", {})
    metricas = payload.get("metricas", {})
    tiers    = payload.get("tiers", {})
    gestores = payload.get("gestores", [])
    emps     = payload.get("empreendimentos", [])
    n_emps   = payload.get("total_empreendimentos", 0)
    meta     = payload.get("meta_acum_pct", 3.0)

    filtros_str  = ", ".join(f"{k}={v}" for k, v in filtros.items() if v) or "nenhum (visão geral)"
    inadAcum     = metricas.get("inadimplencia_acumulada_pct", 0)
    totalInadim  = metricas.get("total_inadimplencia_valor", 0)
    gestores_str = "; ".join(f"{g['gestor']} ({g['percentual']:.1f}%)" for g in gestores[:5]) or "sem dados"
    t3_str       = ", ".join(e["nome"] for e in emps if e.get("tier") == "T3")[:5] or "nenhum"

    return (
        "Você é um analista sênior de inadimplência imobiliária de uma gestora de ativos de alto padrão.\n"
        "Com base nos dados abaixo, escreva um parágrafo executivo em português (máximo 5 linhas) "
        "que resuma a situação atual e destaque pontos de atenção. Apenas prosa, sem bullet points.\n\n"
        f"DADOS:\n"
        f"- Filtros ativos: {filtros_str}\n"
        f"- Inadimplência acumulada: {inadAcum:.2f}% (meta T1: ≤{meta:.1f}%)\n"
        f"- Valor de inadimplência em aberto: {_fmt_brl(totalInadim)}\n"
        f"- Empreendimentos: {n_emps} total | T1={tiers.get('T1',0)} T2={tiers.get('T2',0)} T3={tiers.get('T3',0)}\n"
        f"- Gestores por inadimplência: {gestores_str}\n"
        f"- Empreendimentos em T3: {t3_str}\n"
    )


# ──────────────────────────────────────────────
# Gerador por templates (sem chave de API)
# ──────────────────────────────────────────────

def _analise_template(payload: dict) -> str:
    filtros  = payload.get("filtros", {})
    metricas = payload.get("metricas", {})
    tiers    = payload.get("tiers", {})
    gestores = payload.get("gestores", [])
    n_emps   = payload.get("total_empreendimentos", 0)
    meta     = payload.get("meta_acum_pct", 3.0)

    inadAcum    = metricas.get("inadimplencia_acumulada_pct", 0.0)
    totalInadim = metricas.get("total_inadimplencia_valor", 0.0)
    t1, t2, t3  = tiers.get("T1", 0), tiers.get("T2", 0), tiers.get("T3", 0)
    total_tier  = t1 + t2 + t3 or 1

    partes = []

    # ── Contexto de filtros ──
    filtros_ativos = {k: v for k, v in filtros.items() if v}
    if filtros_ativos:
        desc = " e ".join(f"{_label_filtro(k)} {v}" for k, v in filtros_ativos.items())
        partes.append(f"Análise segmentada por {desc}.")
    else:
        partes.append("Visão consolidada de toda a carteira.")

    # ── Situação geral vs meta ──
    desvio   = inadAcum - meta
    val_str  = f" ({_fmt_brl(totalInadim)} em aberto)" if totalInadim > 0 else ""
    n_str    = f" para {n_emps} empreendimento{'s' if n_emps != 1 else ''}"
    if inadAcum <= meta:
        partes.append(
            f"A inadimplência acumulada está em {inadAcum:.2f}%{val_str}, "
            f"dentro da meta de {meta:.1f}% (T1){n_str}."
        )
    elif inadAcum <= meta * 1.67:
        partes.append(
            f"A inadimplência acumulada está em {inadAcum:.2f}%{val_str}, "
            f"{desvio:.2f} p.p. acima da meta de {meta:.1f}%, em zona de atenção (T2)."
        )
    else:
        partes.append(
            f"A inadimplência acumulada está em {inadAcum:.2f}%{val_str}, "
            f"{desvio:.2f} p.p. acima da meta de {meta:.1f}%, em nível crítico (T3){n_str}."
        )

    # ── Distribuição de tiers ──
    pct_t1 = t1 / total_tier * 100
    pct_t3 = t3 / total_tier * 100
    if t3 == 0:
        partes.append(f"Nenhum empreendimento em situação crítica: {t1} em T1 e {t2} em T2.")
    elif pct_t1 >= 60:
        partes.append(
            f"Distribuição positiva: {t1} em T1 ({pct_t1:.0f}%), {t2} em T2 e {t3} em T3."
        )
    else:
        partes.append(
            f"Distribuição exige atenção: {t3} empreendimento{'s' if t3 != 1 else ''} em T3 "
            f"({pct_t3:.0f}% do total), {t2} em T2 e apenas {t1} em T1."
        )

    # ── Gestores acima da meta ──
    piores = [g for g in gestores if g.get("percentual", 0) > meta]
    if piores:
        nomes = ", ".join(f"{g['gestor']} ({g['percentual']:.1f}%)" for g in piores[:3])
        partes.append(f"Gestores acima da meta: {nomes}.")
    elif gestores:
        partes.append(f"Todos os gestores estão dentro da meta de {meta:.1f}%.")

    return " ".join(partes)


def _label_filtro(key: str) -> str:
    return {"tipologia": "tipologia", "holding": "holding",
            "cluster": "cluster", "gestor": "gestor",
            "empreendimento": "empreendimento"}.get(key, key)


def _fmt_brl(valor: float) -> str:
    if valor >= 1_000_000:
        return f"R$ {valor / 1_000_000:.1f} M"
    if valor >= 1_000:
        return f"R$ {valor / 1_000:.0f} mil"
    return f"R$ {valor:.0f}"
