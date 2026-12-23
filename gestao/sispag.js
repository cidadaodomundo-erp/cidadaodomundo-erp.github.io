// PAGAMENTOS PELO ITAÚ (SISPAG) — Contas a pagar. Saiu do gestao.js em 14/12/2026 (chat "SISPAG: tela e fim de semana").
// Dono seg 14/12/2026 13:05: "tem que ficar bem claro pra Hellen quais são os arquivos do dia ... Filtro por data, blocos separados,
// motoboys, taxas, boletos outro CNPJ, pix avulsos, um fluxo que deixe claro se o arquivo já foi baixado e enviado".
// Regras na ficha contexto/fichas/sispag.md (24 a 27); portão script/testes/sispag_casos.py. Só Neto e Hellen (itau_sispag_pode_ver).
// A tela só lê e grava pelas funções do banco; o arquivo é do robô e vai byte a byte (CRLF do banco, sem trim nem replace).
// Uma data por vez, abrindo em hoje. Estado de cada arquivo = vw_sispag_arquivo_estado; bloqueio e quem fez = sispag_arquivos_extra.
const SISPAG_BLOCOS = [
  ['MOTOBOYS', 'Motoboys', 'motoboy', 'Nenhum motoboy a pagar neste dia.'],
  ['TAXAS', 'Taxas', 'taxa', 'Nenhuma taxa a pagar neste dia.'],
  ['BOLETOS', 'Boletos de outro CNPJ', 'boleto', 'Nenhum boleto de outro CNPJ neste dia.'],
  ['AVULSOS', 'Pix avulsos', 'Pix', 'Nenhum Pix avulso neste dia.']];
const SISPAG_CONTAS = ['ITAU AV', 'ITAU SB', 'ITAU AHU', 'ITAU FF AV', 'ITAU FF SB'];
let SISPAG_DIA = '', SISPAG_VISTA = 'dia', SISPAG_BUSCA = '', SISPAG_TODOS = false, SISPAG_FAV = null, SISPAG_VEZ = 0, SISPAG_RELOGIO = null, SISPAG_LIDO = '';
// banco de quem recebe pela conta (o extrato do Itaú não traz a chave: o Pix cai na mesma conta do último Pix). Dono 18/12 02:27.
const SISPAG_BANCOS = { '60701190': 'Itaú', '18236120': 'Nubank', '00360305': 'Caixa', '90400888': 'Santander', '22896431': 'PicPay', '10573521': 'Mercado Pago',
  '60746948': 'Bradesco', '00416968': 'Inter', '00000000': 'Banco do Brasil', '81466286': 'Sicredi', '31872495': 'C6', '16501555': 'Stone' };
const SISPAG_GRAVOU = new Map(), SISPAG_ABERTOS = new Map(), SISPAG_MOTO_FEITO = new Set();   // listas que a pessoa abriu ou fechou; dias de motoboy já acertados
const SISPAG_GRUPOS = [['MOTOBOYS', 'Motoboys', 'do Pagar Motoboys'], ['TAXAS', 'Taxas', 'do Ponto das taxas'], ['PAGAMENTOS', 'Pagamentos', 'boletos fora do DDA e outros Pix']];
const SISPAG_CHEG_URL = 'https://kqvoatdprjwxyadhvtdd.supabase.co/functions/v1/fabio-delivery-chegada';

// ---------- datas e textos
function sispagSoma(d, n) { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function sispagSemana(d) { return ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][new Date(d + 'T12:00:00Z').getUTCDay()]; }
function sispagFds(d) { return [0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay()); }
function sispagDiaNome(d) { return sispagSemana(d) + ', ' + sispagDD(d); }
function sispagQuando(t, dia) {   // "10:00"; em outro dia, "11/12 13:00"
  if (!t) return '';
  const x = new Date(t), f = { timeZone: 'America/Sao_Paulo' };
  const h = x.toLocaleTimeString('pt-BR', { ...f, hour: '2-digit', minute: '2-digit' }), d = x.toLocaleDateString('sv-SE', f);
  return (d === dia ? '' : sispagDD(d) + ' ') + h;
}
function sispagQuem(e) { const n = String(e || '').split('@')[0].split(/[._]/)[0]; return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; }
function sispagBloco(x) { return sispagEhBoleto(x) ? 'BOLETOS' : sispagGrupo(x) === 'PAGAMENTOS' ? 'AVULSOS' : sispagGrupo(x); }
function sispagServico(p) {   // dia do SERVIÇO (entrega ou turno), nunca confundir com o dia do pagamento
  if (p.dia_trabalho) return String(p.dia_trabalho).slice(0, 10);
  const m = /(\d{2})\/(\d{2}) \(/.exec(String(p.descricao || ''));
  if (!m || sispagGrupo(p) === 'PAGAMENTOS') return '';
  const ano = Number(SISPAG_DIA.slice(0, 4)) - (Number(m[2]) > Number(SISPAG_DIA.slice(5, 7)) ? 1 : 0);
  return `${ano}-${m[2]}-${m[1]}`;
}
function sispagServicos(P, bloco) {
  const d = [...new Set(P.map(sispagServico).filter(Boolean))].sort();
  return d.length ? `${bloco === 'MOTOBOYS' ? 'entregas' : 'trabalho'} de ${d.map(x => sispagSemana(x).toLowerCase() + ' ' + sispagDD(x)).join(', ')}` : '';
}

// ---------- o card
async function sispagCard() {
  const alvo = document.getElementById('view-contaspagar');
  if (!alvo) return;
  let box = document.getElementById('sispagCard'), pode = false;
  try { const r = await trRpcSeguro('itau_sispag_pode_ver', {}); pode = r.ok && (await r.json()) === true; } catch (e) { pode = false; }
  if (!pode) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'sispagCard'; box.innerHTML = sispagMoldura('<div class="sp-min">Carregando os pagamentos…</div>'); alvo.parentNode.insertBefore(box, alvo); }
  const hoje = sispagHoje(), vez = ++SISPAG_VEZ;
  if (!SISPAG_DIA) SISPAG_DIA = hoje;
  const dia = SISPAG_DIA;
  if (SISPAG_VISTA === 'quem') { box.innerHTML = sispagMoldura(`<button type="button" class="preset-btn" onclick="sispagVista('dia')">◀ Voltar aos arquivos</button><div id="sispagCorpo" style="margin-top:10px;">Carregando…</div>`); sispagQuemAba(); return; }
  const cols = 'id,tipo,resumo,itens,baixado_por,transmitido_por,arquivo_tipo';
  let L, P, X, W = [];
  try {
    const rp = trRpcSeguro('sispag_pix_grade', { p_dia: dia }), rx = trRpcSeguro('sispag_arquivos_extra', {}), rw = dia === hoje ? trRpcSeguro('sispag_taxa_semanal', {}) : null;
    const E = await consultarTudo('vw_sispag_arquivo_estado?select=*&order=dia.desc,conta.asc,id.asc');
    const ids = (E || []).filter(x => String(x.dia).slice(0, 10) === dia).map(x => x.id);
    const R = ids.length ? await consultarTudo(`itau_sispag_remessa?select=${cols}&tipo=eq.PRODUCAO&id=in.(${ids.join(',')})`) : [];
    const a = await rp, b = await rx;
    if (!a.ok) throw new Error(await trErroDe(a));
    if (!b.ok) throw new Error(await trErroDe(b));
    const w = rw && await rw;
    if (w && !w.ok) throw new Error(await trErroDe(w));
    W = w ? (await w.json()) || [] : [];
    const g = (await a.json()) || {}; P = g.itens || []; window._sispagFut = g.futuros || []; X = new Map(((await b.json()) || []).map(x => [x.id, x]));
    const porId = new Map((R || []).map(x => [x.id, x]));
    L = (E || []).map(x => ({ ...(porId.get(x.id) || {}), ...x, ...(X.get(x.id) || {}), dia: String(x.dia).slice(0, 10) }));
  } catch (e) {
    if (vez === SISPAG_VEZ) box.innerHTML = sispagMoldura(`<div class="contexto" style="border-color:var(--farol-fora);">✗ Não consegui ler os pagamentos: ${trEscH(e.message)} <button class="preset-btn" onclick="sispagCard()">Tentar de novo</button></div>`);
    return;
  }
  if (vez !== SISPAG_VEZ) return;   // trocou de dia enquanto lia
  window._sispagL = L; window._sispagP = P;
  SISPAG_LIDO = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  box.innerHTML = sispagMoldura(sispagTelaHtml(L, P, dia, hoje, W));
  sispagBoletosTirados();
  sispagTesteUnico(dia);
  if (!SISPAG_FAV) trRpcSeguro('fin_favorecido_lista', {}).then(async r => { if (r.ok) { SISPAG_FAV = await r.json(); sispagPreencherNomes(); } });
  else sispagPreencherNomes();
  // motoboys na mesma língua da tela Pagar motoboys: as chegadas (corte por atraso, garantido à mão) só o navegador logado lê
  if (dia === hoje && await sispagMotoboyTela(P) && !document.querySelector('#sispagCard .sp-ed')) { sispagCard(); return; }
  clearTimeout(SISPAG_RELOGIO);   // esperando o robô refazer: olha de novo sozinho, sem atrapalhar quem está digitando
  if (L.some(x => x.dia === dia && x.estado === 'ESPERANDO_ROBO')) SISPAG_RELOGIO = setTimeout(() => {
    const f = document.activeElement; if (document.getElementById('sispagCard') && !(f && f.closest && f.closest('#sispagCard') && /INPUT|SELECT/.test(f.tagName)) && !document.querySelector('#sispagCard .sp-ed')) sispagCard();
  }, 45000);
}
function sispagMoldura(corpo) {
  return `<style>
    #sispagCard { margin-bottom:18px; }
    #sispagCard .sp-dia { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin:6px 0 12px; }
    #sispagCard .sp-dia button:disabled { opacity:.35; }
    #sispagCard .sp-dia b { font-size:20px; padding:0 6px; }
    #sispagCard .sp-bl { border:1px solid var(--line); border-radius:12px; background:var(--surface); padding:12px; margin-bottom:12px; }
    #sispagCard .sp-bl > h3 { margin:0; font-size:16px; display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap; text-align:left; }
    #sispagCard .sp-arq { border:1px solid var(--line-2); border-radius:10px; background:var(--bg); padding:12px; margin-top:10px; text-align:left; }
    #sispagCard .sp-topo { display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:15px; }
    #sispagCard .sp-fluxo { display:grid; grid-template-columns:repeat(5,1fr); gap:4px; margin:12px 0; }
    #sispagCard .sp-et { border-top:4px solid var(--line-2); padding-top:5px; font-size:12.5px; color:var(--tx-4); overflow-wrap:anywhere; }
    #sispagCard .sp-et b { display:block; font-size:13px; }
    #sispagCard .sp-et.feita { border-color:var(--farol-ok); color:var(--tx-3); } #sispagCard .sp-et.feita b { color:var(--farol-ok); }
    #sispagCard .sp-et.vez { border-color:var(--marca-amarelo); } #sispagCard .sp-et.vez b { color:var(--tx-1); }
    #sispagCard .sp-prox { font-size:15px; padding:11px 20px; min-height:44px; border-width:2px; }
    #sispagCard .sp-link { background:none; border:none; color:var(--tx-3); text-decoration:underline; font-size:13px; padding:8px 4px; cursor:pointer; }
    #sispagCard .sp-acoes { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
    #sispagCard .sp-nao { color:var(--farol-fora); font-weight:700; font-size:14px; }
    #sispagCard .sp-p { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:4px 10px; align-items:center; border-top:1px solid var(--line); padding:8px 0; font-size:14px; }
    #sispagCard .sp-p .sp-largo { grid-column:1/-1; }
    #sispagCard .sp-min { color:var(--tx-4); font-size:12.5px; }
    #sispagCard .sp-aviso { border:1px solid var(--farol-perto); border-radius:10px; padding:10px 12px; margin-bottom:10px; display:flex; gap:10px; align-items:center; justify-content:space-between; flex-wrap:wrap; font-size:14px; text-align:left; }
    #sispagCard details > summary { cursor:pointer; padding:8px 0; font-size:13.5px; text-align:left; }
    #sispagCard .sp-bl > details > summary { display:flex; align-items:center; gap:10px; padding:4px 0; list-style:none; min-height:36px; }
    #sispagCard .sp-bl > details > summary::-webkit-details-marker { display:none; }
    #sispagCard .sp-bl > details > summary::before { content:'▸'; color:var(--tx-4); font-size:14px; } #sispagCard .sp-bl > details[open] > summary::before { content:'▾'; }
    #sispagCard .sp-bl > details > summary b { font-size:16px; } #sispagCard .sp-bl > details > summary .sp-sit { margin-left:auto; text-align:right; }
    #sispagCard table.sp-t { width:100%; border-collapse:collapse; margin:4px 0 10px; font-size:13.5px; }
    #sispagCard .sp-t th { text-align:left; font-size:12px; color:var(--tx-4); font-weight:600; padding:4px 8px; border-bottom:1px solid var(--line-2); }
    #sispagCard .sp-t td { text-align:left; padding:3px 8px; border-bottom:1px solid var(--line); white-space:normal; vertical-align:middle; }
    #sispagCard .sp-t th.n, #sispagCard .sp-t td.n { text-align:right; white-space:nowrap; }
    #sispagCard .sp-cel { background:none; border:1px solid transparent; border-radius:6px; color:inherit; font:inherit; text-align:inherit; padding:4px 6px; margin:0 -6px; cursor:pointer; overflow-wrap:anywhere; }
    #sispagCard .sp-cel:hover, #sispagCard .sp-cel:focus-visible { border-color:var(--marca-amarelo); }
    #sispagCard .sp-ed { display:inline-flex; gap:4px; align-items:center; flex-wrap:wrap; } #sispagCard .sp-ed input { min-width:0; width:100%; max-width:230px; }
    #sispagCard .sp-campo { border:1px dashed var(--marca-amarelo); min-width:150px; min-height:34px; margin:2px 0; color:var(--tx-3); }
    #sispagCard .sp-mais { background:var(--marca-amarelo); border-color:var(--marca-amarelo); color:var(--bg); }
    #sispagCard .sp-mais:hover { color:var(--bg); }
    #sispagCard .sp-form { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:8px; align-items:end; border:1px solid var(--marca-amarelo); border-radius:10px; padding:12px; margin:8px 0; text-align:left; }
    #sispagCard .sp-form label { display:grid; gap:3px; font-size:12px; color:var(--tx-4); } #sispagCard .sp-form .trc-in { width:100%; max-width:none; font-size:14px; }
    #sispagCard .sp-form label[hidden] { display:none; } #sispagCard .sp-form .sp-largo { grid-column:1/-1; } #sispagCard .sp-val { display:flex; gap:8px; justify-content:flex-end; align-items:center; flex-wrap:wrap; }
    #sispagCard .sp-exc { display:grid; gap:4px; text-align:left; white-space:normal; max-width:520px; margin-left:auto; border:1px solid var(--farol-fora); border-radius:8px; padding:8px 10px; }
    #sispagCard .sp-ok { color:var(--farol-ok); font-size:12px; font-weight:700; }
    #sispagCard details.sp-arq { padding:0 12px; margin-top:6px; } #sispagCard details.sp-arq[open] { padding-bottom:12px; }
    #sispagCard summary.sp-lc { display:flex; align-items:center; gap:12px; padding:9px 0; list-style:none; font-size:14px; min-height:40px; }
    #sispagCard summary.sp-lc::-webkit-details-marker { display:none; } #sispagCard summary.sp-lc::before { content:'▸'; color:var(--tx-4); }
    #sispagCard details.sp-arq[open] > summary.sp-lc::before { content:'▾'; } #sispagCard summary.sp-lc .sp-vez { font-size:13px; color:var(--tx-3); }
    #sispagCard summary.sp-lc .sp-tot { margin-left:auto; text-align:right; } #sispagCard summary.sp-lc > b:first-of-type { min-width:96px; }
    @media (min-width:641px) { #sispagCard .sp-g { table-layout:fixed; } #sispagCard .sp-g th:nth-child(1) { width:19%; } #sispagCard .sp-g th:nth-child(2) { width:25%; } #sispagCard .sp-g th:nth-child(3) { width:17%; }
      #sispagCard .sp-g th:nth-child(4) { width:9%; } #sispagCard .sp-g th:nth-child(5) { width:12%; } #sispagCard .sp-g th:nth-child(7) { width:68px; } }
    @media (max-width:640px) {
      #sispagCard .sp-bl > details > summary { flex-wrap:wrap; gap:2px 10px; } #sispagCard .sp-bl > details > summary .sp-sit { margin-left:24px; text-align:left; flex-basis:100%; }
      #sispagCard .sp-t thead { display:none; } #sispagCard .sp-t, #sispagCard .sp-t tbody { display:block; }
      #sispagCard .sp-t tr { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:0 10px; padding:8px 0; border-bottom:1px solid var(--line-2); }
      #sispagCard .sp-t td { border:none; padding:2px 0; } #sispagCard .sp-t td:empty { display:none; } #sispagCard .sp-t td.l { grid-column:1/-1; }
      #sispagCard .sp-t td.l::before { content:attr(data-l) ' '; color:var(--tx-4); font-size:12px; } #sispagCard .sp-cel { margin:0; min-height:30px; padding:3px 4px; }
      #sispagCard .sp-g td:nth-child(1) { grid-area:1/1; margin-left:-4px; } #sispagCard .sp-g td:nth-child(5) { grid-area:1/2; } #sispagCard .sp-g td:nth-child(2) { grid-area:2/1/3/3; } #sispagCard .sp-g td:nth-child(3) { grid-area:3/1; }
      #sispagCard .sp-g td:nth-child(4) { grid-area:3/2; } #sispagCard .sp-g td:nth-child(6) { grid-area:4/1; } #sispagCard .sp-g td:nth-child(7) { grid-area:4/2; } #sispagCard .sp-g td:has(.sp-ed) { grid-column:1/-1; grid-row:auto; } #sispagCard .sp-ed input { font-size:16px; }
      #sispagCard .sp-fluxo { grid-template-columns:1fr; gap:0; }
      #sispagCard .sp-et { border-top:none; border-left:4px solid var(--line-2); padding:4px 0 4px 10px; display:flex; gap:8px; }
      #sispagCard .sp-et b { display:inline; min-width:120px; }
      #sispagCard .sp-prox { width:100%; } #sispagCard .sp-acoes { gap:4px 14px; }
    }</style>
    <div class="section-label" style="text-align:left;border-top:none;margin-top:0;padding-top:0;">Pagamentos pelo Itaú</div>${corpo}`;
}
function sispagVista(v) { SISPAG_VISTA = v; sispagCard(); }
function sispagIrDia(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d))) return;
  const fim = sispagSoma(sispagHoje(), 60); SISPAG_DIA = d > fim ? fim : d; SISPAG_VISTA = 'dia'; sispagCard();
}

// PROCESSADO = tudo pago, cancelado ou refeito. Sai da vista e fica só para consulta (dono 14/12 13:06: "ficam só como histórico pra
// consulta, não aparecem na tela pra não confundir"). Enviado sem confirmação, parcial e recusado continuam à vista. Ficha regra 28, caso s35
function sispagProcessado(x) { return x.estado === 'PAGO' || x.estado === 'NAO_TRANSMITIR'; }
function sispagJaPago(p) { return p.situacao === 'PAGO' || (p.situacao === 'REMOVIDO' && /^já saiu/.test(String(p.retorno_motivo || ''))); }
function sispagHistoricoHtml(arqs, pessoas, pix, dia) {
  if (!arqs.length && !pessoas.length) return '';
  const a = arqs.map(x => {
    const it = Array.isArray(x.itens) ? x.itens : [], pago = x.estado === 'PAGO';
    const lista = it.map(i => `<div class="sp-p"><div>${trEscH(i.favorecido || '')}<div class="sp-min">${trEscH(i.descricao || (i.data ? 'vence ' + sispagDD(i.data) : ''))}</div></div><span>${sispagRS(i.valor)}</span><span></span></div>`).join('');
    return `<div class="sp-arq"><div class="sp-topo"><span>${trEscH(sispagBlocoNome(sispagBloco(x)))} · ${trEscH(x.conta || '')}</span><span>${sispagRS(x.valor_total)}</span></div>
      <div class="sp-min">${pago ? '✓ Pago' + (x.transmitido_em ? ` · enviado ${[sispagQuando(x.transmitido_em, x.dia), trEscH(sispagQuem(x.transmitido_por))].filter(Boolean).join(' · ')}` : '') + ' · saiu no extrato' : 'Não foi enviado: ' + trEscH(x.descartado_motivo || 'cancelado')}</div>
      ${pago && lista ? sispagDet('h' + x.id, 'Ver a lista', false, lista) : ''}</div>`;
  }).join('');
  return `<section class="sp-bl">${sispagDet('hist' + dia, `Histórico do dia · ${arqs.length + pessoas.length}`, false,
    `<div class="sp-min" style="text-align:left;">Já resolvido. Só para consulta.</div>${a}${pessoas.length ? `<div class="sp-min" style="text-align:left;margin-top:10px;">Pagos fora destes arquivos · ${pessoas.length}</div>${pessoas.map(p => sispagPessoa(p)).join('')}` : ''}`)}</section>`;
}
function sispagTelaHtml(L, P, dia, hoje, W) {
  const eHoje = dia === hoje, fds = sispagFds(dia);
  const doDia = L.filter(x => x.dia === dia), vivos = doDia.filter(x => !sispagProcessado(x)), hist = doDia.filter(sispagProcessado);
  const foraPagos = P.filter(p => sispagJaPago(p) && !doDia.some(x => x.id === p.remessa_id && x.estado !== 'NAO_TRANSMITIR'));
  const banco = vivos.filter(x => ['TRANSMITIDO', 'AGENDADO'].includes(x.estado) || (x.estado === 'PARCIAL' && x.transmitido_em)).length;
  const comela = vivos.filter(x => !x.bloqueio && ['PRONTO_PARA_CONFERIR', 'PRONTO_PARA_ENVIO', 'BAIXADO'].includes(x.estado) || ['REJEITADO', 'NAO_APARECEU'].includes(x.estado)).length;
  // dia anterior ainda aberto: só um aviso com um clique, nunca misturado com o dia escolhido
  const antes = L.filter(x => x.dia < hoje && x.dia !== dia && !x.resolvido && !['TRANSMITIDO', 'AGENDADO'].includes(x.estado) && !(x.estado === 'PARCIAL' && x.transmitido_em));
  const total = vivos.reduce((a, x) => a + Number(x.valor_total || 0), 0);
  return `<div id="sispagTesteUnico"></div><div class="sp-dia"><button type="button" class="preset-btn" onclick="sispagIrDia('${sispagSoma(dia, -1)}')" aria-label="dia anterior">◀</button>
      <b>${sispagDiaNome(dia)}</b><button type="button" class="preset-btn" onclick="sispagIrDia('${sispagSoma(dia, 1)}')" aria-label="dia seguinte">▶</button>
      <input type="date" class="trc-in" value="${dia}" max="${sispagSoma(hoje, 60)}" onchange="sispagIrDia(this.value)" aria-label="escolher o dia do pagamento">
      ${eHoje ? '<span class="sp-min">hoje</span>' : `<button type="button" class="preset-btn active" onclick="sispagIrDia('${hoje}')">Ir para hoje</button>`}
      <button type="button" class="sp-link" onclick="sispagVista('quem')">Quem recebe</button>
      ${eHoje && !fds ? '<button type="button" class="preset-btn" onclick="sispagAbrirIncluir()">＋ Incluir Pix avulso</button>' : ''}</div>
    <div style="text-align:left;font-size:14px;margin-bottom:12px;">${vivos.length ? `${eHoje ? 'Hoje' : 'Em ' + sispagDD(dia)}: <b>${vivos.length} arquivo${vivos.length === 1 ? '' : 's'} · ${sispagRS(total)}</b>${comela ? ` · <b style="color:var(--marca-laranja);">${comela} esperando você</b>` : ''}${banco ? ` · ${banco} esperando o banco` : ''}` : hist.length ? '<b>Nada pendente neste dia.</b> O que já foi resolvido está no Histórico do dia.' : '<b>Nenhum arquivo neste dia.</b>'}
      ${fds ? '<div class="sp-min">Sábado e domingo saem só os motoboys. O que for pago no fim de semana aparece no extrato na segunda.</div>' : ''}</div>
    ${eHoje ? (window._sispagFut || []).map(x => `<div class="sp-min" style="text-align:left;margin-bottom:10px;">Marcado para ${sispagDiaNome(x.dia)}: ${x.n} pagamento${x.n > 1 ? 's' : ''} · ${sispagRS(x.total)} <button type="button" class="sp-link" onclick="sispagIrDia('${x.dia}')">Ver</button></div>`).join('') : ''}${SISPAG_BLOCOS.map(b => sispagBlocoHtml(b, vivos, P.filter(p => !hist.some(x => x.estado === 'PAGO' && x.id === p.remessa_id)), dia, eHoje, fds, W || [], { doDia, antes, todos: P })).join('')}
    <datalist id="sispagFavLista"></datalist>${sispagHistoricoHtml(hist, foraPagos, P, dia)}`;
}
function sispagBlocoNome(b) { return (SISPAG_BLOCOS.find(x => x[0] === b) || ['', ''])[1]; }
function sispagDet(chave, titulo, aberto, corpo) {
  const ab = SISPAG_ABERTOS.has(chave) ? SISPAG_ABERTOS.get(chave) : aberto;
  return `<details${ab ? ' open' : ''} data-k="${trEscH(chave)}" ontoggle="SISPAG_ABERTOS.set(this.dataset.k, this.open)"><summary>${titulo}</summary>${corpo}</details>`;
}
function sispagSemChave(p) { return p.situacao === 'PROPOSTO' && p.remessa_id == null && p.pronto !== 'chave' && p.pronto !== 'conta do extrato'; }

// um bloco (Motoboys, Taxas, Boletos de outro CNPJ, Pix avulsos): total, quantidade e um cartão por conta
function sispagSituacao(arqs, soltos, mudou, antes) {   // o que falta neste bloco, legível com ele fechado
  const n = (f) => arqs.filter(f).length, s = [], conta = (q, um) => { if (q) s.push(`${q} ${um}`); };
  conta(n(x => x.bloqueio), 'parado'); conta(n(x => !x.bloqueio && x.estado === 'PRONTO_PARA_CONFERIR'), 'para conferir');
  conta(n(x => !x.bloqueio && x.estado === 'PRONTO_PARA_ENVIO'), 'para baixar'); const bx = n(x => !x.bloqueio && x.estado === 'BAIXADO'); conta(bx, bx > 1 ? 'baixados, falta marcar Enviei' : 'baixado, falta marcar Enviei');
  conta(n(x => ['REJEITADO', 'NAO_APARECEU', 'PAGO_COM_REJEITADO'].includes(x.estado)), 'com recusa'); conta(soltos.filter(sispagSemChave).length, 'fora, sem chave Pix');
  conta(mudou, 'com valor mudado depois de baixar'); conta(antes, 'de outro dia em aberto');
  const pede = s.length > 0;
  conta(n(x => !x.bloqueio && x.estado === 'ESPERANDO_ROBO'), 'o robô está refazendo'); conta(n(x => ['TRANSMITIDO', 'AGENDADO', 'PARCIAL'].includes(x.estado)), 'esperando o banco');
  return [pede, s.join(' · ')];
}
// valor que mudou na tela Pagar motoboys DEPOIS de o arquivo ser baixado (caso real 23/12: lanche devolvido às 16h, arquivo das 15:17).
// O arquivo não muda; ela precisa saber antes de transmitir. O valor que ela mesma trocou não conta.
function sispagMudouDepois(doDia, P) {
  const bx = new Map(doDia.filter(x => x.baixado_em && !x.transmitido_em && x.estado === 'BAIXADO').map(x => [Number(x.id), x]));
  return P.filter(p => p.origem === 'MOTOBOY' && bx.has(Number(p.remessa_id)) && !p.alterado_por && p.valor_tela != null && Math.abs(Number(p.valor_tela) - Number(p.valor)) > 0.004)
    .map(p => ({ p, x: bx.get(Number(p.remessa_id)) }));
}
// os avisos do arquivo ficam só no bloco dele, nunca repetidos em cima da grade (dono qua 23/12/2026 16:16)
function sispagAvisosBloco(arqs, mudou, antes) {
  const conta = (x) => `<b>${trEscH(x.conta || '')}</b>`;
  const par = arqs.filter(x => x.bloqueio && !x.transmitido_em && !/já passou/.test(x.bloqueio)).map(x => `<div>⛔ ${conta(x)}: ${trEscH(x.bloqueio)}.</div>`);
  const ref = arqs.filter(x => !x.bloqueio && x.estado === 'ESPERANDO_ROBO').map(x => `<div>⏳ ${conta(x)}: a lista mudou. O robô refaz o arquivo${x.refazer_ate ? ' até ' + sispagQuando(x.refazer_ate, x.dia) : ' em até 5 min'} e você confere de novo.</div>`);
  const mud = mudou.map(({ p, x }) => `<div>⚠ <b>${trEscH(sispagQuemTrabalhou(p) || p.favorecido || 'sem nome')}</b>: ${sispagRS(p.valor)} no arquivo, o certo agora é ${sispagRS(p.valor_tela)}. Mudou depois de baixar.${sispagExcluiArq(x) ? ` <button type="button" class="sp-link" onclick="sispagRefazBaixado(${Number(x.id)}, this)">Não enviei, refazer o arquivo</button>` : ''}</div>`);
  const topo = par.concat(ref, mud).join('');
  return (topo ? `<div class="sp-aviso" style="border-color:var(--farol-fora);margin-top:8px;"><div style="flex:1 1 300px;display:grid;gap:4px;">${topo}</div>
      <span class="sp-acoes"><button type="button" class="preset-btn active" onclick="sispagAtualizar(this)">↻ Atualizar</button><span class="sp-min">atualizado às ${SISPAG_LIDO}</span></span></div>` : '')
    + antes.map(x => `<div class="sp-aviso" style="margin-top:8px;"><span>⚠ <b>${sispagDiaNome(x.dia)}</b> ficou aberto: ${trEscH(x.conta || '')} · ${sispagRS(x.valor_total)}</span>
      <button type="button" class="preset-btn" onclick="sispagIrDia('${x.dia}')">Ver ${sispagDD(x.dia)}</button></div>`).join('');
}
function sispagLembra(k, aberto) {   // a escolha de abrir ou fechar vale para o dia, só neste navegador
  const ch = 'sispag-blocos';
  let m = {};
  try { m = JSON.parse(localStorage.getItem(ch) || '{}'); if (m.dia !== sispagHoje()) m = { dia: sispagHoje() }; } catch (e) { m = {}; }
  if (aberto === undefined) return m[k];
  m[k] = aberto;
  try { localStorage.setItem(ch, JSON.stringify(m)); } catch (e) { /* sem memória: abre só o que pede ação */ }
}
function sispagBlocoHtml([k, nome, um, vazio], vivos, P, dia, eHoje, fds, W, { doDia = [], antes = [], todos = [] } = {}) {
  const arqs = vivos.filter(x => sispagBloco(x) === k), pix = k === 'BOLETOS' ? [] : P.filter(p => sispagBloco(p) === k);
  const soltos = pix.filter(p => p.situacao === 'PROPOSTO' && !arqs.some(x => x.id === p.remessa_id));   // ainda fora de arquivo (sem chave, ou o robô inclui)
  const foraJa = pix.filter(p => p.situacao === 'REMOVIDO' && !sispagJaPago(p) && !/^paga na quarta/.test(String(p.retorno_motivo || '')));
  const semana = k !== 'TAXAS' ? '' : W.map(w => `<div class="sp-p"><div>${trEscH(w.nome)}<div class="sp-min">Paga na quarta, ${sispagDD(w.quarta)}${w.dias ? ' · dias ' + trEscH(w.dias) : ''}</div>${w.falta ? `<div class="sp-nao">Ponto incompleto em ${trEscH(w.falta)}: sem esse dia a semana não fecha</div>` : ''}</div><b>${sispagRS(w.valor)}</b><span></span></div>`).join('');
  const semChave = soltos.filter(sispagSemChave), robo = soltos.filter(p => !sispagSemChave(p));
  const mudou = k === 'MOTOBOYS' ? sispagMudouDepois(doDia, todos) : [], velhos = antes.filter(x => sispagBloco(x) === k);
  const contas = [...new Set(arqs.map(x => x.conta).concat(robo.map(p => p.conta)))].sort((a, b) => SISPAG_CONTAS.indexOf(a) - SISPAG_CONTAS.indexOf(b));
  const qtd = arqs.length ? arqs.reduce((a, x) => a + (Number(x.qtd_pagamentos) || 0), 0) : soltos.length;   // o mesmo total do topo: só o que está em arquivo
  const tot = arqs.length ? arqs.reduce((a, x) => a + Number(x.valor_total || 0), 0) : soltos.reduce((a, p) => a + Number(p.valor || 0), 0);
  const nada = sispagNadaTxt(k, eHoje, fds, vazio);
  const cartoes = contas.map(c => {
    const a = arqs.filter(x => x.conta === c), s = robo.filter(p => p.conta === c);
    return a.map((x, n) => sispagArquivoHtml(x, pix, n === a.length - 1 ? s : [], k, dia, eHoje)).join('')
      || sispagLinhaConta('sol' + k + c, c, dia > sispagHoje() ? 'o arquivo sai no dia' : 'sem arquivo ainda', `${s.length} · ${sispagRS(s.reduce((t, p) => t + Number(p.valor || 0), 0))}`, 0, sispagSoltosHtml(s));
  }).join('');
  const [pede, sit] = sispagSituacao(arqs, soltos, mudou.length, velhos.length), chave = k + '|' + dia, lembrado = sispagLembra(chave), aberto = lembrado === undefined ? pede : lembrado;
  return `<section class="sp-bl" id="sispagBl${k}"><details${aberto ? ' open' : ''}><summary onclick="sispagLembra('${chave}', !this.parentNode.open)"><b>${nome}</b><span>${qtd ? `${qtd} ${um}${qtd > 1 && um !== 'Pix' ? 's' : ''} · <b style="font-size:inherit;">${sispagRS(tot)}</b>` : '<span class="sp-min">nada neste dia</span>'}</span>${k === 'TAXAS' && dia >= sispagHoje() ? '<button type="button" class="preset-btn sp-mais" onclick="event.preventDefault();event.stopPropagation();sispagTaxaAbrir(this)">＋ Incluir taxa</button>' : ''}
      <span class="sp-sit"${pede ? ' style="color:var(--marca-laranja);font-weight:700;"' : ''}>${sit}</span>${eHoje ? sispagTodosHtml(k, arqs) : ''}${sispagEnviadoHtml(arqs)}</summary>
    ${sispagAvisosBloco(arqs, mudou, velhos)}${sispagForaHtml(semChave)}
    ${eHoje && !fds && k === 'AVULSOS' ? sispagIncluirHtml(k) : ''}
    ${cartoes || semChave.length ? cartoes :`<div class="sp-min" style="text-align:left;margin-top:6px;">${nada}</div>`}
    ${semana ? `<div style="text-align:left;margin-top:12px;"><div class="sp-min">Recebem por semana · valor até agora</div>${semana}</div>` : ''}
    ${foraJa.length ? sispagDet('ja' + k + dia, `Excluídos · ${foraJa.length} (desfazer aqui)`, false, sispagTabela(foraJa)) : ''}
    ${k === 'BOLETOS' ? '<div id="sispagTirados"></div>' : ''}</details></section>`;
}
// tudo por chave Pix (dono qua 23/12/2026 13:15, regra 68): quem está fora do arquivo aparece no bloco do seu tipo, com o total, o campo
// da chave aberto, o valor editável e o Excluir (dono 16:16: "somente o aviso no proprio bloco de cada tipo de arquivo"). Casos s74 e s78
function sispagForaHtml(sem) {
  if (!sem.length) return '';
  const pes = new Set(sem.map(sispagPessoaChave)).size, tot = sem.reduce((t, p) => t + Number(p.valor || 0), 0);
  return `<div class="sp-fora" style="border:2px solid var(--farol-fora);border-radius:10px;padding:10px 12px;margin-top:8px;text-align:left;"><div style="display:flex;justify-content:space-between;gap:10px;"><span class="sp-nao">⛔ Fora do arquivo · ${pes} pessoa${pes > 1 ? 's' : ''}</span><b>${sispagRS(tot)}</b></div>
    <div class="sp-min">Falta a chave Pix. Só a chave: o nome vem da própria linha, e ela fica gravada para os próximos arquivos. Não é para pagar? Exclua.</div>${sispagSemChaveTabela(sem)}</div>`;
}
function sispagCampoChave(p) {   // o campo na própria linha; chave que já está no cadastro de motoboys vem escrita, só para confirmar
  const s = p.chave_sugerida;
  return `<button type="button" class="sp-cel sp-campo" title="clique para pôr a chave Pix" onclick="sispagEditar(${Number(p.id)}, 'chave', this)">${s ? `<b>${trEscH(sispagChaveMostra(s))}</b><div class="sp-min">do cadastro de motoboys · clique para confirmar</div>` : 'Chave Pix…'}</button>`;
}
async function sispagPelaConta(ids, bt) {   // saída de emergência: só desta vez, com 2º clique; fica registrado quem mandou
  if (bt.dataset.ok !== '1') { bt.dataset.ok = '1'; bt.textContent = 'Confirmar: pagar pela conta só desta vez (o banco pode recusar)'; return; }
  bt.disabled = true;
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('sispag_pix_pela_conta', { p_ids: ids, p_sim: true });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou: ' + (await trErroDe(r)), () => sispagPelaConta(ids, bt)); return; }
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}: vai pela conta só desta vez. O robô refaz o arquivo em até 5 min e você confere de novo.`);
  sispagCard();
}
async function sispagRecusou(id, bt) {   // o Bankline mostrou "Chave não encontrada": o Pix volta para o campo e a chave sai do cadastro
  if (bt.dataset.ok !== '1') { bt.dataset.ok = '1'; bt.textContent = 'Confirmar: o banco recusou, não pagou'; return; }
  bt.disabled = true;
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('sispag_chave_recusou', { p_id: id });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou: ' + (await trErroDe(r)), () => sispagRecusou(id, bt)); return; }
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}. A chave saiu do cadastro e o pagamento voltou para o campo da chave.`);
  sispagCard();
}
function sispagSoltosHtml(S) {   // com chave, esperando a próxima volta do robô (quem está sem chave aparece no alto do bloco)
  const robo = S.filter(p => !sispagSemChave(p));
  return robo.length ? `<div class="sp-min" style="margin-top:10px;">${SISPAG_DIA > sispagHoje() ? 'Marcados para este dia' : 'O robô coloca no arquivo na próxima volta'} · ${robo.length}</div>${sispagTabela(robo)}` : '';
}

// as cinco etapas, com hora e quem fez; a da vez em amarelo
function sispagFluxoHtml(x) {
  const pago = x.estado === 'PAGO' || x.estado === 'PAGO_COM_REJEITADO';
  const et = [['Gerado', x.gerado_em, 'robô', true], ['Conferido', x.conferida_em, sispagQuem(x.conferida_por), !!x.conferida_em || pago], ['Baixado', x.baixado_em, sispagQuem(x.baixado_por), !!x.baixado_em || pago],
    ['Enviado ao banco', x.transmitido_em, sispagQuem(x.transmitido_por), !!x.transmitido_em || pago], ['Pago', pago ? x.retorno_em : null, pago ? 'saiu no extrato' : Number(x.n_pagos) ? `${x.n_pagos} de ${x.n_itens} no extrato` : '', pago]];
  const vez = et.findIndex(e => !e[3]);
  return `<div class="sp-fluxo">${et.map(([n, t, q, f], i) => `<div class="sp-et${f ? ' feita' : i === vez ? ' vez' : ''}"><b>${f ? '✓ ' : ''}${n}</b><span>${f ? [sispagQuando(t, x.dia), trEscH(q)].filter(Boolean).join(' · ') || 'pelo extrato' : trEscH(q) || (i !== vez ? '' : n === 'Pago' ? 'esperando o extrato' : 'agora')}</span></div>`).join('')}</div>`;
}
// só o próximo passo em destaque; o resto é link pequeno
function sispagAcao(x, eHoje) {
  const id = Number(x.id), prox = (t, f) => `<button type="button" class="preset-btn active sp-prox" onclick="${f}(${id}, this)">${t}</button>`;
  const nao = `<span><button type="button" class="sp-link" onclick="sispagNaoVouAbrir(${id}, this)">Não vou enviar</button></span>`;
  const passado = x.dia < sispagHoje() && !x.transmitido_em;
  if (sispagProcessado(x)) return '';
  const esperando = x.transmitido_em || x.estado === 'AGENDADO', travado = x.bloqueio && !esperando && !/já passou/.test(x.bloqueio);   // a trava vem antes de qualquer botão
  if (travado) return `<span class="sp-nao">⛔ Parado: o motivo está no alto deste bloco.</span>${x.baixado_em ? `<span>${nao}<button type="button" class="sp-link" onclick="sispagEnviei(${id}, this)">Já enviei</button></span>` : ''}`;
  if (passado && !Number(x.n_pagos)) {
    const tras = sispagEhBoleto(x) ? '<span class="sp-nao">Boleto deste dia não foi enviado: pague pelo site do banco.</span>' : prox('Trazer para hoje', 'sispagTrazer');
    return x.baixado_em ? `${prox('Enviei ao banco', 'sispagEnviei')}<span>Se não enviou: ${tras.replace(' active sp-prox', '')}</span>` : `<span class="sp-min" style="flex-basis:100%;">Não foi enviado no dia ${sispagDD(x.dia)}.</span>${tras}${nao}`;
  }
  switch (x.estado) {
    case 'PRONTO_PARA_CONFERIR': return prox('Conferi a lista', 'sispagConferir') + nao;
    case 'ESPERANDO_ROBO': return '<span class="sp-min">⏳ O robô está refazendo este arquivo (aviso no alto do bloco).</span>';
    case 'PRONTO_PARA_ENVIO': return sispagUnico(x.dia) ? `<span class="sp-min" style="flex-basis:100%;">✓ Conferido. Baixe no botão <b>Baixar o arquivo do tipo</b>, no topo deste bloco (um arquivo só, com todas as contas).</span>${nao}` : prox('Baixar arquivo', 'sispagBaixar') + nao;
    case 'BAIXADO': if (sispagUnico(x.dia) && x.arquivo_tipo) return `<span class="sp-min" style="flex-basis:100%;">Vai no arquivo do tipo <b style="user-select:all;">${trEscH(x.arquivo_tipo)}</b> (um lote desta conta). Envie pelo mesmo acesso do Bankline (grupo), em Transmissão de arquivos (não a de teste). Depois volte aqui.</span>${prox('Enviei ao banco', 'sispagEnviei')}<span>${nao}</span>`;
      return `<span class="sp-min" style="flex-basis:100%;">Envie o arquivo <b style="user-select:all;">${trEscH(x.nome_arquivo || '')}</b> pelo mesmo acesso do Bankline (grupo), em Transmissão de arquivos (não a de teste); não precisa trocar de conta. Depois volte aqui.</span>${prox('Enviei ao banco', 'sispagEnviei')}
      <span><button type="button" class="sp-link" onclick="sispagBaixar(${id}, this)">Baixar de novo</button>${nao}</span>`;
    case 'NAO_APARECEU': case 'REJEITADO': return `<span class="sp-nao" style="flex-basis:100%;">${x.estado === 'REJEITADO' ? 'O banco recusou parte dos pagamentos.' : 'Enviado, mas não saiu no extrato.'}</span>
      <label class="preset-btn active sp-prox" style="cursor:pointer;">Anexar a resposta do banco (.RET)<input type="file" accept=".ret,.RET,.txt" style="display:none;" onchange="sispagRetornoAnexar(this)"></label>`;
    case 'AGENDADO': return '<span><b>O banco aceitou.</b> <span class="sp-min">Falta sair no extrato.</span></span>';
    default: return x.transmitido_em ? `<span><b>Enviado ao banco às ${sispagQuando(x.transmitido_em, x.dia)}.</b> <span class="sp-min">O extrato confirma sozinho${sispagFds(x.dia) ? ' na segunda' : ''}.</span>${sispagPodeDesfazer(x) ? ' ' + sispagDesfazerHtml([x.id]) : ''}</span>` : '';
  }
}
function sispagArquivoHtml(x, pix, soltos, k, dia, eHoje) {
  const meus = pix.filter(p => p.remessa_id === x.id), it = Array.isArray(x.itens) ? x.itens : [];
  const serv = sispagServicos(meus.length ? meus : it.map(i => ({ ...i, grupo: x.grupo })), k);
  const conferir = x.estado === 'PRONTO_PARA_CONFERIR';
  const dif = (x.avisos || []).filter(a => /rejeitado no retorno/.test(String(a)));
  const lista = k === 'BOLETOS' || !meus.length
    ? `<table class="sp-t"><thead><tr><th>${k === 'BOLETOS' ? 'Quem recebe' : 'Favorecido'}</th><th>${k === 'BOLETOS' ? 'Vencimento' : 'Pagamento'}</th><th class="n">Valor</th><th></th></tr></thead><tbody>${it.map(i => `<tr><td>${trEscH(i.favorecido || '')}</td><td class="sp-min">${trEscH(i.data ? sispagDD(i.data) : '')}</td><td class="n"><b>${sispagRS(i.valor)}</b></td>
        <td class="n">${k === 'BOLETOS' && i.linha && eHoje && (!x.baixado_em || sispagExcluiArq(x)) ? `<button type="button" class="sp-link" data-linha="${trEscH(i.linha)}" onclick="sispagExcluir(${Number(x.id)}, this, this.dataset.linha)">Excluir</button>` : ''}</td></tr>`).join('')}</tbody></table>`
    : sispagTabela(meus);
  const n = Number(x.qtd_pagamentos) || 0;
  const faltou = ['PARCIAL', 'REJEITADO', 'PAGO_COM_REJEITADO', 'NAO_APARECEU'].includes(x.estado) ? it.filter(i => !i.pago_extrato_id) : [];
  return sispagLinhaConta('arq' + x.id, x.conta, sispagVezTxt(x), `${n} pagamento${n === 1 ? '' : 's'} · ${sispagRS(x.valor_total)}`, soltos.filter(sispagSemChave).length, `
    ${serv ? `<div class="sp-min">${serv}</div>` : ''}${sispagFluxoHtml(x)}
    ${dif.map(a => `<div style="color:var(--farol-perto);font-size:13px;">⚠ ${trEscH(String(a).replace('rejeitado no retorno', 'recusado pelo banco'))}</div>`).join('')}
    ${faltou.length ? `<div class="sp-nao" style="margin-bottom:6px;">Faltou sair: ${faltou.map(i => `${trEscH(String(i.favorecido || 'sem nome').replace(/^[\d.\/-]+ /, ''))} ${sispagRS(i.valor)}`).join(', ')}</div>` : ''}
    ${conferir && !x.bloqueio ? '<div class="sp-min">Confira a lista antes de baixar. Para corrigir, clique no campo.</div>' : ''}${lista}
    <div class="sp-acoes">${sispagAcao(x, eHoje)}</div>${sispagSoltosHtml(soltos)}`);
}
// uma linha fina por conta (conta · etapa da vez · quantidade e total); um clique abre a lista por pessoa (dono 18/12 02:27)
function sispagLinhaConta(chave, conta, vez, total, semChave, corpo) {
  const ab = SISPAG_ABERTOS.has(chave) ? SISPAG_ABERTOS.get(chave) : false;
  return `<details class="sp-arq"${ab ? ' open' : ''} data-k="${trEscH(chave)}" ontoggle="SISPAG_ABERTOS.set(this.dataset.k, this.open)"><summary class="sp-lc">
    <b>${trEscH(conta || '')}</b><span class="sp-vez">${vez}</span>${semChave ? `<span class="sp-nao">${semChave} sem chave</span>` : ''}<b class="sp-tot">${total}</b></summary>${corpo}</details>`;
}
function sispagVezTxt(x) {   // a etapa da vez, legível com a linha fechada
  if (x.bloqueio && !x.transmitido_em && !/já passou/.test(x.bloqueio)) return '<span style="color:var(--farol-fora);">⛔ parado</span>';
  if (x.estado === 'ESPERANDO_ROBO') return '⏳ robô refazendo';
  if (['REJEITADO', 'NAO_APARECEU', 'PAGO_COM_REJEITADO'].includes(x.estado)) return '<span style="color:var(--farol-fora);">com recusa</span>';
  if (x.transmitido_em || x.estado === 'AGENDADO' || x.estado === 'PARCIAL') return 'esperando o banco';
  if (x.baixado_em) return '<span style="color:var(--marca-amarelo);">enviar ao banco</span>';
  if (x.conferida_em) return '<span style="color:var(--marca-amarelo);">baixar</span>';
  return '<span style="color:var(--marca-amarelo);">conferir</span>';
}
async function sispagAtualizar(bt) {   // reconsulta e diz a hora: "já valeu?" sem recarregar a página
  if (bt) { bt.disabled = true; bt.textContent = 'Atualizando…'; }
  await sispagCard();
  avisoAcao('ok', `✓ Atualizado às ${SISPAG_LIDO}.`);
}
function sispagAbrirIncluir() {   // o botão do topo abre o bloco Pix avulsos já no "Incluir"
  const bl = document.querySelector('#sispagBlAVULSOS > details'), inc = document.querySelector('#sispagCard details[data-k="incAVULSOS"]');
  if (bl) { bl.open = true; sispagLembra('AVULSOS|' + SISPAG_DIA, true); }
  if (inc) { inc.open = true; SISPAG_ABERTOS.set('incAVULSOS', true); inc.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = inc.querySelector('input,select'); if (f) setTimeout(() => f.focus(), 300); }
}
function sispagNadaTxt(k, eHoje, fds, vazio) {   // de onde vem cada arquivo e quando fica pronto (dono 18/12 02:27)
  if (fds && k !== 'MOTOBOYS') return 'No fim de semana não sai; fica para o dia útil.';
  if (!eHoje) return vazio;
  return {
    MOTOBOYS: 'Ainda nada. Vem do Pagar motoboys de ontem, com o mesmo valor, quando as entregas fecham no TrackEat (depois das 05:00). Acerto lançado lá muda o arquivo sozinho.',
    TAXAS: 'Ainda nada. Vem do Ponto das taxas de ontem (horas × valor da hora da loja); o dia do ponto vira às 06:00. Ponto sem saída fica fora e aparece aqui.',
    BOLETOS: 'Nenhum vence hoje. Entra o boleto emitido para outro CNPJ ou CPF (o DDA das lojas não mostra), lido do e-mail de cobrança, no dia do vencimento, pela conta do título no Saipos.',
  }[k] || vazio;
}
// uma pessoa: nome, dia do serviço, valor; corrigir fica atrás do "corrigir"
// ---------- a grade: cada campo se corrige clicando nele (dono 14/12 14:15). Enter grava, Esc desiste. Regra 31 e 32 da ficha.
function sispagQuemTrabalhou(p) { return p.pessoa || (p.origem === 'MANUAL' ? p.descricao || '' : String(p.descricao || '').replace(/^(motoboy|taxa|taxas?) /i, '').replace(/,? (\d{2}\/\d{2} \(.*|semana: .*)$/, '')); }
function sispagTrabalho(p) {   // dia trabalhado e quantidade, em cinza
  const d = String(p.descricao || ''), s = sispagServico(p), n = /\((\d+ entregas|[^)]*×[^)]*|\d+ dias)\)/.exec(d), w = /semana: dias ([\d, ]+)/.exec(d);
  return [w ? 'dias ' + w[1].trim() : s ? sispagDD(s) : '', n ? n[1] : ''].filter(Boolean).join(' · ');
}
function sispagChaveMostra(c) {
  const s = String(c || ''), d = s.replace(/\D/g, '');
  if (/^[\d.\-\/ ]+$/.test(s)) return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : s;
  return /^\+55/.test(s) ? `+55 ${d.slice(2, 4)} ${d.slice(4)}` : s;
}
function sispagMexe(p) { return p.pode_mexer !== false && p.situacao === 'PROPOSTO' && SISPAG_DIA >= sispagHoje(); }
function sispagPessoa(p) {   // só leitura, para o Histórico
  const nota = p.situacao === 'PAGO' ? '<div style="color:var(--farol-ok);font-size:12.5px;">✓ saiu no extrato</div>' : p.retorno_motivo ? `<div style="color:var(--farol-ok);font-size:12.5px;">${trEscH(String(p.retorno_motivo).charAt(0).toUpperCase() + String(p.retorno_motivo).slice(1))}</div>` : '';
  return `<div class="sp-p"><div>${trEscH(String(p.favorecido || sispagQuemTrabalhou(p)).replace(/^[\d.\/-]+ /, ''))}<div class="sp-min">${trEscH(p.descricao || '')}</div>${nota}</div><b>${sispagRS(p.valor)}</b><span></span></div>`;
}
function sispagTabela(P) {
  const cel = (p, c, txt, cls, rot) => {
    const g = SISPAG_GRAVOU.get(p.id + c), ok = g && Date.now() - g < 120000 ? ' <span class="sp-ok">✓ gravado</span>' : '';
    return `<td class="${cls}"${rot ? ` data-l="${rot}"` : ''}>${sispagMexe(p) ? `<button type="button" class="sp-cel" title="clique para corrigir" onclick="sispagEditar(${Number(p.id)}, '${c}', this)">${txt}</button>` : txt}${ok}</td>`;
  };
  const linhas = P.slice().sort((a, b) => sispagServico(a).localeCompare(sispagServico(b)) || sispagQuemTrabalhou(a).localeCompare(sispagQuemTrabalhou(b))).map(p => {
    const calc = p.valor_tela != null ? Number(p.valor_tela) : p.valor_robo != null ? Number(p.valor_robo) : null;
    const dif = calc != null && calc > 0 && p.situacao === 'PROPOSTO' && Math.abs(calc - Number(p.valor)) > 0.004;
    const tirado = p.situacao === 'REMOVIDO', rec = p.situacao === 'PROPOSTO' && p.retorno_motivo && !/^já saiu/.test(p.retorno_motivo);
    const hist = (p.edicoes || []).map(e => `${{ pessoa: 'nome', favorecido: 'favorecido', chave: 'chave', data: 'data', valor: 'valor' }[e.campo] || e.campo}: de ${e.de || 'vazio'} para ${e.para} (${sispagQuem(e.por)}, ${sispagQuando(e.em, '')})`).join('\n');
    return `<tr>${cel(p, 'pessoa', `<b>${trEscH(sispagQuemTrabalhou(p) || 'sem nome')}</b>`, '', '')}${cel(p, 'favorecido', p.favorecido ? trEscH(String(p.favorecido).replace(/^[\d.\/-]+ /, '')) : '<span class="sp-nao">quem recebe?</span>', 'l', 'recebe:')}
      ${cel(p, 'chave', p.chave ? trEscH(sispagChaveMostra(p.chave)) : p.pronto === 'conta do extrato' ? `<span title="O extrato do Itaú não traz a chave. O Pix cai na mesma conta que recebeu o último Pix desta pessoa.">Pix · ${trEscH(SISPAG_BANCOS[p.ispb] || 'conta')}${p.conta_fim ? ' ••' + trEscH(p.conta_fim) : ''}${p.ultimo_pix ? `<div class="sp-min">conta tirada do Pix de ${sispagDD(String(p.ultimo_pix).slice(0, 10))}</div>` : ''}</span>` : '<span class="sp-nao">pôr a chave</span>', 'l', 'chave:').replace('</td>', !p.chave && p.pronto === 'conta do extrato' && sispagMexe(p) ? `${sispagCampoChave(p)}</td>` : p.chave && p.situacao === 'PROPOSTO' && (window._sispagL || []).some(x => x.id === p.remessa_id && x.transmitido_em && !Number(x.n_pagos)) ? `<div><button type="button" class="sp-link" onclick="sispagRecusou(${Number(p.id)}, this)">o banco recusou esta chave</button></div></td>` : '</td>')}${cel(p, 'data', sispagDD(p.dia || SISPAG_DIA), 'l', 'paga em:')}
      ${cel(p, 'valor', `<b${tirado ? ' style="color:var(--tx-4);"' : ''}>${sispagRS(p.valor)}</b>`, 'n', '').replace('</td>', dif ? `<div class="sp-min" style="color:var(--farol-perto);">calculado ${sispagRS(calc)}</div></td>` : '</td>')}
      <td class="sp-min l" data-l="trabalho:">${trEscH(sispagTrabalho(p))}${rec ? `<div class="sp-nao">recusado pelo banco: ${trEscH(p.retorno_motivo)}</div>` : ''}${tirado && p.alterado_por ? `<div>excluído por ${trEscH(sispagQuem(p.alterado_por))}</div>` : ''}${hist ? `<div title="${trEscH(hist)}">corrigido por ${trEscH([...new Set(p.edicoes.map(e => sispagQuem(e.por)))].join(', '))}</div>` : ''}</td>
      <td class="n">${sispagMexe(p) ? `<button type="button" class="sp-link" onclick="sispagExcluir(${Number(p.id)}, this)">Excluir</button>` : sispagExcluiBaixado(p) ? `<button type="button" class="sp-link" onclick="sispagExcluir(${Number(p.id)}, this)">Excluir</button>` : tirado && p.pode_mexer !== false && SISPAG_DIA >= sispagHoje() ? `<button type="button" class="sp-link" onclick="sispagPixTirar(${Number(p.id)}, false, this)">Devolver</button>` : ''}</td></tr>`;
  }).join('');
  return `<table class="sp-t sp-g"><thead><tr><th>Pessoa</th><th>Favorecido</th><th>Chave Pix</th><th>Pagamento</th><th class="n">Valor</th><th>Trabalho</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`;
}
// sem chave: uma linha por PESSOA, com o total e a chave; o nome vem da linha (dono sex 18/12/2026 15:55: "precisa colocar o nome
// também? ou só a chave PIX já é suficiente?"). A chave gravada vale para todas as linhas dela (sispag_pix_editar junta). Regra 56, s61.
function sispagPessoaChave(p) { return p.favorecido_id ? 'f' + p.favorecido_id : p.pessoa_id ? 'r' + p.pessoa_id : 'i' + p.id; }
function sispagRotulo(p) {   // "13º 2ª parcela", "Adiantamento", ou o título
  const d = String(p.descricao || '').toUpperCase();
  return /^13 SALARIO/.test(d) ? '13º' + (/2A PARCELA/.test(d) ? ' 2ª parcela' : /1A PARCELA/.test(d) ? ' 1ª parcela' : '') + (/POR FORA/.test(d) ? ' por fora' : '')
    : /^ADIANTAMENTO/.test(d) ? 'Adiantamento' : /^SALARIO/.test(d) ? 'Salário' + (/POR FORA/.test(d) ? ' por fora' : '') : String(p.descricao || '').replace(/\s*\(parc\.[^)]*\)/i, '');
}
function sispagSemChaveTabela(S) {
  const G = new Map();
  S.forEach(p => { const k = sispagPessoaChave(p); if (!G.has(k)) G.set(k, []); G.get(k).push(p); });
  const linhas = [...G.values()].map(L => {
    const p = L[0], tot = L.reduce((t, x) => t + Number(x.valor || 0), 0), nome = p.favorecido || p.nome_linha;
    const g = SISPAG_GRAVOU.get(p.id + 'chave'), ok = g && Date.now() - g < 120000 ? ' <span class="sp-ok">✓ gravado</span>' : '';
    const fav = nome ? `<b>${trEscH(String(nome).replace(/^[\d.\/-]+ /, ''))}</b>` : sispagMexe(p) ? `<button type="button" class="sp-cel" title="clique para escrever quem recebe" onclick="sispagEditar(${Number(p.id)}, 'favorecido', this)"><span class="sp-nao">quem recebe?</span></button>` : '';
    const conta = L.filter(x => x.conta_serve && !x.pela_conta).map(x => Number(x.id));
    const ch = (sispagMexe(p) ? sispagCampoChave(p) : '<span class="sp-nao">sem chave</span>')
      + (p.chave_recusada ? `<div class="sp-nao">O banco recusou a chave: ${trEscH(p.chave_recusada)}</div>` : '')
      + (sispagMexe(p) && conta.length === L.length ? `<div><button type="button" class="sp-link" onclick="sispagPelaConta([${conta.join(',')}], this)">pagar pela conta só desta vez</button></div>` : '');
    const itens = L.map(x => trEscH(sispagRotulo(x))).join(' · ') + ` · ${trEscH([...new Set(L.map(x => x.conta || ''))].join(', '))}`;
    const valor = (x) => { const g = SISPAG_GRAVOU.get(x.id + 'valor'), ok = g && Date.now() - g < 120000 ? '<span class="sp-ok">✓ gravado</span>' : '';
      return `<div class="sp-val">${L.length > 1 ? `<span class="sp-min">${trEscH(sispagRotulo(x))}</span>` : ''}${sispagMexe(x) ? `<button type="button" class="sp-cel" title="clique para corrigir" onclick="sispagEditar(${Number(x.id)}, 'valor', this)"><b>${sispagRS(x.valor)}</b></button>${ok}<button type="button" class="sp-link" onclick="sispagExcluir(${Number(x.id)}, this)">Excluir</button>` : `<b>${sispagRS(x.valor)}</b>`}</div>`; };
    return `<tr><td>${fav}<div class="sp-min">${itens}</div></td><td class="l" data-l="chave:">${ch}${ok}</td><td class="l" data-l="paga em:">${sispagDD(p.dia || SISPAG_DIA)}</td><td class="n">${L.map(valor).join('')}${L.length > 1 ? `<div class="sp-min">total ${sispagRS(tot)}</div>` : ''}</td></tr>`;
  }).join('');
  return `<table class="sp-t"><thead><tr><th>Quem recebe</th><th>Chave Pix</th><th>Pagamento</th><th class="n">Valor</th></tr></thead><tbody>${linhas}</tbody></table>`;
}
function sispagEditar(id, campo, bt, extra) {
  const p = (window._sispagP || []).find(x => Number(x.id) === id), td = bt.closest('td');
  if (!p || !td) return;
  const antes = td.innerHTML, v = { pessoa: sispagQuemTrabalhou(p), favorecido: '', chave: p.chave || p.chave_sugerida || '', data: String(p.dia || SISPAG_DIA).slice(0, 10), valor: Number(p.valor).toFixed(2).replace('.', ',') }[campo];
  const at = { pessoa: 'placeholder="quem trabalhou"', favorecido: 'list="sispagNomes" placeholder="nome de quem recebe"', chave: 'placeholder="CPF, celular com DDD, e-mail ou aleatória"',
    data: `type="date" min="${sispagHoje()}" max="${sispagSoma(sispagHoje(), 60)}"`, valor: 'inputmode="decimal" style="width:96px;text-align:right;"' }[campo];
  td.innerHTML = `<span class="sp-ed"><input class="trc-in" data-c="${campo}" ${at} value="${trEscH(v)}" aria-label="${campo}"><button type="button" class="preset-btn active" style="padding:5px 10px;" aria-label="gravar" title="gravar (Enter)">✓</button><button type="button" class="preset-btn sp-x" style="padding:5px 10px;" aria-label="cancelar" title="cancelar: volta como estava (Esc ou clique fora)">×</button></span>${campo === 'favorecido' && !document.getElementById('sispagNomes') ? `<datalist id="sispagNomes">${(SISPAG_FAV || []).map(f => `<option value="${trEscH(sispagNomeLista(f))}"></option>`).join('')}</datalist>` : ''}`;
  const ed = td.querySelector('.sp-ed'), inp = ed.querySelector('input'), ok = ed.querySelector('button');
  // cancelar volta como estava: Esc, o × ou clique fora (dono 18/12 15:55: "não tem como voltar pra como estava clicando fora")
  const fora = (e) => { if (!ed.isConnected) { document.removeEventListener('pointerdown', fora, true); return; } if (!ok.disabled && !ed.contains(e.target) && !(e.target.closest && e.target.closest('#avisoAcao, .aviso-acao'))) sai(); };
  const sai = () => { document.removeEventListener('pointerdown', fora, true); if (td.isConnected) td.innerHTML = antes; };
  setTimeout(() => document.addEventListener('pointerdown', fora, true), 0);
  ed.querySelector('.sp-x').onclick = sai;
  ed.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); sai(); } if (e.key === 'Enter') { e.preventDefault(); ok.click(); } };
  ok.onclick = () => sispagGravarCelula(p, campo, ed, ok, sai);
  inp.focus(); if (campo !== 'data') inp.select();
}
function sispagNomeLista(f) { return `${String(f.nome).replace(/^[\d.\/-]+ /, '')}${f.doc ? ' · ' + String(f.doc).slice(-4) : ''}`; }
function sispagPede(ed, qual, rotulo) {   // só quando falta mesmo: nome ou CPF de pessoa nova
  let i = ed.querySelector(`[data-c="${qual}"]`);
  if (!i) { i = document.createElement('input'); i.className = 'trc-in'; i.dataset.c = qual; i.placeholder = rotulo; ed.insertBefore(i, ed.querySelector('button')); }
  i.focus();
}
async function sispagGravarCelula(p, campo, ed, ok, sai) {
  const val = (c) => ((ed.querySelector(`[data-c="${c}"]`) || {}).value || '').trim();
  let c = campo, v = val(campo), nome = val('nome') || null;
  const doc = val('cpf') || null;
  if (!v) { avisoAcao('erro', '✗ O campo ficou vazio.'); return; }
  if (campo === 'favorecido') {
    const F = SISPAG_FAV || [], igual = F.find(f => sispagNomeLista(f) === v) || F.filter(f => sispagNomeLista(f).split(' · ')[0].toUpperCase() === v.toUpperCase())[0];
    if (igual) v = String(igual.id);
    else if (!val('chave')) { avisoAcao('atencao', `${v} ainda não recebeu por aqui. Escreva a chave Pix.`); sispagPede(ed, 'chave', 'chave Pix desta pessoa'); return; }
    else { c = 'chave'; nome = v; v = val('chave'); }
  }
  ok.disabled = true;
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('sispag_pix_editar', { p_id: Number(p.id), p_campo: c, p_valor: v, p_nome: nome, p_doc: doc });
  ok.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou: ' + (await trErroDe(r)), () => ok.click()); return; }
  const j = (await r.json()) || {};
  if (j.falta === 'tipo') {   // 11 números que servem para CPF e para celular: ela diz qual é, em dois botões
    avisoAcao('atencao', j.motivo);
    ed.querySelectorAll('.sp-tipo').forEach(b => b.remove());
    [['É CPF', j.cpf], ['É celular', j.celular]].forEach(([t, valor]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'preset-btn sp-tipo'; b.textContent = t;
      b.onclick = () => { ed.querySelector('[data-c="chave"]').value = valor; ed.querySelectorAll('.sp-tipo').forEach(x => x.remove()); ok.click(); };
      ed.appendChild(b);
    });
    return;
  }
  if (j.falta) { avisoAcao('atencao', j.motivo); sispagPede(ed, j.falta, j.falta === 'cpf' ? 'CPF de quem recebe' : 'nome completo'); return; }
  SISPAG_GRAVOU.set(p.id + campo, Date.now());
  if (c === 'chave' || campo === 'favorecido') SISPAG_FAV = null;
  sai();
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}.${c === 'chave' && j.recebe ? ` ${j.trocou ? 'Atenção: agora quem recebe é' : 'Vale para os próximos arquivos de'} ${String(j.recebe).replace(/^[\d.\/-]+ /, '')}.` : ''}${campo === 'pessoa' || j.igual ? '' : campo === 'data' ? ' Sai do arquivo deste dia e entra no do dia ' + sispagDD(v) + '.' : ' O robô refaz o arquivo em até 5 min e você confere de novo.'}`);
  sispagCard();
}
function sispagIncluirHtml(k) {
  return sispagDet('inc' + k, '＋ Incluir Pix avulso', false, `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
    <select class="trc-in" id="sispagInc${k}Conta">${SISPAG_CONTAS.map(x => `<option>${x}</option>`).join('')}</select>
    <input class="trc-in" id="sispagInc${k}Quem" list="sispagFavLista" placeholder="quem recebe (busque o nome)" style="min-width:200px;">
    <input class="trc-in" id="sispagInc${k}Valor" type="number" step="0.01" min="0" placeholder="valor" style="width:104px;">
    <input class="trc-in" id="sispagInc${k}Desc" placeholder="para quê" style="min-width:160px;">
    <button type="button" class="preset-btn active" onclick="sispagPixIncluir('${k}', this)">Incluir</button></div>
    <div class="sp-min" style="text-align:left;">Quem nunca recebeu: cadastre antes em Quem recebe.</div>`);
}
// "＋ Incluir taxa" na linha do bloco (dono qua 23/12/2026 16:19): conta, favorecido, data, descrição, categoria e valor. Regra 72, s79
let SISPAG_CATS = null;
function sispagFavDe(txt) {
  const v = String(txt || '').trim().toUpperCase(), F = SISPAG_FAV || [], rot = (x) => `${x.nome}${x.doc ? ' · ' + String(x.doc).slice(-4) : ''}`.toUpperCase();
  const so = F.filter(x => String(x.nome).toUpperCase() === v);
  return v ? F.find(x => rot(x) === v) || (so.length === 1 ? so[0] : null) : null;
}
async function sispagTaxaAbrir(bt) {
  const det = bt.closest('details'), ja = det.querySelector('.sp-form');
  if (ja) { ja._sai(); return; }
  det.open = true; sispagLembra('TAXAS|' + SISPAG_DIA, true);
  if (!SISPAG_CATS) { try { SISPAG_CATS = await consultarTudo('fin_plano_contas?select=subtipo,tipo,ordem&natureza=eq.DESPESAS&order=ordem'); } catch (e) { SISPAG_CATS = null; } }
  if (!SISPAG_CATS || !SISPAG_CATS.length) { SISPAG_CATS = null; avisoAcao('erro', '✗ Não consegui ler as categorias.', () => sispagTaxaAbrir(bt)); return; }
  if (!det.isConnected || det.querySelector('.sp-form')) return;
  const op = (c) => `<option${c.subtipo === 'TAXAS COZINHA' ? ' selected' : ''}>${trEscH(c.subtipo)}</option>`, tx = SISPAG_CATS.filter(c => /^TAXAS /.test(c.subtipo));
  const f = document.createElement('form');
  f.className = 'sp-ed sp-form'; f.autocomplete = 'off';
  f.innerHTML = `<label>Conta que vai pagar<select class="trc-in" data-c="conta"><option value="">escolha</option>${SISPAG_CONTAS.map(x => `<option>${x}</option>`).join('')}</select></label>
    <label>Favorecido<input class="trc-in" data-c="quem" list="sispagFavLista" placeholder="busque o nome"></label>
    <label data-l="chave" hidden>Chave Pix<input class="trc-in" data-c="chave" placeholder="CPF, celular com DDD, e-mail ou aleatória"></label>
    <label data-l="cpf" hidden>CPF de quem recebe<input class="trc-in" data-c="cpf" inputmode="numeric"></label>
    <label>Data<input class="trc-in" data-c="data" type="date" value="${SISPAG_DIA}" min="${sispagHoje()}" max="${sispagSoma(sispagHoje(), 60)}"></label>
    <label>Descrição<input class="trc-in" data-c="desc" maxlength="80" placeholder="TAXA COZINHA"></label>
    <label>Categoria<select class="trc-in" data-c="cat"><optgroup label="Taxas">${tx.map(op).join('')}</optgroup><optgroup label="Outras">${SISPAG_CATS.filter(c => !tx.includes(c)).map(op).join('')}</optgroup></select></label>
    <label>Valor<input class="trc-in" data-c="valor" inputmode="decimal" placeholder="0,00" style="text-align:right;"></label>
    <div class="sp-largo sp-min" data-l="pix"></div><div class="sp-largo sp-acoes"><button type="submit" class="preset-btn sp-mais">Incluir</button><button type="button" class="sp-link" data-l="sai">Cancelar</button><span class="sp-min">Entra no arquivo do dia. Pago, o robô lança no Saipos.</span></div>`;
  const q = (c) => f.querySelector(`[data-c="${c}"]`), l = (c) => f.querySelector(`[data-l="${c}"]`), ok = f.querySelector('[type=submit]');
  // Esc, Cancelar ou clique fora fecham sem gravar nada
  const fora = (e) => { if (!f.isConnected) { document.removeEventListener('pointerdown', fora, true); return; } if (!ok.disabled && !f.contains(e.target) && e.target !== bt && !(e.target.closest && e.target.closest('#avisoAcao, .aviso-acao'))) f._sai(); };
  f._sai = () => { document.removeEventListener('pointerdown', fora, true); f.remove(); };
  l('sai').onclick = f._sai;
  f.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); f._sai(); } };
  const muda = () => { ok.dataset.repete = ''; ok.textContent = 'Incluir'; };   // mudou algo depois do aviso de repetida: confere de novo
  f.oninput = (e) => {
    muda();
    if (e.target !== q('quem')) return;
    const x = sispagFavDe(q('quem').value), tem = x && x.chave_pix && x.chave_confirmada;
    l('pix').textContent = tem ? `Pix: ${sispagChaveMostra(x.chave_pix)}` : x ? 'Sem chave Pix no cadastro: escreva a chave, ela fica gravada.' : '';
    l('chave').hidden = !x || tem; l('cpf').hidden = true; q('chave').value = ''; q('cpf').value = '';
  };
  f.onsubmit = (e) => { e.preventDefault(); sispagTaxaGravar(f, q, l, ok); };
  det.querySelector('summary').after(f);
  setTimeout(() => document.addEventListener('pointerdown', fora, true), 0);
  q('conta').focus();
}
async function sispagTaxaGravar(f, q, l, ok) {
  const v = (c) => q(c).value.trim(), x = sispagFavDe(v('quem'));
  const valor = Number(v('valor').includes(',') ? v('valor').replace(/\./g, '').replace(',', '.') : v('valor'));
  if (!v('conta')) { avisoAcao('erro', '✗ Escolha a conta que vai pagar.'); q('conta').focus(); return; }
  if (!v('quem')) { avisoAcao('erro', '✗ Falta quem recebe.'); q('quem').focus(); return; }
  if (!x && (SISPAG_FAV || []).some(y => String(y.nome).toUpperCase() === v('quem').toUpperCase())) { avisoAcao('erro', '✗ Há mais de uma pessoa com este nome: escolha na lista, com o final do CPF.'); q('quem').focus(); return; }
  if (!(valor > 0)) { avisoAcao('erro', '✗ Falta o valor.'); q('valor').focus(); return; }
  ok.disabled = true;
  avisoAcao('enviando', 'Incluindo a taxa…');
  const r = await trRpcSeguro('sispag_taxa_incluir', { p_conta: v('conta'), p_favorecido_id: x ? Number(x.id) : null, p_dia: v('data') || null, p_descricao: v('desc') || null, p_categoria: v('cat'), p_valor: valor,
    p_chave: v('chave') || null, p_nome: x ? null : v('quem'), p_doc: v('cpf') || null, p_repetir: ok.dataset.repete === '1' });
  ok.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não incluiu: ' + (await trErroDe(r))); return; }
  const j = (await r.json()) || {};
  if (j.repetida) { avisoAcao('atencao', '⚠ ' + j.motivo); l('pix').innerHTML = `<span class="sp-nao">${trEscH(j.motivo)} Só inclua se for outra.</span>`; ok.dataset.repete = '1'; ok.textContent = 'É outra, incluir'; return; }
  if (j.falta === 'tipo') {   // 11 números que servem para CPF e para celular: dois botões
    avisoAcao('atencao', j.motivo); l('pix').textContent = j.motivo + ' ';
    [['É CPF', j.cpf], ['É celular', j.celular]].forEach(([t, valor]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'preset-btn'; b.textContent = t; b.onclick = () => { q('chave').value = valor; l('pix').textContent = ''; f.requestSubmit(); }; l('pix').appendChild(b); });
    return;
  }
  if (j.falta) { avisoAcao('atencao', j.motivo); l('pix').textContent = j.motivo; const c = j.falta === 'nome' ? 'quem' : j.falta; if (l(c)) l(c).hidden = false; q(c).focus(); return; }
  if (!x || v('chave')) SISPAG_FAV = null;
  const dia = v('data');
  f._sai();
  avisoAcao('ok', `✓ Incluída às ${avisoHora()}: ${j.recebe}, ${sispagRS(valor)}. ${dia === sispagHoje() ? 'O robô refaz o arquivo em até 5 min e você confere de novo.' : 'Entra no arquivo de ' + sispagDD(dia) + '.'}`);
  sispagCard();
}
function sispagPreencherNomes() {
  const d = document.getElementById('sispagFavLista');
  if (d) d.innerHTML = (SISPAG_FAV || []).map(f => `<option value="${trEscH(f.nome)}${f.doc ? ' · ' + trEscH(String(f.doc).slice(-4)) : ''}"></option>`).join('');
}
async function sispagTrazer(id, bt) {
  bt.disabled = true;
  avisoAcao('enviando', 'Trazendo para hoje…');
  const r = await trRpcSeguro('sispag_trazer_para_hoje', { p_id: id });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não trouxe: ' + (await trErroDe(r)), () => sispagTrazer(id, bt)); return; }
  const n = Number(await r.json()) || 0;
  avisoAcao('ok', n ? `✓ ${n} pagamento(s) passaram para hoje às ${avisoHora()}. O robô monta o arquivo em até 5 min.` : '✓ Ninguém faltava: todos já saíram no extrato.');
  SISPAG_DIA = sispagHoje(); sispagCard();
}

// ---------- valores, chaves, cadastro e gravações
function sispagHoje() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }); }
function sispagDD(d) { return d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) : ''; }
function sispagRS(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function sispagGrupo(x) {
  const g = String((x && x.grupo) || '').toUpperCase();
  if (SISPAG_GRUPOS.some(k => k[0] === g)) return g;
  const o = String((x && x.origem) || '').toUpperCase();
  if (o.startsWith('MOTOBOY')) return 'MOTOBOYS';
  if (o.startsWith('TAXA')) return 'TAXAS';
  return 'PAGAMENTOS';
}
async function sispagLerChegadas(dia) {
  const auth = (typeof cabecalhoLeitura === 'function' ? cabecalhoLeitura() : {}) || {};
  if (!auth.Authorization) return null;
  const res = await Promise.allSettled(['AGUA VERDE', 'SAO BRAZ', 'AHU'].map((u) => fetch(SISPAG_CHEG_URL + '?dia=' + encodeURIComponent(dia) + '&unidade=' + encodeURIComponent(u),
    { method: 'GET', headers: { Authorization: auth.Authorization }, cache: 'no-store', credentials: 'omit' }).then((x) => (x.ok ? x.json() : null))));
  const out = []; let algum = false;
  res.forEach((x) => {
    const j = x.status === 'fulfilled' ? x.value : null;
    (j && j.por_unidade || []).forEach((u) => {
      if (u.status !== 'ok' || !Array.isArray(u.linhas)) return; algum = true;
      u.linhas.forEach((l) => out.push({ unidade: u.unidade, motoboy: l.motoboy, fila: l.chegada_fila_txt, gps: l.patio_gps_txt, anotado: l.anotado_txt, escala: l.escala_txt,
        gar_manual: l.garantido_manual, rango_manual: l.rango_manual }));
    });
  });
  return algum ? out : null;
}
async function sispagMotoboyTela(P) {
  const dias = [...new Set((P || []).filter(p => String(p.origem || '').toUpperCase().startsWith('MOTOBOY') && p.dia_trabalho).map(p => String(p.dia_trabalho).slice(0, 10)))]
    .filter(d => !SISPAG_MOTO_FEITO.has(d));
  let mudou = 0;
  for (const d of dias) {
    SISPAG_MOTO_FEITO.add(d);
    try {
      const cheg = await sispagLerChegadas(d);
      if (!cheg) continue;   // sem chegadas, fica o valor do robô (sem corte por atraso)
      const r = await trRpcSeguro('sispag_motoboy_valor_tela', { p_dia: d, p_chegadas: cheg });
      if (!r.ok) continue;
      const j = await r.json();
      mudou += Number((j && j.atualizados) || 0);
    } catch (e) { /* a lista segue com o valor do robô */ }
  }
  if (mudou) avisoAcao('ok', `✓ ${mudou} valor(es) de motoboy acertado(s) pela tela Pagar motoboys às ${avisoHora()}. O robô refaz o arquivo em até 5 min.`);
  return mudou > 0;
}
// Excluir em TODA linha, de todo tipo, dentro e fora do arquivo (dono qua 23/12/2026 16:34: "tem que colocar um botão de excluir a linha
// também, pra quando a Hellen não for pagar o item por lá"). Sai só do pagamento do dia: o título do Saipos continua em Contas a pagar.
// Baixado e não enviado: o arquivo baixado deixa de valer (com todas as contas que foram nele) e o robô refaz. Enviado: não exclui. Regra 71
function sispagJuntos(x) { return (window._sispagL || []).filter(y => y.dia === x.dia && y.estado !== 'NAO_TRANSMITIR' && (x.arquivo_tipo ? y.arquivo_tipo === x.arquivo_tipo : y.id === x.id)); }
function sispagExcluiArq(x) {   // baixado, nenhuma conta dele enviada nem vista no extrato, e o robô ainda refaz hoje (até as 18h)
  const h = Number(new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit' }).slice(0, 2));
  return !!x && x.dia === sispagHoje() && h < 18 && !!x.baixado_em && sispagJuntos(x).every(y => y.estado === 'BAIXADO' && !y.transmitido_em && !Number(y.n_pagos));
}
function sispagExcluiBaixado(p) { return p.situacao === 'PROPOSTO' && !!p.remessa_id && sispagExcluiArq((window._sispagL || []).find(x => Number(x.id) === Number(p.remessa_id))); }
function sispagExcluir(id, bt, linha) {   // um toque pergunta na própria linha; o segundo exclui
  const L = window._sispagL || [], p = linha ? null : (window._sispagP || []).find(x => Number(x.id) === id), x = L.find(y => Number(y.id) === Number(linha ? id : p && p.remessa_id));
  const i = linha && x ? (x.itens || []).find(e => e.linha === linha) : null, d = p || i;
  if (!d) { avisoAcao('atencao', 'A lista mudou. Atualize e tente de novo.'); return; }
  const bx = x && x.baixado_em && x.estado !== 'NAO_TRANSMITIR', J = bx ? sispagJuntos(x) : [], nome = String((p && sispagQuemTrabalhou(p)) || d.favorecido || d.nome_linha || 'esta linha').replace(/^[\d.\/-]+ /, '');
  const tr = document.createElement('tr'), box = document.createElement('div'), lin = bt.closest('tr');
  tr.innerHTML = `<td colspan="${lin.children.length}"></td>`; tr.firstChild.appendChild(box);
  box.className = 'sp-ed sp-exc';
  box.innerHTML = `<div><b>Excluir ${trEscH(nome)}, ${sispagRS(d.valor)}?</b></div>${bx
    ? `<div class="sp-nao">O arquivo ${trEscH(x.arquivo_tipo || x.nome_arquivo || '')} já foi baixado. Só exclua se ele NÃO foi enviado ao banco.</div><div class="sp-min">Ele deixa de valer${J.length > 1 ? ` nas ${J.length} contas (${trEscH(J.map(y => y.conta).join(', '))})` : ''}: o robô refaz, você confere e baixa de novo.</div>` : ''}
    <div class="sp-min">Sai só deste pagamento. A conta continua em Contas a pagar.</div>
    <div class="sp-acoes"><button type="button" class="preset-btn active">${bx ? 'Não enviei, excluir' : 'Sim, excluir'}</button><button type="button" class="sp-link">Não</button></div>`;
  const [sim, nao] = box.querySelectorAll('button'), volta = () => { tr.remove(); bt.hidden = false; };
  nao.onclick = volta;
  box.onkeydown = (e) => { if (e.key === 'Escape') volta(); };
  sim.onclick = () => sispagExcluirJa(id, linha, bx ? J : [], sim, nao);
  bt.hidden = true; lin.after(tr); nao.focus();
}
// o arquivo baixado e NÃO enviado deixa de valer, com todas as contas que foram nele, e o robô refaz. Devolve se deu certo
async function sispagInvalida(J, motivo) {
  let L;   // alguém pode ter marcado Enviei em outra tela: lê de novo antes
  try { L = await consultarTudo(`vw_sispag_arquivo_estado?select=id,estado,transmitido_em,n_pagos&id=in.(${J.map(x => Number(x.id)).join(',')})`); } catch (e) { L = null; }
  if (!L || L.length !== J.length) { avisoAcao('erro', '✗ Não consegui conferir o arquivo. Nada mudou: tente de novo.'); return false; }
  if (L.some(x => x.transmitido_em || Number(x.n_pagos) || !['BAIXADO', 'NAO_TRANSMITIR'].includes(x.estado))) { avisoAcao('atencao', 'Este arquivo já foi enviado ou mudou. Nada foi alterado.'); sispagCard(); return false; }
  for (const x of L.filter(y => y.estado === 'BAIXADO')) {
    const r = await trRpcSeguro('itau_sispag_descartar', { p_id: Number(x.id), p_motivo: motivo });
    if (!r.ok) { avisoAcao('erro', '✗ Não terminou. NÃO envie o arquivo baixado; tente de novo: ' + (await trErroDe(r))); return false; }
  }
  const r = await trRpcSeguro('sispag_refazer_pedir', {});
  if (!r.ok) { avisoAcao('erro', '✗ O arquivo baixado não vale mais, mas o robô não foi avisado. NÃO envie; tente de novo: ' + (await trErroDe(r))); return false; }
  return true;
}
async function sispagRefazBaixado(id, bt) {   // valor mudou depois de baixar: dois toques
  const x = (window._sispagL || []).find(y => Number(y.id) === id);
  if (!sispagExcluiArq(x)) { avisoAcao('atencao', 'Este arquivo já foi enviado ou o robô não refaz mais hoje.'); return; }
  if (bt.dataset.ok !== '1') { bt.dataset.ok = '1'; bt.textContent = `Confirmar: ${x.arquivo_tipo || x.nome_arquivo || 'o arquivo'} NÃO foi enviado`; return; }
  bt.disabled = true;
  avisoAcao('enviando', 'Pedindo o arquivo novo…');
  const ok = await sispagInvalida(sispagJuntos(x), 'valor mudou depois de baixar');
  bt.disabled = false;
  if (!ok) return;
  avisoAcao('ok', '✓ Não envie o arquivo baixado. O robô refaz em até 5 min: confira e baixe de novo.');
  sispagCard();
}
async function sispagExcluirJa(id, linha, J, sim, nao) {
  sim.disabled = nao.disabled = true;
  avisoAcao('enviando', 'Excluindo…');
  const erro = async (r, t) => { sim.disabled = nao.disabled = false; avisoAcao('erro', t + (await trErroDe(r))); };
  if (J.length && !(await sispagInvalida(J, 'linha excluída depois de baixar'))) { sim.disabled = nao.disabled = false; return; }
  if (linha && J.length) {   // o boleto só sai de um arquivo aberto: o robô monta o novo e ela exclui nele
    avisoAcao('atencao', `O arquivo baixado não vale mais: não envie. Em até 5 min o robô monta o novo; clique em Excluir neste boleto antes de conferir.`);
    sispagCard(); return;
  }
  const r = linha ? await trRpcSeguro('sispag_boleto_tirar', { p_remessa_id: id, p_linha: linha, p_tirar: true }) : await trRpcSeguro('sispag_pix_item_salvar', { p_id: id, p_valor: null, p_remover: true });
  if (!r.ok) { await erro(r, J.length ? '✗ O arquivo baixado não vale mais (não envie), mas a linha não saiu. Tente de novo: ' : '✗ Não excluiu: '); return; }
  avisoAcao('ok', `✓ Excluído às ${avisoHora()}. Para desfazer: Excluídos, no fim do bloco. ${J.length ? 'Não envie o arquivo baixado: o robô refaz em até 5 min, confira e baixe de novo.' : SISPAG_DIA === sispagHoje() ? 'O robô refaz o arquivo em até 5 min.' : ''}`);
  sispagCard();
}
async function sispagPixTirar(id, tirar, bt) {
  bt.disabled = true;
  avisoAcao('enviando', tirar ? 'Excluindo…' : 'Devolvendo o Pix…');
  const r = await trRpcSeguro('sispag_pix_item_salvar', { p_id: id, p_valor: null, p_remover: tirar });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou: ' + (await trErroDe(r)), () => sispagPixTirar(id, tirar, bt)); return; }
  avisoAcao('ok', `✓ ${tirar ? 'Tirado' : 'Devolvido'} às ${avisoHora()}. O robô refaz o arquivo em até 5 min.`);
  sispagCard();
}
async function sispagPixIncluir(k, bt) {
  const conta = document.getElementById('sispagInc' + k + 'Conta').value;
  const quem = document.getElementById('sispagInc' + k + 'Quem').value.trim();
  const valor = Number(document.getElementById('sispagInc' + k + 'Valor').value);
  const desc = document.getElementById('sispagInc' + k + 'Desc').value.trim();
  const F = SISPAG_FAV || [];
  const f = F.find(x => `${x.nome}${x.doc ? ' · ' + String(x.doc).slice(-4) : ''}` === quem) || F.filter(x => x.nome === quem)[0];
  if (!f) { avisoAcao('erro', '✗ Escolha quem recebe na lista (busque pelo nome). Se não está lá, cadastre em Quem recebe.'); return; }
  if (!(valor > 0)) { avisoAcao('erro', '✗ Falta o valor.'); return; }
  bt.disabled = true;
  avisoAcao('enviando', 'Incluindo o Pix…');
  const r = await trRpcSeguro('sispag_pix_item_incluir', { p_dia: sispagHoje(), p_conta: conta, p_favorecido_id: f.id, p_valor: valor, p_descricao: desc || null, p_origem: 'MANUAL' });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não incluiu: ' + (await trErroDe(r)), () => sispagPixIncluir(k, bt)); return; }
  avisoAcao('ok', `✓ Incluído às ${avisoHora()}: ${f.nome}, ${sispagRS(valor)} pela ${conta}. O robô refaz o arquivo em até 5 min.`);
  sispagCard();
}
async function sispagQuemAba() {
  const corpo = document.getElementById('sispagCorpo');
  if (!corpo) return;
  try {
    const r = await trRpcSeguro('fin_favorecido_lista', {});
    if (!r.ok) throw new Error(await trErroDe(r));
    SISPAG_FAV = await r.json();
  } catch (e) { corpo.innerHTML = `<div class="contexto" style="border-color:var(--farol-fora);">✗ Não consegui ler o cadastro: ${trEscH(e.message)} <button class="preset-btn" onclick="sispagCard()">Tentar de novo</button></div>`; return; }
  const F = SISPAG_FAV || [];
  const faltam = F.filter(f => !String(f.situacao || '').startsWith('PRONTO')).length;
  corpo.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
      <input id="sispagBusca" placeholder="buscar nome" value="${trEscH(SISPAG_BUSCA)}" oninput="SISPAG_BUSCA=this.value;sispagQuemTabela()" style="min-width:180px;">
      <label style="font-size:13px;"><input type="checkbox" ${SISPAG_TODOS ? 'checked' : ''} onchange="SISPAG_TODOS=this.checked;sispagQuemTabela()"> mostrar também os prontos</label>
      <span class="caption-label">${F.length} pessoas · ${faltam ? `<b style="color:var(--farol-fora);">${faltam} sem chave pronta</b>` : 'todas prontas'}</span></div>
    <div id="sispagQuemLista"></div>
    <div class="section-label" style="text-align:left;border-top:none;margin:12px 0 4px;">+ Nova pessoa (nunca recebeu)</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      <input id="sispagNovoNome" placeholder="nome completo" style="min-width:200px;"><input id="sispagNovoDoc" placeholder="CPF (se a chave não for)" style="width:190px;">
      <input id="sispagNovoChave" placeholder="chave Pix" style="min-width:170px;">
      <label style="font-size:13px;"><input type="checkbox" id="sispagNovoConf"> conferi, a chave é desta pessoa</label>
      <button type="button" class="preset-btn active" onclick="sispagNovo(this)">Cadastrar</button></div>`;
  sispagQuemTabela();
}
function sispagQuemTabela() {
  const box = document.getElementById('sispagQuemLista');
  if (!box) return;
  const b = SISPAG_BUSCA.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const F = (SISPAG_FAV || []).filter(f => (SISPAG_TODOS || !String(f.situacao || '').startsWith('PRONTO'))
    && (!b || String(f.nome || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(b)));
  const cor = (s) => String(s || '').startsWith('PRONTO') ? 'var(--farol-ok)' : s === 'FALTA CHAVE' ? 'var(--farol-fora)' : 'var(--farol-perto)';
  const sit = (s) => ({ 'PRONTO (chave)': 'pronto (chave)', 'PRONTO (conta do extrato)': 'pronto (conta do extrato)', 'CONFIRMAR A CHAVE': 'confirmar a chave', 'FALTA CHAVE': 'falta chave' })[s] || String(s || '').toLowerCase();
  box.innerHTML = F.length ? `<div id="tabelaSispagQuem" style="overflow-x:auto;"><table><thead><tr><th>Quem recebe</th><th>Banco</th><th>Chave Pix</th><th>Situação</th><th>Ação</th></tr></thead><tbody>
    ${F.map(f => `<tr><td style="white-space:normal;">${trEscH(f.nome || '')}<div class="caption-label" style="text-align:left;">${trEscH(f.doc || 'sem CPF/CNPJ')}${f.ultimo_pix ? ' · último Pix ' + sispagDD(f.ultimo_pix) : ''}</div></td>
      <td style="white-space:normal;font-size:12.5px;">${f.instituicao ? trEscH(f.instituicao) + (f.agencia ? ` · ag ${trEscH(f.agencia)}` : '') + (f.conta ? ` · cc ${trEscH(f.conta)}` : '') : '<span style="color:var(--tx-4);">—</span>'}</td>
      <td style="white-space:normal;"><input id="sispagChave${Number(f.id)}" value="${trEscH(f.chave_pix || '')}" placeholder="chave Pix" style="min-width:150px;">
        <div><label style="font-size:12px;"><input type="checkbox" id="sispagConf${Number(f.id)}" ${f.chave_confirmada ? 'checked' : ''}> conferi, é desta pessoa</label></div></td>
      <td style="white-space:normal;color:${cor(f.situacao)};">${trEscH(sit(f.situacao))}</td>
      <td style="white-space:nowrap;"><button type="button" class="preset-btn active" onclick="sispagGravarChave(${Number(f.id)}, this)">Gravar chave</button></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="caption-label" style="text-align:left;">${SISPAG_TODOS || b ? 'Ninguém com esse nome.' : 'Todos com chave pronta ✓. Marque "mostrar também os prontos" para ver o cadastro inteiro.'}</div>`;
}
async function sispagGravarChave(id, bt) {
  const chave = (document.getElementById('sispagChave' + id) || {}).value || '';
  const conf = !!(document.getElementById('sispagConf' + id) || {}).checked;
  if (!chave.trim()) { avisoAcao('erro', '✗ Falta a chave Pix.'); return; }
  if (!conf) { avisoAcao('erro', '✗ Marque "conferi, é desta pessoa" antes de gravar: chave sem conferência não paga.'); return; }
  bt.disabled = true;
  avisoAcao('enviando', 'Gravando a chave…');
  const r = await trRpcSeguro('fin_favorecido_salvar', { p_id: id, p_nome: null, p_doc: null, p_chave: chave.trim(), p_confirmar: true });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou a chave: ' + (await trErroDe(r)), () => sispagGravarChave(id, bt)); return; }
  avisoAcao('ok', `✓ Chave gravada às ${avisoHora()}. O robô põe no arquivo na próxima volta.`);
  sispagQuemAba();
}
async function sispagNovo(bt) {
  const nome = document.getElementById('sispagNovoNome').value.trim(), doc = document.getElementById('sispagNovoDoc').value.trim();
  const chave = document.getElementById('sispagNovoChave').value.trim(), conf = document.getElementById('sispagNovoConf').checked;
  const so = chave.replace(/\D/g, ''), docF = doc || (/^[\d.\-\/ ]+$/.test(chave) && [11, 14].includes(so.length) ? so : '');
  if (!nome || !chave) { avisoAcao('erro', '✗ Preencha o nome e a chave Pix.'); return; }
  if (!docF) { avisoAcao('erro', '✗ A chave não é o CPF: o Itaú exige o CPF de quem recebe.'); return; }
  if (!conf) { avisoAcao('erro', '✗ Marque "conferi, a chave é desta pessoa".'); return; }
  bt.disabled = true;
  avisoAcao('enviando', 'Cadastrando…');
  const r = await trRpcSeguro('fin_favorecido_salvar', { p_id: null, p_nome: nome, p_doc: docF, p_chave: chave, p_confirmar: true });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não cadastrou: ' + (await trErroDe(r)), () => sispagNovo(bt)); return; }
  avisoAcao('ok', `✓ ${nome} cadastrado às ${avisoHora()}. Já aparece no + Incluir Pix.`);
  SISPAG_BUSCA = nome; SISPAG_TODOS = true; SISPAG_FAV = null;
  sispagQuemAba();
}
function sispagEhBoleto(x) { return x && (x.forma === 'BOLETO' || /^BOLETOS /.test(String(x.resumo || ''))); }
async function sispagBoleto(remessaId, linha, tirar, bt) {
  if (!remessaId) { avisoAcao('erro', '✗ O arquivo de boletos desta conta já foi baixado ou não existe hoje.'); return; }
  bt.disabled = true;
  avisoAcao('enviando', tirar ? 'Tirando o boleto do arquivo…' : 'Devolvendo o boleto…');
  const r = await trRpcSeguro('sispag_boleto_tirar', { p_remessa_id: remessaId, p_linha: linha, p_tirar: tirar });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou: ' + (await trErroDe(r)), () => sispagBoleto(remessaId, linha, tirar, bt)); return; }
  avisoAcao('ok', `✓ Boleto ${tirar ? 'tirado do' : 'devolvido ao'} arquivo às ${avisoHora()}. O robô refaz o arquivo em até 5 min.`);
  sispagCard();
}
async function sispagBoletosTirados() {
  const box = document.getElementById('sispagTirados');
  if (!box) return;
  let T = [];
  try { const r = await trRpcSeguro('sispag_boleto_tirados', { p_dia: SISPAG_DIA }); if (r.ok) T = await r.json(); } catch (e) { T = []; }
  if (!Array.isArray(T) || !T.length) { box.innerHTML = ''; return; }
  const L = window._sispagL || [], hoje = sispagHoje();
  const remB = (conta) => { const b = L.filter(x => x.conta === conta && String(x.dia || '').slice(0, 10) === hoje && sispagEhBoleto(x) && !x.baixado_em).sort((a, b) => b.id - a.id)[0]; return b ? Number(b.id) : 0; };
  box.innerHTML = `<div class="section-label" style="text-align:left;border-top:none;margin:12px 0 4px;">Boletos excluídos neste dia · ${T.length} (desfazer aqui)</div>
    <div style="overflow-x:auto;"><table><thead><tr><th>Conta</th><th>Beneficiário</th><th>Valor</th><th>Excluído por</th><th></th></tr></thead><tbody>
    ${T.map(t => `<tr><td>${trEscH(t.conta || '')}</td><td style="white-space:normal;">${trEscH(t.beneficiario || '')}<div class="caption-label" style="text-align:left;user-select:all;">${trEscH(t.linha_digitavel || '')}</div></td>
      <td style="white-space:nowrap;">${sispagRS(t.valor)}</td><td class="caption-label">${trEscH(String(t.tirado_por || '').split('@')[0])} ${t.tirado_em ? new Date(t.tirado_em).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : ''}</td>
      <td><button type="button" class="preset-btn" data-linha="${trEscH(t.linha_digitavel || '')}" onclick="sispagBoleto(${remB(t.conta)}, this.dataset.linha, false, this)">Devolver</button></td></tr>`).join('')}</tbody></table></div>`;
}
async function sispagConferir(id, bt) {
  bt.disabled = true;
  const r = await trRpcSeguro('itau_sispag_conferir', { p_id: id });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou a conferência: ' + (await trErroDe(r)), () => sispagConferir(id, bt)); return; }
  avisoAcao('ok', `✓ Conferido às ${avisoHora()}. O Baixar está liberado.`);
  sispagCard();
}
function sispagNaoVouAbrir(id, a) {
  a.parentNode.innerHTML = `<input class="trc-in" id="sispagMot${id}" placeholder="por que não vai (obrigatório)" style="min-width:180px;">
    <button class="preset-btn" onclick="sispagDescartar(${id}, this)">Não vou enviar</button>`;
}
async function sispagDescartar(id, bt) {
  const m = ((document.getElementById('sispagMot' + id) || {}).value || '').trim();
  if (m.length < 3) { avisoAcao('atencao', 'Escreva por que este arquivo não vai ser enviado.'); return; }
  bt.disabled = true;
  const r = await trRpcSeguro('itau_sispag_descartar', { p_id: id, p_motivo: m });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou: ' + (await trErroDe(r)), () => sispagDescartar(id, bt)); return; }
  avisoAcao('ok', `✓ Arquivo fora do envio às ${avisoHora()}. Os Pix voltaram para a lista.`);
  sispagCard();
}
async function sispagEnviei(id, bt) {
  bt.disabled = true;
  const r = await trRpcSeguro('itau_sispag_transmitido', { p_id: id });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não gravou o envio: ' + (await trErroDe(r)), () => sispagEnviei(id, bt)); return; }
  avisoAcao('ok', `✓ Enviado ao banco às ${avisoHora()}. O extrato confirma o pagamento sozinho.`);
  sispagCard();
}
function sispagRetornoAnexar(inp) {
  const f = inp.files && inp.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = async () => {
    const r = await trRpcSeguro('itau_sispag_retorno_enviar', { p_nome: f.name, p_conteudo: String(rd.result || '') });
    inp.value = '';
    if (!r.ok) { avisoAcao('erro', '✗ Não li a resposta do banco: ' + (await trErroDe(r))); return; }
    avisoAcao('ok', `✓ Resposta do banco ${f.name} lida às ${avisoHora()}.`);
    sispagCard();
  };
  rd.readAsText(f, 'latin1');
}
// 21/12/2026: o UAV21121 baixado pelo painel voltou "Tamanho do Registro 1 Inválido" — saiu com fim de linha só LF (1.928 bytes);
// o gerado tem CRLF (1.936). O arquivo baixado sai sempre CRLF e em latin-1, byte a byte igual ao gerado (itau_sispag_cnab.py).
function sispagBytesCnab(txt) {
  const s = String(txt).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n*$/, '').split('\n').join('\r\n') + '\r\n';
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xFF;
  return b;
}
async function sispagBaixarUm(id, rpc = 'itau_sispag_baixar', args = null) {   // a mesma trava do banco para o botão do arquivo, o Baixar todos e o arquivo do tipo
  const r = await trRpcSeguro(rpc, args || { p_id: id });
  if (!r.ok) return { erro: await trErroDe(r) };
  const j = await r.json(), a = Array.isArray(j) ? j[0] : j;
  if (!a || a.conteudo == null) return { erro: 'o arquivo veio vazio' };
  const nome = a.nome_arquivo || ('sispag-' + id + '.txt');
  const url = URL.createObjectURL(new Blob([sispagBytesCnab(a.conteudo)], { type: 'application/octet-stream' }));
  const ln = document.createElement('a'); ln.href = url; ln.download = nome;
  document.body.appendChild(ln); ln.click(); ln.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { nome };
}
async function sispagBaixar(id, bt) {
  const txt = bt.textContent; bt.disabled = true; bt.textContent = 'baixando…';
  const b = await sispagBaixarUm(id);
  bt.disabled = false; bt.textContent = txt;
  if (b.erro) { avisoAcao('erro', '✗ Não baixou: ' + b.erro, () => sispagBaixar(id, bt)); return; }
  avisoAcao('ok', `✓ Arquivo baixado: ${b.nome} — às ${avisoHora()}.`);
  sispagCard();
}
// Teste do arquivo único por tipo (dono 18/12/2026: "para segunda podemos testar um arquivo só por tipo, separado por CNPJ dentro
// do mesmo arquivo"): faixa só no dia do teste, com Baixar e Anexar o retorno. Passou → o botão do tipo vira "Baixar o arquivo do tipo".
async function sispagTesteUnico(dia) {
  const box = document.getElementById('sispagTesteUnico');
  if (!box) return;
  let T = [];
  try { T = await consultarTudo(`itau_sispag_remessa?select=id,nome_arquivo,valor_total,baixado_em&tipo=eq.TESTE&nome_arquivo=like.U*&dia=eq.${dia}`) || []; } catch (e) { T = []; }
  box.innerHTML = T.map(t => `<div class="sp-aviso" style="border-color:var(--marca-amarelo);"><div style="flex:1 1 300px;text-align:left;display:grid;gap:4px;">
      <div>🧪 <b>Arquivo teste: um arquivo só para 2 contas</b> · <span style="user-select:all;">${trEscH(t.nome_arquivo || '')}</span> · ${sispagRS(t.valor_total)}${t.baixado_em ? ' · baixado' : ''}</div>
      <div class="sp-min">1) Baixar arquivo teste. 2) Envie pelo mesmo acesso do Bankline (grupo), em Transmissão (não a de teste). 3) Autorize os 2 Pix de R$ 0,01 (ITAU AV e ITAU FF AV, um para a outra). 4) Quando o banco devolver o retorno, anexe aqui.</div></div>
    <span class="sp-acoes"><button type="button" class="preset-btn active" onclick="sispagBaixarTeste(${Number(t.id)}, this)">Baixar arquivo teste</button>
      <label class="preset-btn" style="cursor:pointer;">Anexar o retorno (.RET)<input type="file" accept=".ret,.RET,.txt" style="display:none;" onchange="sispagRetornoAnexar(this)"></label></span></div>`).join('');
}
async function sispagBaixarTeste(id, bt) {
  bt.disabled = true;
  const b = await sispagBaixarUm(id);
  bt.disabled = false;
  if (b.erro) { avisoAcao('erro', '✗ Não baixou: ' + b.erro, () => sispagBaixarTeste(id, bt)); return; }
  avisoAcao('ok', `✓ Arquivo teste baixado: ${b.nome} — às ${avisoHora()}. Envie pelo mesmo acesso do Bankline (grupo), em Transmissão.`);
  sispagTesteUnico(SISPAG_DIA);
}
// Baixar todos de um tipo, um arquivo por conta (dono sex 18/12/2026 14:46: "um por tipo e por loja, com o botão que geram todos";
// a Hellen envia todos pelo mesmo acesso do Bankline do grupo). Só baixa o conferido e sem trava; o resto ela vê pelo nome da conta.
function sispagTodosAbertos(arqs) { return arqs.filter(x => !x.transmitido_em && !sispagProcessado(x) && x.dia >= sispagHoje() && ['PRONTO_PARA_CONFERIR', 'PRONTO_PARA_ENVIO', 'BAIXADO', 'ESPERANDO_ROBO'].includes(x.estado)); }
function sispagTodosPode(x) { return !(x.bloqueio && !/já passou/.test(x.bloqueio)) && ['PRONTO_PARA_ENVIO', 'BAIXADO'].includes(x.estado); }
function sispagTodosFalta(x) { return x.bloqueio && !/já passou/.test(x.bloqueio) ? 'parado' : x.estado === 'ESPERANDO_ROBO' ? 'o robô está refazendo' : 'falta conferir'; }
// Arquivo único por tipo (dono seg 21/12/2026 14:50: "arquivo teste processou certo"; vale desde ter 22/12): cada conta segue
// conferida na sua linha (total por conta à vista); o botão do tipo junta, no banco, as contas conferidas num arquivo só (um lote
// por conta) — itau_sispag_baixar_tipo, a mesma trava de cada conta. Conta já baixada não entra num 2º arquivo. Regra 65, s71.
const SISPAG_UNICO_DESDE = '2026-12-22';
function sispagUnico(dia) { return String(dia || '') >= SISPAG_UNICO_DESDE; }
function sispagTipoHtml(k, ab) {
  const vai = ab.filter(x => sispagTodosPode(x) && x.estado === 'PRONTO_PARA_ENVIO' && !x.arquivo_tipo);
  const falta = ab.filter(x => !sispagTodosPode(x)), tot = vai.reduce((a, x) => a + Number(x.valor_total || 0), 0);
  const feitos = [...new Set(ab.filter(x => x.arquivo_tipo && x.baixado_em).map(x => x.arquivo_tipo))];
  return `<span class="sp-todos" style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;">
    ${vai.length ? `<button type="button" class="preset-btn active" onclick="event.preventDefault();event.stopPropagation();sispagBaixarTipo('${k}', this)">⬇ Baixar o arquivo do tipo (${vai.length} conta${vai.length > 1 ? 's' : ''} · ${sispagRS(tot)})</button>` : ''}
    ${feitos.map(f => `<span class="sp-min">Baixado: <b style="user-select:all;">${trEscH(f)}</b> (${trEscH(ab.filter(x => x.arquivo_tipo === f).map(x => x.conta).join(', '))}) <button type="button" class="sp-link" data-nome="${trEscH(f)}" onclick="event.preventDefault();event.stopPropagation();sispagBaixarTipoDeNovo(this.dataset.nome, this)">Baixar de novo</button></span>`).join('')}
    ${falta.length ? `<span class="sp-min">${trEscH(sispagTodosFaltaTxt(falta))}</span>` : ''}${sispagEnvieiTodosHtml(k, ab)}</span>`;
}
async function sispagBaixarTipo(k, bt) {
  const ab = sispagTodosAbertos((window._sispagL || []).filter(x => x.dia === SISPAG_DIA && sispagBloco(x) === k));
  const vai = ab.filter(x => sispagTodosPode(x) && x.estado === 'PRONTO_PARA_ENVIO' && !x.arquivo_tipo);
  const fx = ab.filter(x => !sispagTodosPode(x)), resto = fx.length ? ` Ficaram de fora (vão num 2º arquivo do tipo): ${sispagTodosFaltaTxt(fx)}.` : '';
  if (!vai.length) { avisoAcao('atencao', `Nada baixado: ${fx.length ? sispagTodosFaltaTxt(fx) : 'nenhuma conta conferida'}. Clique em Conferi a lista em cada conta e tente de novo.`); return; }
  const txt = bt.textContent; bt.disabled = true; bt.textContent = 'baixando…';
  const b = await sispagBaixarUm(null, 'itau_sispag_baixar_tipo', { p_ids: vai.map(x => Number(x.id)) });
  bt.disabled = false; bt.textContent = txt;
  if (b.erro) { avisoAcao('erro', '✗ Não baixou: ' + b.erro, () => sispagBaixarTipo(k, bt)); return; }
  avisoAcao(fx.length ? 'atencao' : 'ok', `✓ Arquivo ${b.nome} baixado às ${avisoHora()}: ${vai.map(x => x.conta).join(', ')} (um lote por conta). Envie pelo mesmo acesso do Bankline (grupo), em Transmissão de arquivos (não a de teste).${resto}`);
  sispagCard();
}
async function sispagBaixarTipoDeNovo(nome, bt) {
  bt.disabled = true;
  const b = await sispagBaixarUm(null, 'itau_sispag_baixar_tipo_de_novo', { p_nome: nome });
  bt.disabled = false;
  if (b.erro) { avisoAcao('erro', '✗ Não baixou: ' + b.erro); return; }
  avisoAcao('ok', `✓ ${b.nome} baixado de novo às ${avisoHora()} (o mesmo arquivo).`);
}
function sispagTodosHtml(k, arqs) {
  const ab = sispagTodosAbertos(arqs);
  if (!ab.length) return '';
  if (sispagUnico(SISPAG_DIA)) return sispagTipoHtml(k, ab);
  const falta = ab.filter(x => !sispagTodosPode(x)), n = ab.length;
  return `<span class="sp-todos" style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;">
    <button type="button" class="preset-btn${ab.some(x => sispagTodosPode(x) && x.estado === 'PRONTO_PARA_ENVIO') ? ' active' : ''}" onclick="event.preventDefault();event.stopPropagation();sispagBaixarTodos('${k}', this)">⬇ Baixar todos (${n} arquivo${n > 1 ? 's' : ''})</button>
    ${falta.length ? `<span class="sp-min">${trEscH(sispagTodosFaltaTxt(falta))}</span>` : ''}${sispagEnvieiTodosHtml(k, ab)}</span>`;
}
// Enviei ao banco em UM clique (dono qua 23/12/2026 15:28, sobre o "Confirmar: já transmiti os 3": "tem necessidade?"): grava na hora,
// mostra "Enviado ao banco às HH:MM" e um "desfazer" enquanto o banco não pagou nada. Sem o clique, o extrato marca sozinho. Regra 69, s76.
function sispagPodeDesfazer(x) { return !!x.transmitido_em && x.estado === 'TRANSMITIDO' && !Number(x.n_pagos) && !x.retorno_status && x.dia >= sispagHoje(); }
function sispagDesfazerHtml(ids) { return `<button type="button" class="sp-link" onclick="event.preventDefault();event.stopPropagation();sispagDesfazerEnvio([${ids.map(Number).join(',')}], this)">desfazer</button>`; }
function sispagEnviadoHtml(arqs) {
  const env = arqs.filter(x => x.transmitido_em && ['TRANSMITIDO', 'AGENDADO', 'PARCIAL'].includes(x.estado)), hs = new Map();
  env.forEach(x => { const q = sispagQuando(x.transmitido_em, x.dia); hs.set(q, (hs.get(q) || []).concat(x)); });
  return [...hs].map(([q, xs]) => { const d = xs.filter(sispagPodeDesfazer);
    return `<span class="sp-min">✓ Enviado ao banco às ${q} (${trEscH(xs.map(x => x.conta).join(', '))})${d.length ? ' · ' + sispagDesfazerHtml(d.map(x => x.id)) : ''}</span>`; }).join('');
}
async function sispagDesfazerEnvio(ids, bt) {
  bt.disabled = true;
  const r = await trRpcSeguro('itau_sispag_desfazer_envio', { p_ids: ids });
  bt.disabled = false;
  if (!r.ok) { avisoAcao('erro', '✗ Não desfez: ' + (await trErroDe(r)), () => sispagDesfazerEnvio(ids, bt)); return; }
  avisoAcao('ok', `✓ Desfeito às ${avisoHora()}: o arquivo voltou para "baixado".`);
  sispagCard();
}
function sispagEnvieiTodosHtml(k, ab) {
  const bx = ab.filter(x => x.estado === 'BAIXADO' && x.baixado_em);
  return bx.length ? `<button type="button" class="preset-btn active" onclick="event.preventDefault();event.stopPropagation();sispagEnvieiTodos('${k}', this)">✓ Enviei ao banco (${bx.length} baixado${bx.length > 1 ? 's' : ''})</button>` : '';
}
async function sispagEnvieiTodos(k, bt) {
  const bx = sispagTodosAbertos((window._sispagL || []).filter(x => x.dia === SISPAG_DIA && sispagBloco(x) === k)).filter(x => x.estado === 'BAIXADO' && x.baixado_em);
  if (!bx.length) return;
  bt.disabled = true; bt.textContent = 'gravando…';
  const ok = [], erro = [];
  for (const x of bx) {
    const r = await trRpcSeguro('itau_sispag_transmitido', { p_id: Number(x.id) });
    if (r.ok) ok.push(x.conta); else erro.push(`${x.conta}: ${await trErroDe(r)}`);
  }
  bt.disabled = false;
  if (erro.length) avisoAcao('erro', `✗ Não gravou o envio de ${erro.join(' · ')}.${ok.length ? ' Gravados: ' + ok.join(', ') + '.' : ''}`, () => sispagEnvieiTodos(k, bt));
  else avisoAcao('ok', `✓ Enviado ao banco às ${avisoHora()}: ${ok.join(', ')}. O extrato confirma o pagamento sozinho.`);
  sispagCard();
}
function sispagTodosFaltaTxt(falta) {   // "falta conferir: ITAU AV, ITAU SB · parado: ITAU AHU"
  const m = new Map();
  falta.forEach(x => m.set(sispagTodosFalta(x), (m.get(sispagTodosFalta(x)) || []).concat(x.conta || '')));
  return [...m].map(([q, cs]) => `${q}: ${cs.join(', ')}`).join(' · ');
}
async function sispagBaixarTodos(k, bt) {
  const ab = sispagTodosAbertos((window._sispagL || []).filter(x => x.dia === SISPAG_DIA && sispagBloco(x) === k));
  const vai = ab.filter(sispagTodosPode).sort((a, b) => SISPAG_CONTAS.indexOf(a.conta) - SISPAG_CONTAS.indexOf(b.conta));
  const fx = ab.filter(x => !sispagTodosPode(x)), falta = fx.length ? [sispagTodosFaltaTxt(fx)] : [];
  if (!vai.length) { avisoAcao('atencao', `Nada baixado: ${falta.join(' · ') || 'nenhum arquivo aberto'}. Clique em Conferi a lista em cada conta e tente de novo.`); return; }
  const txt = bt.textContent; bt.disabled = true;
  const ok = [], erro = [];
  for (const x of vai) {
    bt.textContent = `baixando ${ok.length + erro.length + 1} de ${vai.length}…`;
    const b = await sispagBaixarUm(x.id);
    if (b.erro) erro.push(`${x.conta}: ${b.erro}`); else ok.push(b.nome);
    await new Promise(r => setTimeout(r, 700));   // o Chrome (e o do celular) aceita vários downloads seguidos com um intervalo
  }
  bt.disabled = false; bt.textContent = txt;
  const resto = falta.length ? ` Não baixados: ${falta.join(' · ')}.` : '';
  if (erro.length) avisoAcao('erro', `✗ Não baixou ${erro.join(' · ')}.${ok.length ? ' Baixados: ' + ok.join(', ') + '.' : ''}${resto}`, () => sispagBaixarTodos(k, bt));
  else avisoAcao(falta.length ? 'atencao' : 'ok', `✓ ${ok.length} arquivo${ok.length > 1 ? 's' : ''} baixado${ok.length > 1 ? 's' : ''} às ${avisoHora()}: ${ok.join(', ')}. Envie todos pelo mesmo acesso do Bankline (grupo).${resto}`);
  sispagCard();
}
