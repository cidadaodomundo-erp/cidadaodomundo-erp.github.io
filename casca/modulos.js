// OS MÓDULOS DA CASCA — MENU NOVO OFICIAL (dono, sáb 07/11/2026 03:51, no Organizador: "gostei do menu, pode aplicar, pode
// tirar o equipe da frente dos módulos"). Veio da simulação ?menu=proposta (casca/modulos-proposta.js, 07/11 02:11), que
// partiu do artefato "Reorganização do Menu" (05/11). Cada módulo abre UMA lista (semAbas): a separação Lançar/Acompanhar
// saiu (dono 07/11: "será que essa separação de lançar e acompanhar é necessária?"); os campos lancar/acompanhar só dão a
// ordem. A "Hoje na rede" mora dentro de "Agora". As junções de telas e os consertos de número seguem depois, tela a tela.
// Cada chave é a do menu do painel (casca/menu.js). Tela do menu que não estiver aqui aparece em "Outras telas" (nada some)
// e o script/gerar_menu_casca.py avisa. Tela nova no painel = uma linha aqui, no módulo dela, e as palavras dela em casca/busca.js.
window.CASCA_MODULOS_CFG = {
  semAbas: true,          // o módulo abre uma lista só, na ordem abaixo
  hojeNoModulo: true,     // "Hoje na rede" fica dentro de "Agora", não solta no alto do menu
  // nome de tela que muda só no menu novo
  rotulos: {
    resumo: 'Resumo do iFood',
    cardapio: 'Desempenho do cardápio',
    engcard: 'Preço e cardápio',   // 15/12/2026 (dono 16:35): tela-mãe de Engenharia · Preço alvo · Desempenho (juncoes), só Neto e Fabio
    logfin: 'Motoboys · Financeiro da logística',
    macertos: 'Motoboys · Acertos',
    contestacoes: 'Cancelamentos · Contestações',
    reembolsos: 'Pedir reembolso',
    manutencao: 'Pedidos de manutenção',
    prestadores: 'Técnicos de manutenção',
  },
  // telas que não estão no menu.js e entram no menu novo
  // 09/12/2026 (dono): "Pode tirar essa do menu ... arquiva ela e leva a ideia pro Fabio" — Pedir reembolso saiu do grupo lancar (arquivada)
  extras: { reembolsos: { rotulo: 'Pedir reembolso', icone: '💸' },   // dono 07/11: fica, para pedir daqui pra frente (com o Histórico)
    notasfaltam: { rotulo: 'Notas sem conta / sem entrada', icone: '🧾' },
    notaschegou: { rotulo: 'Notas de compra', icone: '📬' },   // 15/12: era "Notas que chegaram"; virou a tela-mãe das 3 abas (juncoes)   // 17/11: conferir a chegada da nota de compra e ensinar o item novo (Estoque)
    cartao: { rotulo: 'Cartões de crédito', icone: '💳' },   // 11/12 (dono 10/12 16:43, Word "Telas financeiro"): era "Compra no cartão"; só as compras no cartão (11/12 14:37: a aba Taxas foi para o Fechamento de caixas)
    compliance: { rotulo: 'Documentos e renovações', icone: '📑' },   // 13/11: alvarás, licenças, limpezas, extintores (Compliance)   // 13/11: compra no cartão + anexar a fatura (Hellen)   // 12/11: onde a Rita resolve as tarefas 30 e 82
    // 05/12: saiposcod (Código que falhou no Saipos) em quarentena — o aviso do vigia_diversos.py já avisa (ver menu.js)
    regras: { rotulo: 'Regras em vigor', icone: '✅' },
    biblioteca: { rotulo: 'Biblioteca', icone: '📚' },
    estudos: { rotulo: 'Estudos', icone: '🗂️' },   // 19/11: cópia dos artefatos do Neto, só Neto e Fabio (pode_ver_plano)
    usuarios: { rotulo: 'Usuários do painel', icone: '🔑' },   // 18/11: criar login, senha e telas de cada um (só o dono, #1093)   // 18/11: guias e estudos de um clique (dono 01:40)   // 16/11: o que combinamos está valendo? (só o dono)
    // 15/12/2026 (dono pelo Organizador 15:33: "pode seguir com a sugestão dos motoboys"): a tela Motoboys (Financeiro da logística +
    // Acertos) saiu do menu; o que serve a quem paga virou a aba "Semana" do Pagar motoboys (junção abaixo). A simulação de diária
    // ficou em Estudos. #motoboys, #logfin e #macertos abrem a aba Semana (sistema.html). Proposta 2026-12-15-motoboys-aba-do-pagar.md.
    msemana: { rotulo: 'Motoboys na semana', icone: '📆' } },
  // JUNÇÕES (dono 12/11/2026 00:32: "Pode juntar as duas sugestões"; livro chat-frente-telas/respostas/juncoes-contestacoes-motoboys):
  // um item só no menu; ao abrir, a casca mostra as abas logo abaixo do título. Cada aba é a tela que já existia (mesma
  // chave, mesma página, mesmo cálculo). Quem vê o item: quem pode abrir qualquer uma das abas (painel_acesso das chaves
  // antigas continua valendo, sem SQL). Os endereços antigos (#contestacoes, #logfin, #macertos) abrem a aba deles.
  juncoes: {
    cancelamentos: { abas: [['cancelamentos', 'Cancelamentos'], ['contestacoes', 'Contestações']] },
    // 15/12/2026 (dono 15:33): Pagar motoboys (página do Fabio, não é tocada) ganha a aba Semana, página nossa. Teste dinheiro_casos r15.
    pagarmoto: { abas: [['pagarmoto', 'Pagar motoboys'], ['msemana', 'Semana']] },
    // 05/12/2026 (dono 03:31: "para o juntar a mesma coisa, o que for nosso pode fazer"; destinos do CHECKLIST-TELAS.md):
    // cada aba é a tela que já existia (mesma chave, mesma página, mesmo cálculo) — nada de função ou coluna sai.
    placar: { abas: [['placar', 'Placar'], ['semana', 'A semana'], ['indicadores', 'Indicadores e metas']] },
    dre: { abas: [['dre', 'DRE'], ['despesas', 'Análise de despesas'], ['lucrouni', 'Lucro por unidade']] },
    projecao: { abas: [['projecao', 'Projetado'], ['fluxo', 'Realizado']] },
    evolucao: { abas: [['evolucao', 'Evolução de vendas'], ['resumo', 'Resumo do iFood']] },
    // 09/12/2026 (dono, pelo Organizador, aprovado): Fechar o turno vira aba de Ordens e apontar; Regras em vigor vira aba de Rotinas
    // 15/12/2026 (dono 16:35 pelo Organizador, "aprovado as 4"): Fechar o turno SAI (0 fechamentos desde sempre); #fechaturno abre Ordens
    // (sistema.html TELA_NOVA_DE). Lana e Gabriel ganharam 'ordens' no painel_acesso. Teste telas_padrao_casos p18.
    ordens: { abas: [['ordens', 'Ordens'], ['prodhist', 'Históricos']] },
    rotinas: { abas: [['rotinas', 'Rotinas'], ['regras', 'Regras em vigor']] },
    // 15/12/2026 (dono 16:35, "aprovado as 4"): Processos vira aba do Planejar produção; o Calendário de promoções vira aba de Promoções
    // (abre promos.html em outra aba do navegador, como antes). Teste telas_padrao_casos p19 e p20.
    plprod: { abas: [['plprod', 'Planejar'], ['processos', 'Processos']] },
    promocoes: { abas: [['promocoes', 'Promoções'], ['link:promos.html', 'Calendário ↗']] },
    // 15/12/2026 (dono 16:35, "aprovado as 4"; livro posicao-vira-aba-do-controle, SUPERA posicao-de-estoque-separada de 22/10): a Posição
    // de estoque é a aba "Valor" do Controle (mesmo saldo item a item); valor, histórico e filtros dela ficam. Teste telas_padrao p22.
    controle: { abas: [['controle', 'Quantidade'], ['posicao', 'Valor']] },
    // 15/12/2026 (dono 16:35, "aprovado as 4"): Notas que chegaram + Notas sem conta / sem entrada + Teto de compra = "Notas de compra".
    // A nota repetida aparece uma vez, na lista do passo que falta (notas/index.html). Teste telas_padrao p23.
    notaschegou: { abas: [['notaschegou', 'Chegou'], ['notasfaltam', 'Sem conta / sem entrada'], ['comprateto', 'Teto']] },
    // 15/12/2026 (dono 16:35, "aprovado as 4"): Engenharia de cardápio + Preço alvo + Desempenho do cardápio = "Preço e cardápio", só Neto e
    // Fabio (sistema.html visivel: pode_ver_plano). O ranking de mais vendidos fica só na Engenharia. Teste telas_padrao p24.
    engcard: { abas: [['engcard', 'Engenharia'], ['rateio', 'Preço alvo'], ['cardapio', 'Desempenho']] },
    // 08/12/2026 (dono 23:41: "vamos juntar o a pagar e receber, só ficou essa pendente das junções de tela"; nome do Organizador):
    // "Contas a pagar e receber" — as duas já usam a mesma carga (cpCarregar); #contasreceber abre a aba A receber.
    contaspagar: { abas: [['contaspagar', 'A pagar'], ['contasreceber', 'A receber']] },
    // 11/12/2026 (dono 10/12 16:43, "pode aplicar as mudanças do word"; proposta 2026-12-11-caixa-linha-taxa-rede-e-cartoes-menu.md):
    // Taxas da maquininha (rede) sai do Dinheiro. 11/12 14:37 (dono 13:44: "esse cartões de crédito é o compra com cartões? ou algo
    // relacionado a conciliação das vendas no cartão?"; fala de 10/12: "incluir isso na rotina do fechamento de caixa e maquininhas do
    // dia"): o resumo do mês das taxas vira a aba "Taxas da maquininha" do Fechamento de caixa (onde está a linha "Taxa da Rede" do
    // dia); Cartões de crédito fica só com as compras no cartão. #rede continua abrindo a aba. Teste telas_padrao_casos p10.
    caixa: { abas: [['caixa', 'Fechamento de caixas'], ['rede', 'Taxas da maquininha']] },
  },
};
// 18/11/2026 23:20 (dono: "tem como já ordenar o menu com a sugestão do artefato da junção? ele ficou bom e vai ser melhor pra irmos
// decidindo cada tela"; livro chat-frente-telas/respostas/menu-ordenado-pela-juncao): as telas do Fabio saem da "Operação das lojas"
// e entram nos módulos propostos em juncao-telas.html (Entrega e Salão novos). TODAS continuam no menu: juntar e tirar só depois da
// decisão do Fabio, tela a tela. As chaves não mudam (acessos e links seguem valendo).
// 19/11/2026 15:20: Clientes do iFood, Resumos semanais e Telas do painel fora do menu (dono); o deploy anterior falhou no GitHub.
window.CASCA_MODULOS = [
  { id: 'agora', nome: 'Agora', icone: '📍',
    lancar: [], acompanhar: ['hoje', 'agenda', 'biblioteca', 'estudos', 'regras', 'compliance', 'vendasagora', 'reuniao'] },   // 16/11: Regras em vigor (só o dono)   // 12/11 16:55: o Controle das atividades virou o bloco Equipe da agenda   // 12/11 16:39: o Plano (Em desenvolvimento) entrou na agenda   // 07/11: Esta semana virou a "Semana em curso" da Hoje
  // 15/12/2026: módulo Financeiro com o nome e a ordem do Word do dono "Telas financeiro" (10/12 16:43 "pode aplicar as mudanças do
  // word"; nome e Acertos da folha: 16:34). O id segue 'dinheiro' (menu aberto guardado no navegador e testes). A DRE veio do
  // Resultado e a Listas · Financeiro veio de Listas; chave, acesso e endereço de cada tela não mudam. Teste: telas_padrao_casos p15.
  { id: 'dinheiro', nome: 'Financeiro', icone: '💰',
    // 16/12/2026 (dono 13:00: "o ciclo de quarta poderia ser uma tela própria abaixo do contas"): Ciclo da quarta logo depois de Contas
    lancar: ['caixa', 'concbanco', 'cartao', 'contaspagar', 'cicloquarta', 'pagarmoto'],   // 15/12: Motoboys saiu (aba Semana do Pagar motoboys)   // Contas a receber = aba de Contas (juncoes); Taxas da maquininha = aba do Fechamento de caixas (11/12)
    acompanhar: ['projecao', 'dre', 'contabfech', 'listasfin'] },   // Fluxo realizado = aba do Fluxo de caixa; Despesas e Lucro por unidade = abas da DRE
  { id: 'resultado', nome: 'Resultado', icone: '📊',
    lancar: [], acompanhar: ['placar',   /* 07/11: Fechamento virou aba do Placar */ 'evolucao'] },   // 15/12: a DRE foi para o Financeiro   // 05/12: Semana e Indicadores = abas do Placar; Resumo do iFood = aba da Evolução
  { id: 'vendas', nome: 'Vendas e canais', icone: '🛵',
    lancar: [], acompanhar: ['promocoes', 'cancelamentos', 'site', 'frete'] },   // 15/12: Desempenho do cardápio = aba de Preço e cardápio
  { id: 'entrega', nome: 'Entrega', icone: '🏍️',   // 18/11: as telas do delivery do Fabio + as nossas que a junção propõe juntar nelas
    lancar: [], acompanhar: ['delivery', 'atrasos', 'chegada', 'escalaclima', 'garantido', 'motodocs', 'pausadosdel', 'avaldel', 'qualidel', 'mapaped', 'rankingsaida', 'atendimento', 'cozinha', 'tvs', 'tvcozinha', 'sacola', 'kds'] },
  { id: 'salao', nome: 'Salão', icone: '🍽️',
    lancar: [], acompanhar: ['reservas', 'pausados', 'avalsalao', 'salao'] },   // 12/11: Contestações é aba de Cancelamentos; Motoboys junta logfin + macertos (juncoes)
  { id: 'estoque', nome: 'Estoque', icone: '📦',
    lancar: ['contagem', 'conferencias', 'reqpedir', 'reqseparar'], acompanhar: ['controle'] },   // 15/12: Posição = aba Valor do Controle (juncoes)
  { id: 'compras', nome: 'Compras', icone: '🛒', lancar: ['notaschegou'], acompanhar: ['mercadolivre'] },   // 15/12: Notas de compra = Chegou · Sem conta · Teto (juncoes)
  { id: 'producao', nome: 'Produção', icone: '🍳',
    lancar: ['plprod', 'separacao', 'ordens'], acompanhar: [] },   // 15/12: Fechar o turno saiu; Processos = aba do Planejar produção (juncoes)   // 07/12: Apontar = botão dentro de cada ordem   // 05/12: Históricos = aba de Ordens (juncoes)   // o ciclo, na ordem (dono, 27/10)
  // 24/11/2026: Manutenção virou módulo próprio (saiu da Produção): pedidos de manutenção, técnicos e temperaturas das câmaras.
  { id: 'manutencao', nome: 'Manutenção', icone: '🔧',
    lancar: ['manutencao'], acompanhar: ['prestadores', 'temperaturas'] },
  { id: 'listas', nome: 'Listas', icone: '🧺', lancar: ['listas'], acompanhar: [] },   // 15/12: Listas · Financeiro foi para o Financeiro
  { id: 'cardapiocusto', nome: 'Cardápio e custo', icone: '📋', lancar: ['fichas'], acompanhar: ['engcard'] },   // 15/12: Preço e cardápio = Engenharia · Preço alvo · Desempenho (juncoes)
  { id: 'atacado', nome: 'Atacado', icone: '🚚', lancar: ['orcamentos', 'pedidosgrupo', 'lojaempresas'], acompanhar: [] },
  { id: 'pessoas', nome: 'Pessoas', icone: '👥',
    lancar: ['phoje', 'pcalc', 'rh', 'penvio', 'pconf', 'padm', 'pferias', 'presc', 'cargos', 'pseguro'], acompanhar: ['pcartao', 'pao', 'escalaequipe', 'freelas', 'taxaponto'] },   // ordem do dono (06/11)
  // 22/11/2026 (Fábio): saiu o cartão 'Portal da operação' que abria o portal antigo. Nenhum atalho para o portal antigo.
  { id: 'sistema', nome: 'Sistema', icone: '⚙️',
    lancar: ['usuarios'], acompanhar: ['rotinas'] },   // 15/12 (dono 16:35): Conferência da base saiu do menu (só o dono usava); #conciliacao segue abrindo
];


