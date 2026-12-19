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
    placar: 'Placar', 'link:promos.html': 'Calendário de promoções', mapaped: 'Mapa de pedidos do iFood',   // 16/12: nomes do menu novo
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
    msemana: { rotulo: 'Motoboys na semana', icone: '📆' },
    // 16/12/2026 (menu novo oficial): as duas telas novas, só Neto e Fabio (CASCA_TELAS_PLANO)
    agoratela: { rotulo: 'Agora', icone: '🎯' }, lucroreal: { rotulo: 'Lucro real', icone: '💰' } },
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
    // 16/12/2026 (menu novo oficial; dono 15/12 16:35 "aprovado as 4"): o Lucro por unidade saiu da DRE e é aba do Lucro real. Quem não
    // abre o Lucro real (só Neto e Fabio) e via o Lucro por unidade continua vendo: o item Lucro real abre direto a aba dele. Teste p27.
    dre: { abas: [['dre', 'DRE'], ['despesas', 'Análise de despesas']] },
    lucroreal: { abas: [['lucroreal', 'Lucro real'], ['lucrouni', 'Lucro por unidade']] },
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
// 16/12/2026 (dono qua 14:59: "pode aplicar a previa para o painel atual, falei com o Fabio agora e está aprovado"; livro
// chat-frente-telas/respostas/menu-novo-oficial-aprovado-neto-e-fabio, SUPERA menu-novo-e-lucro-real-so-previa-ate-ok-fabio): o menu
// da prévia (casca/previa-menu-novo.js, 15/12) virou o menu oficial. 13 módulos soltos, um aberto por vez (acordeão no sistema.html);
// Agora e Lucro real são telas próprias, só Neto e Fabio (CASCA_TELAS_PLANO). Os ids antigos que os testes e o navegador guardam
// ficam: 'dinheiro' = Financeiro. Hoje na rede e Vendas agora juntam no Agora: somem do menu só de quem abre o Agora
// (CASCA_SO_SEM_AGORA); quem não abre o Agora segue com as duas. Nenhuma chave, acesso ou endereço mudou. Teste telas_padrao p16.
window.CASCA_TELAS_PLANO = ['agoratela', 'lucroreal'];          // só Neto e Fabio (pode_ver_plano); a página confere de novo
window.CASCA_SO_SEM_AGORA = ['hoje', 'vendasagora'];          // juntaram no Agora: no menu, só para quem não abre o Agora
window.CASCA_MINHAS_TELAS_ATE = 8;                             // login com até 8 telas abre em "Minhas telas", sem módulos
window.CASCA_MODULOS = [
  // Agora: como estamos. A Minha agenda fica fixa no topo (fora dos módulos); está aqui só para a ordem das provas antigas.
  { id: 'agora', nome: 'Agora', icone: '📍',
    lancar: [], acompanhar: ['agoratela', 'lucroreal', 'hoje', 'agenda', 'vendasagora', 'placar', 'evolucao', 'reuniao'] },
  // Financeiro: nome e ordem do Word do dono "Telas financeiro" (10/12 16:43)
  { id: 'dinheiro', nome: 'Financeiro TESTE', icone: '💰',
    // 16/12/2026 (dono 13:00: "o ciclo de quarta poderia ser uma tela própria abaixo do contas"): Ciclo da quarta logo depois de Contas
    lancar: ['caixa', 'concbanco', 'cartao', 'pagarmoto', 'contaspagar', 'cicloquarta'],   // 18/12 dono: Pagar motoboys em cima do Contas   // 15/12: Motoboys saiu (aba Semana do Pagar motoboys)   // Contas a receber = aba de Contas (juncoes); Taxas da maquininha = aba do Fechamento de caixas (11/12)
    acompanhar: ['projecao', 'dre', 'contabfech', 'listasfin'] },
  { id: 'producao', nome: 'Produção e listas', icone: '🍳', lancar: ['listas', 'plprod', 'separacao', 'ordens'], acompanhar: [] },
  { id: 'estoque', nome: 'Estoque e compras', icone: '📦',
    lancar: ['reqpedir', 'reqseparar', 'contagem', 'conferencias'], acompanhar: ['controle', 'notaschegou', 'mercadolivre'] },
  { id: 'vendas', nome: 'Vendas e clientes', icone: '🛵',
    lancar: [], acompanhar: ['promocoes', 'cancelamentos', 'site', 'frete', 'atendimento', 'avaldel', 'qualidel', 'pausadosdel'] },
  { id: 'entrega', nome: 'Entrega e motoboys', icone: '🏍️',
    lancar: [], acompanhar: ['delivery', 'atrasos', 'mapaped', 'sacola', 'chegada', 'escalaclima', 'garantido', 'motodocs', 'rankingsaida'] },
  { id: 'salao', nome: 'Cozinha e salão', icone: '🍽️',
    lancar: [], acompanhar: ['salao', 'reservas', 'pausados', 'avalsalao', 'cozinha', 'kds', 'tvcozinha', 'tvs'] },
  { id: 'manutencao', nome: 'Manutenção e documentos', icone: '🔧',
    lancar: ['manutencao'], acompanhar: ['prestadores', 'temperaturas', 'compliance'] },
  { id: 'cardapiocusto', nome: 'Cardápio e custo', icone: '📋', lancar: ['fichas'], acompanhar: ['engcard'] },
  { id: 'atacado', nome: 'Atacado', icone: '🚚', lancar: ['orcamentos', 'pedidosgrupo', 'lojaempresas'], acompanhar: [] },
  { id: 'ponto', nome: 'Ponto e escala', icone: '⏱️', lancar: [], acompanhar: ['pcartao', 'pao', 'taxaponto', 'escalaequipe', 'freelas'] },
  { id: 'pessoas', nome: 'Folha e RH', icone: '👥',
    lancar: ['phoje', 'pcalc', 'rh', 'penvio', 'pconf', 'padm', 'pferias', 'presc', 'cargos', 'pseguro'], acompanhar: [] },   // ordem do dono (06/11)
  { id: 'sistema', nome: 'Sistema', icone: '⚙️', lancar: ['usuarios'], acompanhar: ['rotinas', 'biblioteca', 'estudos'] },
];
