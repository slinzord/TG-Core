Dicionário executivo das métricas
1. Vencido Acumulado
O que é: soma de tudo que foi gerado para cobrança (parcelas) desde o início do portfólio até hoje — clientes ativos e quitados, sem financiamento.

Como foi construído: SUM(vencimento_acumulado) agregado por competência na vw_carteira_mensal. Cada linha é um empreendimento × mês.

Para que serve: é a base de toda a análise — sem saber quanto foi gerado, os percentuais de inadimplência não têm contexto. É o denominador implícito do negócio.

Limitação honesta: inclui clientes quitados, então cresce monotonicamente. Não é uma carteira "ativa" — é o estoque histórico total. Se um C-level comparar dois anos, o número sempre vai crescer, independente de novos negócios.

2. Recebido Acumulado
O que é: quanto efetivamente entrou no caixa (parcelas pagas), sem financiamento.

Como foi construído: SUM(recebido_acumulado) da mesma view. Também tem a versão "gross" que inclui distratos — serve para mostrar o recebimento bruto antes de descontar devoluções.

Para que serve: junto com o vencido, permite calcular a eficiência. A diferença entre vencido e recebido acumulado é o estoque de inadimplência histórico.

Limitação honesta: pagamentos tardios (recuperação) entram aqui no mês em que foram pagos, não no mês em que venceram. Isso pode inflar o recebimento de um mês que teve ação de cobrança intensa.

3. Inadimplência — Acumulada e Mensal
São duas perspectivas do mesmo problema, com lógicas diferentes.

Acumulada:

Pergunta: "de tudo que esse portfólio gerou até hoje, quanto está em aberto e não foi pago?"
Fórmula: SUM(inadimplência_acumulada_valor) / SUM(vencimento_acumulado_base) — excluindo financiamento
Comportamento: tende a ser estável e baixa, porque o denominador é o estoque histórico total. Uma parcela não paga hoje representa uma fração pequena do total gerado desde o início
Uso: avalia a saúde estrutural do portfólio no longo prazo
Mensal:

Pergunta: "do que venceu nesse mês específico, quanto não foi pago?"
Fórmula: SUM(inadimplência_mes_valor) / SUM(vencimento_mes_base) — excluindo financiamento
Comportamento: muito mais volátil — um mês com poucos vencimentos e um cliente grande inadimplente pode gerar pico
Uso: detecta deterioração imediata; reage mais rápido a crises
Por que o dashboard tem os dois: acumulada dá visão de tendência estrutural, mensal dá sinal de alerta precoce. Um portfólio pode ter acumulada boa (2%) e mensal ruim (12%) se acabou de piorar — ou o inverso, se está se recuperando.

Como é calculado para o portfólio: não é média dos percentuais por empreendimento (que daria peso igual a um pequeno e a um grande). É SUM/SUM — soma todos os R$ inadimplentes e divide pela soma de todas as bases. Empreendimentos maiores têm mais peso, proporcional ao volume.

4. Média U12M (Acumulada e Mensal)
O que é: a média dos últimos 12 meses do indicador de inadimplência.

Como foi construído: window function com RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW, aplicada sobre os valores mensais de cada empreendimento, depois agregada via SUM/SUM no portfólio.

Para que serve: suaviza a volatilidade do mês atual. Se o mês teve uma recuperação pontual ou um inadimplente grande, o U12M absorve esse ruído. É a referência mais estável para comparação histórica.

Limitação honesta: para empreendimentos com menos de 12 meses, o U12M está calculado sobre histórico parcial — o número existe mas representa menos meses do que o nome sugere. Daí o guard de maturidade de 6 meses nos tiers.

5. MoM e YoY
O que é: variação do indicador em relação ao mês anterior (MoM) e ao mesmo mês do ano passado (YoY).

Como foi construído: LAG(valor, 1) e LAG(valor, 12) particionado por empreendimento, depois agregado no portfólio via diferença das somas.

Para que serve: dá direção. Um número absoluto (6% de inadimplência) não diz se está melhorando ou piorando. MoM mostra movimento de curto prazo; YoY elimina sazonalidade e mostra tendência anual.

Limitação honesta: YoY requer 13 meses de dados (mês atual + mesmo mês do ano anterior). Portfólio ou empreendimentos novos vão ter YoY nulo.

6. Eficiência de Cobrança
O que é: do que foi cobrado (boletado), qual percentual efetivamente entrou — incluindo pagamentos em dia e recuperação tardia.

Como foi construído: (recebido_em_dia + recuperação) / boletado — média histórica ponderada.

Para que serve: é o indicador que mede a operação de cobrança, não o comportamento do cliente. Uma inadimplência alta com eficiência alta significa que a cobrança está funcionando (inadimplência é por atraso, não por fuga). Eficiência baixa com inadimplência baixa é pior — significa que pouco venceu e pouco foi cobrado.

Limitação honesta: depende fortemente de como "boletado" e "recuperação" estão definidos na fonte. Se houver renegociações ou boletos cancelados não mapeados corretamente, o denominador fica errado.

7. Tendência (MELHORA / ESTÁVEL / PIORA)
O que é: sinaliza se o empreendimento está melhorando ou piorando sua inadimplência nos últimos meses.

Como foi construído: compara U6M com U12M. Se a média dos últimos 6 meses está 5% abaixo do U12M → MELHORA. Se está 5% acima → PIORA. Dentro dessa faixa → ESTÁVEL.


WHEN media_u6m < media_u12m * 0.95 THEN 'MELHORA'
WHEN media_u6m > media_u12m * 1.05 THEN 'PIORA'
ELSE 'ESTÁVEL'
Para que serve: permite priorizar empreendimentos para ação. PIORA + TIER 3 = problema urgente. PIORA + TIER 2 = monitorar. MELHORA + TIER 3 = já está sendo tratado.

Limitação honesta: o threshold de 5% é arbitrário e simétrico. Um empreendimento com U12M de 0.5% e U6M de 0.6% vai aparecer como PIORA, mesmo sendo variação irrelevante em valor absoluto. Não existe escala mínima de mudança para acionar o alerta.

8. Ranking
O que é: posição do empreendimento dentro de sua vertical ou do portfólio do seu gestor, ordenado pelo U12M ponderado.

Como foi construído: RANK() particionado por (vertical, competência) ordenado pelo media_u12m_acumulada_pct_pond crescente — ranking 1 = menor inadimplência = melhor.

Para que serve: responde "qual empreendimento é o maior problema dentro da Incorporação?" sem precisar comparar percentuais entre verticais diferentes.

9. Z-score
O que é: quantos desvios padrão o empreendimento está acima ou abaixo da média do seu grupo.

Como foi construído: (valor_empreendimento - média_grupo) / desvio_padrão_grupo. O grupo é definido por vertical ou por gestor.

Para que serve: normaliza a comparação. Z-score = 0 é a média do grupo. Z-score = +2 significa que o empreendimento está dois desvios padrão acima — estatisticamente raro, sinal forte de problema.

Limitação honesta: o desvio padrão é calculado com STDDEV simples (não ponderado por volume). Um gestor com 2 empreendimentos muito discrepantes vai ter desvio padrão alto, o que comprime os z-scores de todos — ninguém chega a ±1, ninguém recebe TIER 3 relativo.

10. Tier
O que é: classificação executiva do empreendimento em 3 categorias, combinando threshold absoluto com z-score relativo.

Como foi construído (nova versão): três camadas em ordem de precedência:

Condição	Resultado
< 6 meses de dados	NULL — sem classificação
Inadimplência acumulada > 3% (Incorp.) ou > 5% (Lot./Cond.)	TIER 3 - Crítico Absoluto
Inadimplência mensal > 15% (Incorp.) ou > 25% (Lot./Cond.)	TIER 3 - Crítico Absoluto
Z-score ≤ −1	TIER 1 - Performance Superior
Z-score ≥ +1	TIER 3 - Performance Crítica
Demais	TIER 2 - Dentro do Padrão
Para C-level: TIER 3 Crítico Absoluto significa "ruim em termos absolutos, independente dos peers." TIER 3 Performance Crítica significa "ruim em relação ao grupo, mas pode ainda estar dentro dos limites aceitáveis." Essa distinção é importante: um portfólio inteiro pode estar em crise e gerar só TIER 3 Crítica (relativo), mas não Crítico Absoluto — o que ajuda a separar "temos um problema de gestão específico" de "o setor todo está mal."

11. Participação no estoque
O que é: qual a fatia que o empreendimento representa no total de inadimplência acumulada — do gestor, da vertical, e do portfólio total.

Como foi construído: SUM OVER (PARTITION BY gestor/vertical/total) no último fechamento.

Para que serve: identifica concentração de risco. Um empreendimento TIER 2 com 40% de participação no estoque do gestor merece mais atenção do que um TIER 3 com 2%.

Relação entre métricas para o discurso C-level

Vencido → base de tudo
   ↓
Recebido → quanto entrou
   ↓
Inadimplência = (Vencido - Recebido) / Vencido → taxa de perda
   ↓
U12M → tendência suavizada
   ↓
Tier = classificação: absoluta (limite fixo) + relativa (vs peers)
   ↓
Ranking + Tendência = para onde olhar primeiro e por quê
A mensagem central para C-level: "O portfólio tem uma inadimplência estrutural X%. Os empreendimentos em TIER 3 Crítico Absoluto já ultrapassaram o limite que definimos como tolerável para cada tipo de produto. Os em TIER 3 Performance Crítica estão dentro do limite, mas são os piores do seu grupo. Aqui está a lista, ordenada por quem representa mais risco financeiro."