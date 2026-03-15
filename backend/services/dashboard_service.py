import time
import math
import threading
import os
import pandas as pd
from fastapi import HTTPException
from db.connection import get_connection


def _read_sql_timeout(query: str, conn, timeout_sec: int = 90):
    """Executa pd.read_sql em uma thread separada com timeout."""
    result = [None]
    error  = [None]

    def run():
        try:
            result[0] = pd.read_sql(query, conn)
        except Exception as e:
            error[0] = e

    t = threading.Thread(target=run, daemon=True)
    t.start()
    t.join(timeout=timeout_sec)

    if t.is_alive():
        try:
            conn.cancel()  # interrompe a query no driver ODBC
        except Exception:
            pass
        raise HTTPException(
            status_code=503,
            detail=f"Query excedeu {timeout_sec}s: {query[:120]}"
        )
    if error[0] is not None:
        raise error[0]
    return result[0]


# ──────────────────────────────────────────────
# Configuração das views e cache
# ──────────────────────────────────────────────

def _env_table(env_key: str, default_value: str) -> str:
    """Permite trocar a fonte da tabela/view via .env sem alterar código."""
    value = os.getenv(env_key, "").strip()
    return value or default_value


MENSAL_VIEW        = _env_table("DASHBOARD_MENSAL_VIEW",     "sandbox.tgcore_mesa_equity.painel_carteira_mensal")
TOTAL_VIEW         = _env_table("DASHBOARD_TOTAL_VIEW",      "sandbox.tgcore_mesa_equity.vw_carteira_total")
STATS_TABLE        = _env_table("DASHBOARD_STATS_TABLE",     "sandbox.tgcore_mesa_equity.painel_carteira_indicadores")
ESTRUTURAL_VIEW    = _env_table("DASHBOARD_ESTRUTURAL_VIEW", "sandbox.tgcore_mesa_equity.painel_inadimplencia_execv1")
AGING_DET_TABLE    = _env_table("DASHBOARD_AGING_TABLE",     "sandbox.tgcore_mesa_equity.painel_aging_detalhado")
MENSAL_FALLBACK_VIEW = "sandbox.tgcore_mesa_equity.vw_carteira_mensal"
MENSAL_PANEL_TIMEOUT_SEC = int(_env_table("DASHBOARD_MENSAL_TIMEOUT_SEC", "12"))
_mensal_panel_schema_ok = None

CACHE_TTL = 300  # segundos (5 minutos)

# Cache em memória: guarda o DataFrame completo de cada view
_cache = {
    "mensal":          {"data": None, "timestamp": 0},
    "total":           {"data": None, "timestamp": 0},
    "estatisticas":    {"data": None, "timestamp": 0},
    "estrutural":      {"data": None, "timestamp": 0},
}


# ──────────────────────────────────────────────
# Funções internas (não são chamadas pelo router)
# ──────────────────────────────────────────────

def _cache_valido(key: str) -> bool:
    """Verifica se o cache ainda está dentro do TTL."""
    return (
        _cache[key]["data"] is not None
        and time.time() - _cache[key]["timestamp"] < CACHE_TTL
    )


def _carregar_view(view_name: str, cache_key: str, timeout_sec: int = 90) -> pd.DataFrame:
    """
    Retorna o DataFrame da view.
    Se o cache for válido, usa ele. Caso contrário, consulta o Databricks.
    """
    if _cache_valido(cache_key):
        return _cache[cache_key]["data"].copy()

    try:
        conn = get_connection()
        df = _read_sql_timeout(f"SELECT * FROM {view_name}", conn, timeout_sec=timeout_sec)
        conn.close()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"Erro ao conectar ao Databricks: {str(e)}"
        )

    df = _tratar_tipos(df)

    _cache[cache_key]["data"] = df
    _cache[cache_key]["timestamp"] = time.time()

    return df.copy()


def _tratar_tipos(df: pd.DataFrame) -> pd.DataFrame:
    """
    Converte tipos vindos do pyodbc:
    - Colunas Decimal → float
    - Colunas de data → string no formato YYYY-MM-DD
    """
    # Tenta converter tudo que parecer numérico para float
    for col in df.columns:
        if df[col].dtype == object:
            try:
                df[col] = pd.to_numeric(df[col])
            except (ValueError, TypeError):
                pass

    # Converte colunas de data para string
    colunas_data = [c for c in df.columns if "competencia" in c or "date" in c.lower()]
    for col in colunas_data:
        try:
            df[col] = pd.to_datetime(df[col]).dt.strftime("%Y-%m-%d")
        except Exception:
            pass

    return df


def _serie(df: pd.DataFrame, col: str, default=0):
    """Retorna a coluna se existir; caso contrário, uma série com valor default."""
    if col in df.columns:
        return df[col]
    return pd.Series([default] * len(df), index=df.index)


def _normalizar_schema_mensal(df: pd.DataFrame) -> pd.DataFrame:
    """
    Normaliza painel_carteira_mensal -> schema esperado pelo frontend.
    Se a fonte já estiver no schema antigo (vw_carteira_mensal), não altera.
    """
    if "competencia" in df.columns and "vencido_mensal" in df.columns:
        return df

    # Layout novo do painel (nomes em inglês)
    if "reference_date" in df.columns and "receivable_monthly" in df.columns:
        out = pd.DataFrame({
            "competencia": _serie(df, "reference_date", None),
            "snapshot_date": _serie(df, "snapshot_date", None),
            "project_id": _serie(df, "project_id", None),
            "nome_empreendimento": _serie(df, "company_description", None),
            "gestor": _serie(df, "gestor", None),
            "tipologia": _serie(df, "tipologia", None),
            "holding": _serie(df, "holding", None),
            "cluster": _serie(df, "cluster", None),
            "tipo_registro": _serie(df, "tipo_registro", "historico"),
            "vencido_mensal": _serie(df, "receivable_monthly", 0),
            "boletado_mensal": _serie(df, "receivable_monthly_active", 0),
            "recebido_total_mes": _serie(df, "received_total_monthly", 0),
            "recebido_em_dia_mes": _serie(df, "received_on_time_monthly", 0),
            "pct_adimplencia_mes": _serie(df, "perc_compliant_month", None),
            "recebido_antecipado": _serie(df, "received_in_advance_monthly", 0),
            "antecipado_meses_anteriores": _serie(df, "received_in_previous_months", 0),
            "recebido_do_futuro": _serie(df, "received_from_future", 0),
            "recebido_distratos": _serie(df, "received_canceled_monthly", 0),
            "recebido_recuperacao": _serie(df, "received_recovery_monthly", 0),
            "inadimplencia_mes": _serie(df, "delinquency_amount_monthly", 0),
            "pct_inadimplencia_mes": _serie(df, "perc_delinquency_month", None),
            "vencimento_acumulado": _serie(df, "accumulated_receivable", 0),
            "recebido_total_acumulado": _serie(df, "accumulated_received_total", 0),
            "recebido_em_dia_acumulado": _serie(df, "accumulated_received_on_time", 0),
            "recebido_antecipado_acumulado": _serie(df, "accumulated_received_in_advance", 0),
            "recebido_recuperacao_acumulado": _serie(df, "accumulated_received_recovery", 0),
            "recebido_distratos_acumulado": _serie(df, "accumulated_received_canceled", 0),
            "inadimplencia_acumulada": _serie(df, "accumulated_delinquency_amount", 0),
            "vencimento_ativo_acumulado": _serie(df, "accumulated_receivable_active", 0),
        })

        den_acum = out["vencimento_acumulado"]
        den_ativo = out["vencimento_ativo_acumulado"]
        out["pct_inadimplencia_acumulada"] = out["inadimplencia_acumulada"] / den_acum
        out["pct_inadimplencia_acumulada_ativa"] = out["inadimplencia_acumulada"] / den_ativo
        out.loc[(den_acum == 0) | den_acum.isna(), "pct_inadimplencia_acumulada"] = None
        out.loc[(den_ativo == 0) | den_ativo.isna(), "pct_inadimplencia_acumulada_ativa"] = None
        return out

    return df


def _aplicar_filtros(
    df: pd.DataFrame,
    tipologia: str = None,
    holding: str = None,
    cluster: str = None,
    gestor: str = None,
    empreendimento: str = None,
) -> pd.DataFrame:
    """Filtra o DataFrame pelas dimensões escolhidas pelo usuário."""
    if tipologia:
        df = df[df["tipologia"] == tipologia]
    if holding:
        df = df[df["holding"] == holding]
    if cluster:
        df = df[df["cluster"] == cluster]
    if gestor:
        df = df[df["gestor"] == gestor]
    if empreendimento:
        df = df[df["nome_empreendimento"] == empreendimento]
    return df


def _carregar_mensal_normalizado() -> pd.DataFrame:
    """
    Carrega a fonte mensal configurada.
    Se a fonte 'painel_carteira_mensal' exceder timeout, usa vw_carteira_mensal como fallback.
    """
    global _mensal_panel_schema_ok

    def painel_schema_compativel() -> bool:
        global _mensal_panel_schema_ok
        if _mensal_panel_schema_ok is not None:
            return _mensal_panel_schema_ok
        try:
            conn = get_connection()
            probe = _read_sql_timeout(f"SELECT * FROM {MENSAL_VIEW} LIMIT 1", conn, timeout_sec=8)
            conn.close()
            cols = {c.lower() for c in probe.columns}
            _mensal_panel_schema_ok = ("competencia" in cols and "vencido_mensal" in cols)
        except Exception:
            _mensal_panel_schema_ok = False
        return _mensal_panel_schema_ok

    try:
        if "painel_carteira_mensal" in MENSAL_VIEW.lower():
            if painel_schema_compativel():
                df = _carregar_view(MENSAL_VIEW, "mensal", timeout_sec=MENSAL_PANEL_TIMEOUT_SEC)
            else:
                df = _carregar_view(MENSAL_FALLBACK_VIEW, "mensal")
        else:
            df = _carregar_view(MENSAL_VIEW, "mensal")
    except HTTPException:
        if "painel_carteira_mensal" in MENSAL_VIEW.lower():
            df = _carregar_view(MENSAL_FALLBACK_VIEW, "mensal")
        else:
            raise
    return _normalizar_schema_mensal(df)


def _df_para_lista(df: pd.DataFrame) -> list:
    """
    Converte o DataFrame para lista de dicionários compatível com JSON.
    Trata NaN e tipos especiais (Decimal, numpy) que o JSON não aceita.
    """
    records = df.where(pd.notnull(df), None).to_dict(orient="records")
    result = []
    for record in records:
        clean = {}
        for key, value in record.items():
            if value is None:
                clean[key] = None
            elif isinstance(value, float) and math.isnan(value):
                clean[key] = None
            elif hasattr(value, "item"):  # tipos numpy (int64, float64, etc.)
                clean[key] = value.item()
            else:
                clean[key] = value
        result.append(clean)
    return result


# ──────────────────────────────────────────────
# Funções públicas (chamadas pelo router)
# ──────────────────────────────────────────────

def get_dados_mensal(
    tipologia: str = None,
    holding: str = None,
    cluster: str = None,
    gestor: str = None,
    empreendimento: str = None,
) -> list:
    df = _carregar_mensal_normalizado()
    df = _aplicar_filtros(df, tipologia, holding, cluster, gestor, empreendimento)
    return _df_para_lista(df)


def get_dados_total(
    tipologia: str = None,
    holding: str = None,
    cluster: str = None,
    gestor: str = None,
    empreendimento: str = None,
) -> list:
    df = _carregar_view(TOTAL_VIEW, "total")
    df = _aplicar_filtros(df, tipologia, holding, cluster, gestor, empreendimento)
    return _df_para_lista(df)


def get_filtros_disponiveis() -> dict:
    """
    Retorna os valores únicos disponíveis para cada filtro.
    O React usa isso para popular os dropdowns.
    """
    df = _carregar_mensal_normalizado()
    return {
        "tipologias":      sorted(df["tipologia"].dropna().unique().tolist()),
        "holdings":        sorted(df["holding"].dropna().unique().tolist()),
        "clusters":        sorted(df["cluster"].dropna().unique().tolist()),
        "gestores":        sorted(df["gestor"].dropna().unique().tolist()),
        "empreendimentos": sorted(df["nome_empreendimento"].dropna().unique().tolist()),
    }


def get_dados_estatisticas() -> list:
    df = _carregar_view(STATS_TABLE, "estatisticas")
    return _df_para_lista(df)


def get_dados_estrutural(
    vertical: str = None,
    gestor: str = None,
    cluster: str = None,
    empreendimento: str = None,
) -> list:
    df = _carregar_view(ESTRUTURAL_VIEW, "estrutural")
    if vertical:
        df = df[df["vertical"] == vertical]
    if gestor:
        df = df[df["gestor"] == gestor]
    if cluster:
        df = df[df["cluster"] == cluster]
    if empreendimento:
        df = df[df["nome_empreendimento"] == empreendimento]
    return _df_para_lista(df)


def get_aging_detalhado(project_id: str = None, competencia: str = None) -> list:
    """
    Consulta por project_id e filtra pela competencia correta em Python.
    - Se competencia foi passada pelo frontend, usa ela (ou a mais próxima disponível).
    - Se não foi, usa a MAX(competencia) disponível na tabela.
    Evita subqueries SQL que podem causar problema no ODBC do Databricks.
    """
    if not project_id:
        return []

    pid_safe = str(project_id).replace("'", "''")

    query = f"SELECT * FROM {AGING_DET_TABLE} WHERE project_id = '{pid_safe}'"

    try:
        conn = get_connection()
        df = _read_sql_timeout(query, conn, timeout_sec=60)
        conn.close()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"Erro ao consultar aging detalhado: {str(e)}"
        )

    if df.empty:
        return []

    df = _tratar_tipos(df)

    # Descobre a coluna de competencia na tabela (pode ter nome variado)
    comp_col = next(
        (c for c in df.columns if c.lower() in ("competencia", "data_competencia", "snapshot_date", "data_referencia")),
        None
    )

    if comp_col:
        if competencia:
            # Tenta bater com a competencia exata (primeiros 10 chars = YYYY-MM-DD)
            comp_prefix = str(competencia)[:10]
            df_comp = df[df[comp_col].astype(str).str[:10] == comp_prefix]
            # Se não encontrar exata, usa a mais recente disponível
            if df_comp.empty:
                max_comp = df[comp_col].astype(str).max()
                df_comp = df[df[comp_col].astype(str) == max_comp]
            df = df_comp
        else:
            # Sem competencia informada: usa a mais recente
            max_comp = df[comp_col].astype(str).max()
            df = df[df[comp_col].astype(str) == max_comp]

    return _df_para_lista(df)


def limpar_cache() -> None:
    """Invalida todos os caches manualmente."""
    for key in _cache:
        _cache[key]["data"] = None
        _cache[key]["timestamp"] = 0
