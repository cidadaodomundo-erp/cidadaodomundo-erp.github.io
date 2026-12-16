// O MENU DO PAINEL MORA AQUI desde 05/11/2026 (o painel antigo, docs/dashboard.html, virou só um redirecionamento).
// Tela nova: uma linha aqui, a página dela em docs/casca/paginas.js e o módulo em docs/casca/modulos.js.
// Conferir: python script/gerar_menu_casca.py (diz se alguma tela do menu ficou sem página).
// Tirar, renomear ou mover tela do menu é item a item, com o sim do dono (13/09/2026).
// Tela incorporada explicitamente pelo Fabio: marcar o item com "origem": "fabio" (nunca inferir autor automaticamente).
// QUARENTENA (sáb 05/12/2026, dono 03:31: "as telas de desligar que são nossas pode fazer"): saíram daqui as telas nossas
// com destino "desligar" no contexto/fichas/CHECKLIST-TELAS.md. O código delas continua na página (nada apagado); só o
// endereço deixa de abrir. Para voltar, devolver a linha ao grupo:
//   gComecar:  {"chave":"estasemana","rotulo":"Esta semana","icone":"🏠"}  {"chave":"fechamento","rotulo":"Fechamento do mês","icone":"📖"}
//              (as duas já abriam a Hoje e a aba "O mês em uma página" do Placar, que seguem iguais)
//   gIfood:    {"chave":"clientes","rotulo":"Clientes do iFood","icone":"👥"}
//   gSistema:  {"chave":"relatorios","rotulo":"Resumos semanais","icone":"🗞️"}  {"chave":"telas","rotulo":"Telas do painel","icone":"🗺️"}
//   07/12/2026 (dono 16:20, "pode juntar sim"): gProducao {"chave":"producao","rotulo":"Apontar produção","icone":"🍳"} — virou o
//              botão Apontar de cada ordem, na tela Ordens; #producao abre Ordens (sistema.html e estoque/index.html)
//   modulos.js extras: saiposcod (Código que falhou no Saipos) — o aviso pelo WhatsApp (script/vigia_diversos.py) faz o papel dela.
window.CASCA_MENU = [
 {
  "id": "gComecar",
  "nome": "Começar por aqui",
  "itens": [
   {
    "chave": "placar",
    "rotulo": "O Placar",
    "icone": "🧮"
   },
   {
    "chave": "indicadores",
    "rotulo": "Indicadores e metas",
    "icone": "🎯"
   },
   {
    "chave": "semana",
    "rotulo": "A semana",
    "icone": "📅"
   },
   {
    "chave": "reuniao",
    "rotulo": "Reunião semanal",
    "icone": "🗓️",
    "origem": "fabio"
   }
  ]
 },
 {
  "id": "gResultado",
  "nome": "Resultado",
  "itens": [
   {
    "chave": "evolucao",
    "rotulo": "Evolução de vendas",
    "icone": "📈"
   },
   {
    "chave": "dre",
    "rotulo": "DRE",
    "icone": "📑"
   },
   {
    "chave": "fluxo",
    "rotulo": "Fluxo de caixa realizado",
    "icone": "💵"
   },
   {
    "chave": "despesas",
    "rotulo": "Análise de despesas",
    "icone": "🧾"
   },
   {
    "chave": "rateio",
    "rotulo": "Preço alvo por produto",
    "icone": "🎯"
   },
   {
    "chave": "lucrouni",
    "rotulo": "Lucro por unidade",
    "icone": "🏦"
   },
   {
    "chave": "engcard",
    "rotulo": "Engenharia de cardápio",
    "icone": "🍔"
   },
   {
    "chave": "fichas",
    "rotulo": "Fichas técnicas",
    "icone": "📋"
   }
  ]
 },
 {
  "id": "gIfood",
  "nome": "Canal · iFood",
  "itens": [
   {
    "chave": "vendasagora",
    "rotulo": "Vendas agora",
    "icone": "⏱️"
   },
   {
    "chave": "resumo",
    "rotulo": "Resumo do canal",
    "icone": "📈"
   },
   {
    "chave": "promocoes",
    "rotulo": "Promoções",
    "icone": "🏷️"
   },
   {
    "chave": "cancelamentos",
    "rotulo": "Cancelamentos",
    "icone": "🚫"
   },
   {
    "chave": "contestacoes",
    "rotulo": "Contestações",
    "icone": "⚖️"
   },
   {
    "chave": "atendimento",
    "rotulo": "Atendimento ao cliente",
    "icone": "💬"
   },
   {
    "chave": "negociacoes",
    "rotulo": "Negociações",
    "icone": "🤝"
   },
   {
    "chave": "avaliacoes",
    "rotulo": "Avaliações",
    "icone": "⭐"
   },
   {
    "chave": "qualidade",
    "rotulo": "Qualidade & Super",
    "icone": "🏅"
   },
   {
    "chave": "cardapio",
    "rotulo": "Cardápio",
    "icone": "🍔"
   }
  ]
 },
 {
  "id": "gSite",
  "nome": "Canal · Site próprio",
  "itens": [
   {
    "chave": "site",
    "rotulo": "Site próprio",
    "icone": "🌐"
   }
  ]
 },
 {
  "id": "gEntrega",
  "nome": "Entrega",
  "itens": [
   {
    "chave": "delivery",
    "rotulo": "Delivery do dia",
    "icone": "🛵",
    "origem": "fabio"
   },
   {
    "chave": "chegada",
    "rotulo": "Chegada dos motoboys",
    "icone": "⏱️",
    "origem": "fabio"
   },
   {
    "chave": "pagarmoto",
    "rotulo": "Pagar motoboys",
    "icone": "💵",
    "origem": "fabio"
   },
   {
    "chave": "garantido",
    "rotulo": "Garantido e escala dos motoboys",
    "icone": "💰",
    "origem": "fabio"
   },
   {
    "chave": "motodocs",
    "rotulo": "Documentos dos motoboys",
    "icone": "🪪",
    "origem": "fabio"
   },
   {
    "chave": "escalaclima",
    "rotulo": "Escala e Clima",
    "icone": "🌧",
    "origem": "fabio"
   },
   {
    "chave": "pausadosdel",
    "rotulo": "Itens pausados · iFood x Site",
    "icone": "⏸️",
    "origem": "fabio"
   },
   {
    "chave": "avaldel",
    "rotulo": "Avaliações do dia · iFood e Site",
    "icone": "⭐",
    "origem": "fabio"
   },
   {
    "chave": "qualidel",
    "rotulo": "Qualidade e avaliações · iFood",
    "icone": "📊",
    "origem": "fabio"
   },
   {
    "chave": "mapaped",
    "rotulo": "Mapa de Pedidos · direto do iFood",
    "icone": "🗺️",
    "origem": "fabio"
   },
   {
    "chave": "rankingsaida",
    "rotulo": "Ranking de saída dos motoboys",
    "icone": "🏁",
    "origem": "fabio"
   },
   {
    "chave": "reservas",
    "rotulo": "Reservas (GetIn)",
    "icone": "📖",
    "origem": "fabio"
   },
   {
    "chave": "pausados",
    "rotulo": "Itens pausados · Salão (Goomer)",
    "icone": "⏸️",
    "origem": "fabio"
   },
   {
    "chave": "avalsalao",
    "rotulo": "Avaliações do dia · Google",
    "icone": "⭐",
    "origem": "fabio"
   },
   {
    "chave": "cozinha",
    "rotulo": "Cozinha",
    "icone": "👨‍🍳",
    "origem": "fabio"
   },
   {
    "chave": "tvs",
    "rotulo": "TVs",
    "icone": "📺",
    "origem": "fabio"
   },
   {
    "chave": "tvcozinha",
    "rotulo": "TV da Cozinha · lojas",
    "icone": "📺",
    "origem": "fabio"
   },
   {
    "chave": "sacola",
    "rotulo": "Conferência da Sacola · KDS do despacho AV",
    "icone": "🛍️",
    "origem": "fabio"
   },
   {
    "chave": "kds",
    "rotulo": "KDS das cozinhas",
    "icone": "🧾",
    "origem": "fabio"
   },
   {
    "chave": "salao",
    "rotulo": "Central do Salão",
    "icone": "🍽️",
    "origem": "fabio"
   },
   {
    "chave": "atrasos",
    "rotulo": "Atrasos e turnos",
    "icone": "⏱️"
   },
   {
    "chave": "frete",
    "rotulo": "Frete por distância",
    "icone": "📍"
   },
   {
    "chave": "logfin",
    "rotulo": "Financeiro da logística",
    "icone": "🛵"
   },
   {
    "chave": "macertos",
    "rotulo": "Acertos dos motoboys",
    "icone": "🧾"
   }
  ]
 },
 {
  "id": "gFinanceiro",
  "nome": "Financeiro",
  "itens": [
   {
    "chave": "concbanco",
    "rotulo": "Conciliação bancária",
    "icone": "🏦"
   },
   {
    "chave": "caixa",
    "rotulo": "Fechamento de Caixas",
    "icone": "🗃️"
   },
   {
    "chave": "contaspagar",
    "rotulo": "Contas a pagar e receber",
    "icone": "📑"
   },
   {
    "chave": "cicloquarta",
    "rotulo": "Ciclo da quarta",
    "icone": "🔄"
   },
   {
    "chave": "contasreceber",
    "rotulo": "Contas a receber",
    "icone": "📥"
   },
   {
    "chave": "projecao",
    "rotulo": "Fluxo de caixa",
    "icone": "🔮"
   },
   {
    "chave": "rede",
    "rotulo": "Taxas da maquininha",
    "icone": "🏧"
   },
   {
    "chave": "pacertos",
    "rotulo": "Acertos da folha no Saipos",
    "icone": "🔁"
   },
   {
    "chave": "contabfech",
    "rotulo": "Fechamento da contabilidade",
    "icone": "📚"
   }
  ]
 },
 {
  "id": "gRh",
  "nome": "Pessoas",
  "itens": [
   {
    "chave": "phoje",
    "rotulo": "O que fazer hoje",
    "icone": "📌"
   },
   {
    "chave": "pcartao",
    "rotulo": "Consulta de ponto",
    "icone": "🕒",
    "origem": "fabio"
   },
   {
    "chave": "pao",
    "rotulo": "Ponto ao Vivo",
    "icone": "🟢",
    "origem": "fabio"
   },
   {
    "chave": "prh",
    "rotulo": "Gestão do RH",
    "icone": "🚨",
    "origem": "fabio"
   },
   {
    "chave": "peventos",
    "rotulo": "Eventos e ausências",
    "icone": "🗒️",
    "origem": "fabio"
   },
   {
    "chave": "pcalc",
    "rotulo": "Cálculos da folha",
    "icone": "🧮"
   },
   {
    "chave": "rh",
    "rotulo": "Descontos em folha",
    "icone": "💳"
   },
   {
    "chave": "penvio",
    "rotulo": "Envio à contabilidade",
    "icone": "📤"
   },
   {
    "chave": "pconf",
    "rotulo": "Conferência da folha",
    "icone": "✅"
   },
   {
    "chave": "padm",
    "rotulo": "Admissões",
    "icone": "🆕"
   },
   {
    "chave": "pferias",
    "rotulo": "Férias",
    "icone": "🏖️"
   },
   {
    "chave": "presc",
    "rotulo": "Rescisões",
    "icone": "📄"
   },
   {
    "chave": "cargos",
    "rotulo": "Cargos, salários e custo",
    "icone": "🪪"
   },
   {
    "chave": "pseguro",
    "rotulo": "Seguro de vida",
    "icone": "🛡️"
   },
   {
    "chave": "freelas",
    "rotulo": "Taxas e Freelas",
    "icone": "🤝",
    "origem": "fabio"
   },
   {
    "chave": "escalaequipe",
    "rotulo": "Escala da equipe",
    "icone": "🗓",
    "origem": "fabio"
   },
   {
    "chave": "taxaponto",
    "rotulo": "Ponto dos taxas (QR)",
    "icone": "🔳",
    "origem": "fabio"
   }
  ]
 },
 {
  "id": "gAtacado",
  "nome": "Atacado",
  "itens": [
   {
    "chave": "orcamentos",
    "rotulo": "Orçamentos",
    "icone": "🧾"
   },
   {
    "chave": "pedidosgrupo",
    "rotulo": "Pedidos do grupo estoque",
    "icone": "📦"
   },
   {
    "chave": "lojaempresas",
    "rotulo": "Lojinha por empresa",
    "icone": "🏪"
   }
  ]
 },
 {
  "id": "gProducao",
  "nome": "Produção e estoque",
  "itens": [
   {
    "chave": "contagem",
    "rotulo": "Contagem de estoque",
    "icone": "📋"
   },
   {
    "chave": "processos",
    "rotulo": "Processos da produção",
    "icone": "🧭"
   },
   {
    "chave": "plprod",
    "rotulo": "Planejar produção",
    "icone": "🗓️"
   },
   {
    "chave": "separacao",
    "rotulo": "Separação",
    "icone": "🧺"
   },
   {
    "chave": "ordens",
    "rotulo": "Ordens e apontar",
    "icone": "⏱️"
   },
   {
    "chave": "fechaturno",
    "rotulo": "Fechar o turno",
    "icone": "🔒"
   },
   {
    "chave": "prodhist",
    "rotulo": "Históricos da produção",
    "icone": "📚"
   },
   {
    "chave": "conferencias",
    "rotulo": "Conferências",
    "icone": "☑️"
   },
   {
    "chave": "reqpedir",
    "rotulo": "Pedir material",
    "icone": "🧻"
   },
   {
    "chave": "reqseparar",
    "rotulo": "Separar requisições",
    "icone": "📤"
   },
   {
    "chave": "controle",
    "rotulo": "Controle de estoque",
    "icone": "📒"
   },
   {
    "chave": "posicao",
    "rotulo": "Posição de estoque",
    "icone": "💰"
   },
   {
    "chave": "comprateto",
    "rotulo": "Teto de compra",
    "icone": "🛒"
   },
   {
    "chave": "manutencao",
    "rotulo": "Manutenção",
    "icone": "🔧",
    "origem": "fabio"
   },
   {
    "chave": "temperaturas",
    "rotulo": "Temperaturas das câmaras",
    "icone": "🌡️",
    "origem": "fabio"
   },
   {
    "chave": "prestadores",
    "rotulo": "Quem conserta",
    "icone": "🧰",
    "origem": "fabio"
   },
   {
    "chave": "mercadolivre",
    "rotulo": "Mercado Livre",
    "icone": "🛍️",
    "origem": "fabio"
   },
   {
    "chave": "encomendas",
    "rotulo": "Encomendas",
    "icone": "🎂",
    "origem": "fabio"
   },
   {
    "chave": "listas",
    "rotulo": "Listas · Pedidos",
    "icone": "📦"
   },
   {
    "chave": "listasfin",
    "rotulo": "Listas · Financeiro",
    "icone": "🧾"
   }
  ]
 },
 {
  "id": "gSistema",
  "nome": "Sistema",
  "itens": [
   {
    "chave": "conciliacao",
    "rotulo": "Conferência da base",
    "icone": "✅"
   },
   {
    "chave": "agenda",
    "rotulo": "Minha agenda",
    "icone": "🗓️"
   },
   {
    "chave": "rotinas",
    "rotulo": "Rotinas",
    "icone": "🤖"
   },
   {
    "chave": "link:promos.html",
    "rotulo": "Calendário de promos",
    "icone": "📅",
    "link": "promos.html"
   }
  ]
 }
];

