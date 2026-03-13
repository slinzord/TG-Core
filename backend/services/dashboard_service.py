import time
import math
import pandas as pd
from fastapi import HTTPException
from db.connection import get_connection


# ──────────────────────────────────────────────
# Configuração das views e cache
# ──────────────────────────────────────────────

MENSAL_VIEW        = "sandbox.tgcore_mesa_equity.painel_carteira_mensal"
TOTAL_VIEW         = "sandbox.tgcore_mesa_equity.painel_carteira_total"
STATS_TABLE        = "sandbox.tgcore_mesa_equity.painel_carteira_indicadores"
ESTRUTURAL_VIEW    = "sandbox.tgcore_mesa_equity.painel_carteira_indicadores"
AGING_DET_TABLE    = "sandbox.tgcore_mesa_equity.painel_aging_detalhado"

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


def _carregar_view(view_name: str, cache_key: str) -> pd.DataFrame:
    """
    Retorna o DataFrame da view.
    Se o cache for válido, usa ele. Caso contrário, consulta o Databricks.
    """
    if _cache_valido(cache_key):
        return _cache[cache_key]["data"].copy()

    try:
        conn = get_connection()
        df = pd.read_sql(f"SELECT * FROM {view_name}", conn)
        conn.close()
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
    df = _carregar_view(MENSAL_VIEW, "mensal")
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
    df = _carregar_view(MENSAL_VIEW, "mensal")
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
        df = pd.read_sql(query, conn)
        conn.close()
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
