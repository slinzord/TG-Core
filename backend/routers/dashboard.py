from fastapi import APIRouter, Query
from typing import Optional
from services import dashboard_service, analise_service


router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/filtros")
def filtros():
    """
    Retorna os valores disponíveis para cada filtro.
    O React chama isso ao carregar a página para popular os dropdowns.
    """
    return dashboard_service.get_filtros_disponiveis()


@router.get("/mensal")
def mensal(
    tipologia:      Optional[str] = Query(None, description="Filtrar por tipologia"),
    holding:        Optional[str] = Query(None, description="Filtrar por holding"),
    cluster:        Optional[str] = Query(None, description="Filtrar por cluster"),
    gestor:         Optional[str] = Query(None, description="Filtrar por gestor"),
    empreendimento: Optional[str] = Query(None, description="Filtrar por empreendimento"),
):
    """
    Retorna os dados mensais da carteira (vw_carteira_mensal).
    Inclui histórico (tipo_registro = 'historico') e futuro (tipo_registro = 'futuro').
    Todos os filtros são opcionais — sem filtro retorna tudo.
    """
    return dashboard_service.get_dados_mensal(
        tipologia=tipologia,
        holding=holding,
        cluster=cluster,
        gestor=gestor,
        empreendimento=empreendimento,
    )


@router.get("/total")
def total(
    tipologia:      Optional[str] = Query(None),
    holding:        Optional[str] = Query(None),
    cluster:        Optional[str] = Query(None),
    gestor:         Optional[str] = Query(None),
    empreendimento: Optional[str] = Query(None),
):
    """
    Retorna os dados totais acumulados da carteira (vw_carteira_total).
    Usado para os cards de KPI no topo do dashboard.
    """
    return dashboard_service.get_dados_total(
        tipologia=tipologia,
        holding=holding,
        cluster=cluster,
        gestor=gestor,
        empreendimento=empreendimento,
    )


@router.get("/estatisticas")
def estatisticas():
    return dashboard_service.get_dados_estatisticas()


@router.get("/estrutural")
def estrutural(
    vertical:       Optional[str] = Query(None, description="Filtrar por vertical (tipologia)"),
    gestor:         Optional[str] = Query(None, description="Filtrar por gestor"),
    cluster:        Optional[str] = Query(None, description="Filtrar por cluster"),
    empreendimento: Optional[str] = Query(None, description="Filtrar por empreendimento"),
):
    """
    Retorna dados estruturais executivos (rankings, tiers, tendências e médias).
    A fonte é configurável via variável de ambiente no backend.
    """
    return dashboard_service.get_dados_estrutural(
        vertical=vertical,
        gestor=gestor,
        cluster=cluster,
        empreendimento=empreendimento,
    )


@router.post("/analise")
def analise(payload: dict):
    """
    Gera uma análise textual do estado atual do dashboard.
    Recebe um resumo dos dados filtrados e retorna um parágrafo executivo.
    Se ANTHROPIC_API_KEY estiver no ambiente, usa Claude. Caso contrário, usa templates.
    """
    resultado = analise_service.gerar_analise(payload)
    usa_ia = bool(__import__("os").getenv("ANTHROPIC_API_KEY"))
    return {**resultado, "fonte": "claude" if usa_ia else "template"}


@router.get("/aging-detalhado")
def aging_detalhado(
    project_id:  Optional[str] = Query(None, description="Filtrar por project_id do empreendimento"),
    competencia: Optional[str] = Query(None, description="Competência (YYYY-MM-DD) para bater com a tabela de empreendimentos"),
):
    """
    Retorna os clientes inadimplentes de um empreendimento (painel_aging_detalhado).
    Filtra por project_id e competencia para bater com os valores exibidos na tabela de empreendimentos.
    """
    return dashboard_service.get_aging_detalhado(project_id=project_id, competencia=competencia)


@router.post("/cache/limpar")
def limpar_cache():
    """
    Força a limpeza do cache em memória.
    Use quando os dados do Databricks atualizarem e você quiser ver
    os novos dados sem esperar os 5 minutos do TTL.
    """
    dashboard_service.limpar_cache()
    return {"status": "cache limpo com sucesso"}
