// 17/12/2026 (dono 13:44, pelo Organizador: "o que eu queria no momento é que os recados aparecessem pros usuários no popup
// igual a proposta que vc fez pra TV... pra dono de todos... pra Rita os dela e dos subordinados... da Arissa os dela e os
// que ela vai ajudar a fiscalizar, para quem vê só as suas").
// O popup de recados da casca (docs/sistema.html), no visual dos blocos da TV (docs/tv-pendencias.html): um bloco por
// pessoa, atrasadas primeiro; cada tarefa com a linha do que fazer, o botão para onde se resolve e os passos dos cliques.
// QUEM VÊ O QUÊ vem do banco (vw_recados_popup / vw_pendencias_quadro); aqui só se agrupa, ordena e desenha.
// Lógica pura e sem dependência da casca: a TV do Fabio pode usar o mesmo RECADOS.agrupar / RECADOS.html depois.
// Teste: script/testes/recados_popup_casos.py. Ficha: contexto/fichas/recados-popup.md.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const dm = (d) => d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) : '';
  const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  // 18/12/2026 (dono 12:54, print da Hellen: "Enviar os pagamentos de hoje" e o boleto que vence 01/01 apareciam "atrasada"):
  // atrasada = o PRAZO já passou e a tarefa está aberta, nunca a cor de urgência nem a data de criação. Quem decide é o banco
  // (vw_recados_popup.atrasada = tarefa_vencida()); sem a coluna (TV), o prazo < hoje. Teste recados_popup_casos r14.
  const atrasada = (x) => !x.em_conferencia
    && (x.atrasada != null ? x.atrasada === true : !!(x.prazo && String(x.prazo).slice(0, 10) < hojeISO()));
  // ordem dentro do bloco: atrasada → vence hoje ou urgente (o pagamento do dia não fica atrás das travadas velhas, 18/12)
  // → em conferência → o resto; em cada faixa, a mais velha primeiro
  const peso = (x) => atrasada(x) ? 0 : !x.em_conferencia && ((x.prazo && String(x.prazo).slice(0, 10) <= hojeISO()) || x.urgencia === 'VERMELHO') ? 1
    : x.em_conferencia ? 2 : 3;
  const ATE_MOSTRAR_TUDO = 5;   // (TV, atalho:false) bloco com até 5 tarefas mostra todas; acima disso, o resto fica recolhido
  // 18/12/2026 (dono 01:20: "pode juntar agenda e recados numa lista só"): a Minha agenda é a lista; o pop-up é ATALHO dela —
  // só o que é de hoje ou atrasado, os 3 primeiros de cada bloco e "ver tudo" na agenda. Teste agenda_casos r22.
  const NO_POPUP = 3;
  const hojeISO = () => { const d = new Date(Date.now() - 3 * 3600e3); return d.toISOString().slice(0, 10); };
  const deHojeOuAtrasada = (x) => atrasada(x) || (x.prazo && String(x.prazo).slice(0, 10) <= hojeISO()) || !(x.dias > 0)
    || x.status === 'TRAVADA';
  const AGENDA = 'https://cidadaodomundo-erp.github.io/sistema.html#agenda';

  // passos "1. ...\n2. ..." → ['...', '...']
  function passos(t) {
    return String(t || '').split(/\n/).map((s) => s.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
  }

  // L: linhas do banco. eu: nome do bloco de quem está vendo (vai primeiro). Devolve [{p, L, nAtr}] já ordenado.
  function agrupar(L, eu) {
    const grupos = [];
    (L || []).forEach((x) => { let g = grupos.find((y) => y.p === x.pessoa); if (!g) { g = { p: x.pessoa, L: [] }; grupos.push(g); } g.L.push(x); });
    grupos.forEach((g) => {
      g.L.sort((a, b) => peso(a) - peso(b) || (b.dias || 0) - (a.dias || 0) || String(a.chave).localeCompare(String(b.chave)));
      g.nAtr = g.L.filter(atrasada).length;
      g.meu = g.L.some((x) => x.meu === true) || (!!eu && g.p === eu);
    });
    // o meu bloco primeiro; depois quem tem mais atrasada; depois quem tem mais tarefa
    grupos.sort((a, b) => (b.meu - a.meu) || b.nAtr - a.nAtr || b.L.length - a.L.length || a.p.localeCompare(b.p));
    return grupos;
  }

  function item(x, o) {
    const meta = [atrasada(x) ? '<span class="rec-atr">atrasada</span>' : x.em_conferencia ? '<span class="cob-conf">em conferência</span>' : '',
      x.prazo ? 'prazo ' + dm(x.prazo) : '', x.valor != null ? esc(brl(x.valor)) : '',
      x.dias > 0 ? `há ${x.dias} dia${x.dias > 1 ? 's' : ''}` : 'desde hoje',
      x.status === 'TRAVADA' ? 'travada' : ''].filter(Boolean).join(' · ');
    const pode = x.pode_resolver !== false;
    const ps = passos(x.passos);
    const ondeTx = x.caminho ? `<div class="rec-onde">onde: ${esc(x.caminho)}</div>` : '';
    const passosTx = ps.length ? `<details class="rec-passos"${o.passosAbertos && pode ? ' open' : ''}><summary>passo a passo</summary><ol>${ps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></details>` : '';
    return `<div class="rec-it${atrasada(x) ? ' atr' : ''}"><div class="rec-tx"><div class="rec-ti">${esc(x.tarefa)}</div>`
      + `<div class="rec-me">${meta}${!pode ? ' · <span class="rec-de">quem resolve: ' + esc(x.pessoa) + '</span>' : ''}</div>${ondeTx}${passosTx}</div>`
      // 17/12 (Organizador 13:50): link_tela (do banco, wa_link_item) abre a tela já no item; sem ele, o card da agenda
      + (pode && (x.link_tela || x.link) ? `<button class="btn btn-destaque" type="button" data-link="${esc(x.link_tela || x.link)}">Resolver</button>` : '') + '</div>';
  }

  // o HTML da grade de blocos (o mesmo desenho dos blocos da TV)
  function html(grupos, o) {
    o = o || {};
    if (o.atalho !== false) {   // pop-up = atalho da agenda (a TV passa atalho:false e vê tudo)
      const todos = grupos.map((g) => Object.assign({}, g, { H: g.L.filter(deHojeOuAtrasada) }));
      const gs = todos.filter((g) => g.H.length);
      // 18/12/2026 (dono 12:54: "o ver tudo na minha agenda abaixo, pode abrir a lista inteira nessa tela mesmo"): o "ver tudo"
      // abre ali mesmo, no bloco, o resto da lista da pessoa (o mesmo card), e "mostrar menos" recolhe. Teste recados_popup_casos r15.
      const bloco = (g) => {
        const tit = `${esc(g.p)}${g.meu && o.marcarMeu ? ' <span class="rec-voce">você</span>' : ''}`;
        const vis = g.H.slice(0, NO_POPUP);
        const resto = g.L.filter((x) => !vis.includes(x));
        return `<section class="rec-bloco ${g.nAtr ? 'tem' : 'ok'}"><h3>${tit}${g.nAtr ? `<span class="n">${g.nAtr} atrasada${g.nAtr === 1 ? '' : 's'}</span>` : ''}<span class="t">${g.H.length} hoje/atrasado · ${g.L.length} na agenda</span></h3>`
          + vis.map((x) => item(x, o)).join('')
          + (resto.length ? `<details class="rec-tudo"><summary><span class="ab">ver tudo (${g.L.length})</span><span class="fe">mostrar menos</span></summary>`
            + resto.map((x) => item(x, o)).join('')
            + `<div class="rec-vertudo"><button class="btn" type="button" data-recolher onclick="const d=this.closest('details');d.open=false;d.closest('section').scrollIntoView({block:'nearest'})">mostrar menos</button></div></details>` : '')
          + '</section>';
      };
      if (!gs.length) return '<div class="rec-grade"><p>Nada para hoje nem atrasado.</p>' + todos.filter((g) => g.L.length).map(bloco).join('') + '</div>';
      return '<div class="rec-grade">' + gs.map(bloco).join('') + '</div>';
    }
    return '<div class="rec-grade">' + grupos.map((g) => {
      const muitos = g.L.length > ATE_MOSTRAR_TUDO;
      const vis = muitos ? g.L.filter((x) => atrasada(x) || x.em_conferencia) : g.L;
      const resto = muitos ? g.L.filter((x) => !(atrasada(x) || x.em_conferencia)) : [];
      const tit = `${esc(g.p)}${g.meu && o.marcarMeu ? ' <span class="rec-voce">você</span>' : ''}`;
      return `<section class="rec-bloco ${g.nAtr ? 'tem' : 'ok'}"><h3>${tit}${g.nAtr ? `<span class="n">${g.nAtr} atrasada${g.nAtr === 1 ? '' : 's'}</span>` : ''}<span class="t">${g.L.length} no total</span></h3>`
        + vis.map((x) => item(x, o)).join('')
        + (resto.length ? `<details class="rec-mais"><summary>mais ${resto.length} que ainda não venceram</summary>${resto.map((x) => item(x, o)).join('')}</details>` : '')
        + '</section>';
    }).join('') + '</div>';
  }

  // ABRE SOZINHO? Uma vez por sessão do navegador, ou quando entrou tarefa nova MINHA (que eu resolvo) desde a última vez
  // que o popup abriu. Sem tarefa, nunca. Tarefa nova de outra pessoa (o dono vê a equipe toda) só acende o botão.
  // guarda: {sessao: Storage, local: Storage} (injetável no teste). Devolve {abrir, novas}.
  function deveAbrir(L, email, guarda) {
    guarda = guarda || {};
    const ss = guarda.sessao || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    const ls = guarda.local || (typeof localStorage !== 'undefined' ? localStorage : null);
    const k = String(email || '').toLowerCase();
    if (!L || !L.length) return { abrir: false, novas: 0 };
    let jaNaSessao = false, vistos = [];
    try { jaNaSessao = !!(ss && ss.getItem('cdm_recados_sessao_' + k)); } catch (e) {}
    try { vistos = JSON.parse((ls && ls.getItem('cdm_recados_vistos_' + k)) || '[]'); } catch (e) { vistos = []; }
    const V = new Set(vistos);
    const novas = L.filter((x) => !V.has(x.chave)).length;
    const novasMinhas = L.filter((x) => !V.has(x.chave) && x.meu === true && x.pode_resolver !== false).length;
    // 18/12 (lista única): abre sozinho só quando há item de hoje ou atrasado (para o dono, de qualquer bloco)
    const temHoje = L.some((x) => deHojeOuAtrasada(x) && (x.meu === true || x.pode_resolver !== false));
    return { abrir: temHoje && (!jaNaSessao || novasMinhas > 0), novas };
  }
  function marcarVisto(L, email, guarda) {
    guarda = guarda || {};
    const ss = guarda.sessao || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    const ls = guarda.local || (typeof localStorage !== 'undefined' ? localStorage : null);
    const k = String(email || '').toLowerCase();
    try { if (ss) ss.setItem('cdm_recados_sessao_' + k, '1'); } catch (e) {}
    try { if (ls) ls.setItem('cdm_recados_vistos_' + k, JSON.stringify((L || []).map((x) => x.chave))); } catch (e) {}
  }

  window.RECADOS = { agrupar, html, deveAbrir, marcarVisto, passos, atrasada, deHojeOuAtrasada, NO_POPUP };
})();
