// ENCERRADA em 16/12/2026 (dono 14:59: "pode aplicar a previa para o painel atual ... está aprovado"): este arranjo virou o menu oficial
// em casca/modulos.js (lista escrita lá, módulo a módulo). previa-menu-novo.html só redireciona ao sistema.html; nada carrega este arquivo.
// PRÉVIA DO MENU NOVO (qui 10/12/2026; refeita ter 15/12/2026, chat "Prévia do menu novo"). Só vale em docs/previa-menu-novo.html.
// Dono, 15/12 11:52: "o novo menu proposto pelo GPT e o lucro real somente previas por enquanto, esse mudamos depois do ok final do
// Fabio / o lucro real entraria no novo menu como uma nova tela". O menu de verdade (casca/modulos.js) NÃO muda nem aponta para cá
// até esse OK (ficha padrao-telas R11; teste telas_padrao_casos p16).
// Este arquivo roda DEPOIS do modulos.js e troca só a arrumação: as chaves, os acessos e as telas são as mesmas.
// 5 grupos; dentro de cada grupo, os módulos aparecem como subtítulos (o mesmo desenho dos setores da casca).
// AS TELAS DE CADA MÓDULO VÊM DO MENU OFICIAL (of('entrega') = o módulo 'entrega' de modulos.js, na ordem de lá): tela nova ou ordem
// nova no oficial aparece aqui sozinha, sem mexer neste arquivo. Módulo novo no oficial cai em "Outros módulos" (nada some).
(function () {
  const cfg = window.CASCA_MODULOS_CFG = window.CASCA_MODULOS_CFG || {};
  // as duas telas novas da prévia. Lucro real fica no grupo Agora, logo depois da tela Agora: as duas respondem "como estamos";
  // o Financeiro é onde se trabalha (caixa, conciliação, contas) e guarda a DRE, que explica o número
  cfg.extras = Object.assign({}, cfg.extras, { agoratela: { rotulo: 'Agora', icone: '🎯' }, lucroreal: { rotulo: 'Lucro real', icone: '💰' } });
  cfg.rotulos = Object.assign({}, cfg.rotulos, { placar: 'Placar', 'link:promos.html': 'Calendário de promoções', mapaped: 'Mapa de pedidos do iFood' });
  // 15/12/2026 (dono 16:35, "aprovado as 4"): o Lucro por unidade junta no Lucro real (aba). SÓ NA PRÉVIA: no menu oficial ele segue como aba
  // da DRE até o Lucro real ir para o menu de verdade (depois do OK do Fabio). Teste telas_padrao p27.
  const jOf = cfg.juncoes || {};
  cfg.juncoes = Object.assign({}, jOf, {
    lucroreal: { abas: [['lucroreal', 'Lucro real'], ['lucrouni', 'Lucro por unidade']] },
    dre: { abas: ((jOf.dre || {}).abas || []).filter((a) => a[0] !== 'lucrouni') } });
  window.CASCA_PAGINAS = Object.assign({}, window.CASCA_PAGINAS, { agoratela: 'previa-agora.html', lucroreal: 'previa-lucro-real.html' });
  window.CASCA_TELAS_POR_LOJA = [...(window.CASCA_TELAS_POR_LOJA || []), 'agoratela', 'lucroreal'];
  window.CASCA_BUSCA = Object.assign({}, window.CASCA_BUSCA, {
    agoratela: ['agora', 'metas do mes', 'como estamos', 'resumo do mes'],
    lucroreal: ['lucro real', 'quanto sobrou', 'sobra', 'dinheiro que sobrou', 'cada 100 reais', 'alavancas'] });
  window.PREVIA_TELAS = ['agoratela', 'lucroreal'];          // só Neto e Fabio (pode_ver_plano)
  // fora do menu: Acertos da folha no Saipos (o robô resolve; Organizador 10/12 16:40) e Pedir reembolso (arquivada pelo dono em 09/12)
  // 15/12/2026 (dono 16:35, "aprovado as 4"): Hoje na rede e Vendas agora juntam no Agora (cartão "Hoje até agora"); só na prévia
  window.PREVIA_FORA_DO_MENU = ['pacertos', 'reembolsos', 'hoje', 'vendasagora', 'fechaturno', 'conciliacao', 'logfin', 'macertos'];   // as 4 últimas saíram do menu oficial (15/12)
  // quem tem até 8 telas abre direto em "Minhas telas", sem grupos
  window.PREVIA_MINHAS_TELAS_ATE = 8;
  // exemplo de login da equipe, só para mostrar como fica "Minhas telas" (botão "Ver como equipe" na faixa da prévia)
  window.PREVIA_EXEMPLO_EQUIPE = { nome: 'gerente de loja (exemplo)', telas: ['caixa', 'listas', 'contagem', 'conferencias', 'cartao', 'manutencao', 'compliance'] };

  const oficial = window.CASCA_MODULOS || [], usados = new Set(), postas = new Set();
  const of = (id) => { usados.add(id); const m = oficial.find((x) => x.id === id); return m ? [...(m.lancar || []), ...(m.acompanhar || [])] : []; };
  // a tela que é aba de outra (Fechar o turno em Ordens, Regras em vigor em Rotinas) não vira botão solto: abre pela aba dela
  const abaDeOutra = new Set(Object.entries(cfg.juncoes || {}).flatMap(([j, v]) => (v.abas || []).map((a) => a[0]).filter((k) => k !== j)));
  // cada tela entra uma vez só, no primeiro lugar em que aparece
  const S = (nome, icone, chaves) => ({ nome, icone,
    chaves: chaves.filter((k) => !postas.has(k) && !abaDeOutra.has(k) && !window.PREVIA_FORA_DO_MENU.includes(k) && postas.add(k)) });
  const G = (id, nome, icone, setores) => ({ id, nome, icone, lancar: [], acompanhar: setores.flatMap((s) => s.chaves),
    setores: setores.length < 2 ? undefined : setores.map((s) => ({ id: id + '-' + s.nome.toLowerCase(), nome: s.nome, icone: s.icone, chaves: s.chaves })) });

  // estas 4 moram em "Agora" no menu oficial e vão para outro grupo na proposta: reservadas antes de montar o Agora
  const DO_SISTEMA = ['biblioteca', 'estudos', 'regras'], DA_MANUTENCAO = ['compliance'];
  const agora = of('agora').filter((k) => !DO_SISTEMA.includes(k) && !DA_MANUTENCAO.includes(k) && k !== 'hoje' && k !== 'agenda');
  // 15/12/2026 16:10 (dono 15:43: "o submodulo dentro do modulo deixou a tela poluída ... manter apenas o submodulo como principal"):
  // sem grupos com subtítulos — 13 módulos soltos, um aberto por vez (acordeão em previa-menu-novo.html). Claude e GPT escolheram o
  // mesmo caminho (ponte-gpt 2-do-gpt/2026-12-15-menu-disposicao.md). Cortes pelo trabalho do dia e por quem usa:
  // Pessoas = Ponto e escala (lojas) + Folha e RH (Hellen); Entrega sem as telas da cozinha; Estoque e Compras juntos; Listas na Produção.
  const DA_COZINHA = ['cozinha', 'kds', 'tvcozinha', 'tvs'];
  const DO_CLIENTE = ['atendimento', 'avaldel', 'qualidel', 'pausadosdel'];
  const DO_PONTO = ['pcartao', 'pao', 'taxaponto', 'escalaequipe', 'freelas'];
  const M = (id, nome, icone, chaves) => G(id, nome, icone, [S(nome, icone, chaves)]);
  const grupos = [
    G('agora', 'Agora', '📍', [S('Agora', '🎯', ['agoratela', 'lucroreal', ...of('resultado'), ...agora])]),
    M('financeiro', 'Financeiro', '💰', of('dinheiro')),   // 16/12/2026: o Ciclo da quarta vem do oficial, logo depois de Contas
    M('producao', 'Produção e listas', '🍳', [...of('listas'), 'plprod', 'separacao', 'ordens', ...of('producao')]),
    M('estoque', 'Estoque e compras', '📦', ['reqpedir', 'reqseparar', 'contagem', 'conferencias', 'posicao', ...of('estoque'), ...of('compras')]),
    M('vendas', 'Vendas e clientes', '🛵', [...of('vendas'), ...DO_CLIENTE]),
    M('entrega', 'Entrega e motoboys', '🏍️', ['delivery', 'atrasos', 'mapaped', 'sacola', ...of('entrega').filter((k) => !DA_COZINHA.includes(k))]),
    M('salao', 'Cozinha e salão', '🍽️', ['salao', ...of('salao'), ...DA_COZINHA]),
    M('manutencao', 'Manutenção e documentos', '🔧', [...of('manutencao'), ...DA_MANUTENCAO]),
    M('cardapiocusto', 'Cardápio e custo', '📋', of('cardapiocusto')),
    M('atacado', 'Atacado', '🚚', of('atacado')),
    M('ponto', 'Ponto e escala', '⏱️', DO_PONTO.filter((k) => of('pessoas').includes(k))),
    M('pessoas', 'Folha e RH', '👥', of('pessoas')),
    M('sistema', 'Sistema', '⚙️', [...of('sistema'), ...DO_SISTEMA]),
  ];
  const novos = oficial.filter((m) => !usados.has(m.id) && !m.externo);
  if (novos.length) grupos.push(G('outros', 'Outros módulos', '📁', novos.map((m) => S(m.nome, m.icone, of(m.id)))));
  // a Minha agenda fica fixa no topo (fora dos grupos); entra no "Agora" só para não cair em "outras telas"
  grupos[0].acompanhar.push('agenda');
  window.CASCA_MODULOS = grupos;
})();
