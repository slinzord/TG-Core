from fastapi import APIRouter, Query
from typing import Optional
from services import dashboard_service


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
    Retorna dados da vw_inadimplencia_estrutural_exec.
    Contém rankings, tiers, tendências e médias históricas por empreendimento.
    """
    return dashboard_service.get_dados_estrutural(
        vertical=vertical,
        gestor=gestor,
        cluster=cluster,
        empreendimento=empreendimento,
    )


@router.post("/cache/limpar")
def limpar_cache():
    """
    Força a limpeza do cache em memória.
    Use quando os dados do Databricks atualizarem e você quiser ver
    os novos dados sem esperar os 5 minutos do TTL.
    """
    dashboard_service.limpar_cache()
    return {"status": "cache limpo com sucesso"}
