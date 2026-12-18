// GRADE DE CONTAS A PAGAR E A RECEBER — a tela oficial (dono sex 18/12/2026, pelo Organizador 15:14: "sim, eu já havia autorizado a
// troca do contas a pagar e a receber pelas grades, saída do gráfico de pizza... pode aplicar essa"). É a prévia aprovada
// (docs/previa-contas-pagar.html; pedidos de 18/12 01:39, 01:41 e 01:42) trazida para a tela, com o login do painel:
// filtros de dia, fornecedor, conta, loja e grupo › subgrupo do plano de contas; previsões destacadas; "Por dia" em linha única
// (dono 15:12). A Baixa e o código para pagar são os mesmos da lista antiga (cgBaixa / cgCodigo, em gestao.js). Teste c59.
(function () {
const ler = async (c, corpo) => {
  if (corpo === undefined) return consultarTudo(c);
  if (typeof rmbGarantirTokenValido === 'function') await rmbGarantirTokenValido();
  const ir = () => fetch(SUPABASE_URL + '/rest/v1/' + c, { method: 'POST', headers: rmbHeaders(), body: JSON.stringify(corpo) });
  let r = await ir();
  if (r.status === 401 && await rmbRenovarSeExpirado(r)) r = await ir();
  if (!r.ok) throw new Error(c.split('?')[0] + ' (' + r.status + ')');
  return r.json();
};
const opc = (c, corpo) => ler(c, corpo).catch(() => null);
const baixaDe = (t) => (typeof window.cgBaixa === 'function' ? window.cgBaixa(t) : '') || '';
const codigoDe = (t) => (typeof window.cgCodigo === 'function' ? window.cgCodigo(t) : '') || '';
let app = null;
(function () {
  if (document.getElementById('cgEstilo')) return;
  const st = document.createElement('style'); st.id = 'cgEstilo';
  st.textContent = `
  .cg {  box-sizing:border-box; }
  .cg .cp-sub  { color:var(--tx-3); font-size:12.5px; margin:3px 0 10px; }
  .cg .cp-abas  { display:flex; gap:6px; margin:4px 0 12px; }
  .cg .cp-abas button  { background:var(--surface-2); color:var(--tx-2); border:1px solid var(--line); border-radius:20px; padding:6px 16px; font:inherit; font-weight:700; cursor:pointer; }
  .cg .cp-abas button.on  { background:var(--brand); border-color:var(--brand); color:var(--tx-1); }
  /* os 3 números do topo: cada um é um filtro */
  .cg .cp-num  { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-bottom:12px; }
  .cg .cp-num button  { text-align:left; background:var(--surface); border:1px solid var(--line); border-radius:10px; padding:10px 12px; color:var(--tx-1); cursor:pointer; font:inherit; }
  .cg .cp-num button.on  { border-color:var(--amber-2); box-shadow:0 0 0 1px var(--amber-2) inset; }
  .cg .cp-num .l  { font-size:11.5px; color:var(--tx-3); text-transform:uppercase; letter-spacing:.04em; }
  .cg .cp-num .v  { font-size:21px; font-weight:800; margin-top:2px; }
  .cg .cp-num .q  { font-size:12px; color:var(--tx-3); }
  .cg .cp-num button.neg .v  { color:var(--farol-fora); }
  /* a barra única de filtros */
  .cg .cp-fil  { display:flex; flex-wrap:wrap; gap:8px; align-items:flex-end; background:var(--surface); border:1px solid var(--line); border-radius:10px; padding:10px; margin-bottom:10px; }
  .cg .cp-fil label  { display:flex; flex-direction:column; gap:3px; font-size:11px; color:var(--tx-3); }
  .cg .cp-fil select, .cg .cp-fil input  { background:var(--surface-2); color:var(--tx-1); border:1px solid var(--line); border-radius:7px; padding:6px 8px; font:inherit; font-size:13px; min-width:0; }
  .cg .cp-fil input[type=date]  { width:132px; color-scheme:dark; }
  .cg .cp-per  { display:flex; gap:4px; flex-wrap:wrap; }
  .cg .cp-chip  { background:var(--surface-2); color:var(--tx-2); border:1px solid var(--line); border-radius:7px; padding:6px 10px; font:inherit; font-size:13px; font-weight:600; cursor:pointer; }
  .cg .cp-chip.on  { border-color:var(--amber-2); color:var(--tx-1); }
  .cg .cp-mais  { display:none; }
  .cg .cp-limpar  { background:none; border:none; color:var(--info); font:inherit; font-size:12.5px; cursor:pointer; padding:6px 4px; }
  .cg .cp-ver  { display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin:4px 0 8px; font-size:12.5px; color:var(--tx-3); }
  .cg .cp-tot  { margin-left:auto; color:var(--tx-2); font-size:13px; }
  .cg .cp-tot b  { color:var(--tx-1); }
  /* a grade */
  .cg .cp-grade  { width:100%; border-collapse:collapse; font-size:13px; }
  .cg .cp-grade th  { position:sticky; top:0; background:var(--surface-2); color:var(--tx-3); font-size:11px; text-transform:uppercase; letter-spacing:.03em; text-align:left; padding:7px 8px; border-bottom:1px solid var(--line); cursor:pointer; white-space:nowrap; user-select:none; }
  .cg .cp-grade th.num, .cg .cp-grade td.num  { text-align:right; }
  .cg .cp-grade td  { padding:6px 8px; border-bottom:1px solid var(--line); vertical-align:top; }
  .cg .cp-grade tbody tr:nth-child(even) td  { background:var(--zebra); }
  .cg .cp-grade td.val  { font-weight:700; white-space:nowrap; }
  .cg .cp-grade .tit  { font-weight:600; }
  .cg .cp-grade .min  { color:var(--tx-3); font-size:11.5px; }
  .cg .cp-grade tr.sub td  { background:var(--surface-2) !important; font-weight:700; cursor:pointer; }
  .cg .cp-grade tr.sub td .seta  { display:inline-block; width:14px; color:var(--tx-3); }
  /* PREVISÃO: o número que o sistema calculou — itálico, borda tracejada, e de onde veio */
  .cg .cp-grade tr.prev td  { font-style:italic; color:var(--tx-2); }
  .cg .cp-grade tr.prev td.c-forn  { border-left:2px dashed var(--info); }
  .cg .regra  { display:block; color:var(--tx-3); font-size:11.5px; font-style:italic; margin-top:2px; }
  .cg .etq  { display:inline-block; font-size:11px; font-weight:700; font-style:normal; padding:1px 7px; border-radius:20px; border:1px solid currentColor; white-space:nowrap; }
  .cg .etq.pagar  { color:var(--amber-2); } .etq.futuro { color:var(--tx-3); } .etq.venc { color:var(--farol-fora); } .etq.pago { color:var(--farol-ok); } .etq.agu { color:var(--tx-3); }
  .cg .etq.prev  { color:var(--info); border-style:dashed; margin-right:4px; }
  .cg .como  { font-size:12px; color:var(--tx-2); white-space:nowrap; }
  .cg .vazio  { color:var(--tx-3); padding:18px 8px; text-align:center; }
  .cg .cp-nota  { color:var(--tx-3); font-size:12px; margin-top:12px; line-height:1.5; }
  .cg .cp-conf  { margin-top:18px; }
  .cg .cp-conf h3  { font-size:14px; margin:0 0 4px; }
  .cg .cp-conf .pos  { color:var(--farol-ok); } .cp-conf .neg { color:var(--farol-fora); }
  /* "Por dia": os cards da tela oficial (um título por card, com o detalhe que abre) */
  .cg .dia-cab  { display:flex; justify-content:space-between; align-items:baseline; margin:14px 0 6px; font-weight:800; font-size:15px; cursor:pointer; }
  .cg .dia-cab small  { color:var(--tx-3); font-weight:600; font-size:12px; margin-right:8px; }
  /* "Por dia" em linha única (18/12 15:12): rolagem só dentro da tabela */
  .cg .cp-rola  { overflow-x:auto; -webkit-overflow-scrolling:touch; max-width:100%; }
  .cg .cp-grade.cp-dia  { min-width:820px; }
  @media (max-width:760px) {
    .cg .cp-num  { gap:6px; } .cp-num button { padding:8px; } .cp-num .v { font-size:14px; } .cp-num .l { font-size:10px; }
    .cg .cp-fil label  { flex:1 1 44%; } .cp-fil select, .cp-fil input { width:100%; box-sizing:border-box; }
    .cg .cp-fil:not(.aberta) label:not(.sempre), .cg .cp-fil:not(.aberta) .cp-limpar  { display:none; }
    .cg .cp-mais  { display:inline-block !important; }
    .cg .cp-fil input[type=date]  { width:100%; }
    .cg .cp-grade thead  { display:none; }
    .cg .cp-grade, .cg .cp-grade tbody, .cg .cp-grade tr, .cg .cp-grade td  { display:block; width:100%; box-sizing:border-box; }
    .cg .cp-grade tr  { border-bottom:1px solid var(--line); padding:6px 2px; display:grid; grid-template-columns:1fr auto; gap:2px 8px; }
    .cg .cp-grade tr.sub  { display:flex; justify-content:space-between; padding:0; }
    .cg .cp-grade tr.sub td  { border:none; }
    .cg .cp-grade tbody tr:nth-child(even) td  { background:none; }
    .cg .cp-grade td  { border:none; padding:1px 4px; }
    .cg .cp-grade tr.prev  { border-left:2px dashed var(--info); }
    .cg .cp-grade tr.prev td.c-forn  { border-left:none; }
    .cg .cp-grade td.c-forn  { grid-column:1; grid-row:1; }
    .cg .cp-grade td.val  { grid-column:2; grid-row:1; text-align:right; }
    .cg .cp-grade td.c-venc  { grid-column:2; grid-row:2; text-align:right; }
    .cg .cp-grade td.c-grupo  { grid-column:1; grid-row:2; }
    .cg .cp-grade td.c-loja, .cg .cp-grade td.c-conta, .cg .cp-grade td.c-como  { color:var(--tx-3); font-size:11.5px; }
    .cg .cp-grade td.c-loja  { grid-column:1; grid-row:3; }
    .cg .cp-grade td.c-conta  { grid-column:1; grid-row:4; }
    .cg .cp-grade td.c-como  { grid-column:2; grid-row:4; text-align:right; }
    .cg .cp-grade td.c-sit  { grid-column:2; grid-row:3; text-align:right; }
    .cg .cp-tot  { margin-left:0; width:100%; }
    .cg .cp-rola .cp-grade.cp-dia  { display:table; width:auto; min-width:820px; }
    .cg .cp-rola .cp-grade.cp-dia thead  { display:table-header-group; }
    .cg .cp-rola .cp-grade.cp-dia tbody  { display:table-row-group; width:auto; }
    .cg .cp-rola .cp-grade.cp-dia tr  { display:table-row; width:auto; padding:0; border-left:none; }
    .cg .cp-rola .cp-grade.cp-dia td  { display:table-cell; width:auto; padding:6px 8px; border-bottom:1px solid var(--line); }
    .cg .cp-rola .cp-grade.cp-dia tr.prev td.c-venc  { border-left:2px dashed var(--info); }
    .cg .cp-conf .cp-grade tr  { display:block; }
  }
  .cg .cp-grade td.c-baixa { font-size:12px; }
  @media (max-width:760px) { .cg .cp-grade td.c-baixa { grid-column:1 / span 2; grid-row:5; } }
  .cg .cp-sub a { color:var(--info); }
`;
  document.head.appendChild(st);
})();
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const brl = (v) => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dm = (d) => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
const dsem = (d) => DS[new Date(d + 'T12:00:00').getDay()];
const somaDias = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const LOJA = { 'AGUA VERDE': 'Água Verde', AHU: 'Ahú', 'SÃO BRAZ': 'São Braz', 'BOQUEIRAO': 'Boqueirão' };
const cap = (s) => String(s || '').toLowerCase().replace(/(^|[\s/(-])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()).replace(/ (E|De|Da|Do|Das|Dos) /g, (m) => m.toLowerCase());
const semAc = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const nomeLoja = (l) => LOJA[l] || cap(l);

// ---------- dados ----------
// cada linha: { k, lado:'PAGAR'|'RECEBER', venc, vencTit, forn, titulo, loja, conta, partes:[{g,s,v}], valor, sit, como, prev:false|'estimativa'|..., regra }
let T = [], PLANO = [], CONF = null, LIDO = '', COM_MOTOR = false, LIDO_MS = 0, CARREGANDO = null;
const LADO0 = (() => { try { return new URLSearchParams(location.search).get('aba') === 'receber' ? 'RECEBER' : 'PAGAR'; } catch (e) { return 'PAGAR'; } })();
const F = { lado: LADO0, per: '7d', de: '', ate: '', loja: '', conta: '', g: '', s: '', forn: '', sit: '', tipo: '', topo: '', ver: 'lista', ord: 'venc', desc: false };
const FECHADO = new Set();
let FIL_ABERTA = false;   // celular: os filtros além do período ficam recolhidos
// a confiança do motor do Fluxo: LANCADO e BOLETO são reais; o resto é previsão do sistema
const CONF_TXT = { CALCULADO: 'calculado', ESTIMATIVA: 'estimativa', NOTA: 'nota sem lançamento' };
const ehReal = (c) => !c || c === 'LANCADO' || c === 'BOLETO';

async function carregar() { if (CARREGANDO) return CARREGANDO; CARREGANDO = carregar0().finally(() => { CARREGANDO = null; }); return CARREGANDO; }
async function carregar0() {
  app.innerHTML = '<div class="vazio">Carregando contas a pagar e a receber…</div>';
  const ate = somaDias(HOJE, 75);
  let linhas, plano, cod, grade, cart, motor, conf;
  try {
    [linhas, plano, cod, grade, cart, motor, conf] = await Promise.all([
      ler(`vw_fin_contas_pagar?select=vencimento,dia_pagamento,conta,conta_exibida,unidade,situacao,sentido,subtipo,tipo,descricao,credito,debito,origem,id_titulo,titulo,fornecedor&ativa=eq.true&or=(dia_pagamento.lte.${ate},and(dia_pagamento.is.null,vencimento.lte.${ate}))&order=dia_pagamento,vencimento`),
      opc('fin_plano_contas?select=subtipo,tipo,natureza,ordem&order=ordem'),
      opc('vw_fin_contas_pagar_codigo?select=tipo,id_titulo'),
      opc('rpc/sispag_pix_grade', { p_dia: HOJE }),
      opc('rpc/fin_contas_cartoes_foto', { p_tendo: null }),
      opc('rpc/fin_fluxo_foto', { p_dias: 90, p_tendo: null }),
      opc(`vw_fin_previsto_x_realizado?select=*&dia=gte.${somaDias(HOJE, -14)}&order=dia.desc,unidade`),
    ]);
  } catch (e) { app.innerHTML = `<div class="vazio">Não consegui ler as contas (${esc(e.message)}). Recarregue a página.</div>`; return; }
  PLANO = (plano || []).map((p) => ({ g: p.tipo, s: p.subtipo, ordem: p.ordem }));
  const grupoDe = new Map(PLANO.map((p) => [p.s, p.g]));
  const subPorNome = new Map(PLANO.map((p) => [semAc(p.s), p]));
  CONF = conf;
  const codigo = new Map((cod || []).filter((c) => c.id_titulo != null).map((c) => [String(c.id_titulo), c.tipo]));
  const noArquivo = new Set(((grade && grade.itens) || []).filter((i) => i.origem === 'TITULO' && i.situacao !== 'REMOVIDO').map((i) => String(i.ref)));
  const comoDe = (id, origem) => noArquivo.has(id) ? 'Arquivo SISPAG' : codigo.get(id) === 'GUIA' ? 'Guia' : codigo.get(id) === 'BOLETO' ? 'Boleto (código)' : origem === 'LISTAS' ? 'Entre lojas' : '—';
  // os títulos lançados (a fonte de fornecedor, título, conta e situação)
  const tit = new Map(), exib = new Map();
  (linhas || []).forEach((r) => {
    if (r.conta && r.conta_exibida) exib.set(r.conta, r.conta_exibida);
    const lado = r.sentido === 'RECEBER' ? 'RECEBER' : 'PAGAR';
    const venc = r.dia_pagamento || r.vencimento;
    const k = r.id_titulo != null ? 'T' + r.id_titulo : 'D' + lado + r.conta_exibida + '|' + venc + '|' + r.descricao;
    let t = tit.get(k);
    if (!t) {
      const id = r.id_titulo != null ? String(r.id_titulo) : '';
      const prov = r.origem === 'PROVISAO';   // a provisão mensal das listas é estimativa
      t = { k, lado, venc, vencTit: r.vencimento, forn: r.fornecedor || '', titulo: r.titulo || r.descricao || '', loja: r.unidade, conta: r.conta_exibida || '',
            partes: [], valor: 0, sit: r.situacao, como: lado === 'PAGAR' ? comoDe(id, r.origem) : '', prev: prov ? 'estimativa' : false, regra: prov ? r.descricao : '', origem: r.origem };
      tit.set(k, t);
    }
    const v = Number(lado === 'RECEBER' ? r.credito : r.debito) || 0;
    t.partes.push({ g: r.tipo || grupoDe.get(r.subtipo) || 'SEM GRUPO', s: r.subtipo || 'SEM SUBGRUPO', v });
    t.valor = Math.round((t.valor + v) * 100) / 100;
  });
  const det = motor && motor.j && Array.isArray(motor.j.detalhe) ? motor.j.detalhe : null;
  COM_MOTOR = !!det;
  let lista;
  if (det) {
    // o MESMO detalhe do Fluxo e do Ciclo: lançado casa com o título (fornecedor, conta, situação); o resto é previsão, linha a linha
    const vistos = new Set(), m = new Map();
    det.filter((x) => x.dia && x.dia <= ate && Number(x.valor)).forEach((x, i) => {
      const lado = x.sentido === 'RECEBER' ? 'RECEBER' : 'PAGAR';
      // previsão com "subgrupo" que não é do plano (ex.: RECEITA PELA MEDIA) fica no grupo "Previsão do sistema", nunca "sem grupo"
      const v = Number(x.valor) || 0, sub = x.subtipo || 'SEM SUBGRUPO', g = grupoDe.get(x.subtipo) || (ehReal(x.confianca) ? 'SEM GRUPO' : 'PREVISÃO DO SISTEMA');
      const t0 = x.id_titulo != null ? tit.get('T' + x.id_titulo) : null;
      if (t0 && ehReal(x.confianca)) {
        vistos.add(t0.k);
        let t = m.get(t0.k);
        if (!t) { t = Object.assign({}, t0, { venc: x.dia, partes: [], valor: 0 }); m.set(t0.k, t); }
        t.partes.push({ g, s: sub, v }); t.valor = Math.round((t.valor + v) * 100) / 100;
        return;
      }
      const d = String(x.descricao_tela || '');
      const real = ehReal(x.confianca);
      const quem = x.contraparte && !/^AGUA VERDE$/i.test(x.contraparte) ? x.contraparte : d.split(/ — |: /)[0];
      m.set('M' + i, { k: 'M' + i, lado, venc: x.dia, vencTit: x.dia, forn: cap(quem).slice(0, 70), titulo: d, loja: x.unidade, conta: exib.get(x.conta) || x.conta || '—',
        // previsão de dia passado = o motor ainda espera ver no extrato (não é conta vencida)
        partes: [{ g, s: sub, v }], valor: v, sit: x.dia < HOJE ? (real ? 'VENCIDA' : 'AGUARDANDO CONCILIACAO') : x.dia === HOJE ? 'VENCE HOJE' : 'DEPOIS',
        como: lado === 'PAGAR' ? (x.origem === 'LISTAS' || x.origem === 'SOBRA_FILIAL' ? 'Entre lojas' : '—') : '', prev: real ? false : (CONF_TXT[x.confianca] || 'previsão'),
        regra: real ? '' : d, origem: x.origem });
    });
    // título lançado que o motor não trouxe (fora dos 90 dias, por exemplo) também aparece: nada some
    tit.forEach((t) => { if (!vistos.has(t.k) && t.k[0] === 'T') m.set(t.k, t); });
    lista = [...m.values()];
  } else lista = [...tit.values()];
  // o que já foi pago ou recebido hoje (os mesmos cards da tela oficial)
  const feitos = new Map();
  ((cart && cart.linhas) || []).filter((r) => r.cartao === 'VENCE_HOJE' && r.situacao && r.situacao !== 'EM ABERTO').forEach((r) => {
    const lado = r.sentido === 'RECEBER' ? 'RECEBER' : 'PAGAR';
    const k = 'P' + lado + (r.id_titulo != null ? r.id_titulo : r.conta + '|' + r.descricao);
    const d = String(r.descricao || '').replace(/\s*\(parc\.[^)]*\)/i, '').replace(/\s*·\s*venceu.*$/i, '');
    const [cat, forn] = d.includes(' — ') ? [d.split(' — ')[0].replace(/^Itens\s+/i, ''), d.split(' — ').pop()] : ['', d];
    const p = subPorNome.get(semAc(cat));
    let t = feitos.get(k);
    if (!t) { t = { k, lado, venc: HOJE, vencTit: HOJE, forn, titulo: d, loja: r.unidade, conta: exib.get(r.conta) || r.conta || '', partes: [], valor: 0, sit: 'PAGO', como: '', prev: false, regra: '' }; feitos.set(k, t); }
    const v = Number(r.valor) || 0;
    t.partes.push({ g: p ? p.g : 'SEM GRUPO', s: p ? p.s : (cat ? semAc(cat) : 'SEM SUBGRUPO'), v });
    t.valor = Math.round((t.valor + v) * 100) / 100;
  });
  T = [...lista, ...feitos.values()];
  LIDO_MS = Date.now(); LIDO = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  desenhar();
}

// ---------- filtros ----------
const ehPag = () => F.lado === 'PAGAR';
const TXT = () => ehPag()
  ? { num: ['Vencidas', 'Vence hoje', 'Próximos 7 dias'], quem: 'Fornecedor / título', conta: 'Conta que paga', feito: 'pago', aFazer: 'a pagar', venc: 'vencida', data: 'Vence' }
  : { num: ['Atrasados', 'Entra hoje', 'Próximos 7 dias'], quem: 'De quem', conta: 'Conta que recebe', feito: 'recebido', aFazer: 'a receber', venc: 'atrasado', data: 'Previsão' };
const sitGrupo = (t) => t.sit === 'PAGO' ? 'pago' : (t.sit === 'VENCIDA' || t.sit === 'AGUARDANDO CONCILIACAO') ? 'vencida' : 'apagar';
const ORD_SIT = { vencida: 0, apagar: 1, pago: 2 };
function faixa() {
  if (F.topo === 'venc') return [null, somaDias(HOJE, -1)];
  if (F.topo === 'hoje') return [HOJE, HOJE];
  if (F.topo === '7d') return [somaDias(HOJE, 1), somaDias(HOJE, 7)];
  if (F.per === 'hoje') return [null, HOJE];
  if (F.per === '7d') return [null, somaDias(HOJE, 7)];
  if (F.per === 'mes') return [null, HOJE.slice(0, 8) + '31'];
  if (F.per === 'datas') return [F.de || null, F.ate || null];
  return [null, null];
}
const partesOk = (t) => t.partes.filter((p) => (!F.g || p.g === F.g) && (!F.s || p.s === F.s));
const doLado = () => T.filter((t) => t.lado === F.lado);
function filtrados() {
  const [de, ate] = faixa();
  const fn = semAc(F.forn);
  return doLado().filter((t) => (!de || t.venc >= de) && (!ate || t.venc <= ate)
    && (!F.loja || t.loja === F.loja) && (!F.conta || t.conta === F.conta)
    && (!fn || semAc(t.forn + ' ' + t.titulo).includes(fn))
    && (!F.sit || sitGrupo(t) === F.sit)
    && (!F.tipo || (F.tipo === 'prev' ? !!t.prev : !t.prev))
    && partesOk(t).length);
}
const valorF = (t) => (F.g || F.s) ? partesOk(t).reduce((a, p) => a + p.v, 0) : t.valor;
const soma = (L) => L.reduce((a, t) => a + valorF(t), 0);
const grupoTxt = (t) => {
  const P = partesOk(t); const p = P.slice().sort((a, b) => b.v - a.v)[0];
  const outros = new Set(P.map((x) => x.s)).size - 1;
  return `<span class="tit">${esc(cap(p.g))}</span> › ${esc(cap(p.s))}${outros > 0 ? ` <span class="min">+${outros}</span>` : ''}`;
};
const etq = (t) => {
  const X = TXT();
  const [txt, cls] = t.sit === 'PAGO' ? [X.feito, 'pago'] : t.sit === 'VENCIDA' ? [X.venc, 'venc'] : t.sit === 'AGUARDANDO CONCILIACAO' ? [X.venc + ' · aguardando conciliação', 'agu']
    : [X.aFazer, t.sit === 'VENCE HOJE' ? 'pagar' : 'futuro'];
  return `<span class="etq ${cls}">${txt}</span>`;
};
const etqPrev = (t) => t.prev ? `<span class="etq prev" title="número calculado pelo sistema, não é título lançado">previsão · ${esc(t.prev)}</span>` : '';
const titTxt = (t) => {
  const nome = t.forn || t.titulo;
  if (t.prev) return `<div class="tit">${etqPrev(t)}${esc(nome)}</div><span class="regra">de onde vem: ${esc(t.regra)}</span>`;
  const extra = t.forn && semAc(t.titulo) !== semAc(t.forn) ? `<div class="min">${esc(t.titulo)}</div>` : '';
  return `<div class="tit">${esc(nome)}</div>${extra}`;
};

// ---------- desenho ----------
function opcoes(lista, atual, todos) {
  return `<option value="">${todos}</option>` + lista.map(([v, txt]) => `<option value="${esc(v)}"${v === atual ? ' selected' : ''}>${esc(txt)}</option>`).join('');
}
function desenhar() {
  const X = TXT();
  const D = doLado();
  // os 3 números olham só a loja/conta escolhidas, não o período
  const base = D.filter((t) => (!F.loja || t.loja === F.loja) && (!F.conta || t.conta === F.conta));
  const vencidas = base.filter((t) => sitGrupo(t) === 'vencida');
  const hoje = base.filter((t) => t.venc === HOJE && t.sit !== 'PAGO');
  const feitosHoje = base.filter((t) => t.sit === 'PAGO');
  const prox = base.filter((t) => t.venc > HOJE && t.venc <= somaDias(HOJE, 7));
  const sm = (L) => L.reduce((a, t) => a + t.valor, 0);
  const nPrev = (L) => { const p = L.filter((t) => t.prev); return p.length ? ` · <i>${brl(sm(p))} é previsão</i>` : ''; };
  const num = (id, rot, L, neg) => `<button data-topo="${id}" class="${F.topo === id ? 'on' : ''} ${neg && L.length ? 'neg' : ''}"><div class="l">${rot}</div><div class="v">${brl(sm(L))}</div><div class="q">${L.length} linha(s)${nPrev(L)}</div></button>`;

  const lojas = [...new Set(D.map((t) => t.loja).filter(Boolean))].sort().map((l) => [l, nomeLoja(l)]);
  const contas = [...new Set(D.filter((t) => !F.loja || t.loja === F.loja).map((t) => t.conta).filter((c) => c && c !== '—'))].sort().map((c) => [c, c]);
  const gUsados = new Set(D.flatMap((t) => t.partes.map((p) => p.g)));
  const grupos = [...gUsados].sort().map((g) => [g, cap(g)]);
  const subs = [...new Set(D.flatMap((t) => t.partes.filter((p) => !F.g || p.g === F.g).map((p) => p.s)))].sort().map((s) => [s, cap(s)]);
  const forns = [...new Set(D.map((t) => t.forn || t.titulo))].sort();

  const L = filtrados();
  const nFil = ['de', 'ate', 'loja', 'conta', 'g', 's', 'forn', 'sit', 'tipo'].filter((k) => F[k]).length;
  const per = (id, txt) => `<button class="cp-chip ${F.per === id && !F.topo ? 'on' : ''}" data-per="${id}">${txt}</button>`;
  const prevL = L.filter((t) => t.prev);
  app.innerHTML = `
        <div class="cp-sub">lido às ${LIDO} · ${feitosHoje.length ? `hoje já ${X.feito}s: ${feitosHoje.length} (${brl(sm(feitosHoje))})` : `nada ${X.feito} hoje ainda`} ·
      diferença do banco fica na <a href="javascript:void(0)" onclick="mostrarModulo('concbanco')">Conciliação ›</a> · <a href="../previa-previsto-realizado.html" target="_blank" rel="noopener">Previsto × realizado ›</a>${COM_MOTOR ? '' : ' · <b>sem as previsões</b> (só quem vê o Fluxo inteiro)'}</div>
    <div class="cp-num">${num('venc', X.num[0], vencidas, true)}${num('hoje', X.num[1], hoje)}${num('7d', X.num[2], prox)}</div>
    <div class="cp-fil${FIL_ABERTA ? ' aberta' : ''}">
      <label class="sempre">Período<div class="cp-per">${per('hoje', 'Hoje')}${per('7d', '7 dias')}${per('mes', 'Mês')}${per('tudo', 'Tudo')}
        <button class="cp-chip cp-mais" id="f-mais">Filtros${nFil ? ` (${nFil})` : ''} ${FIL_ABERTA ? '▴' : '▾'}</button></div></label>
      <label>De<input type="date" id="f-de" value="${F.de}"></label>
      <label>Até<input type="date" id="f-ate" value="${F.ate}"></label>
      <label>Loja<select id="f-loja">${opcoes(lojas, F.loja, 'Todas')}</select></label>
      <label>${X.conta}<select id="f-conta">${opcoes(contas, F.conta, 'Todas')}</select></label>
      <label>Grupo<select id="f-g">${opcoes(grupos, F.g, 'Todos')}</select></label>
      <label>Subgrupo<select id="f-s">${opcoes(subs, F.s, 'Todos')}</select></label>
      <label>${X.quem.split(' /')[0]}<input id="f-forn" list="l-forn" value="${esc(F.forn)}" placeholder="nome…"><datalist id="l-forn">${forns.slice(0, 400).map((f) => `<option value="${esc(f)}">`).join('')}</datalist></label>
      <label>Situação<select id="f-sit">${opcoes([['vencida', cap(X.venc)], ['apagar', cap(X.aFazer)], ['pago', cap(X.feito)]], F.sit, 'Todas')}</select></label>
      <label>Lançado ou previsão<select id="f-tipo">${opcoes([['prev', 'Só previsões'], ['real', 'Só lançados']], F.tipo, 'Todos')}</select></label>
      <button class="cp-limpar" id="f-limpar">limpar filtros</button>
    </div>
    <div class="cp-ver">Ver:
      ${[['lista', 'Lista'], ['dia', 'Por dia'], ['forn', ehPag() ? 'Por fornecedor' : 'Por origem'], ['grupo', 'Por grupo'], ['conta', 'Por conta']].map(([v, t]) => `<button class="cp-chip ${F.ver === v ? 'on' : ''}" data-ver="${v}">${t}</button>`).join('')}
      <span class="cp-tot"><b>${L.length}</b> linha(s) · <b>${brl(soma(L))}</b>${prevL.length ? ` · <i>previsão ${brl(soma(prevL))}</i>` : ''}</span>
    </div>
    <div id="corpo" class="cel-fica-tabela">${F.ver === 'dia' ? porDia(L) : grade(L)}</div>
    ${conferencia()}
    <div class="cp-nota">Linha em itálico com "previsão" = número calculado pelo sistema (o mesmo do Fluxo de caixa e do Ciclo da quarta), com a regra embaixo; sem a etiqueta = título lançado.
      Grupo e subgrupo vêm do plano de contas do Saipos; título com mais de um subgrupo mostra o maior e "+N"; com filtro de grupo, o valor é só a parte daquele grupo.
      ${ehPag() ? '"Como paga": Arquivo SISPAG = está na lista do arquivo de hoje; Boleto/Guia = tem o código; "—" = ainda fora do arquivo (DDA ou sem chave). ' : ''}Fim de semana e feriado já caem no dia útil anterior.</div>`;
  ligar();
}

// previsto × realizado: a foto da manhã de cada dia contra o extrato da loja
function conferencia() {
  const lado = F.lado;
  const C = (CONF || []).filter((c) => c.sentido === lado && (!F.loja || c.unidade === F.loja));
  const tit = `<h3>As previsões batem? Previsto × ${ehPag() ? 'saiu' : 'entrou'} no banco</h3>`;
  if (!CONF) return '';
  if (!C.length) return `<div class="cp-conf cel-fica-tabela">${tit}<div class="cp-sub">Começa a contar amanhã (sáb 19/12): a foto do previsto de hoje já está gravada (é regravada até as 10h e congela), e o extrato de hoje entra amanhã. Cada dia aparece aqui com a diferença.</div></div>`;
  return `<div class="cp-conf cel-fica-tabela">${tit}<div class="cp-sub">Previsto = o que esta tela mostrava às 10h do dia (lançado + previsão). Banco = o extrato da loja no dia, sem aplicação. Diferença positiva = ${ehPag() ? 'saiu mais' : 'entrou mais'} que o previsto.</div>
    <table class="cp-grade"><thead><tr><th>Dia</th><th>Loja</th><th class="num">Previsto</th><th class="num">dos quais previsão</th><th class="num">Banco</th><th class="num">Diferença</th></tr></thead><tbody>
    ${C.map((c) => `<tr><td>${dsem(c.dia)} ${dm(c.dia)}</td><td>${esc(nomeLoja(c.unidade))}</td><td class="num">${brl(c.previsto)}</td>
      <td class="num"><i>${brl(c.previsto_so_previsao)}</i> <span class="min">${esc(c.origens_previsao || '')}</span></td>
      <td class="num">${c.realizado == null ? '<span class="min">extrato até ' + dm(c.extrato_ate) + '</span>' : brl(c.realizado)}</td>
      <td class="num ${c.diferenca == null ? '' : Math.abs(c.diferenca) < 0.01 * Math.max(1, c.previsto) ? 'pos' : 'neg'}"><b>${c.diferenca == null ? '—' : brl(c.diferenca)}</b></td></tr>`).join('')}
    </tbody></table></div>`;
}

const COLS = () => [['venc', TXT().data, 'c-venc'], ['forn', TXT().quem, 'c-forn'], ['grupo', 'Grupo › Subgrupo', 'c-grupo'], ['loja', 'Loja', 'c-loja'],
              ['conta', TXT().conta, 'c-conta'], ...(ehPag() ? [['como', 'Como paga', 'c-como']] : []), ['sit', 'Situação', 'c-sit'], ['baixa', 'Baixa', 'c-baixa'], ['valor', 'Valor', 'val num']];
const chaveOrd = {
  venc: (t) => t.venc, forn: (t) => semAc(t.forn || t.titulo), grupo: (t) => semAc(partesOk(t)[0].g + partesOk(t)[0].s), loja: (t) => t.loja,
  conta: (t) => t.conta, como: (t) => t.como, baixa: (t) => (t.sit === 'PAGO' ? 1 : 0), sit: (t) => ORD_SIT[sitGrupo(t)], valor: (t) => valorF(t),
};
function ordenar(L) {
  const f = chaveOrd[F.ord] || chaveOrd.venc, s = F.desc ? -1 : 1;
  // a pagar primeiro, pagos depois; dentro, a coluna escolhida
  return L.slice().sort((a, b) => (sitGrupo(a) === 'pago') - (sitGrupo(b) === 'pago') || (f(a) > f(b) ? s : f(a) < f(b) ? -s : 0) || (a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : 0));
}
function linha(t) {
  const vt = t.vencTit && t.vencTit !== t.venc ? `<div class="min">vence ${dm(t.vencTit)}</div>` : '';
  return `<tr class="${t.prev ? 'prev' : ''}"><td class="c-venc">${t.venc === HOJE ? '<b>hoje</b>' : dm(t.venc) + ' <span class="min">' + dsem(t.venc) + '</span>'}${vt}</td>
    <td class="c-forn">${titTxt(t)}${codigoDe(t)}</td><td class="c-grupo">${grupoTxt(t)}</td><td class="c-loja">${esc(nomeLoja(t.loja))}</td>
    <td class="c-conta">${esc(t.conta)}</td>${ehPag() ? `<td class="c-como"><span class="como">${esc(t.como || '')}</span></td>` : ''}<td class="c-sit">${etq(t)}</td><td class="c-baixa">${baixaDe(t)}</td>
    <td class="val num">${brl(valorF(t))}</td></tr>`;
}
function grade(L) {
  if (!L.length) return '<div class="vazio">Nada com esses filtros.</div>';
  const cols = COLS();
  const cabec = `<thead><tr>${cols.map(([k, txt, cls]) => `<th class="${cls.includes('num') ? 'num' : ''}" data-ord="${k}">${txt}${F.ord === k ? (F.desc ? ' ▼' : ' ▲') : ''}</th>`).join('')}</tr></thead>`;
  if (F.ver === 'lista') return `<table class="cp-grade">${cabec}<tbody>${ordenar(L).map(linha).join('')}</tbody></table>`;
  // agrupado: subtotal por grupo, recolhível (começa fechado; o clique abre)
  const G = new Map();
  const por = { forn: (t) => [[t.forn || t.titulo, t]], conta: (t) => [[t.conta || '—', t]],
    grupo: (t) => { const P = partesOk(t); const gs = [...new Set(P.map((p) => p.g + ' › ' + p.s))]; return gs.map((g) => [g, Object.assign({}, t, { partes: P.filter((p) => p.g + ' › ' + p.s === g) })]); } }[F.ver];
  L.forEach((t) => por(t).forEach(([k, x]) => { if (!G.has(k)) G.set(k, []); G.get(k).push(x); }));
  const grupos = [...G.entries()].sort((a, b) => soma(b[1]) - soma(a[1]));
  return `<table class="cp-grade">${cabec}<tbody>${grupos.map(([k, Xs]) => {
    const fech = !FECHADO.has(F.ver + k);
    const nome = F.ver === 'grupo' ? k.split(' › ').map(cap).join(' › ') : k;
    const pv = Xs.filter((t) => t.prev);
    return `<tr class="sub" data-g="${esc(F.ver + k)}"><td colspan="${cols.length - 1}"><span class="seta">${fech ? '▸' : '▾'}</span>${esc(nome)} <span class="min">${Xs.length} linha(s)${pv.length ? ' · previsão ' + brl(soma(pv)) : ''}</span></td><td class="val num">${brl(soma(Xs))}</td></tr>`
      + (fech ? '' : ordenar(Xs).map(linha).join(''));
  }).join('')}</tbody></table>`;
}
// "Por dia" (dono sex 18/12/2026 15:12: "podemos deixar somente a linha com todas as infos por coluna, como uma tabela mesmo, não tem
// necessidade de abrir no detalhe"): cada título é UMA linha — Vence · Situação · Conta (grupo › nome) · Loja · Banco · Valor · Baixa;
// a pagar primeiro, pagos depois (ordenar); previsão em itálico com borda tracejada; no celular a rolagem fica dentro da tabela
function porDia(L) {
  if (!L.length) return '<div class="vazio">Nada com esses filtros.</div>';
  const X = TXT(), D = new Map();
  ordenar(L).forEach((t) => { const d = sitGrupo(t) === 'vencida' ? 'venc' : t.venc; if (!D.has(d)) D.set(d, []); D.get(d).push(t); });
  const cab = `<thead><tr><th>${X.data}</th><th>Situação</th><th>${ehPag() ? 'Conta a pagar' : 'Conta a receber'}</th><th>Loja</th><th>${X.conta}</th><th class="num">Valor</th><th>Baixa</th></tr></thead>`;
  const lin = (t) => `<tr class="${t.prev ? 'prev' : ''}"><td class="c-venc">${t.venc === HOJE ? '<b>hoje</b>' : dm(t.venc) + ' <span class="min">' + dsem(t.venc) + '</span>'}${t.vencTit && t.vencTit !== t.venc ? `<div class="min">vence ${dm(t.vencTit)}</div>` : ''}</td>
    <td>${etqPrev(t)}${etq(t)}</td>
    <td class="c-forn"><span class="min">${grupoTxt(t)} ›</span> <b>${esc(t.forn || t.titulo)}</b>${t.prev ? `<span class="regra">de onde vem: ${esc(t.regra)}</span>` : ''}${codigoDe(t)}</td>
    <td>${esc(nomeLoja(t.loja))}</td><td>${esc(t.conta)}</td><td class="val num">${brl(valorF(t))}</td>
    <td>${baixaDe(t) || `<span class="como">${t.sit === 'PAGO' ? '✓ ' + X.feito : esc((ehPag() ? t.como : '') || '—')}</span>`}</td></tr>`;
  return [...D.entries()].sort((a, b) => a[0] === 'venc' ? -1 : b[0] === 'venc' ? 1 : a[0] < b[0] ? -1 : 1).map(([d, Xs]) => {
    const fech = FECHADO.has('dia' + d);
    const nome = d === 'venc' ? cap(X.venc) + 's' : d === HOJE ? `Hoje · ${dsem(d)} ${dm(d)}` : `${dsem(d)} ${dm(d)}`;
    const pg = Xs.filter((t) => t.sit === 'PAGO'), pv = Xs.filter((t) => t.prev);
    return `<div class="dia-cab" data-dia="${d}"><span>${fech ? '▸' : '▾'} ${nome}</span><span><small>${Xs.length - pg.length} ${X.aFazer}${pg.length ? ` · ${pg.length} ${X.feito}s` : ''}${pv.length ? ` · previsão ${brl(soma(pv))}` : ''}</small>${brl(soma(Xs))}</span></div>`
      + (fech ? '' : `<div class="cp-rola cel-fica-tabela"><table class="cp-grade cp-dia">${cab}<tbody>${Xs.map(lin).join('')}</tbody></table></div>`);
  }).join('');
}

function ligar() {
  const re = () => desenhar();
  app.querySelectorAll('[data-lado]').forEach((b) => b.onclick = () => { F.lado = b.dataset.lado; Object.assign(F, { conta: '', g: '', s: '', forn: '', topo: '' }); re(); });
  app.querySelectorAll('[data-topo]').forEach((b) => b.onclick = () => { F.topo = F.topo === b.dataset.topo ? '' : b.dataset.topo; if (F.topo) F.sit = ''; re(); });
  app.querySelectorAll('[data-per]').forEach((b) => b.onclick = () => { F.per = b.dataset.per; F.topo = ''; F.de = F.ate = ''; re(); });
  app.querySelectorAll('[data-ver]').forEach((b) => b.onclick = () => { F.ver = b.dataset.ver; re(); });
  app.querySelectorAll('[data-ord]').forEach((th) => th.onclick = () => { if (F.ord === th.dataset.ord) F.desc = !F.desc; else { F.ord = th.dataset.ord; F.desc = th.dataset.ord === 'valor'; } re(); });
  app.querySelectorAll('tr.sub').forEach((tr) => tr.onclick = () => { const k = tr.dataset.g; FECHADO.has(k) ? FECHADO.delete(k) : FECHADO.add(k); re(); });
  app.querySelectorAll('.dia-cab').forEach((h) => h.onclick = () => { const k = 'dia' + h.dataset.dia; FECHADO.has(k) ? FECHADO.delete(k) : FECHADO.add(k); re(); });
  const sel = (id, campo, extra) => { const el = document.getElementById(id); el.onchange = () => { F[campo] = el.value; if (extra) extra(); re(); }; };
  sel('f-loja', 'loja', () => { F.conta = ''; }); sel('f-conta', 'conta'); sel('f-g', 'g', () => { F.s = ''; }); sel('f-s', 's'); sel('f-sit', 'sit', () => { F.topo = ''; }); sel('f-tipo', 'tipo');
  const data = (id, campo) => { const el = document.getElementById(id); el.onchange = () => { F[campo] = el.value; F.per = 'datas'; F.topo = ''; re(); }; };
  data('f-de', 'de'); data('f-ate', 'ate');
  const fo = document.getElementById('f-forn'); let tm;
  fo.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { F.forn = fo.value; re(); const n = document.getElementById('f-forn'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 350); };
  document.getElementById('f-mais').onclick = () => { FIL_ABERTA = !FIL_ABERTA; re(); };
  document.getElementById('f-limpar').onclick = () => { Object.assign(F, { per: '7d', de: '', ate: '', loja: '', conta: '', g: '', s: '', forn: '', sit: '', tipo: '', topo: '' }); re(); };
}

// a tela chama: o lado vem das abas A pagar / A receber; a loja, do "Vendo:" do painel. Relê se a carga tem mais de 5 min.
let VERSAO = null;
window.cgEntrar = (alvo, lado, loja, versao) => {
  if (!alvo) return;
  app = alvo;
  const nova = versao !== undefined && versao !== VERSAO; VERSAO = versao;   // a tela releu (Atualizar, troca de loja): a grade relê junto
  if (F.lado !== lado) { F.lado = lado; Object.assign(F, { conta: '', g: '', s: '', forn: '', topo: '' }); }
  if (loja !== undefined && F._loja0 !== loja) { F._loja0 = loja; F.loja = loja || ''; F.conta = ''; }
  if (nova || !T.length || Date.now() - LIDO_MS > 5 * 60000) carregar(); else desenhar();
};
window.cgRecarregar = () => { LIDO_MS = 0; if (app && document.body.contains(app)) carregar(); };
})();
