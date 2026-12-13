// PRÉVIA DO MENU NOVO (qui 10/12/2026, chat "Telas do painel (36)"). Só vale em docs/previa-menu-novo.html.
// Pedido do dono (16:43): "tem como simular a tela com esse novo modelo de menu? pra eu avaliar melhor e compartilhar com o Fabio".
// Proposta: contexto/propostas-telas/2026-12-10-novo-menu-e-agora.md. O menu de verdade (casca/modulos.js) NÃO muda até o
// dono e o Fabio aprovarem. Este arquivo roda DEPOIS do modulos.js e troca só a arrumação: as chaves, os acessos e as telas
// são as mesmas (cada item abre a tela de verdade).
// 5 grupos; dentro de cada grupo, os módulos aparecem como subtítulos (o mesmo desenho dos setores da casca).
(function () {
  const cfg = window.CASCA_MODULOS_CFG = window.CASCA_MODULOS_CFG || {};
  cfg.extras = Object.assign({}, cfg.extras, { agoratela: { rotulo: 'Agora', icone: '🎯' } });
  cfg.rotulos = Object.assign({}, cfg.rotulos, { caixa: 'Fechamento de caixas', placar: 'Placar', evolucao: 'Evolução de vendas' });
  // a tela nova da prévia
  window.CASCA_PAGINAS = Object.assign({}, window.CASCA_PAGINAS, { agoratela: 'previa-agora.html' });
  window.PREVIA_FORA_DO_MENU = ['pacertos', 'reembolsos'];   // reembolsos: arquivada pelo dono em 09/12 (modulos.js)   // Acertos da folha no Saipos sai do menu (o robô resolve; Organizador 10/12 16:40)
  // quem tem até 8 telas abre direto em "Minhas telas", sem grupos
  window.PREVIA_MINHAS_TELAS_ATE = 8;
  // exemplo de login da equipe, só para mostrar como fica "Minhas telas" (botão "Ver como equipe" na faixa da prévia)
  window.PREVIA_EXEMPLO_EQUIPE = { nome: 'gerente de loja (exemplo)', telas: ['caixa', 'listas', 'contagem', 'conferencias', 'cartao', 'manutencao', 'compliance'] };
  const G = (id, nome, icone, setores) => ({ id, nome, icone, lancar: [],
    acompanhar: setores.flatMap((s) => s[2]), setores: setores.length < 2 ? undefined : setores.map((s) => ({ id: id + '-' + s[0].toLowerCase(), nome: s[0], icone: s[1], chaves: s[2] })) });
  window.CASCA_MODULOS = [
    G('agora', 'Agora', '📍', [
      ['Agora', '🎯', ['agoratela', 'hoje', 'placar', 'evolucao', 'vendasagora', 'reuniao']],
    ]),
    G('financeiro', 'Financeiro', '💰', [
      ['Financeiro', '💰', ['caixa', 'concbanco', 'contaspagar', 'cartao', 'projecao', 'dre', 'rede', 'contabfech', 'pagarmoto', 'motoboys', 'listasfin']],
    ]),
    G('operacao', 'Operação', '🛵', [
      ['Vendas e canais', '🛵', ['promocoes', 'link:promos.html', 'cancelamentos', 'cardapio', 'site', 'frete']],
      ['Entrega', '🏍️', ['delivery', 'atrasos', 'chegada', 'escalaclima', 'garantido', 'motodocs', 'pausadosdel', 'avaldel', 'qualidel', 'mapaped', 'rankingsaida', 'atendimento', 'cozinha', 'tvs', 'tvcozinha', 'sacola', 'kds']],
      ['Salão', '🍽️', ['reservas', 'pausados', 'avalsalao', 'salao']],
      ['Manutenção', '🔧', ['manutencao', 'prestadores', 'temperaturas', 'compliance']],
    ]),
    G('producao', 'Produção e estoque', '🍳', [
      ['Produção', '🍳', ['processos', 'plprod', 'separacao', 'ordens']],
      ['Estoque', '📦', ['contagem', 'conferencias', 'reqpedir', 'reqseparar', 'controle', 'posicao']],
      ['Compras', '🛒', ['notaschegou', 'notasfaltam', 'comprateto', 'mercadolivre']],
      ['Listas', '🧺', ['listas']],
      ['Cardápio e custo', '📋', ['fichas', 'engcard', 'rateio']],
      ['Atacado', '🚚', ['orcamentos', 'pedidosgrupo', 'lojaempresas']],
    ]),
    G('pessoas', 'Pessoas e sistema', '👥', [
      ['Pessoas', '👥', ['phoje', 'pcalc', 'rh', 'penvio', 'pconf', 'padm', 'pferias', 'presc', 'cargos', 'pseguro', 'pcartao', 'pao', 'escalaequipe', 'freelas', 'taxaponto']],
      ['Sistema', '⚙️', ['usuarios', 'rotinas', 'conciliacao', 'biblioteca', 'estudos']],
    ]),
  ];
  // a Minha agenda fica fixa no topo (fora dos grupos); entra no "Agora" só para não cair em "outras telas"
  window.CASCA_MODULOS[0].acompanhar.push('agenda');
})();
