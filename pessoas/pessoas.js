// Pessoas (RH) do painel Cidadão do Mundo: Reembolsos, Pagamento fora da folha, Cargos e salários (VT/VA, folha,
// adiantamento, bonificação), Correções na Flash e Descontos em folha. Saiu de docs/dashboard.html em 26/10/2026 (bloco 4
// do painel em módulos): MOVIDO, não copiado, em três trechos aqui em sequência. Carregado pelo dashboard.html e por
// docs/pessoas/index.html, depois do nucleo.js (consultarTudo, fmt, rmbSessao, rmbFazerLogin, ffDdmm, trFetch, trRpc,
// souODono). mostrarModulo é de cada página. Dado pessoal: quem lê o quê decide o banco (frente RH conferiu em 26/10).
// Quem mexe aqui: o chat "Telas do painel"; os dados são da frente RH.

// ------------------------------------------------------------------
// MODULO REEMBOLSOS (aplicado da fila em 16/08/2026). O pagamento ja
// vinha do Saipos; o que nao existia era a FILA — quanto a empresa deve
// agora e ha quantos dias. Fonte: vw_rmb_*. A ESCRITA (lancar gasto,
// foto da nota, aprovar) usa login individual do Supabase: policies no
// banco decidem quem pode o que (o status de nascimento e do gatilho,
// nao do navegador). anon segue so leitura. Pre-requisito: os 4 usuarios
// criados no Supabase e rmb_pessoas.email preenchido (REEMBOLSOS-PAINEL.md).
// 07/11/2026: virou PEDIR REEMBOLSO (dono: "sem histórico, somente pras pessoas pedirem daqui pra frente"; "pode ser acima de
// 300 a Hellen"). Contrato do Financeiro (2026-11-07-pedir-reembolso.md): grava por rmb_pedir, lista por vw_rmb_pedidos,
// opções de rmb_tipo, decide por rmb_decidir; os botões só para rmb_sou_aprovador(). A trava de verdade está no banco.
let REEMBOLSOS = null;
function rmbSair() { localStorage.removeItem('rmbSessao'); entrarReembolsos(); }
async function reembolsosLogin() { if (!(await rmbFazerLogin())) return; await entrarReembolsos(); }
function rmbEuEmail() { return String((rmbSessao() || {}).email || '').toLowerCase(); }
async function carregarReembolsos() {
  const [tipos, ped, pess, apr, plano] = await Promise.all([
    consultarTudo('rmb_tipo?select=codigo,rotulo,ordem&order=ordem,codigo'),
    consultarTudo('vw_rmb_pedidos?select=*&order=criado_em.desc,id.desc'),
    consultarTudo('rmb_pessoas?select=pessoa,nome_completo,email,chave_pix&order=pessoa').catch(() => []),
    trRpcSeguro('rmb_sou_aprovador', {}).then(async (r) => r.ok ? !!(await r.json()) : false).catch(() => false),
    consultarTudo('fin_plano_contas?select=subtipo&order=subtipo').catch(() => [])]);
  return { tipos: tipos || [], ped: ped || [], pess: pess || [], aprovador: apr, subtipos: [...new Set((plano || []).map((x) => x.subtipo).filter(Boolean))] };
}
async function entrarReembolsos() {
  const alvo = document.getElementById('view-reembolsos');
  if (!alvo) return;
  alvo.innerHTML = '<div class="contexto">Carregando os reembolsos…</div>';
  try { REEMBOLSOS = await carregarReembolsos(); }
  catch (e) { alvo.innerHTML = `<div class="contexto" style="border-color:var(--farol-fora);">✗ Não consegui ler os reembolsos: ${cgEsc(e.message)} <button class="preset-btn" onclick="entrarReembolsos()">Tentar de novo</button></div>`; return; }
  renderModuloReembolsos(REEMBOLSOS);
}
function rmbStatusTxt(g) {
  switch (g.situacao) {
    case 'PEDIDO': return g.so_o_dono ? 'esperando o dono' : 'esperando a Hellen';
    case 'APROVADO': return 'aprovado: vai ser lançado';
    case 'LANCADO': return g.vence_em ? `vai ser pago em ${cgDiaMes(String(g.vence_em))}` : 'lançado: vai ser pago na sexta';
    case 'PAGO': return `✓ pago${g.pago_em ? ' em ' + cgDiaMes(String(g.pago_em)) : ''}`;
    case 'RECUSADO': return `recusado${g.motivo_recusa ? ': ' + g.motivo_recusa : ''}`;
    default: return String(g.situacao || '').toLowerCase();
  }
}
let RMB_FORM = { aberto: false }, RMB_HIST = { aberto: false, antigos: null };
async function rmbHistorico() {
  RMB_HIST.aberto = !RMB_HIST.aberto;
  if (RMB_HIST.aberto && RMB_HIST.antigos === null) {
    RMB_HIST.antigos = 'lendo'; renderModuloReembolsos(REEMBOLSOS);
    // os arquivados em 07/11 (antes do Pedir reembolso): rmb_gastos, que só quem vê pessoal lê (os outros veem só os novos)
    RMB_HIST.antigos = await consultarTudo('rmb_gastos?select=id,pessoa,data_gasto,valor,descricao,subtipo,status,aprovado_por,pago_em,motivo_recusa&status=eq.ARQUIVADO&order=data_gasto.desc,id.desc')
      .catch((e) => ({ erro: e.message }));
  }
  renderModuloReembolsos(REEMBOLSOS);
}
function rmbHistoricoHtml(nomeDe) {
  const A = RMB_HIST.antigos;
  if (A === 'lendo') return '<div class="contexto">Lendo o histórico…</div>';
  if (A && A.erro) return `<div class="contexto" style="border-color:var(--farol-fora);">✗ Não consegui ler o histórico: ${cgEsc(A.erro)}</div>`;
  const novos = ((REEMBOLSOS || {}).ped || []).filter((g) => g.situacao === 'PAGO' || g.situacao === 'RECUSADO');
  const L = [...novos.map((g) => ({ data: g.data_gasto, pessoa: g.pessoa, valor: g.valor, oque: g.descricao, sit: rmbStatusTxt(g), quem: g.aprovado_por })),
    ...(Array.isArray(A) ? A : []).map((g) => ({ data: g.data_gasto, pessoa: g.pessoa, valor: g.valor, oque: g.descricao, sit: 'antes de 07/11', quem: g.aprovado_por }))];
  if (!L.length) return '<div class="contexto">Sem histórico para este login.</div>';
  const tot = L.reduce((a, x) => a + Number(x.valor || 0), 0);
  return `<div class="caption-label" style="text-align:left;margin-top:8px;">Histórico · ${L.length} reembolsos · ${cgR(tot)}</div>
    <div id="tabelaRmbHist" style="overflow-x:auto;"><table><thead><tr><th>Gasto em</th><th>Quem</th><th>O que foi</th><th>Valor</th><th>Situação</th><th>Aprovado por</th></tr></thead><tbody>
    ${L.map((x) => `<tr><td>${cgData(x.data)}</td><td>${cgEsc(nomeDe(x.pessoa))}</td><td style="white-space:normal;">${cgEsc(x.oque || '')}</td><td>${cgR(Number(x.valor) || 0)}</td><td>${cgEsc(x.sit)}</td><td>${cgEsc(String(x.quem || '–').split('@')[0])}</td></tr>`).join('')}
    </tbody></table></div>`;
}
function renderModuloReembolsos(dados) {
  const alvo = document.getElementById('view-reembolsos');
  if (!alvo || !dados) return;
  const { tipos, ped, pess, aprovador, subtipos } = dados, eu = rmbEuEmail();
  const minha = pess.find((p) => String(p.email || '').toLowerCase() === eu) || null;
  const nomeDe = (k) => { const p = pess.find((x) => x.pessoa === k); return cgNome((p && (p.nome_completo || p.pessoa)) || k || ''); };
  const R = (v) => cgR(Number(v) || 0);
  const corSt = (g) => g.situacao === 'PAGO' ? 'var(--farol-ok)' : g.situacao === 'RECUSADO' ? 'var(--farol-fora)' : g.situacao === 'PEDIDO' ? 'var(--farol-perto)' : 'var(--tx-3)';
  const podeDecidir = (g) => aprovador && g.situacao === 'PEDIDO' && !g.meu;
  const deve = (lst) => lst.filter((g) => ['APROVADO', 'LANCADO'].includes(g.situacao)).reduce((a, g) => a + Number(g.valor || 0), 0);
  const st = 'padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;width:100%;';
  let h = `<div class="section-label" style="border-top:none;margin-top:0;padding-top:0;">Pedir reembolso</div>`;
  if (!eu) return void (alvo.innerHTML = h + '<div class="contexto">Entre com o seu login para pedir reembolso.</div>');
  if (!minha && !aprovador) h += `<div class="contexto" style="border-color:var(--farol-perto);text-align:left;">O seu login (${cgEsc(eu)}) ainda não está cadastrado para reembolso. Peça à Hellen para incluir.</div>`;
  h += `<div style="margin:0 0 10px;">${RMB_FORM.aberto ? '' : `<button type="button" class="preset-btn active" onclick="RMB_FORM.aberto=true;renderModuloReembolsos(REEMBOLSOS)" ${!minha && !aprovador ? 'disabled' : ''}>+ Pedir reembolso</button>`}</div>`;
  if (RMB_FORM.aberto) {
    const campo = (rot, html) => `<label style="display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--tx-4);">${rot}${html}</label>`;
    const quem = aprovador ? `<select id="rmbPessoa" style="${st}" onchange="renderRmbPix()">${pess.map((p) => `<option value="${cgEsc(p.pessoa)}" ${minha && p.pessoa === minha.pessoa ? 'selected' : ''}>${cgEsc(cgNome(p.nome_completo || p.pessoa))}</option>`).join('')}</select>`
      : `<input id="rmbPessoa" type="hidden" value="${cgEsc(minha ? minha.pessoa : '')}"><div style="padding:6px 0;color:var(--tx-1);font-size:13px;">${cgEsc(minha ? cgNome(minha.nome_completo || minha.pessoa) : '')}</div>`;
    const lojaPad = (typeof pesLojaVista === 'function' && pesLojaVista()) || 'AGUA VERDE';
    h += `<div class="contexto" style="text-align:left;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">
        ${campo('Quem', quem)}
        ${campo('Valor (R$) *', `<input id="rmbValor" type="number" step="0.01" min="0" style="${st}">`)}
        ${campo('Data do gasto *', `<input id="rmbData" type="date" value="${cgHojeIso()}" max="${cgHojeIso()}" style="${st}">`)}
        ${campo('Loja', `<select id="rmbLoja" style="${st}">${['AGUA VERDE', 'AHU', 'SÃO BRAZ'].map((u) => `<option ${u === lojaPad ? 'selected' : ''}>${u}</option>`).join('')}</select>`)}
        ${campo('O que foi *', `<select id="rmbTipo" style="${st}"><option value=""></option>${tipos.map((t) => `<option value="${cgEsc(t.codigo)}">${cgEsc(t.rotulo)}</option>`).join('')}</select>`)}
        ${campo('O que comprou *', `<input id="rmbDesc" maxlength="200" placeholder="ex.: gás da cozinha" style="${st}">`)}
        ${campo('Comprovante (foto ou PDF)', `<input id="rmbNota" type="file" accept="image/*,application/pdf" style="font-size:12px;">`)}
        <div id="rmbPixBox"></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;">${cgBotaoPasso('Enviar pedido', 'rmbEnviarGasto()')}<button type="button" class="preset-btn" onclick="RMB_FORM.aberto=false;renderModuloReembolsos(REEMBOLSOS)">Cancelar</button></div></div>`;
  }
  if (!ped.length) h += `<div class="contexto">${aprovador ? 'Nenhum pedido desde 07/11.' : 'Você ainda não pediu nenhum reembolso.'}</div>`;
  else {
    h += `<div id="tabelaRmb" style="overflow-x:auto;"><table><thead><tr><th>Gasto em</th>${aprovador ? '<th>Quem</th>' : ''}<th>O que foi</th><th>Valor</th><th>Situação</th><th></th></tr></thead><tbody>
      ${ped.map((g) => `<tr><td>${cgData(g.data_gasto)}</td>${aprovador ? `<td>${cgEsc(nomeDe(g.pessoa))} <span style="font-size:11px;color:var(--tx-4);">${cgEsc(g.unidade || '')}${g.chave_pix ? ' · PIX ' + cgEsc(g.chave_pix) : ''}</span></td>` : ''}
        <td style="white-space:normal;">${cgEsc(g.descricao || '')} <span style="font-size:11px;color:var(--tx-4);">${cgEsc(String(g.o_que_foi || '').toLowerCase())}</span></td>
        <td>${R(g.valor)}</td><td style="color:${corSt(g)};font-weight:700;">${cgEsc(rmbStatusTxt(g))}</td>
        <td style="white-space:nowrap;">${g.comprovante_url ? `<button type="button" class="preset-btn" onclick='rmbVerNota(${JSON.stringify(g.comprovante_url)})'>comprovante</button>` : ''}
          ${podeDecidir(g) ? (g.tipo === 'OUTRO' ? ` <select id="rmbSub_${g.id}" style="padding:4px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;"><option value="">categoria…</option>${subtipos.map((s0) => `<option>${cgEsc(s0)}</option>`).join('')}</select>` : '')
            + ` ${cgBotaoPasso('Aprovar', `rmbDecidir(${g.id},true)`)} ${cgBotaoPasso('Recusar', `rmbDecidir(${g.id},false)`, true)}` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  if (aprovador) {
    const porP = [...new Set(ped.map((g) => g.pessoa))].map((p) => [p, deve(ped.filter((g) => g.pessoa === p))]).filter(([, v]) => v > 0);
    if (porP.length) h += `<div class="contexto" style="text-align:left;margin-top:10px;">A empresa deve: ${porP.map(([p, v]) => `<b>${cgEsc(nomeDe(p))}</b> ${R(v)}`).join(' · ')}</div>`;
  }
  if (minha) { const meus = ped.filter((g) => g.meu); h += `<div class="contexto" style="text-align:left;margin-top:10px;">A empresa deve <b>${R(deve(meus))}</b> a você${deve(meus) ? ' (aprovado e ainda não pago)' : ''}.</div>`; }
  h += `<div class="caption-label" style="text-align:left;margin-top:8px;">A Hellen aprova (o pedido dela, o dono). Pago na sexta, por PIX.</div>`;
  // 07/11/2026 (dono 03:07: "deixa um botão de histórico na tela pra mostrar os reembolsos"): só leitura
  h += `<div style="margin-top:10px;"><button type="button" class="preset-btn" onclick="rmbHistorico()">${RMB_HIST.aberto ? 'Esconder o histórico' : 'Histórico'}</button></div>`;
  if (RMB_HIST.aberto) h += rmbHistoricoHtml(nomeDe);
  alvo.innerHTML = h;
  if (RMB_FORM.aberto) renderRmbPix();
}
// a chave PIX de quem recebe: preenche uma vez; depois só aparece
function renderRmbPix() {
  const box = document.getElementById('rmbPixBox'), sel = document.getElementById('rmbPessoa');
  if (!box || !sel || !REEMBOLSOS) return;
  const p = REEMBOLSOS.pess.find((x) => x.pessoa === sel.value) || {};
  box.innerHTML = p.chave_pix ? `<div style="font-size:12px;color:var(--tx-4);padding-top:16px;">Recebe no PIX: <b>${cgEsc(p.chave_pix)}</b></div>`
    : `<label style="display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--tx-4);">Chave PIX de quem recebe (uma vez só) *<input id="rmbPix" placeholder="CPF, celular, e-mail ou aleatória" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;width:100%;"></label>`;
}
async function rmbEnviarGasto() {
  const g = (id) => document.getElementById(id);
  const pessoa = g('rmbPessoa').value, data = g('rmbData').value, valor = Number(String(g('rmbValor').value).replace(',', '.'));
  const tipo = g('rmbTipo').value, desc = g('rmbDesc').value.trim(), unidade = g('rmbLoja').value, arquivo = g('rmbNota').files[0] || null;
  const pix = g('rmbPix') ? g('rmbPix').value.trim() : null;
  const falta = [!(valor > 0) && 'valor', !data && 'data', !tipo && 'o que foi', !desc && 'o que comprou', g('rmbPix') && !pix && 'chave PIX'].filter(Boolean);
  if (falta.length) return avisoAcao('atencao', '! Falta preencher: ' + falta.join(', ') + '.');
  // 12/11/2026 (dono, agenda #19: "Tira a obrigatoriedade do comprovante em anexo"): sem arquivo, rmb_pedir grava NULL
  if (arquivo && arquivo.size > 15000000) return avisoAcao('atencao', '! Comprovante maior que 15 MB: use uma foto menor.');
  avisoAcao('enviando', '… enviando o pedido');
  try {
    await rmbGarantirTokenValido();
    let caminho = null;
    if (arquivo) {
      caminho = `${pessoa || 'eu'}/${cgHojeIso()}-${Math.round(performance.now())}-${arquivo.name.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
      const sobe = () => fetch(`${SUPABASE_URL}/storage/v1/object/comprovantes/${caminho}`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${rmbSessao().access_token}` }, body: arquivo });
      let up = await sobe(); if (await rmbRenovarSeExpirado(up)) up = await sobe();
      if (!up.ok) throw new Error('o comprovante não subiu (' + up.status + ')');
    }
    const r = await trRpcSeguro('rmb_pedir', { p_valor: valor, p_data: data, p_tipo: tipo, p_descricao: desc, p_unidade: unidade, p_comprovante: caminho, p_pix: pix || null, p_pessoa: pessoa || null });
    if (!r.ok) throw new Error(await trErroDe(r));
    RMB_FORM.aberto = false;
    await entrarReembolsos();
    avisoAcao('ok', `✓ Pedido enviado às ${avisoHora()} — agora é com a Hellen; o pagamento é na sexta.`);
  } catch (e) { avisoAcao('erro', '✗ Não enviou o pedido: ' + e.message, rmbEnviarGasto); }
}
async function rmbDecidir(id, aprova) {
  let motivo = null, subtipo = null;
  const s0 = document.getElementById('rmbSub_' + id);
  if (aprova && s0) { subtipo = s0.value || null; if (!subtipo) return avisoAcao('atencao', '! Escolha a categoria do gasto antes de aprovar.'); }
  if (!aprova) { motivo = prompt('Motivo da recusa (a pessoa vai ver):'); if (motivo === null) return; motivo = motivo.trim(); if (!motivo) return avisoAcao('atencao', '! Escreva o motivo da recusa.'); }
  avisoAcao('enviando', aprova ? '… aprovando' : '… recusando');
  const r = await trRpcSeguro('rmb_decidir', { p_id: id, p_aprova: aprova, p_motivo: motivo, p_subtipo: subtipo });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => rmbDecidir(id, aprova));
  await entrarReembolsos();
  avisoAcao('ok', aprova ? `✓ Aprovado às ${avisoHora()}: o robô lança no Saipos e o pagamento é na sexta.` : `✓ Recusado às ${avisoHora()}.`);
}
async function rmbVerNota(caminho) {
  try {
    const s = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/comprovantes/${caminho}`, { method: 'POST', headers: rmbHeaders(), body: JSON.stringify({ expiresIn: 3600 }) });
    const d = await s.json();
    if (!d.signedURL) throw new Error('sem permissão');
    window.open(`${SUPABASE_URL}/storage/v1${d.signedURL}`, '_blank');
  } catch (e) { avisoAcao('erro', '✗ Não consegui abrir o comprovante: ' + e.message); }
}

// ------------------------------------------------------------------
// MODULO DESCONTOS EM FOLHA (aplicado da fila em 16/08/2026).
// Vales e emprestimos que a empresa adianta ao funcionario e recupera
// no contracheque. Fonte: tabelas rh_* (planilha GASTOS FUNCIONARIOS
// DESCONTAR, aba Base). A tela responde tres perguntas, nesta ordem:
// quanto sai da proxima folha, quanto devemos a quem emprestou do
// bolso, e o que esta travado.
// ------------------------------------------------------------------
let RH = null;
// Pessoa fixada (12/09/2026): a tela era a unica do grupo sem nenhuma interacao —
// cinco tabelas empilhadas que nao conversam, e para saber tudo de uma pessoa
// cruzava-se quatro listas com o olho. Clicar num nome recorta a tela nele, clicar
// de novo solta. A lista de nomes fica INTEIRA de proposito: e por ela que se troca
// de pessoa. Mesmo mecanismo do modulo evolucao.
let RH_PESSOA = null;


// ===== PAGAMENTO FORA DA FOLHA (04/09/2026) =====
// Quem fica um tempo sem registro recebe por calculo proprio: adiantamento no
// dia 20 (ou o dia util anterior) e o saldo no 5o dia util do mes seguinte.
// Parametros da pessoa em rh_ff_pessoas; o que muda por mes (gratificacao do
// salao, ajuste) em rh_ff_meses — e a Hellen quem informa; a baixa fica em
// rh_ff_pagamentos. As parcelas em aberto entram sozinhas no Fluxo projetado
// (vw_fin_contas_pagar). Le e grava como a pessoa logada: RLS pode_ver_pessoal
// (Neto, Fabio, Hellen); quem nao tem acesso ve a tela vazia.
let FF = null;
const ffAlvo = () => document.getElementById('cgFora') || document.getElementById('view-forafolha');
async function entrarForaFolha() {
  const alvo = ffAlvo();
  if (!alvo) return;
  if (!FF) alvo.innerHTML = '<div class="contexto">Carregando o pagamento fora da folha...</div>';
  // Baixa automatica (30/09/2026): o que o Saipos ja pagou AO CENTAVO fecha antes
  // de a tela abrir. Tambem roda no fim de toda carga do import_saipos.py; aqui e'
  // so para nao esperar a proxima carga. Falhar nao impede a tela.
  try { await trRpc('rh_ff_baixa_automatica', {}); } catch (e) {}
  const [rp, rm, rc, rs] = await Promise.all([
    trFetch('rh_ff_pessoas?select=*&order=nome'),
    // futuro: desde 19/10/2026 a view vai 90 dias a frente (Fluxo projetado e robo); a tela fica ate o mes corrente
    trFetch('vw_rh_ff_meses?select=*&futuro=is.false&order=nome,mes.desc'),
    trFetch('vw_rh_ff_casamento_saipos?select=*'),
    trFetch('vw_rh_saipos_acertos?select=quem,competencia,descricao,valor_saipos,id_titulo,acao&tipo=eq.FORA_DA_FOLHA'),
  ]);
  if (!rp.ok || !rm.ok) {
    alvo.innerHTML = `<div class="contexto" style="border-color:#ff6b6b;">Não consegui carregar: ${await trErroDe(rp.ok ? rm : rp)}.
      Esta tela precisa de login (Neto, Fabio ou Hellen).</div>`;
    return;
  }
  FF = { pessoas: await rp.json(), meses: await rm.json(), saipos: rc.ok ? await rc.json() : [], lancado: rs.ok ? await rs.json() : null, editando: FF ? FF.editando : null };
  renderForaFolha();
}
// quem lança, altera e baixa no Saipos é o robô (dono, 02/11/2026): a tela só mostra como está
function ffNoSaipos(p, x) {
  if (x.pagoEm) return '<span style="color:var(--tx-4);">—</span>';
  if (!FF.lancado) return '<span style="color:var(--tx-4);">não consegui ler</span>';
  const tipo = x.nome === 'SALDO' ? 'SALARIO' : 'ADIANTAMENTO';
  const L = FF.lancado.find((s) => s.competencia === x.m.mes && String(s.descricao || '').startsWith(tipo) && String(p.nome).startsWith(s.quem) && s.id_titulo != null);
  if (!L) return '<span style="color:var(--farol-perto);">falta lançar</span>';
  return Number(L.valor_saipos) === Number(x.valor) ? '<span style="color:var(--farol-ok);">✓ lançado</span>' : `<span style="color:var(--farol-perto);">valor diferente: R$ ${fmt(Number(L.valor_saipos))}</span>`;
}
function ffOutroValor(id) { const e = document.getElementById(id); if (e) e.hidden = !e.hidden; }
function ffMesTxt(d) { return new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); }
// Aceita "3.261,66", "3261,66", "298.19" e "298" — o campo mostra em pt-BR, mas
// quem digita costuma usar ponto como decimal (foi assim que o 298,19 entrou).
function ffNum(v) {
  let s = String(v ?? '').trim().replace(/\s|R\$/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // 3.261 = milhar
  return Number(s) || 0;
}
function ffDecidir(v) { return v === null || v === undefined ? '<i style="color:#e3b341;">a decidir</i>' : (Number(v) ? 'R$ ' + fmt(Number(v)) : 'não entra'); }

function renderForaFolha() {
  const alvo = ffAlvo();
  if (!alvo || !FF) return;
  const hoje = trHoje();
  if (!FF.pessoas.length) {
    alvo.innerHTML = '<div class="contexto">Ninguém cadastrado para receber fora da folha — ou este login não tem acesso a dados de pessoal (é do Neto, do Fabio e da Hellen).</div>';
    return;
  }
  // 05/11/2026 (dono, chat RH): sem "Como funciona" nem parâmetros — os valores vêm das bases; a pessoa vira UMA linha
  // por mês nas colunas da Conferência da folha, com a origem de cada valor no título (passar o mouse)
  let h = '<span id="ffMsg"></span>';

  // O TAMANHO DA SEMANA ANTES DAS PESSOAS (12/09/2026). O loop abaixo mostra uma
  // pessoa de cada vez; quem abre a tela precisa saber primeiro quanto sai nos
  // proximos 7 dias, em quantas parcelas e o que ja passou do vencimento — sem
  // isso e preciso somar de cabeca rolando a tela. Mesmas regras do card de cada
  // pessoa (adiantamento so conta se houver valor; saldo conta ate ser baixado).
  const emSeteDias = new Date(hoje + 'T12:00:00');
  emSeteDias.setDate(emSeteDias.getDate() + 7);
  const limite7 = emSeteDias.toLocaleDateString('en-CA');
  const todasAbertas = [];
  FF.pessoas.forEach(pp => {
    FF.meses.filter(m => m.pessoa_id === pp.id).forEach(m => {
      if (Number(m.adiantamento) > 0 && !m.adiantamento_pago_em)
        todasAbertas.push({ pid: pp.id, nome: pp.nome, venc: m.vence_adiantamento, valor: Number(m.adiantamento) });
      if (!m.saldo_pago_em)
        todasAbertas.push({ pid: pp.id, nome: pp.nome, venc: m.vence_saldo, valor: Number(m.saldo) });
    });
  });
  todasAbertas.sort((a, b) => a.venc.localeCompare(b.venc));
  const ate7 = todasAbertas.filter(a => a.venc <= limite7);
  const atrasadas = todasAbertas.filter(a => a.venc < hoje);
  if (todasAbertas.length) h += `<div class="contexto" style="text-align:left; margin-top:10px;">
    <b>R$ ${fmt(ate7.reduce((s, a) => s + a.valor, 0))} a pagar nos próximos 7 dias</b>
    · ${ate7.length} parcela(s) · ${atrasadas.length
      ? `<a href="javascript:void(0)" style="color:var(--farol-fora);" title="ir para ${atrasadas[0].nome}, a vencida mais antiga" onclick="document.getElementById('ff-p${atrasadas[0].pid}').scrollIntoView({ behavior: 'smooth', block: 'start' })">${atrasadas.length} vencida(s)</a>`
      : 'nenhuma vencida'}
    <span style="color:var(--tx-3);">· R$ ${fmt(todasAbertas.reduce((s, a) => s + a.valor, 0))} em aberto no total</span></div>`;

  for (const p of FF.pessoas) {
    const meses = FF.meses.filter(m => m.pessoa_id === p.id);
    const abertas = [];
    meses.forEach(m => {
      if (Number(m.adiantamento) > 0 && !m.adiantamento_pago_em) abertas.push({ venc: m.vence_adiantamento, valor: Number(m.adiantamento), o_que: 'adiantamento de ' + ffMesTxt(m.mes) });
      if (!m.saldo_pago_em) abertas.push({ venc: m.vence_saldo, valor: Number(m.saldo), o_que: 'saldo de ' + ffMesTxt(m.mes) });
    });
    abertas.sort((a, b) => a.venc.localeCompare(b.venc));
    const prox = abertas[0];
    const vencidas = abertas.filter(a => a.venc < hoje);

    h += `<div class="contexto" id="ff-p${p.id}" style="margin-top:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div><b style="font-size:15px;">${p.nome}</b> <span style="color:var(--tx-3);">· ${p.unidade} · sem registro desde ${ffDdmm(p.inicio)}/${p.inicio.slice(0, 4)} · sai da conta ${p.conta}</span></div>
      </div>
      <div class="cards" style="margin-top:10px;">
        <div class="card ${vencidas.length ? 'red' : 'blue'}"><div class="card-lbl">Próximo pagamento</div>
          <div class="card-val">${prox ? 'R$ ' + fmt(prox.valor) : '—'}</div>
          <div class="card-pct">${prox ? ffDdmm(prox.venc) + ' · ' + prox.o_que + (prox.venc < hoje ? ' · VENCIDA' : '') : 'nada em aberto'}</div></div>
        <div class="card neutral"><div class="card-lbl">Em aberto</div>
          <div class="card-val">R$ ${fmt(abertas.reduce((s, a) => s + a.valor, 0))}</div>
          <div class="card-pct">${abertas.length} parcela(s)${vencidas.length ? ' · ' + vencidas.length + ' vencida(s)' : ''}</div></div>
      </div>`;

    if (false) {   // 05/11/2026 (dono): sem campos editáveis aqui — os valores vêm das bases (vw_rh_ff_meses)
      const inp = (id, v, extra = '') => `<input id="${id}" value="${v ?? ''}" ${extra} style="background:#232321; border:1px solid #34332f; border-radius:6px; color:#fff; padding:5px 8px; width:120px;">`;
      h += `<div class="contexto" style="margin-top:10px; max-width:760px;">
        <b>Parâmetros do cálculo</b> (valores mensais, em reais — copiados do último holerite cheio)
        <div style="display:grid; grid-template-columns:auto auto; gap:6px 14px; align-items:center; margin-top:8px;">
          <span>Salário base</span>${inp('ffSal' + p.id, p.salario_base)}
          <span>Gratificação fixa</span>${inp('ffGra' + p.id, p.gratificacao)}
          <span>Adiantamento (dia 20)</span>${inp('ffAdi' + p.id, p.adiantamento)}
          <span>Desconto consumo <small style="color:#a5a49a;">(vazio = a decidir · 0 = não entra)</small></span>${inp('ffCon' + p.id, p.desconto_consumo)}
          <span>Vale transporte (parte dela) <small style="color:#a5a49a;">(vazio = a decidir · 0 = não entra)</small></span>${inp('ffVt' + p.id, p.vale_transporte)}
          <span>Fora da folha desde</span>${inp('ffIni' + p.id, p.inicio, 'type="date"')}
          <span>Até <small style="color:#a5a49a;">(vazio = segue até avisar)</small></span>${inp('ffFim' + p.id, p.fim, 'type="date"')}
          <span>Observação</span>${inp('ffObs' + p.id, p.observacao, 'style="width:360px;"')}
          <span>Empregador (sai no recibo)</span>${inp('ffEmp' + p.id, p.empregador, 'style="width:360px;"')}
          <span>CNPJ (sai no recibo)</span>${inp('ffCnpj' + p.id, p.cnpj, 'style="width:200px;"')}
        </div>
        <div style="margin-top:8px;"><button class="preset-btn" onclick="ffSalvarPessoa(${p.id})">salvar parâmetros</button></div>
      </div>`;
    }

    // Duas tabelas, de proposito: o CALCULO do mes (numeros numa linha so, com o
    // salao e o ajuste editaveis) e as PARCELAS a pagar (uma linha por parcela,
    // com baixa e recibo). Tudo junto dava 11 colunas e linhas de 3 andares.
    const inp = (id, v, ph, w, borda) => `<input id="${id}" value="${v ?? ''}" placeholder="${ph}" style="background:#232321; border:1px solid ${borda || '#34332f'}; border-radius:6px; color:#fff; padding:4px 6px; width:${w}px; text-align:right;">`;
    const temConsumo = meses.some(m => m.desconto_consumo === null || Number(m.desconto_consumo) > 0);
    const temDivida = meses.some(m => Number(m.desconto_divida) > 0);
    const desc = (v) => v === null ? '<i style="color:#e3b341;">a decidir</i>' : (Number(v) ? '−' + fmt(Number(v)) : '—');
    // 05/11/2026 (dono, chat RH): "os cálculos vem da folha, não faz sentido ter campos editáveis aqui" — só leitura,
    // nas colunas da Conferência da folha, com a origem de cada valor no título (passar o mouse)
    const temAjuste = meses.some(m => Number(m.ajuste));
    const ori = { sal: 'cadastro (Cargos e salários)', gra: '40% do salário: a gratificação de função da gerente na folha', salao: 'aba Gratificações salão',
      vt: 'fixo do cadastro (6,13 por passagem)', adi: 'lista do adiantamento do painel', div: p.desconto_divida_motivo || 'dívida' };
    h += `<div class="caption-label" style="margin-top:14px;"><b>Cálculo do mês</b> — passe o mouse no valor para ver de onde ele sai.</div>
      <div id="tabelaFfCalculo" style="overflow-x:auto;"><table style="white-space:nowrap;">
      <tr><th>Mês</th><th title="${ori.sal}">Salário</th><th title="${ori.gra}">Gratificação</th><th title="${ori.salao}">Salão</th>
          ${temAjuste ? '<th>Ajuste</th>' : ''}${temConsumo ? '<th>Consumo</th>' : ''}<th title="${ori.vt}">VT</th><th title="${ori.adi}">Adiantamento</th>
          ${temDivida ? `<th title="${ori.div}">Dívida</th>` : ''}<th title="bruto menos VT, adiantamento e dívida: o que se paga no 5º dia útil">Saldo</th></tr>`;
    for (const m of meses) {
      const key = `${p.id}_${m.mes.slice(0, 7)}`;
      h += `<tr>
        <td><b>${ffMesTxt(m.mes)}</b>${Number(m.fracao) < 1 ? `<br><small style="color:#e3b341;">${m.dias}/30 dias (${ffDdmm(m.periodo_ini)} a ${ffDdmm(m.periodo_fim)})</small>` : ''}
</td>
        <td title="${ori.sal}">${fmt(Number(m.salario))}</td>
        <td title="${ori.gra}">${fmt(Number(m.gratificacao_fixa))}</td>
        <td title="${ori.salao}">${m.gratificacao_salao === null ? '<span style="color:var(--farol-perto);">aguardando</span>' : fmt(Number(m.gratificacao_salao))}</td>
        ${temAjuste ? `<td title="${trEscH(m.ajuste_motivo || '')}">${Number(m.ajuste) ? fmt(Number(m.ajuste)) : '—'}</td>` : ''}
        ${temConsumo ? `<td>${desc(m.desconto_consumo)}</td>` : ''}
        <td title="${ori.vt}">${desc(m.vale_transporte)}</td>
        <td title="${ori.adi}">−${fmt(Number(m.adiantamento))}</td>
        ${temDivida ? `<td title="${ori.div}">${desc(m.desconto_divida)}</td>` : ''}
        <td><b>${fmt(Number(m.saldo))}</b>${(m.pendencias || []).length ? '<br><small style="color:var(--farol-perto);">' + m.pendencias.map((t) => /sal[aã]o.*n[aã]o informad/i.test(t) ? 'aguardando as gratificações do salão do mês' : t).join('<br>') + '</small>' : ''}</td>
      </tr>`;
    }
    h += `</table></div>
      <div class="caption-label" style="margin-top:14px;"><b>Parcelas a pagar</b> — marque como paga quando o dinheiro sair; o recibo abre pronto para imprimir ou salvar em PDF.</div>
      <div style="overflow-x:auto;"><table style="white-space:nowrap;">
      <tr><th>Mês</th><th>Parcela</th><th>Vencimento</th><th style="text-align:right;">Valor</th><th>Situação</th><th>Baixa</th><th>No Saipos</th><th>Recibo</th></tr>`;
    const parcelas = [];
    meses.forEach(m => {
      if (Number(m.adiantamento) > 0) parcelas.push({ m, nome: 'ADIANTAMENTO', rot: 'Adiantamento', venc: m.vence_adiantamento, valor: Number(m.adiantamento), pagoEm: m.adiantamento_pago_em, valorPago: m.adiantamento_pago });
      parcelas.push({ m, nome: 'SALDO', rot: 'Saldo do mês', venc: m.vence_saldo, valor: Number(m.saldo), pagoEm: m.saldo_pago_em, valorPago: m.saldo_pago });
    });
    // Do mais NOVO para o mais velho, igual a tabela de calculo do mes logo
    // acima (que vem do banco em mes.desc). As duas tabelas sao da mesma pessoa e
    // liam em ordens opostas — quem conferia uma na outra lia de baixo para cima
    // numa delas. O `abertas` do card continua crescente: la a pergunta e qual e
    // a PROXIMA a vencer.
    parcelas.sort((a, b) => b.venc.localeCompare(a.venc));
    for (const x of parcelas) {
      const key = `${p.id}_${x.m.mes.slice(0, 7)}`;
      const vencida = !x.pagoEm && x.venc < hoje;
      const hojeVence = !x.pagoEm && x.venc === hoje;
      const origem = x.nome === 'SALDO' ? x.m.saldo_origem : x.m.adiantamento_origem;
      const doSaipos = origem && origem.startsWith('SAIPOS');
      // pagamento do Saipos que NAO bateu ao centavo: so baixa com o "confirmar" (regra do dono, 30/09)
      const cand = !x.pagoEm && (FF.saipos || []).find(c => c.pessoa_id === p.id && c.mes === x.m.mes && c.parcela === x.nome);
      h += `<tr>
        <td>${ffMesTxt(x.m.mes)}</td><td>${x.rot}</td>
        <td style="color:${vencida ? '#ff6b6b' : hojeVence ? '#e3b341' : 'inherit'}; font-weight:${vencida || hojeVence ? 'bold' : 'normal'};">${ffDdmm(x.venc)}/${x.venc.slice(0, 4)}${vencida ? ' · VENCIDA' : hojeVence ? ' · HOJE' : ''}</td>
        <td style="text-align:right;"><b>R$ ${fmt(x.valor)}</b></td>
        <td>${x.pagoEm ? `<span style="color:#3fb950;">paga em ${ffDdmm(x.pagoEm)} (R$ ${fmt(Number(x.valorPago))})</span>${doSaipos ? ` <small style="color:#a5a49a;" title="baixa pelo pagamento lançado no Saipos">· ${origem === 'SAIPOS_AUTO' ? 'Saipos, automática' : 'Saipos, confirmada'}</small>` : ''}` : 'em aberto'}</td>
        <td>${x.pagoEm
            ? `<a href="javascript:void(0)" style="color:#a5a49a;" onclick="ffDesfazer(${p.id}, '${x.m.mes}', '${x.nome}')">desfazer</a>`
            : cand
            ? `<span style="color:#e3b341;" title="${cand.saipos_descricao}">Saipos pagou R$ ${fmt(Number(cand.saipos_valor))} em ${ffDdmm(cand.saipos_data)} · ${Number(cand.diferenca) > 0 ? '+' : '−'}${fmt(Math.abs(Number(cand.diferenca)))}</span>
               <button class="preset-btn" onclick="ffConfirmarSaipos(${p.id}, '${x.m.mes}', '${x.nome}')">confirmar</button>`
            : `<a href="javascript:void(0)" style="color:#a5a49a;" onclick="ffOutroValor('ffOut_${key}_${x.nome}')">pago com outro valor</a>
               <span id="ffOut_${key}_${x.nome}" hidden><input type="date" id="ffDt_${key}_${x.nome}" value="${hoje}" style="background:#232321; border:1px solid #34332f; border-radius:6px; color:#fff; padding:3px 5px;">
               <input id="ffVl_${key}_${x.nome}" inputmode="decimal" value="${fmt(x.valor)}" style="width:84px; background:#232321; border:1px solid #34332f; border-radius:6px; color:#fff; padding:3px 5px;">
               <button class="preset-btn" onclick="ffBaixar(${p.id}, '${x.m.mes}', '${x.nome}', ${x.valor})">marcar paga</button></span>`}</td>
        <td>${ffNoSaipos(p, x)}</td>
        <td><a href="javascript:void(0)" style="color:#a5a49a;" title="abre o recibo pronto para imprimir ou salvar em PDF" onclick="ffRecibo(${p.id}, '${x.m.mes}', '${x.nome}')">🧾 recibo</a></td>
      </tr>`;
    }
    h += `</table></div>
    </div>`;
  }
  h += `<div class="caption-label" style="max-width:820px; margin-top:10px;" title="O 5º dia útil conta de segunda a sábado, fora de feriado — tabela feriados: nacional, Paraná e Curitiba.">Saldo = salário + gratificação fixa + salão + ajuste − consumo − VT − dívida − adiantamento.
    Mês em que a pessoa entra ou sai no meio é proporcional em trintavos.</div>`;
  alvo.innerHTML = h;
}
// Valor por extenso em reais (recibo). Cobre ate 999 milhoes.
function ffExtenso(valor) {
  const u = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const d = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const c = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const ate999 = (n) => {
    if (n === 0) return '';
    if (n === 100) return 'cem';
    const p = [];
    if (n >= 100) p.push(c[Math.floor(n / 100)]);
    const r = n % 100;
    if (r >= 20) { p.push(d[Math.floor(r / 10)]); if (r % 10) p.push(u[r % 10]); }
    else if (r > 0) p.push(u[r]);
    return p.join(' e ');
  };
  const inteiro = (n) => {
    if (n === 0) return 'zero';
    const partes = [];
    const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), resto = n % 1000;
    if (mi) partes.push(mi === 1 ? 'um milhão' : ate999(mi) + ' milhões');
    if (mil) partes.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
    if (resto) partes.push(ate999(resto));
    // "e" antes do ultimo bloco quando ele e' menor que cem ou redondo de centena
    if (partes.length > 1 && (resto < 100 || resto % 100 === 0) && resto) { const ult = partes.pop(); return partes.join(', ') + ' e ' + ult; }
    return partes.join(', ');
  };
  const cent = Math.round(Math.abs(valor) * 100);
  const reais = Math.floor(cent / 100), cents = cent % 100;
  let s = reais ? inteiro(reais) + (reais === 1 ? ' real' : ' reais') : '';
  if (cents) s += (s ? ' e ' : '') + inteiro(cents) + (cents === 1 ? ' centavo' : ' centavos');
  return s || 'zero reais';
}

// Recibo da parcela (adiantamento ou saldo) pronto para imprimir / salvar em PDF —
// mesmo mecanismo da lista de separacao: janela nova + print(). O demonstrativo
// e' o calculo do mes que a tela mostra; nada e' recalculado aqui.
function ffRecibo(pessoaId, mes, parcela) {
  const p = FF.pessoas.find(x => x.id === pessoaId);
  const m = FF.meses.find(x => x.pessoa_id === pessoaId && x.mes === mes);
  if (!p || !m) return;
  const n = (v) => Number(v) || 0;
  const dLong = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const mesLong = ffMesTxt(mes);
  const saldo = parcela === 'SALDO';
  const valor = saldo ? n(m.saldo) : n(m.adiantamento);
  const pagoEm = saldo ? m.saldo_pago_em : m.adiantamento_pago_em;
  const venc = saldo ? m.vence_saldo : m.vence_adiantamento;
  const dataRecibo = pagoEm || (venc <= trHoje() ? venc : trHoje());
  const titulo = saldo ? 'RECIBO DE PAGAMENTO' : 'RECIBO DE ADIANTAMENTO SALARIAL';
  const referente = saldo
    ? `ao pagamento do saldo de <b>${mesLong}</b>, conforme demonstrativo abaixo`
    : `ao adiantamento salarial de <b>${mesLong}</b>, a ser descontado no pagamento do saldo do mês`;
  const linha = (rot, v, neg) => v ? `<tr><td>${rot}</td><td class="v">${neg ? '−' : ''}${fmt(Math.abs(v))}</td></tr>` : '';
  const demonstrativo = saldo ? `
    <h2>Demonstrativo de ${mesLong}${n(m.fracao) < 1 ? ` (${m.dias}/30 dias)` : ''}</h2>
    <table>
      ${linha('Salário', n(m.salario))}
      ${linha('Gratificação', n(m.gratificacao_fixa))}
      ${linha('Gratificação salão', n(m.gratificacao_salao))}
      ${n(m.ajuste) > 0 ? linha('Ajuste' + (m.ajuste_motivo ? ' — ' + m.ajuste_motivo : ''), n(m.ajuste)) : ''}
      <tr class="tot"><td>Total de vencimentos</td><td class="v">${fmt(n(m.salario) + n(m.gratificacao_fixa) + n(m.gratificacao_salao) + Math.max(0, n(m.ajuste)))}</td></tr>
      ${n(m.ajuste) < 0 ? linha('Ajuste' + (m.ajuste_motivo ? ' — ' + m.ajuste_motivo : ''), n(m.ajuste), true) : ''}
      ${linha('Desconto consumo', n(m.desconto_consumo), true)}
      ${linha('Vale transporte', n(m.vale_transporte), true)}
      ${linha('Desconto dívida' + (m.desconto_divida_motivo ? ' — ' + m.desconto_divida_motivo : ''), n(m.desconto_divida), true)}
      ${linha('Adiantamento salarial' + (m.adiantamento_pago_em ? ' (pago em ' + ffDdmm(m.adiantamento_pago_em) + ')' : ''), n(m.adiantamento), true)}
      <tr class="tot"><td>Valor líquido</td><td class="v">${fmt(valor)}</td></tr>
    </table>` : '';
  const w = window.open('', '_blank');
  if (!w) { alert('O navegador bloqueou a janela do recibo — libere pop-ups para este site.'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Recibo — ${p.nome} — ${mesLong}</title><style>
    body { font-family:Arial, sans-serif; color:#000; margin:36px 48px; max-width:720px; font-size:14px; line-height:1.5; }
    h1 { font-size:18px; letter-spacing:1px; text-align:center; margin:0 0 4px; }
    .valor { text-align:right; font-size:16px; margin-bottom:18px; }
    h2 { font-size:12px; text-transform:uppercase; border-bottom:1.5px solid #000; padding-bottom:2px; margin:22px 0 6px; }
    table { width:100%; border-collapse:collapse; }
    td { padding:4px 6px; border-bottom:1px solid #ccc; }
    td.v { text-align:right; white-space:nowrap; width:130px; }
    tr.tot td { font-weight:bold; border-bottom:2px solid #000; }
    .ass { margin-top:60px; }
    .ass .linha { border-top:1px solid #000; width:320px; padding-top:4px; }
    @media print { .naoimprime { display:none; } body { margin:0; } }
  </style></head><body>
    <button class="naoimprime" onclick="window.print()" style="float:right; padding:8px 14px;">Imprimir / salvar PDF</button>
    <h1>${titulo}</h1>
    <div class="valor"><b>R$ ${fmt(valor)}</b></div>
    <p>Recebi de <b>${p.empregador || '(empregador não informado — preencha em "editar parâmetros")'}</b>${p.cnpj ? `, CNPJ ${p.cnpj},` : ''}
      a importância de <b>R$ ${fmt(valor)}</b> (${ffExtenso(valor)}), referente ${referente}.</p>
    ${demonstrativo}
    <p style="margin-top:24px;">Curitiba, ${dLong(dataRecibo)}.</p>
    <div class="ass"><div class="linha"><b>${p.nome}</b></div></div>
  </body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => { try { w.print(); } catch (e) {} }, 400);
}

function ffAviso(txt, ok) {
  // 29/10/2026: o recado vai à barra do resultado (fixa no pé, com a hora; não some no redesenho)
  if (ok) return avisoAcao('ok', `✓ ${txt.replace(/\.$/, '')} — às ${avisoHora()}.`);
  return avisoAcao(/^Não deu/.test(txt) ? 'erro' : 'atencao', /^Não deu/.test(txt) ? `✗ Não gravou: ${txt.replace(/^Não deu: /, '')}. Tente de novo.` : `! ${txt}`);
}
function ffEditar(id) { FF.editando = FF.editando === id ? null : id; renderForaFolha(); }
async function ffInformar(pessoa, mes) {
  const key = `${pessoa}_${mes.slice(0, 7)}`;
  const salaoTxt = document.getElementById('ffSalao_' + key).value.trim();
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('rh_ff_informar_mes', {
    p_pessoa: pessoa, p_mes: mes,
    p_salao: salaoTxt === '' ? null : ffNum(salaoTxt),
    p_ajuste: ffNum(document.getElementById('ffAj_' + key).value),
    p_motivo: document.getElementById('ffMot_' + key).value,
  });
  if (!r.ok) { ffAviso('Não deu: ' + await trErroDe(r), false); return; }
  await entrarForaFolha();
  ffAviso('Mês salvo — o saldo já foi recalculado.', true);
}
async function ffBaixar(pessoa, mes, parcela, valor) {
  const dt = document.getElementById(`ffDt_${pessoa}_${mes.slice(0, 7)}_${parcela}`);
  const vl = document.getElementById(`ffVl_${pessoa}_${mes.slice(0, 7)}_${parcela}`);
  if (vl) valor = ffNum(vl.value);
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('rh_ff_baixar', { p_pessoa: pessoa, p_mes: mes, p_parcela: parcela, p_pago_em: (dt && dt.value) || trHoje(), p_valor: valor });
  if (!r.ok) { ffAviso('Não deu: ' + await trErroDe(r), false); return; }
  await entrarForaFolha();
  ffAviso('Marcada como paga — saiu do Fluxo de caixa.', true);
}
async function ffConfirmarSaipos(pessoa, mes, parcela) {
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('rh_ff_confirmar_saipos', { p_pessoa: pessoa, p_mes: mes, p_parcela: parcela });
  if (!r.ok) { ffAviso('Não deu: ' + await trErroDe(r), false); return; }
  await entrarForaFolha();
  ffAviso('Baixa confirmada com o valor do Saipos. Se a diferença tem motivo, lance como ajuste do mês.', true);
}
async function ffDesfazer(pessoa, mes, parcela) {
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('rh_ff_desfazer_baixa', { p_pessoa: pessoa, p_mes: mes, p_parcela: parcela });
  if (!r.ok) { ffAviso('Não deu: ' + await trErroDe(r), false); return; }
  await entrarForaFolha();
  ffAviso('Baixa desfeita — a parcela voltou para o Fluxo de caixa.', true);
}
async function ffSalvarPessoa(id) {
  const v = (s) => document.getElementById(s + id).value.trim();
  const opc = (s) => v(s) === '' ? null : ffNum(v(s));   // vazio = a decidir; 0 = nao entra
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('rh_ff_salvar_pessoa', {
    p_id: id, p_salario: ffNum(v('ffSal')), p_gratificacao: ffNum(v('ffGra')), p_adiantamento: ffNum(v('ffAdi')),
    p_consumo: opc('ffCon'), p_vt: opc('ffVt'), p_inicio: v('ffIni'), p_fim: v('ffFim') || null, p_observacao: v('ffObs'),
    p_empregador: v('ffEmp'), p_cnpj: v('ffCnpj'),
  });
  if (!r.ok) { ffAviso('Não deu: ' + await trErroDe(r), false); return; }
  FF.editando = null;
  await entrarForaFolha();
  ffAviso('Parâmetros salvos — todos os meses foram recalculados.', true);
}

// ------------------------------------------------------------------
// CARGOS E SALÁRIOS (22/09/2026; refeito 19/10/2026) — o controle da folha dentro do painel.
// Dono, 19/10: "eliminar minhas planilhas e trazer todo o controle pra dentro do painel ... plano de cargos e
// salários atualizado, composição do custo por funcionário envolvendo todos os gastos, rateio por setor atualizado
// (que alimenta o custo dos canais), cálculo mensal de VT e VA no último dia útil do mês e a lista de quem pega
// adiantamento no dia 20". O cadastro (rh_pessoa) se edita AQUI por rh_pessoa_salvar; o custo realizado vem do
// contas a pagar (vw_rh_custo_*), o mesmo número da DRE; o setor de cada pessoa mantém o rateio dos canais.
// Quem vê e grava: pode_ver_pessoal (dono, Fabio, Hellen). A aba Correções na Flash também abre sozinha como a
// tela 'flash', para a Arissa (sem salário). Banco: script/sql/rh_pessoas_modulo.sql.
// ------------------------------------------------------------------
let CARGOS = null;
let CARGOS_F = { tela: 'cargos', aba: 'pessoas', unidade: null, setor: null, mes: null, desligados: false, editando: null, formando: null };
// 29/10/2026: a ordem segue o trabalho do mês (dono: uma página com as atividades em abas no alto)
const CG_ABAS = [['pessoas', 'Cargos e salários'], ['vtva', 'VT e VA'], ['folha', 'Conferência da folha'], ['ferias', 'Férias'], ['adt', 'Adiantamento'],
                 ['bonif', 'Bonificação'], ['tabela', 'Tabela de cargos'], ['custo', 'Custo por pessoa'], ['setor', 'Por setor'],
                 ['saipos', 'Acertos no Saipos'], ['flash', 'Correções na Flash']];
// 29/10/2026 (dono): os passos do mês, na ordem do trabalho (período 26 a 25). Calcular ≠ conferir: o passo 2 é o que a casa
// calcula; o passo 4 é a conferência do que a contabilidade devolveu.
const CG_PASSOS = [
  { n: 1, rot: 'Cadastro', leg: 'quem é quem', abas: [['pessoas', 'Cargos e salários'], ['tabela', 'Tabela de cargos']] },
  { n: 2, rot: 'Cálculos', leg: 'a casa calcula', abas: [['vtva', 'VT e VA'], ['adt', 'Adiantamento'], ['dez', 'Gratificações salão'], ['bonif', 'Bonificação trimestral'], ['ferias', 'Férias']] },
  { n: 3, rot: 'Envio à contabilidade', leg: 'arquivo e planilha', abas: [['envio', 'Envio à contabilidade']] },
  { n: 4, rot: 'Conferência da folha', leg: 'o que voltou', abas: [['folha', 'Conferência da folha']] },
];
const CG_ACOMP = [['custo', 'Custo por pessoa'], ['setor', 'Por setor'], ['saipos', 'Acertos no Saipos'], ['flash', 'Correções na Flash']];
// 29/10/2026 13:51 (dono): cada passo é uma tela do menu Pessoas. Cada tela mostra só as suas abas (o código é o mesmo).
const CG_TELAS = {
  // 06/11/2026 (dono: "Cargos e salários e custos da folha ... juntar em uma só"; desenho do RH): o custo de verdade ao lado do cadastro
  cargos: { titulo: 'Cargos, salários e custo', leg: 'A Flash é a base oficial da folha: aqui aparecem as diferenças entre ela, o nosso cadastro e a folha da contabilidade.',
            abas: [['pessoas', 'Pessoas'], ['custo', 'Custo do mês'], ['setor', 'Por setor'], ['tabela', 'Tabela de cargos']] },
  // 02/11/2026 (dono): as Pendências da Flash ganham tela própria, junto com o resto do que está pendente no módulo
  phoje: { titulo: 'O que fazer hoje', abas: [['hoje', 'O que fazer hoje']] },
  // 06/11/2026 (dono 18:18: "vamos levar todo o processo das admissões pra uma tela nova, a inclusão e o acompanhamento")
  padm: { titulo: 'Admissões', leg: 'Nova admissão e o andamento de cada uma: leitura dos documentos, Flash e contabilidade.', abas: [['adm', 'Admissões']] },
  // 29/10/2026 14:24 (dono): o que era "Acompanhar" virou tela própria (custo) ou foi para o Financeiro (acertos)
  pcusto: { titulo: 'Custo da folha', leg: 'Quanto a folha custou de verdade (contas a pagar), por pessoa e por setor. Só consulta.', abas: [['custo', 'Custo por pessoa'], ['setor', 'Por setor']] },
  pacertos: { titulo: 'Acertos da folha no Saipos', leg: 'As provisões de adiantamento, VT e VA que o robô acerta no Saipos.', abas: [['saipos', 'Acertos no Saipos']] },
  pcalc: { titulo: 'Cálculos da folha', leg: 'O que a casa calcula para a folha, na ordem de vencimento · pela competência: o mês trabalhado.',
           abas: [['adt', 'Adiantamento · dia 20'], ['dez', 'Gratificações · dia 25'], ['vtva', 'VT e VA · fim do mês'], ['bonif', 'Bonificação'], ['ffcalc', 'Por fora']] },
  pferias: { titulo: 'Férias', leg: 'As que vão vencer e as já lançadas. O simulador de valores e a projeção no contas a pagar entram aqui.', abas: [['ferias', 'Férias']] },
  presc: { titulo: 'Rescisões', leg: 'Simulador e conferência das rescisões enviadas pela contabilidade, com projeção no contas a pagar.', abas: [['resc', 'Rescisões']] },
  penvio: { titulo: 'Envio à contabilidade', leg: 'Os nossos cálculos + as horas da Flash: conferir e montar o que vai para a contabilidade.', abas: [['envio', 'Envio à contabilidade']] },
  pconf: { titulo: 'Conferência da folha', leg: 'Tudo o que enviamos, conferido contra a folha que a contabilidade devolveu.', abas: [['folha', 'Conferência da folha']] },
};
function cgAlvo() { return document.getElementById('view-' + (CARGOS_F.tela || 'cargos')) || document.getElementById('view-cargos'); }
let CG_ABA_PEDIDA = new URLSearchParams(location.search).get('aba');   // link direto na aba (sistema.html#cargos/fcaixa): vale uma vez
function cgEntrarTela(t) {
  if (t === 'pcusto') { if (!CG_ABA_PEDIDA) CG_ABA_PEDIDA = 'custo'; t = 'cargos'; }   // 06/11/2026: Custo da folha entrou em Cargos, salários e custo
  if (t === 'cargos' && CG_ABA_PEDIDA === 'fcaixa') { CG_ABA_PEDIDA = null; mostrarModulo('phoje'); return; }   // link antigo, já enviado à Hellen
  CARGOS_F.tela = t;
  // pedido de outra tela (Contas a pagar → Pagamento por fora): vale uma vez
  try { const a = sessionStorage.getItem('pesAbaPedida'); if (a) { CG_ABA_PEDIDA = a; sessionStorage.removeItem('pesAbaPedida'); } } catch (e) {}
  // 12/11/2026 (usabilidade, padm): "+ nova admissão" de Cargos já chega com o formulário aberto
  try { if (t === 'padm' && sessionStorage.getItem('pesNovaAdm')) { sessionStorage.removeItem('pesNovaAdm'); CARGOS_F.formando = 0; CG_ADM = null; } } catch (e) {}
  const ok = CG_TELAS[t].abas.map(([k]) => k).concat(CG_TELAS[t].acomp ? CG_ACOMP.map(([k]) => k) : []);
  // 05/11/2026 (dono 19:52): o histórico do por fora voltou como "Cálculos por fora" (última aba dos Cálculos); o link antigo cai nela
  if (CG_ABA_PEDIDA === 'fora') CG_ABA_PEDIDA = 'ffcalc';
  if (CG_ABA_PEDIDA && ok.includes(CG_ABA_PEDIDA)) CARGOS_F.aba = CG_ABA_PEDIDA;
  CG_ABA_PEDIDA = null;
  if (!ok.includes(CARGOS_F.aba)) CARGOS_F.aba = CG_TELAS[t].abas[0][0];
  return entrarCargos();
}
const entrarPesHoje = () => cgEntrarTela('phoje'), entrarPesCargos = () => cgEntrarTela('cargos'), entrarPesCalc = () => cgEntrarTela('pcalc'), entrarPesFerias = () => cgEntrarTela('pferias'),
      entrarPesResc = () => cgEntrarTela('presc'), entrarPesEnvio = () => cgEntrarTela('penvio'), entrarPesConf = () => cgEntrarTela('pconf'),
      entrarPesCusto = () => cgEntrarTela('pcusto'), entrarPesAcertos = () => cgEntrarTela('pacertos'), entrarPesAdm = () => cgEntrarTela('padm');

const CG_SETORES = ['ADMIN', 'COZINHA', 'DELIVERY', 'PRODUÇÃO', 'SALÃO'];
const CG_DEPTOS = ['ATENDIMENTO', 'COZINHA', 'PRODUÇÃO', 'OPERACIONAL', 'LIMPEZA', 'ADMINISTRATIVO'];
const CG_EMPRESAS = { 'AGUA VERDE': ['FF AGUA VERDE', 'CIDADAO AV'], 'AHU': ['CIDADAO AHU'], 'SÃO BRAZ': ['FF SAO BRAZ'] };

const cgN = (v) => Number(v) || 0;
const cgR = (v) => cgN(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const cgR0 = (v) => cgN(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const cgEsc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const cgNome = (s) => String(s || '').toLowerCase().replace(/(^|\s)\(?\S/g, (c) => c.toUpperCase());
const cgData = (d) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR') : '–';
const cgMesRot = (d) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : '';
function cgMesIso(delta) { const h = new Date(); const d = new Date(h.getFullYear(), h.getMonth() + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; }

// 28/10/2026 (seletor de loja único): a loja vem do topo da casca (nucleo/loja.js); Rede = todas. Sem o loja.js (painel
// antigo) os chips de loja da própria tela continuam.
let PES_OUVE_LOJA = false;
function pesComSeletor() { return typeof lojaAtual === 'function' && typeof LOJA_INFO !== 'undefined' && !!LOJA_INFO; }
function pesLojaVista() { if (!pesComSeletor()) return null; const l = lojaAtual(); return l && l !== 'REDE' ? l : null; }
// 04/12/2026: se o banco não responde, a loja não pode prender a tela em branco — espera no máximo 10 s
function pesComPrazo(promessa, ms, seVencer) {
  return Promise.race([promessa, new Promise((ok) => setTimeout(() => ok(seVencer), ms))]);
}
async function pesLojaPreparar() {
  if (typeof lojaCarregar !== 'function') return;
  await pesComPrazo(lojaCarregar().catch(() => null), 10000, null);
  if (PES_OUVE_LOJA) return;
  PES_OUVE_LOJA = true;
  aoMudarLoja(() => { if (typeof window.reentrarTela === 'function') window.reentrarTela(); else if (CARGOS) renderModuloCargos(); });
}
async function entrarCargos() {
  await pesLojaPreparar();
  const alvo = cgAlvo();
  if (!alvo) return;
  if (CARGOS) { renderModuloCargos(); return; }
  alvo.innerHTML = '<div class="contexto">Carregando a folha...</div>';
  try {
    const desde = cgMesIso(-5);
    // 04/12/2026: cada tela lê só o que usa. As leituras lentas (acertos no Saipos ~40 s, bonificação ~3 s, cargos x
    // salários ~3 s, férias fora do cadastro ~2,5 s) só entram na tela que as mostra; nas outras ficam vazias.
    const tl = CARGOS_F.tela || 'cargos', usa = (...t) => t.includes(tl);
    const [pessoas, tabela, custo, setor, conf, vtva, adt, flash, saipos, bonif, cs, faltasFF, foraCadastro, adm, comb] = await Promise.all([
      consultarTudo('vw_rh_pessoas?select=*&order=unidade,nome'),
      consultarTudo('vw_rh_cargos_tabela?select=*&order=unidade,familia,nivel,horas'),
      // 04/12/2026: as leituras complementares têm prazo de 20 s — uma view lenta (ex.: acertos no Saipos, que vem do
      // Financeiro) não pode mais deixar a folha inteira presa em "Carregando a folha..."
      // 06/11/2026 (RH): o custo (a consulta mais pesada) não carrega mais com toda tela de Pessoas — só quando a aba usa (cgCustoCarregar)
      undefined, undefined, undefined,
      consultarTudo(`vw_rh_vt_va_mes?select=*&mes=gte.${cgMesIso(-1)}&order=unidade,nome`),
      consultarTudo(`vw_rh_adiantamento_mes?select=*&mes=gte.${cgMesIso(-1)}&order=unidade,nome`),
      consultarTudo('vw_rh_flash_pendencias?select=*&order=unidade,nome,ordem'),
      usa('pacertos') ? pesComPrazo(consultarTudo('vw_rh_saipos_acertos?select=*&order=vencimento,tipo,unidade_pagadora,quem').catch(() => null), 20000, null) : [],
      usa('pcalc') ? pesComPrazo(consultarTudo('vw_rh_bonificacao_ciclo?select=*&order=unidade,nome').catch(() => []), 20000, []) : [],
      usa('cargos', 'phoje') ? pesComPrazo(consultarTudo('vw_rh_cargos_salarios?select=*').catch(() => []), 20000, []) : [],
      [],   // vw_rh_faltas_flash_folha: nenhuma tela mostra hoje (cgFaltasFFHtml não é chamada)
      usa('cargos') ? pesComPrazo(consultarTudo('vw_rh_ferias?select=nome&situacao=like.fora%20do%20cadastro*&order=nome').catch(() => []), 20000, []) : [],
      consultarTudo('rh_admissao?select=*&order=criado_em.desc').catch(() => []),
      // 05/11/2026 (dono, chat RH): o combinado além da folha se muda na ficha da pessoa, não na conferência
      consultarTudo('rh_folha_combinado?select=*&order=pessoa_id').catch(() => []),
    ]);
    CARGOS = { pessoas, tabela, custo, setor, conf, vtva, adt, flash, saipos, bonif, adm: adm || [], comb: new Map((comb || []).map((c) => [c.pessoa_id, c])),
               cs: new Map((cs || []).map((x) => [x.pessoa_id, x])), mov: {}, faltasFF: faltasFF || [], foraCadastro: [...new Set((foraCadastro || []).map((x) => x.nome))] };
  } catch (e) {
    alvo.innerHTML = `<div class="contexto">Não consegui carregar a folha: ${cgEsc(e.message)}</div>`;
    return;
  }
  if (!CARGOS.pessoas.length) {
    alvo.innerHTML = '<div class="contexto">Nada para mostrar — este login não vê dados de pessoal.</div>';
    return;
  }
  // 01/11/2026: um erro ao desenhar deixava "Carregando a folha..." para sempre (Envio à contabilidade, desde 29/10)
  try { renderModuloCargos(); }
  catch (e) { alvo.innerHTML = `<div class="contexto">✗ Não consegui montar esta tela: ${cgEsc(e.message)}</div>`; }
}
async function cgRecarregar(aviso) { CARGOS = null; await entrarCargos(); if (aviso) cgAviso(aviso, true); }
function cgAviso(txt, ok) {
  // 29/10/2026: o recado vai à barra do resultado (fixa no pé, com a hora; não some no redesenho)
  if (ok) return avisoAcao('ok', `✓ ${txt.replace(/\.$/, '')} — às ${avisoHora()}.`);
  return avisoAcao(/^Não deu/.test(txt) ? 'erro' : 'atencao', /^Não deu/.test(txt) ? `✗ Não gravou: ${txt.replace(/^Não deu: /, '')}. Tente de novo.` : `! ${txt}`);
}
function cargosAba(a) { CARGOS_F.aba = a; CARGOS_F.editando = null; CARGOS_F.formando = null; renderModuloCargos(); }
function cargosFiltrar(campo, valor) { CARGOS_F[campo] = (CARGOS_F[campo] === valor) ? null : valor; renderModuloCargos(); }
function cargosLimpar() { CARGOS_F.unidade = null; CARGOS_F.setor = null; renderModuloCargos(); }
function cargosMes(m) { CARGOS_F.mes = m; renderModuloCargos(); }

function cgChip(rot, ativo, onclick) {
  return `<button type="button" class="preset-btn ${ativo ? 'active' : ''}" onclick="${onclick}" style="padding:3px 10px;">${cgEsc(rot)}${ativo ? ' ✕' : ''}</button>`;
}
// 06/11/2026 (dono): o período dos Cálculos se escolhe numa lista suspensa, do mais antigo ao mais novo. ops = [[valor, rótulo]];
// ao escolher roda `fn(valor)` (nome de função global ou trecho que recebe v)
function cgSelPeriodo(rot, ops, atual, fn) {
  return `<label style="display:inline-flex;align-items:center;gap:8px;margin:4px 0 8px;font-size:13px;color:var(--tx-3);">${rot}
    <select onchange="(${fn})(this.value)" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;font-size:13px;">
    ${ops.map(([v, r]) => `<option value="${cgEsc(v)}" ${v === atual ? 'selected' : ''}>${cgEsc(r)}</option>`).join('')}</select></label>`;
}
function cgFiltroUnidade(lista) {
  const F = CARGOS_F;
  if (pesComSeletor()) return F.setor ? `<div style="margin:8px 0 12px;"><a href="javascript:void(0)" onclick="cargosLimpar()" style="font-size:12px;color:var(--tx-4);">limpar o setor</a></div>` : '';
  const us = [...new Set(lista.map(x => x.unidade))];
  return `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px;align-items:center;">
    ${us.map(u => cgChip(u, F.unidade === u, `cargosFiltrar('unidade','${cgEsc(u)}')`)).join('')}
    ${F.unidade || F.setor ? `<a href="javascript:void(0)" onclick="cargosLimpar()" style="font-size:12px;color:var(--tx-4);margin-left:6px;">limpar</a>` : ''}</div>`;
}
function cgSeletorMes(meses, atual) {
  return `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;">${meses.map(m =>
    `<button type="button" class="preset-btn ${m === atual ? 'active' : ''}" onclick="cargosMes('${m}')">${cgMesRot(m)}</button>`).join('')}</div>`;
}

function renderModuloCargos() {
  const alvo = cgAlvo();
  if (!alvo || CARGOS === null) return;
  const F = CARGOS_F;
  if (pesComSeletor()) F.unidade = pesLojaVista();
  const flashN = cgFlashDaLoja(CARGOS.flash).length;
  // 29/10/2026 (dono): as atividades do RH em abas no alto, no formato da tela de Conferências
  // 29/10/2026 (dono): o módulo é Pessoas; a tela da folha segue os passos do mês, numerados, e o que não é passo fica em Acompanhar
  const T = CG_TELAS[F.tela || 'cargos'] || CG_TELAS.cargos;
  const btAba = (k, r, ativo) => `<button type="button" class="aba ${ativo ? 'on' : ''}" onclick="cargosAba('${k}')">${r}</button>`;   // 09/12: pílula (padrão das abas)
  let h = `<h2>${T.titulo}</h2>
    ${''/* 29/10/2026 (dono): sem legenda — a tela se explica pelo título, colunas e alertas */}
    ${T.abas.length > 1 ? `<div class="abas" style="margin:0 0 10px;">${T.abas.map(([k, r]) => btAba(k, r, F.aba === k, true)).join('')}</div>` : ''}
    ${T.acomp ? `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:flex-end;margin:0 0 12px;font-size:12px;color:var(--tx-4);">Acompanhar:
      ${CG_ACOMP.map(([k, r]) => `<a href="javascript:void(0)" onclick="cargosAba('${k}')" style="color:${F.aba === k ? 'var(--tx-1)' : 'var(--tx-3)'};font-weight:${F.aba === k ? 700 : 400};margin-left:8px;">${r}${k === 'flash' && flashN ? ` (${flashN})` : ''}</a>`).join('')}</div>` : ''}
    <div id="cgMsg" style="font-size:12px;min-height:16px;margin-bottom:4px;"></div>`;
  // 18/11/2026 18:33 (dono: "coloca uma lista de impressão nos calculos da folha, igual fizemos na conferencia")
  if ((F.tela || '') === 'pcalc') h += `<div style="display:flex;justify-content:flex-end;margin:-4px 0 8px;">${cgBotaoPasso('🖨 Imprimir / PDF desta lista', 'cgImprimirTela()', true)}</div>`;
  if (F.aba === 'pessoas') h += cgAbaPessoas();
  else if (F.aba === 'tabela') h += cgAbaTabela();
  else if (F.aba === 'custo') h += cgAbaCusto();
  else if (F.aba === 'setor') h += cgAbaSetor();
  else if (F.aba === 'vtva') h += cgAbaVtVa();
  else if (F.aba === 'folha') h += cgAbaFolha();
  else if (F.aba === 'ferias') h += cgAbaFerias();
  else if (F.aba === 'hoje') h += cgAbaHoje();
  else if (F.aba === 'adm') h += cgAbaAdm();
  // 02/11/2026 (dono): o Pagamento fora da folha é uma aba dos Cálculos; o desenho segue em renderForaFolha
  else if (F.aba === 'fora') { h += '<div id="cgFora"><div class="contexto">Carregando o pagamento por fora…</div></div>'; Promise.resolve().then(entrarForaFolha); }
  else if (F.aba === 'adt') h += cgAbaAdt();
  else if (F.aba === 'bonif') h += cgAbaBonif();
  else if (F.aba === 'ffcalc') h += cgAbaFfCalc();
  else if (F.aba === 'saipos') h += cgAbaSaipos();
  else if (F.aba === 'flash') h += cgListaFlash(CARGOS.flash);
  // 29/10/2026 18:19 (dono): o nome é "Gratificações salão" em todo lugar
  else if (F.aba === 'dez') h += cgAbaDez();
  else if (F.aba === 'resc') h += cgAbaResc();
  else if (F.aba === 'envio') h += cgAbaEnvio();
  alvo.innerHTML = h;
  cgGuia();
}
// GUIA DE PRIMEIRO ACESSO (09/11/2026, dono: "pode sim, eu gostei do formato"; mecanismo no nucleo.js). Só nas telas Pessoas
// (aba Pessoas) e Admissões; abre uma vez por login, e só no 1º desenho da tela nesta visita (o redesenho não volta ao passo 1).
const CG_GUIA_JA = {};
const CG_GUIAS = {
  cargos: ['pessoas', [
    { sel: '.card[onclick*="soConferir=true"]', texto: '<b>Com alerta</b>: toque para ver só quem tem diferença entre a Flash, o nosso cadastro e a tabela de cargos.' },
    { sel: '#tabelaCgPessoas td.cg-nome', texto: '<b>Clique no nome</b>: abre a pessoa — admissão, VT, VA, custo mês a mês — e o botão <b>Editar</b>.' },
    { sel: 'a[data-guia="nova-adm"]', texto: 'Vai admitir alguém? <b>+ nova admissão</b> leva à tela de Admissões.' },
    { sel: 'button[onclick="cargosAba(\'custo\')"]', texto: 'Nas abas do alto: <b>Custo do mês</b>, <b>Por setor</b> e <b>Tabela de cargos</b>.' },
    { sel: 'a[onclick^="CARGOS_F.desligados"]', texto: '<b>ver desligados</b> mostra quem já saiu da folha.' },
  ]],
  padm: ['adm', [
    { sel: 'button[onclick="cgFormAbrir(0)"]', texto: '<b>+ Nova admissão</b>: preencha e anexe os documentos. Ao salvar, o robô envia à Flash e à contabilidade.' },
    { sel: '#cgAdmAndamento', texto: '<b>Admissões em andamento</b>: fica aqui até a leitura dos documentos, a Flash e a contabilidade ficarem com ✓.' },
    { sel: 'button[onclick^="cgAdmEditar"]', texto: '<b>Editar</b>: enquanto falta alguma etapa ou documento, a admissão ainda se corrige aqui.' },
    { sel: 'button[onclick^="cgAdmTentar"]', texto: 'Deu erro no envio? <b>Tentar de novo</b> manda outra vez. Na contabilidade já enviada, <b>Reenviar</b> faz o mesmo.' },
    { sel: '#tabelaCgAdm', texto: '<b>Últimas admissões</b>: as já concluídas, com loja, cargo e o que falta anexar.' },
  ]],
};
function cgGuia() {
  if (typeof guiaRegistrar !== 'function') return;
  const t = CARGOS_F.tela || 'cargos', g = CG_GUIAS[t];
  if (!g || CARGOS_F.aba !== g[0]) {   // outra tela/aba de Pessoas: o "?" não mostra o guia que não é dela
    const b = document.getElementById('guiaRever');
    if (b && CG_GUIAS[b.dataset.tela]) b.style.display = 'none';
    return;
  }
  guiaRegistrar(t, g[1]);
  if (!CG_GUIA_JA[t]) { CG_GUIA_JA[t] = 1; guiaTalvez(t); }
}

// ---------- PESSOAS (o cadastro) ----------
function cgAlertaCurto(s) { const x = String(s || '').split(/[:(;]/)[0].trim(); return x.length > 38 ? x.slice(0, 36) + '…' : x; }
// o que o cadastro acusa sozinho; a observação do RH é anotação, não pendência (fica só nos alertas de Cargos)
function cgAlertasCadastro(p) {
  const L = cgLista((CARGOS.cs.get(p.id) || {}).conferencia).map((x) => ({ t: cgAlertaCurto(x), todo: x }));
  if (p.situacao_tabela === 'DIFERENTE DA TABELA') L.push({ t: `tabela diz ${cgR(p.salario_tabela)}`, todo: 'salário diferente da tabela de cargos' });
  if (p.situacao_tabela === 'CARGO SEM CÉLULA') L.push({ t: 'cargo fora da tabela', todo: 'o cargo não existe na tabela de cargos' });
  if (p.ativo && !p.setor_rateio) L.push({ t: 'sem setor', todo: 'sem setor: não entra no custo dos canais' });
  return L;
}
function cgAbaPessoas() {
  // 29/10/2026 (dono): consulta e alertas, como num ERP — sem textos longos, sem edição (a base é a Flash)
  const F = CARGOS_F;
  const cs = (p) => CARGOS.cs.get(p.id) || null;
  const curto = cgAlertaCurto;
  // 05/11/2026 (RH): a observação do RH é anotação, não alerta — "MUDOU PARA NIVEL 3 EM AGOSTO" contava como pendência.
  // Fica na mesma coluna, em cinza, e não entra no "Com alerta".
  const alertas = (p) => cgAlertasCadastro(p);
  if (CARGOS.custo === undefined && !CARGOS.custoErro) cgCustoCarregar();   // a coluna "Custo no mês" chega depois, sem segurar a tela
  const nota = (p) => p.obs_rh ? `<span title="${cgEsc(p.obs_rh)}" style="display:inline-block;font-size:11.5px;color:var(--tx-3);margin:1px 0;">${cgEsc(curto(p.obs_rh))}</span>` : '';
  const base = CARGOS.pessoas.filter((p) => (F.desligados ? !p.ativo : p.ativo) && (!F.unidade || p.unidade === F.unidade));
  const nAl = base.filter((p) => alertas(p).length).length;
  const vis = F.soConferir ? base.filter((p) => alertas(p).length) : base;
  const comLoja = !F.unidade;
  const card = (rot, val, ativo, onclick, alerta) => `<div class="card ${alerta ? 'highlight' : 'neutral'}" style="cursor:pointer;${ativo ? ' outline:2px solid var(--marca-amarelo);' : ''}" onclick="${onclick}">
      <div class="card-lbl">${rot}</div><div class="card-val">${val}</div></div>`;
  let h = `${CARGOS.foraCadastro.length && !F.desligados ? `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b style="color:var(--farol-perto);">Na programação de férias da contabilidade e fora do cadastro:</b> ${CARGOS.foraCadastro.map((n) => cgEsc(cgNome(n))).join(', ')}</div>` : ''}
    <div class="cards" style="max-width:520px;">
      ${card(F.desligados ? 'Desligados' : 'Pessoas', base.length, !F.soConferir, 'CARGOS_F.soConferir=false;renderModuloCargos()', false)}
      ${card('Com alerta', nAl, F.soConferir, 'CARGOS_F.soConferir=true;renderModuloCargos()', nAl > 0)}
    </div>
    <div style="display:flex;justify-content:flex-end;align-items:center;gap:14px;margin:-6px 0 8px;"><a href="javascript:void(0)" data-guia="nova-adm" style="font-size:12px;color:var(--tx-3);" onclick="try{sessionStorage.setItem('pesNovaAdm','1')}catch(e){};mostrarModulo('padm')">+ nova admissão</a><a href="javascript:void(0)" style="font-size:12px;color:var(--tx-4);" onclick="CARGOS_F.desligados=!CARGOS_F.desligados;CARGOS_F.soConferir=false;renderModuloCargos()">${F.desligados ? 'ver quem está na folha' : 'ver desligados'}</a></div>
`;
  h += `<div id="tabelaCgPessoas" class="cel-cartao"><table>
    <thead><tr><th>Nome</th>${comLoja ? '<th>Loja</th>' : ''}<th>Cargo</th><th>Setor</th><th>Turno</th><th>Jornada</th><th>Salário</th><th title="o que a pessoa custou de verdade em ${cgMesCustoFechado() ? cgMesRot(cgMesCustoFechado()) : 'o último mês fechado'} (contas a pagar, com encargos e rateios)">Custo no mês</th><th>Alerta / nota</th></tr></thead>
    <tbody>${vis.map((p) => { const A = alertas(p), ab = F.editando === p.id;
      return `<tr style="cursor:pointer;" onclick="cgEditar(${p.id})" title="${ab ? 'clique para fechar' : 'clique para ver os detalhes'}">
        <td class="cg-nome"><span style="color:var(--tx-3);">${ab ? '▾' : '▸'}</span> ${cgEsc(cgNome(p.nome))}${p.contrato !== 'CLT' ? ` <span style="font-size:10px;color:var(--farol-perto);">${cgEsc(String(p.contrato).toLowerCase())}</span>` : ''}</td>
        ${comLoja ? `<td>${cgEsc(p.unidade)}</td>` : ''}
        <td style="white-space:normal;">${cgEsc(cgNome(p.cargo_completo || p.cargo))}</td>
        <td>${p.setor_rateio ? cgEsc(p.setor_rateio) : '–'}</td><td>${cgEsc(p.turno || '–')}</td>
        <td>${p.horas ? p.horas + 'h' : '–'}</td>
        <td class="cg-sal">${cgR(p.salario)}</td>
        <td>${(() => { const c = cgCustoDaPessoa(p.id).find((x) => String(x.mes).slice(0, 10) === cgMesCustoFechado()); return c ? cgR(c.total) : '<span style="color:var(--tx-5);">–</span>'; })()}</td>
        <td class="cg-al" style="white-space:normal;min-width:160px;">${A.map((a) => `<span title="${cgEsc(a.todo)}" style="display:inline-block;font-size:11.5px;font-weight:700;color:var(--farol-perto);border:1px solid var(--farol-perto);border-radius:999px;padding:1px 8px;margin:1px 3px 1px 0;">${cgEsc(a.t)}</span>`).join('')}${nota(p)}</td></tr>
        ${ab ? `<tr><td colspan="${comLoja ? 9 : 8}">${cgDetalhePessoa(p)}</td></tr>` : ''}`; }).join('')}</tbody>
    <tfoot><tr class="liq"><td>Total · ${vis.length} ${vis.length === 1 ? 'pessoa' : 'pessoas'}</td>${comLoja ? '<td></td>' : ''}<td></td><td></td><td></td><td></td><td>${cgR(vis.reduce((a, p) => a + (Number(p.salario) || 0), 0))}</td><td>${(() => { const m = cgMesCustoFechado(); let t = 0, achou = false; vis.forEach((p) => { const c = cgCustoDaPessoa(p.id).find((x) => String(x.mes).slice(0, 10) === m); if (c) { t += Number(c.total) || 0; achou = true; } }); return achou ? cgR(t) : '–'; })()}</td><td></td></tr></tfoot></table></div>`;
  if (F.soConferir && cgFlashDaLoja(CARGOS.flash).length) h += `<div class="section-label" style="text-align:left;">Corrigir na Flash</div>` + cgListaFlash(CARGOS.flash);
  return h;
}
// a pessoa aberta (dono, 31/10/2026): as movimentações, das folhas fechadas e do cadastro, e o que a casa paga além do salário
// 13º JÁ ADIANTADO (dono 12/11/2026 11:19: "O desconto dos 2.200 do Edgar é no décimo terceiro; registrar isso nas telas que envolvem
// os pagamentos e cálculos das folhas"; proposta 2026-11-12-rh-13-adiantado.md). Fonte vw_rh_13_adiantado, lida uma vez; chip âmbar
// na linha da pessoa no ano da competência. Nenhuma tela manda pagar o 13º cheio de quem está aqui.
let CG_13 = undefined;
function cg13Chip(pid, nome, comp) {
  if (CG_13 === undefined) { CG_13 = null; consultarTudo('vw_rh_13_adiantado?select=*').then((r) => { CG_13 = r || []; if (CG_13.length) renderModuloCargos(); }).catch(() => { CG_13 = []; }); return ''; }
  if (!Array.isArray(CG_13) || !CG_13.length) return '';
  const ano = Number(String(comp || cgHojeIso()).slice(0, 4)), nm = String(nome || '').trim().toUpperCase();
  const x = CG_13.find((y) => Number(y.ano) === ano && (pid ? y.pessoa_id === pid : String(y.nome || '').trim().toUpperCase() === nm));
  return x ? ` <span style="display:inline-block;font-size:11px;font-weight:700;color:var(--farol-perto);border:1px solid var(--farol-perto);border-radius:10px;padding:0 6px;white-space:normal;" title="${cgEsc(x.como_abate || '')}">13º: já adiantou ${cgEsc(x.detalhe || cgR(x.adiantado))} — ${cgEsc(x.como_abate || '')}</span>` : '';
}
function cgDetalhePessoa(p) {
  if (CARGOS_F.formando === p.id) return cgFormPessoa(p);
  const adm = cgAdmDaPessoa(p.id);
  return `${adm ? `<div style="font-size:12.5px;margin:2px 0 8px;">${cgAdmEtapas(adm)}</div>` : ''}<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font-size:12.5px;margin:2px 0 8px;">
      <span><b>Admissão</b> ${p.admissao ? cgData(p.admissao) : '–'}</span>
      <span><b>VT</b> ${p.vt_por_dia ? `${p.vt_por_dia} por dia` : 'não pega'}</span><span><b>VA</b> ${p.recebe_va ? 'sim' : 'não'}</span>
      <span><b>Adiantamento</b> ${p.pega_adiantamento && p.contrato === 'CLT' ? 'sim' : 'não'}</span>${p.desligamento ? `<span><b>Saiu</b> ${cgData(p.desligamento)}</span>` : ''}
      <button type="button" class="preset-btn" onclick="cgFormAbrir(${p.id})">Editar</button></div>
    ${cg13Chip(p.id, p.nome) ? `<div style="margin:0 0 8px;">${cg13Chip(p.id, p.nome)}</div>` : ''}
    ${cgCombinadoFicha(p)}
    ${cgCustoPessoaHtml(p)}
    ${cgMovHtml(p)}`;
}
function cgCustoPessoaHtml(p) {
  const L = cgCustoDaPessoa(p.id).slice(-6);
  if (!L.length) return '';
  const col = [['salario', 'Salário e adiant.'], ['vt', 'VT'], ['va', 'VA'], ['rescisao_ferias_13', 'Rescisão, férias, 13º'], ['bonificacao', 'Bonificação'], ['encargos_rateados', 'Encargos'], ['outros', 'Outros'], ['total', 'Total']];
  const v = (c, k) => k === 'outros' ? cgN(c.outros_rateados) + cgN(c.outros_diretos) : cgN(c[k]);
  return `<div style="font-size:12.5px;margin:4px 0 8px;"><b>Custo mês a mês</b>
    <div style="overflow-x:auto;"><table style="font-size:12.5px;"><thead><tr><th>Mês</th>${col.map(([, r]) => `<th>${r}</th>`).join('')}</tr></thead><tbody>
    ${L.map((c) => { const m = String(c.mes).slice(0, 10), prev = (CARGOS.conf || []).some((x) => String(x.mes).slice(0, 10) === m && x.tem_previsto);
      return `<tr><td>${cgMesRot(m)}${prev ? ' <span style="font-size:11px;color:var(--tx-4);">previsto</span>' : ''}</td>${col.map(([k]) => `<td${k === 'total' ? ' style="font-weight:700;"' : ''}>${cgR(v(c, k))}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></div>`;
}
// Custo do mês → a pessoa na aba Pessoas
function cgAbrirPessoa(id) {
  const p = CARGOS.pessoas.find((x) => x.id === id);
  CARGOS_F.aba = 'pessoas'; CARGOS_F.desligados = p ? !p.ativo : false; CARGOS_F.soConferir = false; CARGOS_F.editando = null;
  cgEditar(id);
  setTimeout(() => { const el = cgAlvo() && cgAlvo().querySelector('.cg-seta'); const r = [...(cgAlvo() || document).querySelectorAll('#tabelaCgPessoas tr')].find((t) => t.cells[0] && t.cells[0].classList.contains('cg-nome') && /^\s*▾/.test(t.cells[0].textContent)); if (r) r.scrollIntoView({ block: 'center' }); }, 50);
}
// "Combinado além da folha" (dono 05/11/2026, chat RH): valor total combinado (paga a diferença do líquido) ou acréscimo
// fixo. Quem muda é esta ficha; a Conferência da folha só mostra (rh_folha_combinado / rh_folha_combinado_salvar).
function cgCombinadoFicha(p) {
  const c = (CARGOS.comb || new Map()).get(p.id), ab = CARGOS_F.combEd === p.id;
  const txt = c ? `${c.tipo === 'TOTAL' ? 'valor total combinado' : 'acréscimo fixo'} ${cgR(c.valor)} — ${cgEsc(c.motivo || '')}` : 'nenhum';
  let h = `<div style="font-size:12.5px;margin:2px 0 8px;"><b>Combinado além da folha</b> ${txt}
    <a href="javascript:void(0)" onclick="CARGOS_F.combEd=CARGOS_F.combEd===${p.id}?null:${p.id};renderModuloCargos()" style="color:var(--tx-4);margin-left:6px;">${ab ? 'fechar' : (c ? 'mudar' : 'combinar')}</a></div>`;
  if (!ab) return h;
  const t = c ? c.tipo : '';
  return h + `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:8px;max-width:820px;margin-bottom:8px;">
    <select id="cgCombTipo" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
      <option value="TOTAL"${t === 'TOTAL' ? ' selected' : ''}>valor total combinado (paga a diferença do líquido)</option>
      <option value="ACRESCIMO"${t === 'ACRESCIMO' ? ' selected' : ''}>acréscimo fixo</option></select>
    <input id="cgCombValor" type="number" step="0.01" min="0" value="${c ? cgN(c.valor) : ''}" placeholder="valor" style="width:120px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
    <input id="cgCombMotivo" type="text" value="${cgEsc(c ? c.motivo || '' : '')}" placeholder="motivo (obrigatório)" style="flex:1 1 200px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
    ${cgBotaoPasso('Gravar', `cgFolhaCombSalvar(${p.id},false)`)}
    ${c ? cgBotaoPasso('Tirar o combinado', `cgFolhaCombSalvar(${p.id},true)`, true) : ''}</div>`;
}
function cgEmMontagem(titulo, texto) {
  return `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b>${cgEsc(titulo)} — em montagem.</b><div style="margin-top:6px;">${cgEsc(texto)}</div>
    <div style="margin-top:6px;color:var(--tx-4);font-size:12px;">Os números estão sendo conferidos pelo RH; esta parte entra aqui quando estiverem prontos.</div></div>`;
}
function cgEditar(id) {
  CARGOS_F.editando = CARGOS_F.editando === id ? null : id; CARGOS_F.formando = null; renderModuloCargos();
  if (CARGOS_F.editando && CARGOS.mov[id] === undefined) cgMovCarregar(id);
}
function cgFormAbrir(id) { CARGOS_F.formando = id; renderModuloCargos(); if (id) cgSugerirSalario(id); }
function cgFormFechar() { CARGOS_F.formando = null; CG_ADM = null; renderModuloCargos(); }
// As folhas de antes da leitura completa estão em rh_folha_historico; as demais, em rh_folha_mensal. Mesmas colunas.
async function cgMovCarregar(id) {
  CARGOS.mov[id] = null;
  const col = 'select=competencia,empresa,matricula,situacao,admissao,cargo,salario,horas&pessoa_id=eq.' + id;
  try {
    const [hist, mens, cad] = await Promise.all([consultarTudo('rh_folha_historico?' + col + '&order=competencia'), consultarTudo('rh_folha_mensal?' + col + '&order=competencia'),
      consultarTudo(`rh_pessoa_hist?select=quando,quem,antes,depois&pessoa_id=eq.${id}&order=quando`)]);
    CARGOS.mov[id] = { linhas: cgMovimentos([...hist, ...mens], cad) };
  } catch (e) { CARGOS.mov[id] = { erro: e.message }; }
  if (CARGOS_F.editando === id) renderModuloCargos();
}
// "AUXILIAR DE COZINHA II" e "Auxiliar de Cozinha Nivel 2" são o mesmo cargo: só nome diferente não é movimentação
function cgCargoIgual(c) {
  return String(c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\bNIVEL\b/g, ' ')
    .replace(/\bIII\b/g, '3').replace(/\bII\b/g, '2').replace(/\bI\b/g, '1').replace(/\bDE\b|\bDA\b|\bDO\b/g, ' ').replace(/\s+/g, ' ').trim();
}
const cgEmpresaCurta = (e) => String(e || '').replace(/^\d+\s*-\s*/, '');
function cgMovimentos(folhas, cad) {
  const L = [], ts = (x) => String(x).slice(0, 10);
  const F = folhas.slice().sort((a, b) => ts(a.competencia).localeCompare(ts(b.competencia)));
  let ant = null;
  for (const f of F) {
    const q = ts(f.competencia), mes = cgMesRot(q), add = (o, de, para) => L.push({ q, quando: mes, o, de, para, fonte: 'Folha' });
    if (!ant) {
      const entrou = f.admissao && ts(f.admissao).slice(0, 7) === q.slice(0, 7);
      add(entrou ? 'Entrou' : 'Primeira folha guardada', '', [cgNome(f.cargo || ''), cgR(f.salario), f.horas ? cgN(f.horas) + 'h' : '', cgEmpresaCurta(f.empresa)].filter(Boolean).join(' · '));
    } else {
      if (cgEmpresaCurta(ant.empresa) !== cgEmpresaCurta(f.empresa)) add('Empresa', cgEmpresaCurta(ant.empresa), cgEmpresaCurta(f.empresa));
      if (cgCargoIgual(ant.cargo) !== cgCargoIgual(f.cargo)) add('Cargo', cgNome(ant.cargo || ''), cgNome(f.cargo || ''));
      if (cgN(ant.salario) !== cgN(f.salario)) add('Salário', cgR(ant.salario), `${cgR(f.salario)} (${cgN(f.salario) > cgN(ant.salario) ? '+' : ''}${String(Math.round((cgN(f.salario) / cgN(ant.salario) - 1) * 1000) / 10).replace('.', ',')}%)`);
      if (f.horas && ant.horas && cgN(ant.horas) !== cgN(f.horas)) add('Jornada', cgN(ant.horas) + 'h', cgN(f.horas) + 'h');
      if (f.situacao === 'Demitido' && ant.situacao !== 'Demitido') add('Saiu', '', cgEmpresaCurta(f.empresa));
    }
    // mês lido do holerite não traz jornada nem situação: vale a última conhecida
    ant = { ...f, horas: f.horas || (ant && ant.horas), situacao: f.situacao || (ant && ant.situacao) };
  }
  const CAMPOS = [['salario', 'Salário', cgR], ['cargo_completo', 'Cargo', cgNome], ['horas', 'Jornada', (v) => v + 'h'], ['unidade', 'Loja', String], ['setor_rateio', 'Setor', String],
    ['turno', 'Turno', String], ['contrato', 'Contrato', String], ['empresa', 'Empresa', String], ['desligamento', 'Saída', cgData]];
  for (const h of cad) {
    if (!h.antes || !h.depois) continue;
    for (const [k, rot, fmt] of CAMPOS) {
      const a = h.antes[k], d = h.depois[k];
      if (String(a ?? '') === String(d ?? '') || (k === 'salario' && cgN(a) === cgN(d))) continue;
      if (k === 'cargo_completo' && (a == null || cgCargoIgual(a) === cgCargoIgual(d))) continue;
      L.push({ q: ts(h.quando), quando: cgData(h.quando), o: rot, de: a == null || a === '' ? '–' : fmt(a), para: d == null || d === '' ? '–' : fmt(d),
               fonte: /@/.test(h.quem || '') ? 'Cadastro · ' + String(h.quem).split('@')[0] : 'Cadastro' });
    }
  }
  return L.sort((a, b) => b.q.localeCompare(a.q));
}
function cgMovHtml(p) {
  const x = CARGOS.mov[p.id];
  if (x === undefined || x === null) return '<div class="contexto" style="text-align:left;">Lendo as movimentações…</div>';
  if (x.erro) return `<div class="contexto" style="text-align:left;">✗ Não consegui ler: ${cgEsc(x.erro)} <button type="button" class="preset-btn" onclick="cgMovCarregar(${p.id})">Tentar de novo</button></div>`;
  if (!x.linhas.length) return '<div class="contexto" style="text-align:left;">Sem movimentações nas folhas guardadas.</div>';
  return `<div id="tabelaCgMov" class="cel-cartao" style="max-width:980px;"><table><thead><tr><th>Quando</th><th>O que mudou</th><th style="white-space:normal;">De</th><th style="white-space:normal;">Para</th><th>Origem</th></tr></thead><tbody>
    ${x.linhas.map((l) => `<tr><td>${cgEsc(l.quando)}</td><td><b>${cgEsc(l.o)}</b></td><td style="white-space:normal;">${cgEsc(l.de)}</td><td style="white-space:normal;">${cgEsc(l.para)}</td><td style="color:var(--tx-4);">${cgEsc(l.fonte)}</td></tr>`).join('')}
    </tbody></table></div>`;
}
function cgLista(v) { return Array.isArray(v) ? v.filter(Boolean) : v ? String(v).split(';').map((s) => s.trim()).filter(Boolean) : []; }
// as três colunas da conferência: o salário que a folha pagou, a Flash e o que não bate (textos da vw_rh_cargos_salarios)
function cgColunasConferir(c, p) {
  if (!c) return '<td></td><td></td><td></td>';
  const fs = c.folha_salario == null ? '<span style="color:var(--tx-5);">–</span>'
    : `${cgR(c.folha_salario)}${cgN(c.folha_salario) === cgN(p.salario) ? ' <span style="color:var(--farol-ok);">✓</span>' : ''}`;
  const fl = !c.flash_status ? '<span style="color:var(--tx-5);">–</span>'
    : c.flash_status === 'ACTIVE' ? '<span style="color:var(--farol-ok);">✓ ativo</span>' : `<span style="color:var(--farol-perto);">${cgEsc(String(c.flash_status).toLowerCase())}</span>`;
  const cf = cgLista(c.conferencia);
  return `<td style="text-align:right;white-space:nowrap;">${fs}</td><td style="white-space:nowrap;">${fl}</td>
    <td style="font-size:11.5px;color:var(--farol-perto);white-space:normal;min-width:140px;">${cf.map(cgEsc).join('<br>')}</td>`;
}
// ---------- ADMISSÃO (dono, 02/11/2026; proposta 2026-11-02-rh-admissao.md): o Novo registro cadastra na Flash e vai à contabilidade. O robô envia. ----------
let CG_ADM = null;   // { id da pessoa, docs já gravados, novos a subir }
const CG_ADM_MAX = 15 * 1048576, CG_ADM_MAX_EMAIL = 22 * 1048576;
// 06/11/2026 (dono 16:45: "a lista de docs ali está bem extensa"): 3 grupos; CPF avulso e foto 3x4 saíram
const CG_ADM_DOCS_G = [
  ['Obrigatórios', ['RG ou CNH (com foto)', 'CTPS digital', 'Comprovante de endereço (até 90 dias)', 'Exame admissional (ASO)']],
  ['Essenciais', ['Dados bancários', 'Certidão de nascimento ou casamento', 'Título de eleitor', 'PIS (se não está na CTPS)']],
  ['Só quando se aplica', ['Certidão e CPF dos dependentes', 'Termo de opção sindical']]];
const CG_ADM_DOCS = CG_ADM_DOCS_G.flatMap(([, L]) => L);
// os 4 obrigatórios, reconhecendo também os nomes antigos do anexo (RG, CNH, CTPS, Exame admissional)
const CG_ADM_OBRIG_DEP = ['certidão e CPF dos dependentes', /dependente/i];   // 16/11: obrigatório quando "Tem dependentes?" = Sim
const CG_ADM_OBRIG = [['RG ou CNH', /\b(RG|CNH|CIN)\b/i], ['CTPS digital', /CTPS/i], ['comprovante de endereço', /endere/i], ['exame admissional', /exame|ASO/i]];
// campos que a leitura dos documentos preenche (rotina rh-admissao-leitura, 06/11/2026); os outros a pessoa informa
const CG_ADM_LEIT = { nome_mae: 'RG/CNH/certidão/título', nome_pai: 'RG/CNH/certidão/título', nascimento: 'RG/CNH/certidão/título', municipio_nascimento: 'RG/certidão', sexo: 'RG/certidão',
  estado_civil: 'certidão', rg: 'RG/CNH', rg_orgao: 'RG/CNH', rg_data: 'RG', cnh: 'CNH', cnh_categoria: 'CNH', titulo: 'título', titulo_zona: 'título', titulo_secao: 'título', pis: 'PIS/CTPS',
  ctps: 'CTPS', ctps_serie: 'CTPS', ctps_uf: 'CTPS', ctps_data: 'CTPS', cep: 'comprovante de endereço', rua: 'comprovante de endereço', numero: 'comprovante de endereço',
  complemento: 'comprovante de endereço', bairro: 'comprovante de endereço', cidade: 'comprovante de endereço', chave_pix: 'dados bancários' };
function cgAdmTiposAnexados() { return CG_ADM ? [...CG_ADM.docs.map((d) => d.tipo), ...CG_ADM.novos.map((n) => n.tipo)] : []; }
function cgAdmTemIdentidade() { return cgAdmTiposAnexados().some((t) => /\b(RG|CNH|CIN)\b|certid|t[ií]tulo/i.test(t)); }
// 06/11/2026 (dono 16:23: "quais são os campos obrigatórios ... e ve quais pode aplicar lista suspensa"; proposta 2026-11-06-rh-admissao-campos-e-listas)
const CG_UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const CG_ADM_BLOCOS = [
  ['Pessoais', [['cpf', 'CPF *'], ['nascimento', 'Nascimento *', 'date'], ['nome_mae', 'Nome da mãe *'],
    ['sexo', 'Sexo', ['', 'MASCULINO', 'FEMININO']], ['estado_civil', 'Estado civil', ['', 'SOLTEIRO', 'CASADO', 'DIVORCIADO', 'SEPARADO', 'VIÚVO']],
    ['raca_cor', 'Raça/cor (a pessoa declara)', ['', 'BRANCA', 'PRETA', 'PARDA', 'AMARELA', 'INDÍGENA', 'NÃO INFORMADO']],
    ['grau_instrucao', 'Grau de instrução', ['', 'ANALFABETO', 'ATÉ O 5º ANO INCOMPLETO', '5º ANO COMPLETO', '6º AO 9º ANO INCOMPLETO', 'ENSINO FUNDAMENTAL COMPLETO', 'ENSINO MÉDIO INCOMPLETO',
      'ENSINO MÉDIO COMPLETO', 'ENSINO SUPERIOR INCOMPLETO', 'ENSINO SUPERIOR COMPLETO', 'PÓS-GRADUAÇÃO', 'MESTRADO', 'DOUTORADO']]]],
  ['Endereço e contato', [['telefone', 'Telefone com DDD *'], ['email', 'E-mail'], ['cep', 'CEP (preenche o endereço)'], ['rua', 'Rua'], ['numero', 'Número'], ['complemento', 'Complemento'], ['bairro', 'Bairro'], ['cidade', 'Cidade']]],
  ['Contrato', [['experiencia_dias', 'Experiência (dias)', ['30', '45', '60', '90']], ['prorrogavel_dias', 'Prorrogável (dias)', 'number'], ['tipo_salario', 'Salário por', ['MENSAL', 'HORA']],
    ['entrada', 'Entrada', 'time'], ['intervalo', 'Intervalo', ['', '15 MIN', '1H', '1H30', '2H']], ['saida', 'Saída', 'time'],
    ['folga', 'Folga', ['', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM', 'ESCALA/VARIÁVEL']]]],
  // 13/11/2026 (dono #443 "443 pode", proposta do RH): os números dos documentos saem da digitação — a leitura preenche e a
  // contabilidade copia do PDF. Ficam num bloco recolhido (3º elemento = true), só para corrigir; continuam indo no salvar.
  ['Vem dos documentos (só corrigir se a leitura errou)', [['nome_pai', 'Nome do pai'], ['municipio_nascimento', 'Município de nascimento'], ['pis', 'PIS'], ['ctps', 'CTPS (digital = CPF)'], ['ctps_serie', 'Série'], ['ctps_uf', 'UF', ['', ...CG_UFS]], ['ctps_data', 'Data da CTPS', 'date'], ['rg', 'RG'],
    ['rg_orgao', 'Órgão', ['', 'SESP', 'SSP', 'DETRAN', 'II', 'PC', 'OUTRO']], ['rg_data', 'Data do RG', 'date'], ['titulo', 'Título'], ['titulo_zona', 'Zona'], ['titulo_secao', 'Seção'], ['cnh', 'CNH'],
    ['cnh_categoria', 'Categoria', ['', 'A', 'B', 'AB', 'C', 'D', 'E', 'AC', 'AD', 'AE']]], true],
  ['Benefícios', [['vt_itinerario', 'Itinerário do VT'], ['vt_valor_passagem', 'Valor da passagem', 'number'], ['va_valor_dia', 'VA por mês', 'number']]],
  // 13/11/2026 (dono 01:23: "O campo de dados bancários pode ser o PIX somente"): banco/agência/conta ficam só na tabela (legado)
  ['PIX', [['chave_pix', 'Chave PIX (CPF, celular, e-mail ou aleatória)']]],
];
// o que a ficha nova já traz preenchido (sempre editável)
const CG_ADM_PADRAO = { experiencia_dias: '30', prorrogavel_dias: '60',   // 06/11/2026 (dono): 30 + 60 = 90; alertas aos 30 e aos 90
  tipo_salario: 'MENSAL', ctps_uf: 'PR', vt_valor_passagem: '6.13', va_valor_dia: '160' };
const CG_ADM_ON = { cpf: 'oninput="cgMascara(this,\'cpf\')" onchange="cgAdmCpf(this.value)"', telefone: 'oninput="cgMascara(this,\'tel\')"',
  cep: 'oninput="cgMascara(this,\'cep\')" onchange="cgAdmCep(this.value)"', experiencia_dias: 'onchange="cgAdmProrrog()"', estado_civil: 'onchange="cgAdmDocsPintar()"' };
function cgMascara(el, tipo) {
  const d = el.value.replace(/\D/g, '');
  if (tipo === 'cpf') el.value = d.slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  else if (tipo === 'cep') el.value = d.slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');
  else if (tipo === 'tel') { const t = d.slice(0, 11); el.value = t.length > 10 ? t.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3') : t.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/[-\s(]+$/, ''); }
}
function cgAdmCpf(v) { const c = document.getElementById('cgA_ctps'); if (c && !c.value) c.value = String(v || '').replace(/\D/g, ''); }
function cgAdmProrrog() { const e = document.getElementById('cgA_experiencia_dias'), p = document.getElementById('cgA_prorrogavel_dias'); if (e && p) p.value = Math.max(0, 90 - Number(e.value || 0)); }
async function cgAdmCep(v) {
  const cep = String(v || '').replace(/\D/g, '');
  if (cep.length !== 8) return;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`), j = await r.json();
    if (j.erro) return avisoAcao('atencao', '! CEP não encontrado: preencha o endereço à mão.');
    [['rua', j.logradouro], ['bairro', j.bairro], ['cidade', j.localidade ? `${j.localidade}/${j.uf}` : '']].forEach(([c, val]) => { const el = document.getElementById('cgA_' + c); if (el && val) el.value = String(val).toUpperCase(); });
    const n = document.getElementById('cgA_numero'); if (n) n.focus();
  } catch (e) { avisoAcao('atencao', '! Não consegui buscar o CEP agora: preencha o endereço à mão.'); }
}
function cgAdmDaPessoa(id) { return (CARGOS.adm || []).find((a) => a.pessoa_id === id) || null; }
function cgFormAdmissao(a, id, parte) {   // parte: 'docs' (anexos, vão no topo), 'ficha' (o resto) ou as duas
  if (!CG_ADM || CG_ADM.id !== id) CG_ADM = { id, docs: (a.documentos || []).slice(), novos: [] };
  const campo = (rot, html) => `<label style="display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--tx-4);">${rot}${html}</label>`;
  const ctl = ([c, , t]) => {
    const atual = a[c] == null ? (a.id ? '' : CG_ADM_PADRAO[c] || '') : String(a[c]), on = CG_ADM_ON[c] || '';
    if (Array.isArray(t)) return `<select id="cgA_${c}" ${on} style="width:100%">${(t.includes(atual) || !atual ? t : [...t, atual]).map((o) => `<option value="${cgEsc(o)}" ${o === atual ? 'selected' : ''}>${cgEsc(o === '' ? '—' : o)}</option>`).join('')}</select>`;
    return `<input id="cgA_${c}" type="${t || 'text'}" ${on} value="${cgEsc(t === 'date' ? atual.slice(0, 10) : atual)}" style="width:100%">`;
  };
  const titulo = (t) => `<div style="font-size:13px;font-weight:800;color:var(--tx-1);margin:14px 0 6px;">${t}</div>`;
  const lido = a.lido_doc || {};
  const selo = (c) => lido[c] && lido[c].doc ? `<span style="font-size:10.5px;color:var(--farol-ok);font-weight:700;">✓ lido do ${cgEsc(lido[c].doc)} — conferir</span>`
    : CG_ADM_LEIT[c] ? `<span style="font-size:10.5px;color:var(--tx-5);">vem do documento (${CG_ADM_LEIT[c]})</span>` : '';
  if (parte !== 'ficha') setTimeout(() => { (a.dependentes || []).forEach(cgAdmDepAdd); cgAdmDocsPintar(); });
  const docs = `<div id="cgAdmAlerta"></div>
    <div style="font-size:13px;font-weight:800;color:var(--tx-1);margin:0 0 6px;">1 · Documentos anexos</div>
    <div class="caption-label" style="text-align:left;margin:0 0 6px;">O robô lê os documentos e preenche os campos marcados.</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;"><select id="cgAdmDocTipo" style="max-width:100%;">${CG_ADM_DOCS_G.map(([g, L]) => `<optgroup label="${cgEsc(g)}">${L.map((d) => `<option>${cgEsc(d)}</option>`).join('')}</optgroup>`).join('')}</select>
      <input type="file" accept=".pdf,.jpg,.jpeg,.png" style="max-width:100%;" onchange="cgAdmDocEscolher(this)"></div>
    <div id="cgAdmDocs" style="margin-top:6px;font-size:12.5px;"></div>`;
  if (parte === 'docs') return docs;
  // 12/11/2026 (usabilidade, padm): o bloco com campo obrigatório fica aberto; o resto recolhe (abre sozinho se o robô já leu algo dele)
  const bloco = ([t, cs]) => `${titulo(t)}<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">${cs.map((c) => campo(c[1].replace(/^(Nascimento|Nome da mãe) \*$/, '$1 * (ou anexe RG/CNH)'), ctl(c) + selo(c[0]))).join('')}</div>`;
  const recolhidos = CG_ADM_BLOCOS.filter((b) => b[2] === true);
  const obrig = CG_ADM_BLOCOS.filter((b) => !b[2] && b[1].some((c) => /\*/.test(c[1]))), resto = CG_ADM_BLOCOS.filter((b) => !b[2] && !obrig.includes(b));
  const abreResto = resto.some(([, cs]) => cs.some((c) => lido[c[0]] && lido[c[0]].doc || (a.id && a[c[0]] != null && a[c[0]] !== ''))) || !!a.obs;
  // 16/11/2026 (RH; proposta 2026-11-16-rh-admissao-dependentes-obrigatorio): "Tem dependentes?" obrigatório, sem padrão;
  // com Sim, o bloco abre e pede 1 dependente completo + a certidão (a Maria Aurélia entrou sem os filhos porque era opcional e escondido)
  const temDep = (a.dependentes || []).length ? 'SIM' : a.tem_dependentes === true ? 'SIM' : a.tem_dependentes === false ? 'NÃO' : '';
  const ficha = `${obrig.map(bloco).join('')}
    ${titulo('Dependentes')}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">${campo('Tem filhos ou outros dependentes? *', `<select id="cgA_tem_dependentes" onchange="cgAdmTemDep()" style="width:100%">${['', 'NÃO', 'SIM'].map((o) => `<option value="${o}" ${o === temDep ? 'selected' : ''}>${o === '' ? '—' : o === 'SIM' ? 'Sim' : 'Não'}</option>`).join('')}</select>`)}</div>
    <div id="cgAdmDepsBox" style="margin-top:6px;${temDep === 'SIM' ? '' : 'display:none;'}"><div class="caption-label" style="text-align:left;margin:0 0 4px;">Nome, nascimento, CPF e parentesco de cada um · anexe em 1 a "Certidão e CPF dos dependentes"</div>
      <div id="cgAdmDeps"></div><button type="button" class="preset-btn" onclick="cgAdmDepAdd();cgObrigPintar(0)">+ Dependente</button></div>
    <details ${abreResto ? 'open' : ''} style="margin-top:14px;"><summary style="cursor:pointer;font-size:13px;font-weight:800;color:var(--tx-1);">Resto da ficha <span style="font-weight:400;color:var(--tx-4);">(${resto.map(([t]) => t.toLowerCase()).join(', ')})</span></summary>
    ${resto.map(bloco).join('')}
    <label style="display:inline-flex;gap:4px;align-items:center;margin-top:8px;font-size:12px;"><input id="cgA_va_no_local" type="checkbox" ${a.va_no_local ? 'checked' : ''}>faz a refeição no local</label>
    </details>
    ${recolhidos.map(([t, cs]) => `<details style="margin-top:14px;"><summary style="cursor:pointer;font-size:13px;font-weight:800;color:var(--tx-1);">${t} <span style="font-weight:400;color:var(--tx-4);">(${cs.filter((c) => a[c[0]] != null && a[c[0]] !== '').length} de ${cs.length} preenchidos)</span></summary>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:6px;">${cs.map((c) => campo(c[1], ctl(c) + selo(c[0]))).join('')}</div></details>`).join('')}
    ${campo('<span style="margin-top:12px;">Observação para a contabilidade</span>', `<input id="cgA_obs" value="${cgEsc(a.obs || '')}" style="width:100%">`)}`;
  return parte === 'ficha' ? ficha : `${docs}${ficha}`;
}
function cgAdmData(v) {
  const el = document.getElementById('cgAdmAlerta');
  if (!el) return;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  el.innerHTML = v && v <= hoje ? '<div class="contexto" style="text-align:left;border-color:var(--farol-perto);margin:8px 0;"><b style="color:var(--farol-perto);">A admissão deve ser enviada antes do início do trabalho, por causa do e-Social.</b></div>' : '';
}
function cgAdmTemDep() {
  const sim = (document.getElementById('cgA_tem_dependentes') || {}).value === 'SIM', box = document.getElementById('cgAdmDepsBox');
  if (box) box.style.display = sim ? '' : 'none';
  if (sim && !document.querySelector('.cg-adm-dep')) cgAdmDepAdd();
  cgAdmDocsPintar(); cgObrigPintar(0);
}
// dependente completo = nome, nascimento, CPF com 11 dígitos e parentesco
function cgAdmDepCompleto(d) { return !!(d.nome && d.nascimento && String(d.cpf || '').replace(/\D/g, '').length === 11 && d.parentesco); }
function cgAdmDepAdd(d) {
  const v = d || {}, box = document.getElementById('cgAdmDeps');
  if (!box) return;
  const e = document.createElement('div');
  e.className = 'cg-adm-dep';
  e.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:6px;';
  e.innerHTML = `<input data-c="nome" placeholder="Nome" value="${cgEsc(v.nome || '')}"><input data-c="nascimento" type="date" title="Nascimento" value="${cgEsc(v.nascimento || '')}">
    <input data-c="cpf" placeholder="CPF" oninput="cgMascara(this,'cpf')" value="${cgEsc(v.cpf || '')}"><select data-c="parentesco">${['', 'FILHO(A)', 'ENTEADO(A)', 'CÔNJUGE', 'COMPANHEIRO(A)', 'PAI/MÃE', 'OUTRO'].concat(v.parentesco && !['FILHO(A)', 'ENTEADO(A)', 'CÔNJUGE', 'COMPANHEIRO(A)', 'PAI/MÃE', 'OUTRO'].includes(String(v.parentesco).toUpperCase()) ? [v.parentesco] : []).map((o) => `<option value="${cgEsc(o)}" ${String(o).toUpperCase() === String(v.parentesco || '').toUpperCase() ? 'selected' : ''}>${o ? cgEsc(o) : 'parentesco'}</option>`).join('')}</select>
    <button type="button" class="preset-btn" onclick="this.parentNode.remove();cgObrigPintar(0)">Tirar</button>`;
  box.appendChild(e);
}
function cgAdmDocEscolher(inp) {
  const f = inp.files && inp.files[0];
  if (!f) return;
  inp.value = '';
  if (!/^(application\/pdf|image\/jpeg|image\/png)$/.test(f.type)) return avisoAcao('atencao', '! O documento precisa ser PDF, JPG ou PNG.');
  if (f.size > CG_ADM_MAX) return avisoAcao('atencao', '! Documento maior que 15 MB. Use um menor.');
  CG_ADM.novos.push({ tipo: document.getElementById('cgAdmDocTipo').value, arquivo: f });
  cgAdmDocsPintar();
}
function cgAdmDocTirar(i, novo) { (novo ? CG_ADM.novos : CG_ADM.docs).splice(i, 1); cgAdmDocsPintar(); }
function cgAdmDocsPintar() {
  const el = document.getElementById('cgAdmDocs');
  if (!el || !CG_ADM) return;
  const linha = (t, n, i, novo) => `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:4px;">✓ <b>${cgEsc(t)}</b> <span style="color:var(--tx-3);overflow-wrap:anywhere;">${cgEsc(n)}</span> <a href="javascript:void(0)" style="color:var(--tx-3);" onclick="cgAdmDocTirar(${i},${novo})">tirar</a></div>`;
  const soma = CG_ADM.novos.reduce((s, n) => s + n.arquivo.size, 0);
  setTimeout(() => cgObrigPintar(CG_ADM.id || 0));
  const tipos = cgAdmTiposAnexados(), sim = (document.getElementById('cgA_tem_dependentes') || {}).value === 'SIM';
  const obrigL = sim ? [...CG_ADM_OBRIG, CG_ADM_OBRIG_DEP] : CG_ADM_OBRIG, falta = obrigL.filter(([, re]) => !tipos.some((t) => re.test(t))).map(([r]) => r);
  const casado = (document.getElementById('cgA_estado_civil') || {}).value === 'CASADO' && !tipos.some((t) => /casamento/i.test(t));
  el.innerHTML = `<div style="margin-bottom:4px;font-weight:700;color:${falta.length ? 'var(--farol-perto)' : 'var(--farol-ok)'};">Obrigatórios: ${obrigL.length - falta.length} de ${obrigL.length}${falta.length ? ` · ! falta subir: ${falta.join(', ')} (dá para salvar e subir depois)` : ' ✓'}</div>`
    + (casado ? '<div style="margin-bottom:4px;color:var(--farol-perto);">Casado(a): anexe a certidão de casamento (tipo "Certidão de nascimento ou casamento").</div>' : '')
    + CG_ADM.docs.map((d, i) => linha(d.tipo, d.nome, i, false)).join('') + CG_ADM.novos.map((n, i) => linha(n.tipo, n.arquivo.name, i, true)).join('')
    + (soma > CG_ADM_MAX_EMAIL ? '<div style="color:var(--farol-perto);font-weight:700;">Mais de 22 MB: pode não caber num e-mail só.</div>' : '');
}
// sobe uma vez só: Tentar de novo reaproveita o que já subiu. O nome do anexo no e-mail é o tipo com a extensão.
async function cgAdmSubirDocs() {
  await rmbGarantirTokenValido();
  const pedir = (url, opt) => fetch(url, { ...opt, headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${rmbSessao().access_token}`, ...opt.headers } });
  for (const n of CG_ADM.novos) {
    if (n.link) continue;
    const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }[n.arquivo.type];
    if (!n.caminho) n.caminho = `${crypto.randomUUID()}.${ext}`;
    const up = await pedir(`${SUPABASE_URL}/storage/v1/object/rh-admissao/${n.caminho}`, { method: 'POST', headers: { 'Content-Type': n.arquivo.type }, body: n.arquivo });
    if (!up.ok && !/duplicate|already exists/i.test(await up.text().catch(() => ''))) throw new Error(`o documento ${n.tipo} não subiu (${up.status})`);
    const sg = await pedir(`${SUPABASE_URL}/storage/v1/object/sign/rh-admissao/${n.caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 2592000 }) });
    const d = sg.ok ? await sg.json() : {};
    if (!d.signedURL) throw new Error(`o documento ${n.tipo} não subiu (${sg.status})`);
    n.link = `${SUPABASE_URL}/storage/v1${d.signedURL}`;
    n.nome = `${n.tipo.split(' (')[0]}.${ext}`;
  }
  return [...CG_ADM.docs, ...CG_ADM.novos.map((n) => ({ tipo: n.tipo, nome: n.nome, caminho: n.caminho, link: n.link }))];
}
function cgAdmColher() {
  const a = {};
  for (const [, cs] of CG_ADM_BLOCOS) for (const [c] of cs) a[c] = document.getElementById('cgA_' + c).value.trim();
  a.va_no_local = document.getElementById('cgA_va_no_local').checked;
  a.obs = document.getElementById('cgA_obs').value.trim();
  a.dependentes = [...document.querySelectorAll('.cg-adm-dep')].map((e) => Object.fromEntries([...e.querySelectorAll('input,select')].map((i) => [i.dataset.c, i.value.trim()]))).filter((d) => d.nome);
  const td = (document.getElementById('cgA_tem_dependentes') || {}).value;
  a.tem_dependentes = td === 'SIM' ? true : td === 'NÃO' ? false : null;   // declaração; o banco grava quando a coluna existir (RH)
  if (td === 'NÃO') a.dependentes = [];
  return a;
}
function cgAdmEtapa(rot, sit, em, motivo, a, etapa) {
  const tentar = `<button type="button" class="preset-btn" onclick="cgAdmTentar(${a.id},'${etapa}')">Tentar de novo</button>`;
  if (sit === 'OK') return `<span style="color:var(--farol-ok);font-weight:700;">✓ ${rot}${em ? ` em ${new Date(em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')}` : ''}</span>${etapa === 'CONTABILIDADE' ? ` <button type="button" class="preset-btn" onclick="cgAdmTentar(${a.id},'${etapa}')">Reenviar</button>` : ''}`;
  if (sit === 'ERRO') return `<span style="color:var(--farol-fora);font-weight:700;">✗ ${rot}: ${cgEsc(motivo || 'não chegou')}</span> ${tentar}`;
  if (sit === 'NAO_SE_APLICA') return `<span style="color:var(--tx-4);">${rot}: não vai</span>`;
  return `<span style="color:var(--tx-3);">${rot}: enviando…</span>`;
}
function cgAdmLeitura(a) {
  const s = a.leitura_situacao;
  if (s === 'ESPERANDO') return '<span style="color:var(--farol-perto);font-weight:700;">⏳ esperando a leitura dos documentos</span>';
  if (s === 'LIDA') return `<span style="color:var(--farol-ok);font-weight:700;">✓ documentos lidos${a.leitura_em ? ' ' + cgEnvQuando(a.leitura_em) : ''}</span>`;
  if (s === 'DUVIDA') return `<span style="color:var(--farol-perto);font-weight:700;">! conferir: ${cgEsc(a.leitura_obs || 'a leitura deixou dúvida')}</span>`;
  if (s === 'SEM_ANEXO') return '<span style="color:var(--tx-4);">sem documentos</span>';
  return '';
}
function cgAdmEtapas(a) {
  return `<div style="display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;white-space:normal;">${cgAdmLeitura(a)}${cgAdmEtapa('Flash', a.flash_situacao, a.flash_em, a.flash_motivo, a, 'FLASH')}${cgAdmEtapa('Contabilidade', a.contab_situacao, a.contab_em, a.contab_motivo, a, 'CONTABILIDADE')}</div>
    ${a.flash_aviso ? `<div style="color:var(--farol-perto);font-weight:700;white-space:normal;margin-top:4px;">${cgEsc(a.flash_aviso)}</div>` : ''}`;
}
// fica à vista enquanto faltar alguma etapa; nada some sozinho antes do ✓
function cgAdmEmAndamento(a) {
  return a.flash_situacao === 'ENVIANDO' || a.contab_situacao === 'ENVIANDO' || a.flash_situacao === 'ERRO' || a.contab_situacao === 'ERRO' || !!a.flash_aviso
    || a.leitura_situacao === 'ESPERANDO' || a.leitura_situacao === 'DUVIDA';
}
function cgAdmAndamento() {
  const L = (CARGOS.adm || []).filter(cgAdmEmAndamento);
  if (!L.length) return '';
  const nome = (a) => (CARGOS.pessoas.find((p) => p.id === a.pessoa_id) || {}).nome || '';
  return `<div id="cgAdmAndamento" class="section-label" style="text-align:left;">Admissões em andamento</div>${L.map((a) => `<div class="contexto" style="text-align:left;margin:6px 0;"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;"><b>${cgEsc(cgNome(nome(a)))}</b>${cgAdmBotaoEditar(a)}</div><div style="margin-top:4px;font-size:13px;">${cgAdmEtapas(a)}</div></div>`).join('')}`;
}
// 07/11/2026 (dono 11:54, chat RH; proposta 2026-11-07-rh-admissao-editar): a admissão se edita enquanto está em andamento
// ou falta algum dos 4 documentos obrigatórios. Flash e contabilidade ✓ e os 4 anexados: o botão some.
function cgAdmFaltaDocs(a) { const t = (a.documentos || []).map((d) => d.tipo || ''); return ((a.dependentes || []).length || a.tem_dependentes === true ? [...CG_ADM_OBRIG, CG_ADM_OBRIG_DEP] : CG_ADM_OBRIG).filter(([, re]) => !t.some((x) => re.test(x))).map(([r]) => r); }
function cgAdmEditavel(a) {
  return a.flash_situacao === 'ENVIANDO' || a.contab_situacao === 'ENVIANDO' || a.flash_situacao === 'ERRO' || a.contab_situacao === 'ERRO' || !!a.flash_aviso
    || a.leitura_situacao === 'ESPERANDO' || a.leitura_situacao === 'DUVIDA' || cgAdmFaltaDocs(a).length > 0;
}
function cgAdmBotaoEditar(a) {
  if (!cgAdmEditavel(a) || !CARGOS.pessoas.some((p) => p.id === a.pessoa_id)) return '';
  return CARGOS_F.formando === a.pessoa_id ? '<span style="color:var(--tx-4);font-size:12px;">editando ↑</span>'
    : `<button type="button" class="preset-btn" onclick="cgAdmEditar(${a.pessoa_id})">Editar</button>`;
}
function cgAdmEditar(pid) {
  CG_ADM = null; CARGOS_F.formando = pid; renderModuloCargos();
  const e = document.getElementById('cgAdmEditando'); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
async function cgAdmTentar(id, etapa) {
  avisoAcao('enviando', 'Pedindo o envio…');
  const r = await trRpcSeguro('rh_admissao_tentar_de_novo', { p_id: id, p_etapa: etapa });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}.`, () => cgAdmTentar(id, etapa));
  await cgRecarregar(`Pedido de envio registrado: ${etapa === 'FLASH' ? 'Flash' : 'contabilidade'}.`);
}
function cgFormPessoa(p, soAdm) {   // soAdm: edição da admissão na tela Admissões (sem Desligamento nem Matrícula; a matrícula vem da contabilidade)
  const v = p || { unidade: CARGOS_F.unidade || 'AGUA VERDE', contrato: 'CLT', horas: 220, recebe_va: true, pega_adiantamento: true, recebe_bonificacao: true, usa_ponto: true, no_plano: true, vt_por_dia: 2, vt_dias: 24, apelidos: [] };
  const id = p ? p.id : 0;
  const adm = p ? cgAdmDaPessoa(p.id) : {};   // registro novo e quem veio por admissão levam a ficha; o resto do cadastro segue sem ela
  const cargos = [...new Set(CARGOS.tabela.map(t => t.cargo))].sort();
  const sel = (nome, opcoes, atual) => `<select id="cgF_${nome}_${id}" style="width:100%">${(atual == null || opcoes.map(String).includes(String(atual)) ? opcoes : [...opcoes, atual]).map(o =>
    `<option value="${cgEsc(o)}" ${String(o) === String(atual == null ? '' : atual) ? 'selected' : ''}>${cgEsc(o === '' ? '—' : o)}</option>`).join('')}</select>`;
  const inp = (nome, atual, tipo = 'text') => `<input id="cgF_${nome}_${id}" type="${tipo}" value="${cgEsc(atual == null ? '' : atual)}" style="width:100%">`;
  const chk = (nome, atual, rot) => `<label style="display:inline-flex;gap:4px;align-items:center;margin-right:12px;"><input id="cgF_${nome}_${id}" type="checkbox" ${atual ? 'checked' : ''}>${rot}</label>`;
  const campo = (rot, html) => `<label style="display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--tx-4);">${rot}${html}</label>`;
  const ob = (rot) => p ? rot : rot + ' *';
  setTimeout(() => { cgSalarioConf(id); if (!p) cgObrigPintar(id); });
  return `<div ${p ? '' : `oninput="cgObrigPintar(${id})" onchange="cgObrigPintar(${id})"`} style="background:var(--surface-2);border:1px solid var(--line);border-radius:6px;padding:12px;margin:8px 0;">
    ${adm && (!p || soAdm) ? `${cgFormAdmissao(adm, id, 'docs')}<div style="font-size:13px;font-weight:800;color:var(--tx-1);margin:14px 0 6px;">2 · Cadastro</div>` : ''}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">
      ${campo(ob('Nome completo'), inp('nome', v.nome))}
      ${campo('Loja', sel('unidade', ['AGUA VERDE', 'AHU', 'SÃO BRAZ'], v.unidade).replace('<select ', `<select onchange="cgFormLoja(${id})" `))}
      ${campo(ob('Empresa da folha'), sel('empresa', cgEmpresasDaLoja(v.unidade), v.empresa || (p ? '' : cgEmpresasDaLoja(v.unidade)[0])))}
      ${campo('Contrato', sel('contrato', ['CLT', 'INTERMITENTE', 'SEM REGISTRO'], v.contrato).replace('<select ', `<select onchange="cgFormContrato(${id})" `))}
      ${campo(ob('Cargo do plano'), `<select id="cgF_cargo_${id}" style="width:100%" onchange="cgFormCargo(${id})">${cgOpcoesCargo(v.unidade, v.cargo)}</select>`)}
      ${campo(ob('Setor no nome do cargo'), sel('departamento', ['', ...CG_DEPTOS], v.departamento).replace('<select ', `<select onchange="cgFormCargo(${id})" `))}
      ${campo(p ? 'Nome do cargo com setor' : 'Nome do cargo com setor (* fora do plano)', inp('cargo_completo', v.cargo_completo))}
      ${campo('Jornada (horas/mês)', `<select id="cgF_horas_${id}" style="width:100%" onchange="cgSugerirSalario(${id})">${[...new Set(['180', '220', String(v.horas ?? '220')])].map((o) => `<option value="${o}" ${o === String(v.horas ?? '220') ? 'selected' : ''}>${o}</option>`).join('')}</select>`)}
      ${campo(ob('Salário base'), inp('salario', v.salario, 'number').replace('<input ', `<input oninput="cgSalarioConf(${id})" `))}
      ${campo('Setor do rateio dos canais', sel('setor_rateio', ['', ...CG_SETORES], v.setor_rateio))}
      ${campo('Turno', sel('turno', ['', 'DIA', 'NOITE', 'DIA/ NOITE'], v.turno))}
      ${campo('VT por dia', sel('vt_por_dia', ['0', '1', '2', '3', '4', '5'], v.vt_por_dia == null ? '2' : String(v.vt_por_dia)))}
      ${campo('Dias de trabalho no mês', sel('vt_dias', ['20', '24', '25', '26'], v.vt_dias == null ? '24' : String(v.vt_dias)))}
      ${campo(p ? 'Admissão' : 'Admissão *', inp('admissao', v.admissao ? String(v.admissao).slice(0, 10) : '', 'date').replace('<input ', '<input onchange="cgAdmData(this.value)" '))}
      ${p && !soAdm ? campo('Desligamento', inp('desligamento', v.desligamento ? String(v.desligamento).slice(0, 10) : '', 'date')) : ''}
      ${p && !soAdm ? campo('Matrícula', inp('matricula', v.matricula)) : ''}
      ${campo(`<span title="obrigatório quando o primeiro nome já existe na mesma empresa">Como aparece no contas a pagar${p ? '' : ' (*se o 1º nome repetir)'}</span>`, inp('apelidos', [v.apelido, ...(v.apelidos || [])].filter(Boolean).join(', ')))}
      ${campo('Observação para o RH', inp('obs_rh', v.obs_rh))}
    </div>
    <div style="margin-top:8px;font-size:12px;">${chk('recebe_va', v.recebe_va, 'recebe VA')}${chk('pega_adiantamento', v.pega_adiantamento, 'pega adiantamento')}${chk('recebe_bonificacao', v.recebe_bonificacao, 'recebe bonificação')}${chk('usa_ponto', v.usa_ponto, 'bate ponto na Flash')}${chk('no_plano', v.no_plano, 'está no plano de cargos')}</div>
    <div id="cgSug_${id}" style="font-size:12px;color:var(--tx-4);margin-top:6px;"></div>
    ${adm ? cgFormAdmissao(adm, id, !p || soAdm ? 'ficha' : undefined) : ''}
    <div style="margin-top:12px;display:flex;gap:8px;"><button type="button" class="preset-btn active" onclick="cgSalvar(${id})">${p ? 'Salvar' : 'Salvar e enviar à Flash e à contabilidade'}</button><button type="button" class="preset-btn" onclick="cgFormFechar()">Cancelar</button></div>
  </div>`;
}
// a loja decide a empresa (só a Água Verde escolhe) e a tabela de cargos (o Ahú usa a da Água Verde)
function cgEmpresasDaLoja(u) { return u === 'AHU' ? ['CIDADAO AHU'] : u === 'SÃO BRAZ' ? ['FF SAO BRAZ'] : ['FF AGUA VERDE', 'CIDADAO AV']; }
function cgOpcoesCargo(u, atual) {
  const und = u === 'SÃO BRAZ' ? 'SÃO BRAZ' : 'AGUA VERDE';
  const L = [...new Set(CARGOS.tabela.filter((t) => t.unidade === und).map((t) => t.cargo))].sort();
  const ops = ['', ...L, 'FORA DO PLANO'], a = String(atual || '');
  return (a && !ops.includes(a) ? [...ops, a] : ops).map((o) => `<option value="${cgEsc(o)}" ${o === a ? 'selected' : ''}>${o ? cgEsc(o) : '—'}</option>`).join('');
}
function cgFormLoja(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`), u = g('unidade').value, e = cgEmpresasDaLoja(u);
  g('empresa').innerHTML = e.map((o) => `<option value="${cgEsc(o)}">${cgEsc(o)}</option>`).join('');
  const c = g('cargo').value; g('cargo').innerHTML = cgOpcoesCargo(u, c);
  cgFormCargo(id);
}
function cgFormContrato(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`), ts = document.getElementById('cgA_tipo_salario');
  if (ts) ts.value = g('contrato').value === 'INTERMITENTE' ? 'HORA' : 'MENSAL';
}
// cargo + setor → nome do cargo com setor e setor do rateio sugerido; salário pela tabela
function cgFormCargo(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`);
  const cargo = g('cargo').value, dep = g('departamento').value;
  if (cargo === 'FORA DO PLANO') { g('no_plano').checked = false; }
  else if (cargo) {
    g('no_plano').checked = true;
    if (dep) { const ins = ['OPERACIONAL', 'ADMINISTRATIVO'].includes(dep) ? dep : 'DE ' + dep;
      g('cargo_completo').value = / NIVEL /.test(cargo) ? cargo.replace(/ NIVEL /, ` ${ins} NIVEL `) : `${cargo} ${ins}`; }
    const rat = { ADMINISTRATIVO: 'ADMIN', COZINHA: 'COZINHA', 'PRODUÇÃO': 'PRODUÇÃO', LIMPEZA: 'COZINHA' }[dep];
    if (rat && !g('setor_rateio').value) g('setor_rateio').value = rat;
  }
  cgSugerirSalario(id);
}
function cgSugerirSalario(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`);
  const cargo = (g('cargo').value || '').toUpperCase().trim();
  const und = g('unidade').value === 'SÃO BRAZ' ? 'SÃO BRAZ' : 'AGUA VERDE';
  const t = CARGOS.tabela.find(x => x.unidade === und && x.cargo === cargo && String(x.horas) === g('horas').value);
  const el = document.getElementById('cgSug_' + id);
  // 06/11/2026: a tabela manda — trocou cargo, jornada ou loja, o salário acompanha (continua editável)
  if (t) g('salario').value = t.salario;
  else if (cargo === 'FORA DO PLANO') g('salario').value = '';
  cgSalarioConf(id);
}
// a linha "pela tabela" ao lado do salário, e o aviso quando o valor digitado é outro (dono 06/11 17:37)
function cgSalarioTabela(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`);
  const cargo = (g('cargo').value || '').toUpperCase().trim(), u = g('unidade').value;
  const und = u === 'SÃO BRAZ' ? 'SÃO BRAZ' : 'AGUA VERDE';
  return { cargo, u, t: CARGOS.tabela.find((x) => x.unidade === und && x.cargo === cargo && String(x.horas) === g('horas').value) };
}
function cgSalarioConf(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`), el = document.getElementById('cgSug_' + id);
  if (!el || !g('cargo')) return;
  const { cargo, u, t } = cgSalarioTabela(id), lj = { 'AGUA VERDE': 'AV', AHU: 'Ahú', 'SÃO BRAZ': 'SB' }[u] || u;
  const rot = cargo.replace(/^(\S+).*NIVEL (\d)$/, (m, a, n) => `${cgNome(a)} N${n}`);
  if (t) { const dif = Math.abs(cgN(g('salario').value) - cgN(t.salario)) >= 0.01;
    el.innerHTML = `pela tabela: <b>${cgR(t.salario)}</b> (${cgEsc(rot)} · ${cgEsc(g('horas').value)} h · ${cgEsc(lj)})${dif ? ` · <span style="color:var(--farol-perto);font-weight:700;">diferente da tabela</span> <a href="javascript:void(0)" onclick="document.getElementById('cgF_salario_${id}').value='${t.salario}';cgSalarioConf(${id});cgObrigPintar(${id})">usar ${cgR(t.salario)}</a>` : ''}`; }
  else el.innerHTML = cargo === 'FORA DO PLANO' ? 'fora do plano: digite o salário' : cargo ? '<span style="color:var(--farol-perto);">esse cargo não tem salário na tabela nesta jornada: digite o salário</span>' : 'escolha o cargo: o salário vem da tabela';
}
// obrigatório vazio fica amarelo claro (só na ficha nova); some quando preenche
function cgObrigPintar(id) {
  if (id) return;
  const g = (n) => document.getElementById(`cgF_${n}_${id}`), A = (c) => document.getElementById('cgA_' + c);
  const L = [[g('nome')], [g('empresa')], [g('cargo')], [g('salario'), (e) => cgN(e.value) > 0], [g('admissao')],
    [A('cpf'), (e) => e.value.replace(/\D/g, '').length === 11], [A('telefone'), (e) => e.value.replace(/\D/g, '').length >= 10]];
  // setor obrigatório (RH 13/11: na Flash o cargo leva o setor); fora do plano vale o nome do cargo escrito
  const fora = g('cargo') && g('cargo').value === 'FORA DO PLANO';
  if (g('departamento')) { if (fora) g('departamento').classList.remove('cg-obrig-vazio'); else L.push([g('departamento')]); }
  if (g('cargo_completo')) { if (fora) L.push([g('cargo_completo')]); else g('cargo_completo').classList.remove('cg-obrig-vazio'); }
  const td = A('tem_dependentes');
  if (td) { L.push([td]); document.querySelectorAll('.cg-adm-dep').forEach((e, i) => e.querySelectorAll('input,select').forEach((c) => {
    if (td.value === 'SIM' && (i === 0 || String(e.querySelector('[data-c=nome]').value || '').trim())) L.push([c, c.dataset.c === 'cpf' ? (x) => x.value.replace(/\D/g, '').length === 11 : null]);
    else c.classList.remove('cg-obrig-vazio'); })); }
  const semId = !cgAdmTemIdentidade();
  [A('nascimento'), A('nome_mae')].forEach((e) => { if (e) { if (semId) L.push([e]); else e.classList.remove('cg-obrig-vazio'); } });
  const nome = g('nome'), ap = g('apelidos'), emp = g('empresa');
  if (ap) { const pn = String(nome && nome.value || '').trim().toUpperCase().split(/\s+/)[0];
    const repete = pn && CARGOS.pessoas.some((x) => x.ativo && emp && x.empresa === emp.value && String(x.nome || '').trim().toUpperCase().split(/\s+/)[0] === pn);
    if (repete) L.push([ap]); else ap.classList.remove('cg-obrig-vazio'); }
  L.forEach(([e, ok]) => { if (!e) return; const cheio = ok ? ok(e) : String(e.value || '').trim() !== ''; e.classList.toggle('cg-obrig-vazio', !cheio); });
}
async function cgSalvar(id) {
  const g = (n) => document.getElementById(`cgF_${n}_${id}`);
  const nomes = g('apelidos').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  // fora do plano: o cargo é o que foi escrito em "nome do cargo com setor"
  const cargo = g('cargo').value === 'FORA DO PLANO' ? g('cargo_completo').value.toUpperCase().trim() : g('cargo').value.toUpperCase().trim();
  const m = cargo.match(/^([A-ZÇÃÕÁÉÍÓÚÂÊ]+).*?NIVEL\s*(\d)/);
  const corpo = {
    nome: g('nome').value, unidade: g('unidade').value, empresa: g('empresa').value, contrato: g('contrato').value,
    cargo, cargo_completo: g('cargo_completo').value, departamento: g('departamento').value,
    ...(m ? { familia: m[1].replace(/^COZINHEIR.*/, 'COZINHEIRO'), nivel: m[2] } : {}),
    horas: g('horas').value, salario: g('salario').value, setor_rateio: g('setor_rateio').value, turno: g('turno').value,
    vt_por_dia: g('vt_por_dia').value, vt_dias: g('vt_dias').value, admissao: g('admissao').value,
    // campo fora da tela (edição de admissão) mantém o que já está gravado
    desligamento: g('desligamento') ? g('desligamento').value : ((id && (CARGOS.pessoas.find((x) => x.id === id) || {}).desligamento) || ''),
    matricula: g('matricula') ? g('matricula').value : ((id && (CARGOS.pessoas.find((x) => x.id === id) || {}).matricula) || ''), obs_rh: g('obs_rh').value,
    apelido: nomes[0] || '', apelidos: nomes.slice(1),
    recebe_va: g('recebe_va').checked, pega_adiantamento: g('pega_adiantamento').checked, recebe_bonificacao: g('recebe_bonificacao').checked,
    usa_ponto: g('usa_ponto').checked, no_plano: g('no_plano').checked,
  };
  if (!corpo.nome || !cargo || !corpo.salario) { cgAviso('Preencha nome, cargo e salário.', false); return; }
  const adm = id ? cgAdmDaPessoa(id) : {};
  if (adm && !adm.id) {   // admissão nova: o mínimo para iniciar (dono 06/11 16:23)
    const A = cgAdmColher(), falta = [];
    if (!corpo.nome.trim()) falta.push('nome completo');
    if (String(A.cpf).replace(/\D/g, '').length !== 11) falta.push('CPF');
    if (String(A.telefone).replace(/\D/g, '').length < 10) falta.push('telefone com DDD');
    if (!corpo.empresa) falta.push('empresa da folha');
    if (!cargo) falta.push('cargo (fora do plano: escreva o nome do cargo com setor)');
    else if (g('cargo').value !== 'FORA DO PLANO' && !corpo.departamento) falta.push('setor no nome do cargo (a Flash só aceita o cargo com o setor)');
    if (!(Number(corpo.salario) > 0)) falta.push('salário maior que zero');
    if (!corpo.admissao) falta.push('data de admissão');
    if (!cgAdmTemIdentidade()) {   // com RG/CNH/certidão/título anexado, a leitura preenche (banco, 06/11)
      if (!A.nascimento) falta.push('nascimento (ou anexe o RG/CNH)');
      if (!A.nome_mae) falta.push('nome da mãe (ou anexe o RG/CNH)');
    }
    if (A.tem_dependentes === null) falta.push('se tem filhos ou outros dependentes (Sim ou Não)');
    else if (A.tem_dependentes) {
      if (!A.dependentes.length) falta.push('pelo menos 1 dependente');
      else if (!A.dependentes.every(cgAdmDepCompleto)) falta.push('nome, nascimento, CPF e parentesco de cada dependente');
      if (!cgAdmTiposAnexados().some((t) => CG_ADM_OBRIG_DEP[1].test(t))) falta.push('anexar a certidão e o CPF dos dependentes (em 1 · Documentos)');
    }
    const pn = corpo.nome.trim().toUpperCase().split(/\s+/)[0];
    if (!nomes.length && pn && CARGOS.pessoas.some((x) => x.ativo && x.empresa === corpo.empresa && String(x.nome || '').trim().toUpperCase().split(/\s+/)[0] === pn))
      falta.push(`"como aparece no contas a pagar" (já existe ${cgNome(pn)} na ${corpo.empresa})`);
    if (falta.length) return avisoAcao('atencao', `! Falta preencher: ${falta.join(', ')}.`);
  }
  avisoAcao('enviando', 'Gravando…');
  if (adm) {
    const editando = !!adm.id, novos = CG_ADM ? CG_ADM.novos.length : 0, jaFoi = adm.contab_situacao === 'OK';
    try {
      const documentos = await cgAdmSubirDocs();
      const ra = await trRpcSeguro('rh_admissao_salvar', { p_id: adm.id || null, p: { cadastro: corpo, admissao: { ...cgAdmColher(), documentos } } });
      if (!ra.ok) throw new Error(await trErroDe(ra));
      adm.id = adm.id || await ra.json();
    } catch (e) { avisoAcao('erro', `✗ Não gravou: ${e.message}`, () => cgSalvar(id)); return; }
    CARGOS_F.formando = null; CG_ADM = null;
    await cgRecarregar(!editando ? 'Registro salvo. O robô envia à Flash e à contabilidade; a situação de cada um fica em Admissões em andamento.'
      : `Admissão atualizada${novos ? `. Documentos novos: o robô lê${jaFoi ? ' e manda a correção à contabilidade' : ''}` : ''}.`);
    // sem apelido o contas a pagar não acha a pessoa: o banco põe o primeiro nome quando está livre na empresa
    const pid = ((CARGOS.adm || []).find((a) => a.id === adm.id) || {}).pessoa_id;
    const nova = CARGOS.pessoas.find((x) => x.id === pid);
    if (nova && !nova.apelido) avisoAcao('atencao', `! Registro salvo, mas falta o apelido de ${cgNome(nova.nome)}: abra o cadastro e preencha "Como aparece no contas a pagar".`);
    return;
  }
  const r = await trRpcSeguro('rh_pessoa_salvar', { p_id: id || null, p: corpo });
  if (!r.ok) { cgAviso('Não deu: ' + await trErroDe(r), false); return; }
  CARGOS_F.formando = null;
  await cgRecarregar('Salvo. O setor já vale para o rateio dos canais; o custo realizado se atualiza com a próxima carga do contas a pagar.');
}

// ---------- TABELA DE CARGOS ----------
function cgAbaTabela() {
  const ordem = ['AUXILIAR', 'ASSISTENTE', 'COZINHEIRO', 'ESTOQUISTA', 'LIDER', 'SUPERVISOR', 'GERENTE'];
  const unid = [...new Set(CARGOS.tabela.map(t => t.unidade))];
  const ocup = {};
  for (const p of CARGOS.pessoas.filter(p => p.ativo && p.no_plano)) {
    const u = p.unidade === 'SÃO BRAZ' ? 'SÃO BRAZ' : 'AGUA VERDE';
    const k = `${u}|${p.familia}|${p.nivel}|${p.horas}`; ocup[k] = (ocup[k] || 0) + 1;
  }
  let h = `<div class="caption-label" style="text-align:left;margin:0 0 8px;" title="Salário base bruto depois do dissídio de 6,11%. O setor (Atendimento, Cozinha, Produção, Operacional, Limpeza) entra só no nome do cargo — o salário é o do cargo.">Tabela de cargos · vigência ${cgMesRot(CARGOS.tabela[0] && CARGOS.tabela[0].vigencia)} · Ahú usa a da Água Verde</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:14px;">`;
  for (const u of unid) {
    const linhas = {};
    for (const t of CARGOS.tabela.filter(t => t.unidade === u)) (linhas[t.cargo] = linhas[t.cargo] || { fam: t.familia, nivel: t.nivel, cargo: t.cargo })[t.horas] = t.salario;
    const ord = Object.values(linhas).sort((a, b) => (ordem.indexOf(a.fam) - ordem.indexOf(b.fam)) || (cgN(a.nivel) - cgN(b.nivel)));
    const cel = (l, hs) => { const n = ocup[`${u}|${l.fam}|${l.nivel}|${hs}`]; return l[hs] != null ? `${cgR(l[hs])}${n ? ` <span style="color:var(--tx-4);font-size:11px;">· ${n} ${n === 1 ? 'pessoa' : 'pessoas'}</span>` : ''}` : '–'; };
    h += `<div><div style="font-size:12px;color:var(--tx-4);margin-bottom:4px;">${cgEsc(u)}</div>
      <div id="tabelaCgTabela${u.replace(/\W/g, '')}"><table><thead><tr><th>Cargo</th><th style="text-align:right;">180 h</th><th style="text-align:right;">220 h</th></tr></thead>
      <tbody>${ord.map(l => `<tr><td>${cgEsc(cgNome(l.cargo))}</td><td style="text-align:right;">${cel(l, 180)}</td><td style="text-align:right;">${cel(l, 220)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  return h + '</div>';
}

// ---------- CUSTO REALIZADO POR PESSOA ----------
function cgMesesCusto() { return [...new Set((CARGOS.conf || []).map(c => String(c.mes).slice(0, 10)))].sort().reverse(); }
// custo, setor e conferência do custo: lidos só quando a aba precisa; se engasgar, só a aba de custo avisa (as outras telas seguem)
async function cgCustoCarregar() {
  if (CARGOS.custoLendo) return;
  CARGOS.custoLendo = true; CARGOS.custoErro = null;
  const desde = cgMesIso(-5);
  try {
    const [custo, setor, conf] = await Promise.all([
      consultarTudo(`vw_rh_custo_pessoa_mes?select=*&mes=gte.${desde}&mes=lte.${cgMesIso(0)}&order=unidade,nome,pessoa_id,mes`),
      consultarTudo(`vw_rh_custo_setor_mes?select=*&mes=gte.${desde}&mes=lte.${cgMesIso(0)}&order=unidade,setor,mes`),
      consultarTudo(`vw_rh_custo_mes_conferencia?select=*&mes=gte.${desde}&mes=lte.${cgMesIso(0)}`)]);
    Object.assign(CARGOS, { custo, setor, conf });
  } catch (e) { CARGOS.custoErro = e.message; }
  CARGOS.custoLendo = false;
  renderModuloCargos();
}
function cgCustoPronto() {   // devolve '' se o custo está lido; senão o aviso (e pede a leitura)
  if (CARGOS.custoErro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);"><b style="color:var(--farol-fora);">✗ O custo não carregou</b> (${cgEsc(CARGOS.custoErro).slice(0, 120)}). ${cgBotaoPasso('Tentar de novo', 'CARGOS.custoErro=null;cgCustoCarregar()', true)}</div>`;
  if (!CARGOS.custo || !CARGOS.conf || !CARGOS.setor) { cgCustoCarregar(); return '<div class="contexto">Lendo o custo da folha…</div>'; }
  return '';
}
function cgSelMesCusto(meses, mes) {
  return cgSelPeriodo('Mês', [...meses].sort().map((m) => [m, cgMesRot(m) + ((CARGOS.conf || []).some((c) => String(c.mes).slice(0, 10) === m && c.tem_previsto) ? ' (previsto)' : '')]), mes,
    "(v) => { CARGOS_F.mes = v; renderModuloCargos(); }");
}
// custo de cada pessoa por mês (vw_rh_custo_pessoa_mes.pessoa_id)
function cgCustoDaPessoa(id) { return (CARGOS.custo || []).filter((c) => c.pessoa_id === id).sort((a, b) => String(a.mes).localeCompare(String(b.mes))); }
function cgMesCustoFechado() { const m = cgMesesCusto(); return m[1] || m[0]; }
function cgAbaCusto() {
  { const av = cgCustoPronto(); if (av) return av; }
  const F = CARGOS_F;
  const meses = cgMesesCusto();
  const mes = meses.includes(F.mes) ? F.mes : (meses[1] || meses[0]);   // padrão: o último mês fechado
  const linhas = CARGOS.custo.filter(c => String(c.mes).slice(0, 10) === mes && (!F.unidade || c.unidade === F.unidade) && (!F.semSetor || !c.setor_rateio || c.setor_rateio === 'SEM SETOR'))
                             .sort((a, b) => cgN(b.total) - cgN(a.total));
  const conf = CARGOS.conf.filter(c => String(c.mes).slice(0, 10) === mes && (!F.unidade || c.unidade === F.unidade));
  const soma = (k) => linhas.reduce((s, c) => s + cgN(c[k]), 0);
  const total = soma('total'), prev = conf.some(c => c.tem_previsto);
  const ex = linhas.filter(c => c.fora_do_cadastro);
  let h = cgSelMesCusto(meses, mes) + cgFiltroUnidade(CARGOS.conf) + `
    ${F.semSetor ? `<div style="margin:0 0 8px;"><button type="button" class="preset-btn active" onclick="CARGOS_F.semSetor=false;renderModuloCargos()">só quem está sem setor ✕</button></div>` : ''}
    <div style="font-size:12px; color:var(--tx-4); margin:0 0 8px;">pela competência: o mês trabalhado, não o dia do pagamento</div>
    <div class="cards">
      <div class="card blue"><div class="card-lbl">Custo da folha no mês</div><div class="card-val">${cgR0(total)}</div><div class="card-pct">${prev ? 'ainda com provisões do Saipos' : 'tudo pago'}</div></div>
      <div class="card neutral"><div class="card-lbl">Pessoas com lançamento</div><div class="card-val">${linhas.length}</div><div class="card-pct">${ex.length ? `${ex.length} fora do cadastro (ex-funcionários)` : 'todas no cadastro'}</div></div>
      <div class="card neutral"><div class="card-lbl">Guias e gastos rateados</div><div class="card-val">${cgR0(soma('encargos_rateados') + soma('outros_rateados'))}</div><div class="card-pct">INSS, FGTS, medicina, uniforme…</div></div>
      ${(() => { const fo = conf.reduce((s, c) => s + cgN(c.emprestimos_fora), 0);   // 06/11/2026 (dono): vale é salário adiantado; fora só o golpe
        return fo > 0.005 ? `<div class="card neutral"><div class="card-lbl">Fora da folha (golpe)</div><div class="card-val">${cgR0(fo)}</div><div class="card-pct">não entra no custo</div></div>` : ''; })()}
    </div>
    <div id="tabelaCgCusto" style="overflow-x:auto;"><table>
      <thead><tr><th>Loja</th><th>Nome</th><th>Setor</th><th style="text-align:right;">Salário e adiant.</th><th style="text-align:right;">VT</th><th style="text-align:right;">VA</th><th style="text-align:right;">Rescisão, férias, 13º</th><th style="text-align:right;">Bonificação</th><th style="text-align:right;" title="INSS, FGTS, medicina… repartidos pela parte do salário de cada um no mês">Encargos (rateio)</th><th style="text-align:right;" title="gasto coletivo (uniforme etc.) repartido pela parte do salário; do contas a pagar, os 18 subtipos de folha da DRE, menos empréstimos e vales">Outros (rateio)</th><th style="text-align:right;">Total</th></tr></thead>
      <tbody>${linhas.map(c => `<tr>
        <td>${cgEsc(c.unidade)}</td><td>${c.pessoa_id ? `<a href="javascript:void(0)" onclick="cgAbrirPessoa(${c.pessoa_id})" title="abrir o cadastro">${cgEsc(cgNome(c.nome))}</a>` : cgEsc(cgNome(c.nome))}${cg13Chip(c.pessoa_id, c.nome, c.mes)}${c.fora_do_cadastro ? ' <span style="font-size:10px;color:var(--tx-4);">ex-funcionário</span>' : ''}</td>
        <td>${cgEsc(c.setor_rateio || '–')}</td>
        <td style="text-align:right;">${cgR(c.salario)}</td><td style="text-align:right;">${cgR(c.vt)}</td><td style="text-align:right;">${cgR(c.va)}</td>
        <td style="text-align:right;">${cgR(c.rescisao_ferias_13)}</td><td style="text-align:right;">${cgR(c.bonificacao)}</td>
        <td style="text-align:right;color:var(--tx-4);">${cgR(c.encargos_rateados)}</td><td style="text-align:right;color:var(--tx-4);">${cgR(cgN(c.outros_rateados) + cgN(c.outros_diretos))}</td>
        <td style="text-align:right;font-weight:600;">${cgR(c.total)}</td></tr>`).join('')}</tbody>
      <tfoot><tr class="sub"><td colspan="3">Total</td><td style="text-align:right;">${cgR(soma('salario'))}</td><td style="text-align:right;">${cgR(soma('vt'))}</td><td style="text-align:right;">${cgR(soma('va'))}</td><td style="text-align:right;">${cgR(soma('rescisao_ferias_13'))}</td><td style="text-align:right;">${cgR(soma('bonificacao'))}</td><td style="text-align:right;">${cgR(soma('encargos_rateados'))}</td><td style="text-align:right;">${cgR(soma('outros_rateados') + soma('outros_diretos'))}</td><td style="text-align:right;">${cgR(total)}</td></tr></tfoot>
    </table></div>`;
  return h;
}

// ---------- POR SETOR (o rateio dos canais) ----------
function cgAbaSetor() {
  { const av = cgCustoPronto(); if (av) return av; }
  const F = CARGOS_F;
  const meses = cgMesesCusto();
  const mes = meses.includes(F.mes) ? F.mes : (meses[1] || meses[0]);
  const linhas = CARGOS.setor.filter(s => String(s.mes).slice(0, 10) === mes && (!F.unidade || s.unidade === F.unidade));
  const tot = linhas.reduce((s, x) => s + cgN(x.total), 0);
  const sem = linhas.filter(s => s.setor === 'SEM SETOR').reduce((s, x) => s + cgN(x.total), 0);
  const soma = (k) => cgR(linhas.reduce((s, x) => s + cgN(x[k]), 0));
  return cgSelMesCusto(meses, mes) + cgFiltroUnidade(CARGOS.conf) + `
    ${sem > 0.5 ? `<div class="contexto" style="border-color:var(--farol-perto);cursor:pointer;" onclick="CARGOS_F.semSetor=true;CARGOS_F.aba='custo';renderModuloCargos()">${cgR0(sem)} sem setor neste mês — <u>ver quem</u></div>` : ''}
    <div style="font-size:12px; color:var(--tx-4); margin:0 0 8px;">pela competência: o mês trabalhado, não o dia do pagamento</div>
    <div id="tabelaCgSetor" style="overflow-x:auto;"><table>
      <thead><tr><th>Loja</th><th title="é o setor de cada pessoa no cadastro que reparte a folha entre os canais em Resultado por canal">Setor</th><th style="text-align:right;">Pessoas</th><th style="text-align:right;">Salário</th><th style="text-align:right;">VT e VA</th><th style="text-align:right;">Outros diretos</th><th style="text-align:right;">Rateados</th><th style="text-align:right;">Total</th><th style="text-align:right;">% da loja</th></tr></thead>
      <tbody>${linhas.map(s => `<tr${s.setor === 'SEM SETOR' ? ` style="cursor:pointer;color:var(--farol-perto);${F.realceSemSetor ? 'outline:2px solid var(--farol-perto);' : ''}" onclick="CARGOS_F.semSetor=true;CARGOS_F.aba='custo';renderModuloCargos()" title="ver quem está sem setor"` : ''}><td>${cgEsc(s.unidade)}</td><td>${cgEsc(s.setor)}</td><td style="text-align:right;">${cgN(s.pessoas)}</td>
        <td style="text-align:right;">${cgR(s.salario)}</td><td style="text-align:right;">${cgR(s.beneficios)}</td><td style="text-align:right;">${cgR(s.outros_diretos)}</td>
        <td style="text-align:right;color:var(--tx-4);">${cgR(s.rateados)}</td><td style="text-align:right;font-weight:600;">${cgR(s.total)}</td>
        <td style="text-align:right;">${(100 * cgN(s.share)).toFixed(0)}%</td></tr>`).join('')}</tbody>
      <tfoot><tr class="sub"><td colspan="3">Total</td><td style="text-align:right;">${soma('salario')}</td><td style="text-align:right;">${soma('beneficios')}</td><td style="text-align:right;">${soma('outros_diretos')}</td><td style="text-align:right;">${soma('rateados')}</td><td style="text-align:right;">${cgR(tot)}</td><td></td></tr></tfoot>
    </table></div>`;
}

// 30/11/2026 [dono] (14:16, todas as abas de Cálculos da folha: "caibam botões de correções e validação final quando estiver ok"; RH:
// rh_calculo_pedido_gravar + vw_rh_calculo_pedido / vw_rh_calculo_etapa). O mesmo bloco nas abas Adiantamento, Gratificações,
// Bonificação e Por fora: "Conferido / validação final" (a RPC recusa com correção aberta), "Pedir correção" geral ou por pessoa e a
// lista das correções com a resposta. O VT/VA tem o seu (rh_vt_va_pedido).
function cgCalc(aba, comp) {
  const k = aba + '|' + comp; CARGOS.calc = CARGOS.calc || {};
  if (!CARGOS.calc[k]) { CARGOS.calc[k] = { L: null, E: null }; cgCalcCarregar(aba, comp); }
  return CARGOS.calc[k];
}
async function cgCalcCarregar(aba, comp) {
  const k = aba + '|' + comp;
  try { const [L, E] = await Promise.all([consultarTudo(`vw_rh_calculo_pedido?select=*&aba=eq.${aba}&competencia=eq.${comp}&order=criado_em.desc,id.desc`),
      consultarTudo(`vw_rh_calculo_etapa?select=*&aba=eq.${aba}&competencia=eq.${comp}`).catch(() => [])]);
    CARGOS.calc[k] = { L, E: E[0] || null }; }
  catch (e) { CARGOS.calc[k] = { L: [], E: null, erro: e.message }; }
  renderModuloCargos();
  clearTimeout(CARGOS['calcT' + k]);
  if (CARGOS.calc[k].L.some((x) => x.status === 'ABERTO' || x.status === 'FAZENDO')) CARGOS['calcT' + k] = setTimeout(() => cgCalcCarregar(aba, comp), 20000);
}
// "validado pela Hellen dd/mm" para entrar nas etapas da aba
function cgCalcValidado(aba, comp) { const C = comp ? cgCalc(aba, comp) : null, E = C && C.E; return ['validado pela Hellen', !!(E && E.validado_em), E && E.validado_em ? cgDiaMes(E.validado_em) : '']; }
async function cgCalcPedido(aba, comp, tipo, pid, idCampo) {
  let texto = null;
  if (tipo === 'CORRECAO') {
    texto = ((document.getElementById(idCampo) || {}).value || '').trim();
    const sel = document.getElementById(idCampo + '_p'); if (sel && sel.value) pid = Number(sel.value);
    if (texto.length < 3) return avisoAcao('atencao', '! Escreva o que está errado.');
  }
  avisoAcao('enviando', '… enviando');
  const r = await trRpcSeguro('rh_calculo_pedido_gravar', { p_aba: aba, p_tipo: tipo, p_competencia: comp, p_pessoa_id: pid || null, p_texto: texto });
  if (!r.ok) { const e = await trErroDe(r); return avisoAcao('erro', `✗ Não foi: ${/permiss|denied/i.test(e) ? 'este login não pode fazer este pedido — fale com o Fabio' : e}`, () => cgCalcPedido(aba, comp, tipo, pid, idCampo)); }
  CARGOS_F.calcCorr = null;
  avisoAcao('ok', tipo === 'CONFERIDO' ? `✓ Validado às ${avisoHora()}.` : `✓ Correção pedida às ${avisoHora()}: a resposta aparece na lista abaixo.`);
  await cgCalcCarregar(aba, comp);
}
function cgCalcHtml(aba, comp) {
  if (!comp) return '';
  const C = cgCalc(aba, comp), L = C.L || [], E = C.E, k = aba + '|' + comp;
  const valid = E && E.validado_em, ab = L.filter((x) => x.tipo === 'CORRECAO' && (x.status === 'ABERTO' || x.status === 'FAZENDO')).length;
  const inp = 'padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;font:inherit;';
  const idc = 'cgCalcCorr_' + aba;
  const pes = (CARGOS.pessoas || []).filter((p) => !p.desligamento).sort((a, b) => cgNome(a.nome).localeCompare(cgNome(b.nome), 'pt-BR'));
  let h = `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0 10px;">
    ${valid ? `<span style="font-size:12.5px;color:var(--farol-ok);font-weight:700;">✓ validado por ${cgEsc(cgEnvQuem(E.validado_por))} em ${cgEnvQuando(E.validado_em)}</span>` : cgBotaoPasso('Conferido, validação final', `cgCalcPedido('${aba}','${comp}','CONFERIDO')`)}
    ${CARGOS_F.calcCorr === k ? '' : cgBotaoPasso('Pedir correção', `CARGOS_F.calcCorr='${k}';renderModuloCargos()`, true)}
    ${ab ? `<span style="font-size:12.5px;color:var(--farol-perto);">${ab} ${ab === 1 ? 'correção aberta' : 'correções abertas'}</span>` : ''}
    ${E && E.passo_seguinte ? `<span style="font-size:12.5px;color:var(--tx-3);">próximo: ${cgEsc(E.passo_seguinte)}${E.passo_seguinte_em ? ' ' + cgEnvQuando(E.passo_seguinte_em) : ''}</span>` : ''}</div>`;
  if (CARGOS_F.calcCorr === k) h += `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px;">
    <select id="${idc}_p" style="${inp}"><option value="">geral (toda a aba)</option>${pes.map((p) => `<option value="${p.id}">${cgEsc(cgNome(p.nome))}</option>`).join('')}</select>
    <input id="${idc}" placeholder="o que está errado" style="flex:1 1 240px;${inp}">
    <button type="button" class="preset-btn active" onclick="cgCalcPedido('${aba}','${comp}','CORRECAO',null,'${idc}')">Enviar a correção</button>
    <button type="button" class="preset-btn" onclick="CARGOS_F.calcCorr=null;renderModuloCargos()">Cancelar</button></div>`;
  if (L.length) h += `<details${ab ? ' open' : ''} style="margin:0 0 12px;"><summary style="cursor:pointer;font-size:12.5px;color:var(--tx-3);">correções e validação · ${L.length}</summary>
    <div style="overflow-x:auto;"><table style="font-size:12.5px;"><thead><tr><th>Quando</th><th>O quê</th><th>Pessoa</th><th>Texto</th><th>Situação</th></tr></thead><tbody>
    ${L.map((x) => `<tr><td>${cgEnvQuando(x.criado_em)}</td><td>${x.tipo === 'CONFERIDO' ? 'Validação' : 'Correção'}</td><td>${cgEsc(cgNome(x.nome || (x.pessoa_id ? '' : 'geral')))}</td><td style="white-space:normal;">${cgEsc(x.texto || '')}</td><td style="white-space:normal;">${cgPedSt(x)}</td></tr>`).join('')}</tbody></table></div></details>`;
  return h;
}
// ---------- VT E VA DO MÊS ----------
// 29/10/2026 (dono): o esqueleto dos cálculos — situação em etiquetas e UM botão do próximo passo
function cgPassos(lista) {
  return `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0 12px;">${lista.map(([rot, feito, quando], i) =>
    `${i ? '<span style="color:var(--tx-5);">→</span>' : ''}<span style="font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;border:1px solid ${feito ? 'var(--farol-ok)' : 'var(--line)'};color:${feito ? 'var(--farol-ok)' : 'var(--tx-4)'};">${feito ? '✓ ' : ''}${rot}${feito && quando ? ' ' + quando : ''}</span>`).join('')}</div>`;
}
function cgBotaoPasso(rot, onclick, secundario) {
  return `<button type="button" class="preset-btn${secundario ? '' : ' active'}" style="${secundario ? '' : 'font-size:14px;padding:10px 18px;'}" onclick="${onclick}">${rot}</button>`;
}
function cgHojeIso() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()); }
function cgDiaMes(s) { return s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : ''; }
// 30/11/2026 [dono] (13:40: "na tela de cálculo do VT falta o botão pra Hellen dizer que está ok e outro de correção, temos que pensar
// na rotina sem eu corrigindo as falhas direto por aqui"; RH: rh_vt_va_pedido_gravar + vw_rh_vt_va_pedido): etapas calculado → conferido
// pela Hellen → pedido gerado na Flash → enviado; "Conferido, pode gerar o pedido" e "Pedir correção" por pessoa ou geral
function cgVtPed(mes) {
  if (!CARGOS.vtped || CARGOS.vtped.mes !== mes) { CARGOS.vtped = { mes, L: null }; cgVtPedCarregar(mes); }
  return CARGOS.vtped.L || [];
}
async function cgVtPedCarregar(mes) {
  try { const [L, sit] = await Promise.all([consultarTudo(`vw_rh_vt_va_pedido?select=*&mes=eq.${mes}&order=criado_em.desc,id.desc`),
      consultarTudo(`vw_rh_vt_va_situacao?select=*&mes=eq.${mes}&order=destino`).catch(() => [])]);   // 30/11 (RH): por destino (empresa ou PIX)
    CARGOS.vtped = { mes, L, sit }; }
  catch (e) { CARGOS.vtped = { mes, L: [], sit: [] }; }
  if (CARGOS_F.aba === 'vtva') renderModuloCargos();
  clearTimeout(CARGOS.vtpedT);
  if (CARGOS.vtped.L.some((x) => x.status === 'ABERTO' || x.status === 'FAZENDO')) CARGOS.vtpedT = setTimeout(() => cgVtPedCarregar(mes), 20000);
}
async function cgVtPedido(tipo, mes, pid, idCampo) {
  let texto = null;
  if (tipo === 'CORRECAO') { texto = ((document.getElementById(idCampo) || {}).value || '').trim(); if (texto.length < 3) return avisoAcao('atencao', '! Escreva o que está errado.'); }
  avisoAcao('enviando', '… enviando');
  const r = await trRpcSeguro('rh_vt_va_pedido_gravar', { p_tipo: tipo, p_mes: mes, p_pessoa_id: pid || null, p_texto: texto });
  if (!r.ok) { const e = await trErroDe(r); return avisoAcao('erro', `✗ Não foi: ${/permiss|denied/i.test(e) ? 'este login não pode fazer este pedido — fale com o Fabio' : e}`, () => cgVtPedido(tipo, mes, pid, idCampo)); }
  CARGOS_F.vtCorr = null;
  avisoAcao('ok', tipo === 'CONFERIDO' ? `✓ Conferido às ${avisoHora()}: o robô gera os pedidos na Flash em até 5 min.` : `✓ Correção pedida às ${avisoHora()}: a resposta aparece em "Correções e OK".`);
  await cgVtPedCarregar(mes);
}
function cgVtCorrForm(mes, pid) {
  const id = `cgVtCorr_${pid || 'geral'}`, inp = 'padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;font:inherit;';
  return `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;"><input id="${id}" placeholder="o que está errado" style="flex:1 1 240px;${inp}">
    <button type="button" class="preset-btn active" onclick="cgVtPedido('CORRECAO','${mes}',${pid || 'null'},'${id}')">Enviar a correção</button>
    <button type="button" class="preset-btn" onclick="CARGOS_F.vtCorr=null;renderModuloCargos()">Cancelar</button></div>`;
}
function cgAbaVtVa() {
  const F = CARGOS_F;
  const meses = [...new Set(CARGOS.vtva.map((v) => String(v.mes).slice(0, 10)))].sort().reverse();
  const prox = cgMesIso(1);
  if (!meses.includes(prox)) meses.unshift(prox);
  const mes = meses.includes(F.mes) ? F.mes : prox;   // abre no próximo vencimento (o VT do mês que vem)
  const linhas = CARGOS.vtva.filter((v) => String(v.mes).slice(0, 10) === mes && (!F.unidade || v.unidade === F.unidade));
  const fechado = linhas.length && linhas.every((v) => v.fechado_em);
  const totVt = linhas.reduce((s, v) => s + cgN(v.vt_valor), 0), totVa = linhas.reduce((s, v) => s + cgN(v.va_valor), 0);
  // 30/10/2026 (Hellen, regra do dono): quem é pago por fora da Flash fica no cálculo, com o total separado. Nunca escrever "Pix": não está confirmado como recebem.
  const soma = (L) => L.reduce((s, v) => s + cgN(v.vt_valor) + cgN(v.va_valor), 0);
  const pelaFlash = linhas.filter((v) => !v.pago_fora_flash), fora = linhas.filter((v) => v.pago_fora_flash);
  const totFlash = soma(pelaFlash), totFora = soma(fora), nFlash = pelaFlash.filter((v) => cgN(v.vt_valor) + cgN(v.va_valor) > 0).length;
  const dt = (k) => linhas.map((v) => v[k]).filter(Boolean).sort().pop();
  const ca = dt('calculado_em'), fe = dt('fechado_em'), en = dt('enviado_em');
  const VP = cgVtPed(mes), ok = VP.find((x) => x.tipo === 'CONFERIDO' && x.status !== 'RECUSADO'), okFeito = ok && ok.status === 'FEITO';
  const corrAb = VP.filter((x) => x.tipo === 'CORRECAO' && (x.status === 'ABERTO' || x.status === 'FAZENDO')).length;
  let h = `${cgSelPeriodo('Mês', [...meses].sort().map((m) => [m, cgMesRot(m)]), mes, "(v) => { CARGOS_F.mes = v; renderModuloCargos(); }")}
    <h3 style="margin:8px 0 0;">VT e VA de ${cgMesRot(mes)} · fecha no último dia útil de ${cgMesRot((() => { const d = new Date(mes + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10); })()).split(' ')[0]}</h3>
    ${(() => { const S = (CARGOS.vtped && CARGOS.vtped.mes === mes && CARGOS.vtped.sit) || [], mx = (k) => S.map((x) => x[k]).filter(Boolean).sort().pop(), todos = (k) => S.length && S.filter((x) => x.destino !== 'PIX').every((x) => x[k]);
      const co = mx('conferido_em') || (ok && ok.criado_em), pg = todos('pedido_gerado_em') ? mx('pedido_gerado_em') : (okFeito ? ok.atendido_em : null), pa = todos('pago_em') ? mx('pago_em') : en;
      return cgPassos([['calculado', !!ca, cgDiaMes(ca)], ['conferido pela Hellen', !!co, cgDiaMes(co)], ['pedido gerado na Flash', !!pg, cgDiaMes(pg)], ['pago', !!pa, cgDiaMes(pa)]]); })()}
    ${linhas.length ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px;">
      ${ok ? `<span style="font-size:12.5px;">${okFeito ? '<span style="color:var(--farol-ok);font-weight:700;">✓ pedidos gerados na Flash</span>' : '<span style="color:var(--farol-perto);font-weight:700;">⏳ o robô está gerando os pedidos na Flash</span>'}</span>`
        : cgBotaoPasso('Conferido, pode gerar o pedido', `cgVtPedido('CONFERIDO','${mes}')`)}
      ${CARGOS_F.vtCorr === 'geral' ? '' : cgBotaoPasso('Pedir correção', "CARGOS_F.vtCorr='geral';renderModuloCargos()", true)}
      ${corrAb ? `<span style="font-size:12.5px;color:var(--farol-perto);">${corrAb} ${corrAb === 1 ? 'correção aberta' : 'correções abertas'}</span>` : ''}</div>
      ${CARGOS_F.vtCorr === 'geral' ? cgVtCorrForm(mes, null) : ''}` : ''}
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">
      ${fechado ? cgBotaoPasso('reabrir', `cgVtFechar('${mes}', true)`, true)
        : `${cgBotaoPasso(linhas.length ? 'Recalcular' : 'Calcular', `cgVtCalcular('${mes}')`, linhas.length > 0)}${linhas.length ? cgBotaoPasso('Fechar o mês', `cgVtFechar('${mes}', false)`) : ''}`}
    </div>
    ${(() => {   // 30/11 (dono, Organizador 13:40): o "VT + VA" somava o de fora; separa o pedido na Flash por empresa e o pago por fora (PIX)
      const S = (CARGOS.vtped && CARGOS.vtped.mes === mes && CARGOS.vtped.sit) || [];
      if (S.length) return `<div class="cards">${S.map((x) => `<div class="card neutral" style="text-align:left;"><div class="card-lbl">${x.destino === 'PIX' ? 'Por fora da Flash (PIX)' : 'Pedido na Flash · ' + cgEsc(x.destino)}</div>
        <div class="card-val" style="font-size:18px;">${cgR(x.total)}</div>
        <div class="card-pct" style="line-height:1.6;">VT ${cgR(x.vt)} · VA ${cgR(x.va)} · ${Number(x.pessoas) || 0} ${Number(x.pessoas) === 1 ? 'pessoa' : 'pessoas'}${Number(x.correcoes_abertas) ? `<br><span style="color:var(--farol-perto);">${x.correcoes_abertas} correção aberta</span>` : ''}
        ${x.destino === 'PIX' ? '' : `<br>${x.pago_em ? `<span style="color:var(--farol-ok);">✓ pago ${cgDiaMes(x.pago_em)}</span>` : x.pedido_gerado_em ? `pedido gerado ${cgDiaMes(x.pedido_gerado_em)}${x.vencimento ? ' · vence ' + cgDiaMes(x.vencimento) : ''}` : 'pedido ainda não gerado'}`}
        ${x.linha_digitavel && !x.pago_em ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);">   <!-- 30/11/2026 [dono] (RH): o pedido na Flash é sempre PIX; a coluna linha_digitavel guarda o PIX copia e cola -->
          <b>PIX copia e cola</b>${x.vencimento ? ` · vence ${cgDiaMes(x.vencimento)}` : ''}
          <div style="font-size:11px;word-break:break-all;color:var(--tx-3);margin:4px 0;">${cgEsc(x.linha_digitavel)}</div>
          <button type="button" class="preset-btn active" onclick="navigator.clipboard.writeText(${cgEsc(JSON.stringify(x.linha_digitavel))}).then(() => avisoAcao('ok', '✓ PIX copiado às ' + avisoHora() + ': cole no app do banco.'), () => avisoAcao('erro', '✗ Não copiou: selecione o código e copie à mão.'))">📋 Copiar PIX</button></div>` : ''}</div></div>`).join('')}</div>`;
      const emps = [...new Set(pelaFlash.map((v) => v.empresa || 'sem empresa'))].sort();
      const tv = (L, k) => L.reduce((a, v) => a + cgN(v[k]), 0);
      return `<div class="cards">
      <div class="card neutral" style="text-align:left;"><div class="card-lbl">Pedido na Flash</div><div class="card-val">${cgR(totFlash)}</div>
        <div class="card-pct" style="line-height:1.7;">${emps.map((e) => { const L = pelaFlash.filter((v) => (v.empresa || 'sem empresa') === e); return `${cgEsc(e)}: VT ${cgR(tv(L, 'vt_valor'))} · VA ${cgR(tv(L, 'va_valor'))}`; }).join('<br>')}</div></div>
      <div class="card neutral" style="text-align:left;"><div class="card-lbl">Por fora da Flash (PIX)</div><div class="card-val">${cgR(totFora)}</div><div class="card-pct">${fora.filter((v) => cgN(v.vt_valor) + cgN(v.va_valor) > 0).map((v) => cgEsc(cgNome(v.nome || v.apelido).replace(/\s*\(.*$/, ''))).join(', ') || 'ninguém'}</div></div>
    </div>`; })()}`;
  // 30/11/2026 [dono] (13:43: "esse quadro não precisa, ele só confunde o usuário, todas as pendências devem ser fechadas no quadro acima"):
  // o quadro "Faltas: Flash × folha" saiu da tela; diferença que importe vira pedido de correção no fluxo (livro chat-frente-telas/respostas/vtva-sem-quadro-faltas)
  if (!linhas.length) return h;
  h += `<div id="tabelaCgVtVa"><table>
    <thead><tr><th>Loja</th><th>Nome</th><th>Dias</th><th>Faltas</th><th>VT por dia</th><th>VT</th><th>VA</th><th>Total</th><th></th></tr></thead>
    <tbody>${linhas.map((v) => `<tr>
      <td>${cgEsc(v.unidade)}</td><td>${cgEsc(cgNome(v.nome))}${v.pago_fora_flash ? ` <div style="font-size:11px;color:var(--tx-2);white-space:normal;">por fora da Flash</div>` : ''}${v.editado ? ` <div style="font-size:11px;color:var(--farol-perto);white-space:normal;">ajustado${v.motivo ? ': ' + cgEsc(v.motivo) : ''}</div>` : ''}</td>
      <td>${v.vt_dias}</td><td>${v.faltas}</td><td>${v.vt_por_dia}</td>
      <td>${cgR(v.vt_valor)}</td><td>${cgR(v.va_valor)}</td>
      <td style="font-weight:600;">${cgR(cgN(v.vt_valor) + cgN(v.va_valor))}</td>
      <td>${CARGOS_F.vtCorr === v.pessoa_id ? '' : `<button type="button" class="preset-btn" onclick="CARGOS_F.vtCorr=${Number(v.pessoa_id)};renderModuloCargos()">Pedir correção</button>`}</td></tr>
      ${CARGOS_F.vtCorr === v.pessoa_id ? `<tr><td colspan="9">${cgVtCorrForm(mes, v.pessoa_id)}</td></tr>` : ''}`).join('')}</tbody>
    <tfoot><tr class="sub"><td colspan="5">Total</td><td>${cgR(totVt)}</td><td>${cgR(totVa)}</td><td>${cgR(totVt + totVa)}</td><td></td></tr></tfoot>
  </table></div>`;
  if (VP.length) h += `<div class="section-label" style="margin-top:14px;">Correções e OK · ${VP.length}</div>
    <div id="tabelaCgVtPedidos" style="overflow-x:auto;"><table><thead><tr><th>Quando</th><th>O quê</th><th>Pessoa</th><th>Texto</th><th>Situação</th></tr></thead><tbody>
    ${VP.map((x) => `<tr><td>${cgEnvQuando(x.criado_em)}</td><td>${x.tipo === 'CONFERIDO' ? 'Conferido' : 'Correção'}</td><td>${cgEsc(cgNome(x.nome || (x.pessoa_id ? '' : 'geral')))}</td>
      <td style="white-space:normal;">${cgEsc(x.texto || '')}</td><td style="white-space:normal;">${cgPedSt(x)}</td></tr>`).join('')}</tbody></table></div>`;

  return h;
}
// 29/10/2026 (chat RH): a falta que a contabilidade descontou na folha e a Flash não passou ao VT (vw_rh_faltas_flash_folha)
function cgFaltasFFHtml(mes, fechado, linhas) {
  const F = CARGOS_F;
  const L = (CARGOS.faltasFF || []).filter((x) => x.usa_ponto !== false && cgLista(x.conferencia).length && (!F.unidade || x.unidade === F.unidade));
  if (!(CARGOS.faltasFF || []).length) return '';
  return `<details ${L.length ? 'open' : ''} style="margin-top:14px;"><summary style="cursor:pointer;font-weight:700;">Faltas: Flash × folha ${L.length ? `<span style="color:var(--farol-perto);">(${L.length} para olhar)</span>` : '<span style="color:var(--farol-ok);">— batem</span>'}</summary>
    ${L.length ? `<div id="tabelaCgFaltasFF" style="overflow-x:auto;"><table><thead><tr><th>Mês</th><th>Nome</th><th>Flash</th><th>Folha</th><th>O que não bate</th></tr></thead><tbody>
      ${L.map((x) => `<tr><td>${cgMesRot(x.mes)}</td><td>${cgEsc(cgNome(x.nome || x.apelido))}</td>
          <td>${cgN(x.dias_flash)} ${cgN(x.dias_flash) === 1 ? 'dia' : 'dias'}</td>
          <td>${cgN(x.dias_folha)} ${cgN(x.dias_folha) === 1 ? 'dia' : 'dias'}${cgN(x.valor_descontado_folha) ? ` <span style="color:var(--tx-4);">(${cgR(x.valor_descontado_folha)})</span>` : ''}</td>
          <td style="font-size:12px;color:var(--farol-perto);white-space:normal;">${cgLista(x.conferencia).map(cgEsc).join('<br>')}</td></tr>`).join('')}
    </tbody></table></div>` : ''}</details>`;
}
async function cgVtCalcular(mes) {
  avisoAcao('enviando', `Calculando o VT e o VA de ${cgMesRot(mes)}…`);
  const r = await trRpcSeguro('rh_vt_va_calcular', { p_mes: mes });
  if (!r.ok) { cgAviso('Não deu: ' + await trErroDe(r), false); return; }
  CARGOS_F.mes = mes; await cgRecarregar(`VT e VA de ${cgMesRot(mes)} calculados`);
}
async function cgVtFechar(mes, reabrir) {
  if (reabrir && !confirm(`Reabrir o VT e o VA de ${cgMesRot(mes)}? O valor fechado deixa de valer até fechar de novo.`)) return;
  avisoAcao('enviando', reabrir ? 'Reabrindo…' : `Fechando o VT e o VA de ${cgMesRot(mes)}…`);
  const r = await trRpcSeguro('rh_vt_va_fechar', { p_mes: mes, p_reabrir: !!reabrir });
  if (!r.ok) { cgAviso('Não deu: ' + await trErroDe(r), false); return; }
  CARGOS_F.mes = mes; await cgRecarregar(reabrir ? `VT e VA de ${cgMesRot(mes)} reabertos` : `VT e VA de ${cgMesRot(mes)} fechados — o robô acerta as provisões do Saipos por este valor`);
}

// ---------- CONFERÊNCIA DA FOLHA (29/10/2026, chat RH) ----------
// A folha fechada da contabilidade (Extrato Mensal, lido por script/rh_folha_mensal.py com prova ao centavo) contra as guias
// e o cadastro: vw_rh_folha_conferencia_empresa e _pessoa. Só consulta. Lida na primeira vez que a aba abre.
const CG_PESOU = [['horas_extras', 'horas extras'], ['adicional_noturno', 'adicional noturno'], ['dez_por_cento', 'gratificações salão'],
                  ['confianca', 'gratificação de confiança'], ['faltas_valor', 'faltas descontadas'], ['adiantamento', 'adiantamento descontado']];
async function cgFolhaCarregar() {
  CARGOS.folha = null;
  try {
    const [emp, pes, arq] = await Promise.all([consultarTudo('vw_rh_folha_conferencia_empresa?select=*&order=competencia.desc,empresa'),
                                          consultarTudo('vw_rh_folha_conferencia_pessoa?select=*&order=competencia.desc,unidade,nome'),
                                          consultarTudo('rh_folha_mensal?select=competencia,arquivo&arquivo=ilike.PREVIA*').catch(() => [])]);
    // 05/11/2026 (RH): outubro entrou como PRÉVIA da contabilidade; a folha final regrava o mês. A prévia é marcada pelo arquivo.
    const previa = new Set(arq.map((x) => String(x.competencia).slice(0, 10)));
    // 05/11/2026 (RH): os dois quadros (por dentro até o líquido; por fora depois dele) e a validação da conferência
    const [quadro, pag, valid] = await Promise.all([
      consultarTudo('vw_rh_folha_quadro?select=*&order=competencia.desc,empresa,matricula').catch(() => null),
      consultarTudo('vw_rh_pagamento_mes?select=*&order=competencia.desc,empresa,nome,pessoa_id').catch(() => null),
      consultarTudo('rh_folha_validada?select=*&order=competencia').catch(() => [])]);
    // 05/11/2026 (dono, chat RH): correções para a contabilidade (lista + mensagem pronta) e horas base de cada um
    // 04/12/2026 [dono] ("da pra incluir o PL do AV o PL + 10% do SB da Jane e do Fabio na impressão da Hellen? pode ser a partir dessa
    // agora de novembro"; livro chat-frente-rh/respostas/pl-socios-na-impressao-da-hellen): plSocios = pró-labore dos sócios, do Saipos
    const [corr, corrTxt, hbase, plSocios] = await Promise.all([
      consultarTudo('vw_rh_folha_correcao?select=*&order=competencia.desc,empresa_cod,nome,chave').catch(() => null),
      // 05/11/2026 (dono): UMA mensagem só, separada por empresa, curta e dizendo o que fazer
      consultarTudo('vw_rh_folha_correcao_mensagem?select=*&order=competencia.desc').catch(() => null),
      consultarTudo('vw_rh_folha_horas_base?select=competencia,empresa_cod,matricula,carga,horas_normais,horas_ferias_afastamento,mes_cheio&order=competencia.desc,empresa_cod,matricula').catch(() => null),
      consultarTudo('vw_rh_pl_socios_impressao?select=*&order=competencia.desc,empresa,nome').catch(() => [])]);
    CARGOS.folha = { emp, pes, rub: {}, previa, quadro, pag, valid, corr, corrTxt, hbase, plSocios };
  } catch (e) { CARGOS.folha = { erro: e.message }; }
  if (CARGOS_F.aba === 'folha') renderModuloCargos();
}
function cgAbaFolha() {
  const F = CARGOS_F;
  if (CARGOS.folha === undefined) { cgFolhaCarregar(); return '<div class="contexto">Lendo a folha da contabilidade…</div>'; }
  if (CARGOS.folha === null) return '<div class="contexto">Lendo a folha da contabilidade…</div>';
  if (CARGOS.folha.erro) return `<div class="contexto">Não consegui ler a folha: ${cgEsc(CARGOS.folha.erro)}</div>`;
  const { emp, pes } = CARGOS.folha;
  const comps = [...new Set(emp.map((x) => String(x.competencia).slice(0, 10)))].sort().reverse();
  try { const v = sessionStorage.getItem('cg13'); if (v) { sessionStorage.removeItem('cg13'); F.folhaComp = v; } } catch (e) {}   // atalho do Envio (30/11)
  if (F.folhaComp === '13_1' || F.folhaComp === '13_2') return cgEnvio13Html(comps, F.folhaComp, 'folhaComp');
  if (!comps.length) return '<div class="contexto">Nenhuma folha fechada da contabilidade no banco ainda.</div>';
  const comp = comps.includes(F.folhaComp) ? F.folhaComp : comps[0];
  const E = emp.filter((x) => String(x.competencia).slice(0, 10) === comp);
  const P = pes.filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade));
  const ok = (a, b) => Math.abs(cgN(a) - cgN(b)) < 0.01;
  // 12/11/2026 (usabilidade 07/11, pconf): ordem nova — mês → importar (uma linha) → total a pagar e empresas → correções →
  // tabela → só por fora → validar no fim. O cartão da empresa fica com líquido, pessoas e ✓/✗ das guias; o detalhe vai no title.
  const guias = (x) => {
    const r = [x.fgts_guia != null ? ok(x.fgts_folha, x.fgts_guia) : null, x.consignado_guia != null ? ok(x.consignado_folha, x.consignado_guia) : null].filter((v) => v !== null);
    return !r.length ? '<span style="color:var(--tx-4);">guias: sem guia</span>' : r.every(Boolean) ? '<span style="color:var(--farol-ok);">guias ✓</span>' : '<span style="color:var(--farol-fora);font-weight:700;">guias ✗ não batem</span>';
  };
  const guiasTit = (x) => `proventos ${cgR0(x.proventos)} · FGTS folha ${cgR(x.fgts_folha)} × guia ${x.fgts_guia == null ? '—' : cgR(x.fgts_guia)} · consignado ${cgR(x.consignado_folha)} × ${x.consignado_guia == null ? '—' : cgR(x.consignado_guia)} · INSS da guia ${x.inss_guia == null ? '—' : cgR(x.inss_guia)}`;
  const tp = cgFolhaTotalPagar(comp);
  let h = `<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">${cgSelPeriodo('Mês', [...comps].sort().map((c) => [c, cgMesRot(c) + ((CARGOS.folha.previa || new Set()).has(c) ? ' (prévia)' : '')]).concat(CG_13_OPS), comp,
      "(v) => { CARGOS_F.folhaComp = v; CARGOS_F.folhaCol = null; CARGOS_F.folhaAberta = null; renderModuloCargos(); }")}
      ${cgBotaoPasso('🖨 Imprimir / PDF do pagamento', `cgImprimirFolha('${comp}')`, true)}</div>
    ${cgFolhaImportarHtml()}
    ${(CARGOS.folha.previa || new Set()).has(comp)
      ? `<div class="contexto" style="text-align:left; border-color:var(--farol-perto);"><b>${cgMesRot(comp)} é a prévia da contabilidade</b> — pode mudar quando a folha final chegar.</div>` : ''}
    <div class="cards">${tp === null ? '' : `<div class="card highlight" style="text-align:left;">
      <div class="card-lbl">Total a pagar no mês</div>
      <div class="card-val" style="font-size:20px;">${tp === undefined ? 'calculando…' : cgR(tp)}</div>
      <div class="card-pct">folha + só por fora</div></div>`}
    ${E.map((x) => `<div class="card ${cgLista(x.conferencia).length ? 'highlight' : 'neutral'}" style="text-align:left;" title="${cgEsc(guiasTit(x))}">
      <div class="card-lbl">${cgEsc(String(x.empresa).replace(/^\d+\s*-\s*/, ''))}</div>
      <div class="card-val" style="font-size:18px;">${cgR0(x.liquido)} <span style="font-size:12px;color:var(--tx-4);font-weight:600;">líquido · ${cgN(x.pessoas)} pessoas</span></div>
      <div class="card-pct">${guias(x)}${x.guia_vencimento ? ` · vence ${cgData(x.guia_vencimento)}` : ''}</div>
      ${cgLista(x.conferencia).length ? `<div style="font-size:11.5px;color:var(--farol-perto);margin-top:4px;">${cgLista(x.conferencia).map(cgEsc).join('<br>')}</div>` : ''}</div>`).join('')}</div>
    ${cgFolhaCorrecoesHtml(comp)}
    ${cgFiltroUnidade(CARGOS.pessoas)}`;
  // 05/11/2026 (dono, chat RH): "o que entra por dentro da folha até o líquido [...] e um quadro novo abaixo com o por fora"
  h += cgFolhaQuadroDentro(comp, P) + cgFolhaQuadroFora(comp) + cgFolhaValidacaoHtml(comp);
  return h;
}
// 12/11/2026: o "Total a pagar no mês" subiu para o topo — a MESMA conta que ficava embaixo do quadro "Só por fora"
// (cgFolhaQuadroForaCols: valor_a_pagar de quem tem folha + o A pagar de cada por fora). null = não se aplica; undefined = lendo.
function cgFolhaTotalPagar(comp) {
  const F = CARGOS_F, Rall = CARGOS.folha.pag;
  if (!Rall) return null;
  const soFora = (CARGOS.folha.quadro || []).some((x) => 'valor_a_pagar' in x);
  if (!soFora) return null;
  const R = Rall.filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade) && x.liquido_folha == null);
  if (!R.length) return null;
  if (CARGOS.adtFora === undefined) cgAdtForaCarregar();
  if (!CARGOS.adtFora) return undefined;
  const Q = (CARGOS.folha.quadro || []).filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade));
  return Q.reduce((a, x) => a + cgN(x.valor_a_pagar), 0) + R.reduce((a, x) => a + cgFfValores(cgFfDoMes(x, comp), x.bonificacao, x.valor_a_pagar).apagar, 0);
}
// ---- Conferência da folha em dois quadros + validação (RH 05/11/2026: 2026-11-05-rh-conferencia-dois-quadros.md e
// 2026-11-05-rh-validar-conferencia.md). Só depois de validar o robô atualiza o Saipos e a lista de pagamento (dono, 12:47).
const CG_Q_PROV = [['salario', 'Salário'], ['horas_extras', 'Horas extras'], ['noturno', 'Noturno'], ['gratif_salao', 'Gratif. salão'], ['gratif_confianca', 'Gratif. confiança'],
  ['ferias', 'Férias'], ['afastamento', 'Afastamento'], ['rescisao_proventos', 'Rescisão'], ['outros_proventos', 'Outros']];
const CG_Q_DESC = [['inss', 'INSS'], ['irrf', 'IRRF'], ['vt', 'VT'], ['adiantamento', 'Adiantamento'], ['adiant_ferias', 'Adiant. férias'], ['faltas', 'Faltas'],
  ['consignado', 'Consignado'], ['sindical', 'Sindical'], ['rescisao_descontos', 'Rescisão'], ['outros_descontos', 'Outros']];
function cgFolhaGrupo() {
  try { const g = JSON.parse(localStorage.getItem('cgFolhaGrupo') || 'null'); if (g && typeof g === 'object') return { prov: !!g.prov, desc: !!g.desc }; } catch (e) {}
  return { prov: false, desc: false };
}
function cgFolhaGrupoTroca(b) {
  const g = cgFolhaGrupo(); g[b] = !g[b];
  try { localStorage.setItem('cgFolhaGrupo', JSON.stringify(g)); } catch (e) {}
  renderModuloCargos();
}
// CORREÇÕES PARA A CONTABILIDADE (dono 05/11/2026: "as diferenças me manda em texto pra eu passar pra contabilidade [...] se houver
// erro deles, enviamos a correção, eles devolvem corrigida e vc confere"). A situação muda sozinha quando a folha é relida.
const CG_CORR_SIT = { 'A ENVIAR': 'var(--farol-perto)', 'ENVIADO': 'var(--tx-3)', 'CORRIGIDO': 'var(--farol-ok)', 'NÃO CORRIGIDO': 'var(--farol-fora)', 'NAO CORRIGIDO': 'var(--farol-fora)' };
function cgFolhaCorrecoesHtml(comp) {
  const C0 = (CARGOS.folha.corr || []).filter((x) => String(x.competencia).slice(0, 10) === comp);
  if (CARGOS.folha.corr === null) return '<div class="contexto">Não consegui ler as correções para a contabilidade (vw_rh_folha_correcao).</div>';
  if (!C0.length) return '';
  // 05/11/2026 (dono, chat RH): à contabilidade só vai ERRO PROVADO deles; o que depende de conferir na nossa ponta (Flash) é da Hellen
  const H = C0.filter((x) => x.para === 'HELLEN'), C = C0.filter((x) => x.para !== 'HELLEN');
  const T = (CARGOS.folha.corrTxt || []).filter((x) => String(x.competencia).slice(0, 10) === comp);
  const aEnviar = C.filter((x) => x.situacao === 'A ENVIAR').length;
  const sitTxt = (x) => x.situacao === 'ENVIADO' && x.enviado_em ? `ENVIADO em ${cgData(x.enviado_em)}` : /N[ÃA]O CORRIGIDO/.test(x.situacao) && x.folha_lida_em ? `NÃO CORRIGIDO (folha relida em ${cgData(x.folha_lida_em)})` : x.situacao;
  const quem = (x) => `${x.nome ? cgEsc(cgNome(x.nome)) : 'todos'}<div style="font-size:11px;color:var(--tx-4);">${cgEsc(String(x.empresa || '').replace(/^\d+\s*-\s*/, ''))}</div>`;
  let h = '';
  if (H.length) h += `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b>Conferir antes de mandar à contabilidade (${H.length})</b>
    <div id="tabelaCgCorrHellen" style="overflow-x:auto;margin-top:6px;"><table><thead><tr><th>Quem</th><th>O que aconteceu</th><th>O que fazer</th></tr></thead><tbody>
    ${H.map((x) => `<tr><td>${quem(x)}</td><td style="white-space:normal;min-width:200px;">${cgEsc(x.texto || x.item || '')}</td>
      <td style="white-space:normal;min-width:220px;font-weight:600;">${cgEsc(x.para_hellen || '')}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  if (!C.length) return h;
  h += `<div class="contexto" style="text-align:left;border-color:${aEnviar ? 'var(--farol-perto)' : 'var(--line)'};"><b>Erros da contabilidade (${C.length}${aEnviar ? ` · ${aEnviar} a enviar` : ''})</b>
    <div id="tabelaCgCorr" style="overflow-x:auto;margin-top:6px;"><table><thead><tr><th>Quem</th><th>O quê</th><th>Esperado</th><th>Na folha</th><th>Situação</th></tr></thead><tbody>
    ${C.map((x) => `<tr><td>${quem(x)}</td>
      <td style="white-space:normal;min-width:220px;">${cgEsc(x.texto || x.item || '')}</td><td>${cgEsc(x.esperado == null ? '–' : x.esperado)}</td><td>${cgEsc(x.na_folha == null ? '–' : x.na_folha)}</td>
      <td><span style="font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;border:1px solid ${CG_CORR_SIT[x.situacao] || 'var(--line)'};color:${CG_CORR_SIT[x.situacao] || 'var(--tx-3)'};white-space:nowrap;">${cgEsc(sitTxt(x))}</span></td></tr>`).join('')}
    </tbody></table></div>`;
  const M = T[0];
  if (M && M.texto) h += `<div style="margin-top:10px;"><b style="font-size:12.5px;">Mensagem para a contabilidade</b> (só o que falta corrigir)</div>
    <div style="margin-top:6px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;">
      <pre id="cgCorrTxt0" style="white-space:pre-wrap;font-family:inherit;font-size:12.5px;margin:0 0 8px;">${cgEsc(M.texto)}</pre>
      ${cgBotaoPasso('Copiar mensagem', 'cgFolhaCorrCopiar(0)', true)} ${cgBotaoPasso('Marquei como enviado', `cgFolhaCorrEnviada('${comp}',null)`, true)}</div>`;
  return h + '</div>';
}
async function cgFolhaCorrCopiar(i) {
  const el = document.getElementById('cgCorrTxt' + i);
  try { await navigator.clipboard.writeText(el ? el.textContent : ''); avisoAcao('ok', `✓ Mensagem copiada — às ${avisoHora()}. Cole no WhatsApp ou no e-mail da contabilidade e depois clique em "Marquei como enviado".`); }
  catch (e) { avisoAcao('erro', '✗ Não copiou. Selecione o texto com o mouse e copie.', () => cgFolhaCorrCopiar(i)); }
}
async function cgFolhaCorrEnviada(comp, emp) {
  avisoAcao('atencao', '… marcando como enviado');
  const r = await trRpcSeguro('rh_folha_correcao_marcar_enviada', { p_competencia: comp, p_empresa_cod: emp || null });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgFolhaCorrEnviada(comp, emp));
  const n = await r.json().catch(() => null);
  await cgFolhaCarregar();
  avisoAcao('ok', `✓ ${n != null ? `${n} ${Number(n) === 1 ? 'item marcado' : 'itens marcados'}` : 'Marcado'} como enviado à contabilidade — às ${avisoHora()}. Quando a folha corrigida voltar, a situação muda sozinha.`);
}
// IMPORTAR FOLHA (05/11/2026, proposta do RH 2026-11-05-rh-importar-folha-e-por-fora-sem-baixa-manual.md; dono: "igual temos no OFX")
// O PDF vai em base64 para rh_folha_arquivo; o robô do RH (5 em 5 min) lê, grava e responde em vw_rh_folha_importacao.
// 15/12/2026 [dono] (11:52: "tem que colocar os botões de importar a folha para conferencia, no conferencia da folha nas parcelas do 13º"):
// o mesmo botão e o mesmo histórico no 13º (tipo = '13_1' ou '13_2'); lá a leitura é na hora, sem o robô (cg13Importar)
function cgFolhaImportarHtml(tipo) {
  const t13 = tipo === '13_1' || tipo === '13_2';
  if (t13) { if (!CARGOS.imp13) CARGOS.imp13 = {}; if (CARGOS.imp13[tipo] === undefined) { CARGOS.imp13[tipo] = null; cg13ImpCarregar(tipo); } }
  else if (CARGOS.folhaImp === undefined) { CARGOS.folhaImp = null; cgFolhaImpCarregar(); }
  const L = ((t13 ? CARGOS.imp13[tipo] : CARGOS.folhaImp) || []).slice(0, 4);
  const em = (x) => x.enviado_em ? new Date(x.enviado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às') : '';
  const st = (x) => x.situacao === 'LENDO' ? `<span style="color:var(--farol-perto);font-weight:700;">⏳ ${x.resultado ? cgEsc(x.resultado) : 'lendo (até 5 min)'}</span>`
    : x.situacao === 'LIDA' ? `<span style="color:var(--farol-ok);font-weight:700;">✓ ${cgEsc(x.resultado || 'lida e gravada')}</span>`
    : `<span style="color:var(--farol-fora);font-weight:700;">✗ ${cgEsc(x.resultado || 'não lida')}</span>${t13 ? '' : ' — confira se é o Extrato Mensal da Folha e envie de novo'}`;
  const linha = (x) => `<div style="font-size:12.5px;margin-top:4px;">${cgEsc(x.nome || '')} <span style="color:var(--tx-4);">· ${cgEsc(String(x.quem || '').split('@')[0])} ${em(x)}</span> — ${st(x)}</div>`;
  // 12/11/2026 (usabilidade pconf): uma linha só — o botão e a última importação; as 4 últimas ficam no histórico recolhido
  const u = L[0];
  return `<div class="contexto" style="text-align:left;margin-bottom:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
    <label class="preset-btn" style="cursor:pointer;display:inline-block;" title="${t13 ? 'o Extrato ou os Recibos do 13º, um arquivo por empresa; a conferência aparece na hora' : 'o robô lê em até 5 min e a conferência atualiza sozinha'}">📄 Importar folha da contabilidade (PDF)
      <input type="file" accept=".pdf,application/pdf" multiple style="display:none;" onchange="${t13 ? `cg13Importar(this,'${tipo}')` : 'cgFolhaImportar(this)'}"></label>
    ${u ? `<span style="font-size:12.5px;">última: ${st(u)} <span style="color:var(--tx-4);">${em(u)}</span></span>` : ''}
    ${L.length ? `<details style="flex-basis:100%;"><summary style="cursor:pointer;font-size:12px;color:var(--tx-3);">histórico das importações (${L.length})</summary>${L.map(linha).join('')}</details>` : ''}</div>`;
}
async function cgFolhaImpCarregar() {
  try { const r = await trFetch('vw_rh_folha_importacao?select=id,nome,quem,enviado_em,atendido_em,ok,resultado,situacao&tipo=eq.MENSAL&order=enviado_em.desc,id.desc&limit=4');
    CARGOS.folhaImp =r.ok ? await r.json() : []; }
  catch (e) { CARGOS.folhaImp = []; }
  const lendo = CARGOS.folhaImp.some((x) => x.situacao === 'LENDO');
  if (CARGOS.folhaImpLendo && !lendo) { CARGOS.folhaImpLendo = false; await cgFolhaCarregar(); return; }
  CARGOS.folhaImpLendo = lendo;
  if (CARGOS_F.aba === 'folha') renderModuloCargos();
  clearTimeout(CARGOS.folhaImpT);
  if (lendo) CARGOS.folhaImpT = setTimeout(cgFolhaImpCarregar, 20000);
}
async function cgFolhaImportar(inp) {
  const arqs = [...inp.files]; inp.value = '';
  if (!arqs.length) return;
  const b64 = (f) => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => erro(new Error('não consegui ler ' + f.name)); r.readAsDataURL(f); });
  try {
    await rmbGarantirTokenValido();
    for (let i = 0; i < arqs.length; i++) {
      avisoAcao('enviando', `Enviando a folha ${arqs.length > 1 ? (i + 1) + ' de ' + arqs.length : ''} (${arqs[i].name})…`);
      if (arqs[i].size > 15000000) throw new Error(arqs[i].name + ' é grande demais para ser a folha');
      const conteudo = await b64(arqs[i]);
      const envia = () => fetch(`${SUPABASE_URL}/rest/v1/rh_folha_arquivo`, { method: 'POST', headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ nome: arqs[i].name, conteudo }) });
      let r = await envia();
      if (r.status === 401) { await rmbRenovarSeExpirado(r); r = await envia(); }
      if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    }
    avisoAcao('ok', `✓ ${arqs.length === 1 ? 'Folha enviada' : arqs.length + ' folhas enviadas'} às ${avisoHora()} — o robô lê em até 5 min; o resultado aparece no quadro de importação.`);
    CARGOS.folhaImpLendo = true;
    await cgFolhaImpCarregar();
  } catch (e) { avisoAcao('erro', '✗ Não consegui enviar a folha: ' + e.message + '. Tente de novo.'); }
}
// 27/11/2026 [dono] (17:52/17:59: "só precisamos do botão lá pra ela subir os arquivos"; RH): o txt da Flash (Domínio), um por empresa,
// vai pelo MESMO caminho do Importar folha (rh_folha_arquivo, base64); o robô do RH (5 em 5 min) responde em vw_rh_folha_importacao
function cgFlashTxtHtml() {
  if (CARGOS.flashImp === undefined) { CARGOS.flashImp = null; cgFlashTxtCarregar(); }
  const L = (CARGOS.flashImp || []).slice(0, 6);
  const em = (x) => x.enviado_em ? new Date(x.enviado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às') : '';
  const st = (x) => x.situacao === 'LENDO' ? `<span style="color:var(--farol-perto);font-weight:700;">⏳ ${x.resultado ? cgEsc(x.resultado) : 'lendo (até 5 min)'}</span>`
    : x.situacao === 'LIDA' ? `<span style="color:var(--farol-ok);font-weight:700;">✓ ${cgEsc(x.resultado || 'recebido e gravado')}</span>`
    : `<span style="color:var(--farol-fora);font-weight:700;">✗ ${cgEsc(x.resultado || 'não lido')}</span>`;
  return `<div class="contexto" style="text-align:left;margin-bottom:10px;">
    <div style="font-size:12.5px;color:var(--tx-3);margin-bottom:6px;">Na Flash: <b>Controle de jornada › Integrações › Domínio › Exportar arquivo</b> (uma vez por empresa: 413 Ahú, 944 FF São Braz, 945 FF Água Verde; Período fechado = o mês; verbas "Exportação para contabilidade"). Depois de "Arquivos para baixar", suba os 3 aqui.</div>
    <label class="preset-btn active" style="cursor:pointer;display:inline-block;" title="o robô lê em até 5 min">📄 Enviar o arquivo da Flash (.txt)
      <input type="file" accept=".txt,text/plain" multiple style="display:none;" onchange="cgFlashTxtEnviar(this)"></label>
    ${L.map((x) => `<div style="font-size:12.5px;margin-top:4px;">${cgEsc(x.nome || '')} <span style="color:var(--tx-4);">· ${cgEsc(String(x.quem || '').split('@')[0])} ${em(x)}</span> — ${st(x)}</div>`).join('')}</div>`;
}
async function cgFlashTxtCarregar() {
  try { const r = await trFetch('vw_rh_folha_importacao?select=id,nome,quem,enviado_em,atendido_em,ok,resultado,situacao&nome=ilike.*.txt&order=enviado_em.desc,id.desc&limit=6');
    CARGOS.flashImp = r.ok ? await r.json() : []; }
  catch (e) { CARGOS.flashImp = []; }
  const lendo = CARGOS.flashImp.some((x) => x.situacao === 'LENDO');
  if (CARGOS.flashLendo && !lendo) { CARGOS.flashLendo = false; CARGOS.envio = undefined; }   // leu: relê o fechamento do mês
  CARGOS.flashLendo = lendo;
  if (CARGOS_F.aba === 'envio') renderModuloCargos();
  clearTimeout(CARGOS.flashT);
  if (lendo) CARGOS.flashT = setTimeout(cgFlashTxtCarregar, 20000);
}
async function cgFlashTxtEnviar(inp) {
  const arqs = [...inp.files]; inp.value = '';
  if (!arqs.length) return;
  const b64 = (f) => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => erro(new Error('não consegui ler ' + f.name)); r.readAsDataURL(f); });
  try {
    await rmbGarantirTokenValido();
    for (let i = 0; i < arqs.length; i++) {
      if (!/\.txt$/i.test(arqs[i].name)) throw new Error(arqs[i].name + ' não é o .txt da Flash');
      if (arqs[i].size > 15000000) throw new Error(arqs[i].name + ' é grande demais para ser o arquivo da Flash');
      avisoAcao('enviando', `Enviando ${arqs.length > 1 ? (i + 1) + ' de ' + arqs.length + ' ' : ''}(${arqs[i].name})…`);
      const conteudo = await b64(arqs[i]);
      const envia = () => fetch(`${SUPABASE_URL}/rest/v1/rh_folha_arquivo`, { method: 'POST', headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ nome: arqs[i].name, conteudo }) });
      let r = await envia();
      if (r.status === 401) { await rmbRenovarSeExpirado(r); r = await envia(); }
      if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    }
    avisoAcao('ok', `✓ ${arqs.length === 1 ? 'Arquivo enviado' : arqs.length + ' arquivos enviados'} às ${avisoHora()} — o robô lê em até 5 min; a resposta aparece embaixo do botão.`);
    CARGOS.flashLendo = true;
    await cgFlashTxtCarregar();
  } catch (e) { avisoAcao('erro', '✗ Não consegui enviar: ' + e.message + '. Tente de novo.'); }
}
function cgFolhaValidacaoHtml(comp) {
  const v = (CARGOS.folha.valid || []).find((x) => String(x.competencia).slice(0, 10) === comp);
  if (v) return `<div class="contexto" style="text-align:left;border-color:var(--farol-ok);margin-top:14px;"><b style="color:var(--farol-ok);">✓ Conferência validada por ${cgEsc(cgNome(String(v.validado_por || '').split('@')[0]))} em ${cgEsc(cgEnvQuando(v.validado_em))}.</b>
    ${v.obs ? `<span style="color:var(--tx-3);">${cgEsc(v.obs)}</span>` : ''} O robô já pode atualizar o Saipos e a lista de pagamento.
    <a href="javascript:void(0)" onclick="if(confirm('Desfazer a validação de ${cgEsc(cgMesRot(comp))}? O robô para de atualizar o Saipos e a lista de pagamento até validar de novo.'))cgFolhaValidar('${comp}',false)" style="color:var(--tx-4);margin-left:6px;">desfazer</a></div>`;
  return `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);margin-top:14px;"><b>Conferência de ${cgEsc(cgMesRot(comp))} ainda não validada.</b>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px;">
      <input id="cgFolhaObs" type="text" placeholder="observação (opcional)" style="flex:1 1 220px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
      ${cgBotaoPasso('Validar e liberar o robô (Saipos e lista de pagamento)', `cgFolhaValidar('${comp}',true)`)}</div></div>`;
}
async function cgFolhaValidar(comp, sim) {
  const el = document.getElementById('cgFolhaObs'), obs = sim && el ? el.value.trim() || null : null;
  avisoAcao('atencao', sim ? '… validando a conferência (não feche a tela)' : '… desfazendo a validação');
  const r = await trRpcSeguro('rh_folha_validar', { p_competencia: comp, p_validar: sim, p_obs: obs });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgFolhaValidar(comp, sim));
  await cgFolhaCarregar();
  avisoAcao('ok', sim ? `✓ Conferência de ${cgMesRot(comp)} validada às ${avisoHora()}: o robô já pode atualizar o Saipos e a lista de pagamento.` : `✓ Validação de ${cgMesRot(comp)} desfeita às ${avisoHora()}.`);
}
function cgFolhaQuadroDentro(comp, Pconf) {
  const F = CARGOS_F, Qall = CARGOS.folha.quadro;
  if (!Qall) return '<div class="contexto">Não consegui ler o quadro da folha (vw_rh_folha_quadro).</div>';
  const conf = new Map(Pconf.map((x) => [`${x.empresa}|${x.matricula}`, cgLista(x.conferencia)]));
  const alertas = (x) => (conf.get(`${x.empresa}|${x.matricula}`) || []).concat(x.fecha === false ? ['as rubricas não somam o extrato'] : [],
    cgLista(x.rubricas_sem_grupo).map((r) => 'rubrica nova: ' + r), x.conferir_texto ? [x.conferir_texto] : []);
  // 06/11/2026 (dono 14:19): sócios (Fabio e Jane, vínculo diretor) recebem tudo no pró-labore — fora do quadro e dos totais
  const Q = Qall.filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade) && !(x.vinculo && /diretor/i.test(x.vinculo)));
  // 05/11/2026 (dono): "um agrupar igual do excel" — fechado (padrão) mostra só o total do bloco; a escolha fica guardada
  const G = cgFolhaGrupo();
  const PV = G.prov ? CG_Q_PROV.filter(([k]) => Q.some((x) => cgN(x[k]))) : [], DS = G.desc ? CG_Q_DESC.filter(([k]) => Q.some((x) => cgN(x[k]))) : [];
  // horas base (dono: "pegar os erros da contabilidade"): normais + férias/afastamento contra a carga do contrato
  const HB = new Map((CARGOS.folha.hbase || []).filter((h) => String(h.competencia).slice(0, 10) === comp).map((h) => [`${h.empresa_cod}|${h.matricula}`, h]));
  const temHB = HB.size > 0;
  const hbCel = (x) => {
    if (!temHB) return '';
    const h = HB.get(`${String(x.empresa).slice(0, 3)}|${x.matricula}`);
    if (!h) return '<td style="color:var(--tx-5);">–</td>';
    const fz = (v) => { const n = cgN(v); return Number.isInteger(n) ? String(n) : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }); };
    const tot = cgN(h.horas_normais) + cgN(h.horas_ferias_afastamento), ok = Math.abs(tot - cgN(h.carga)) < 0.01;
    const marca = h.mes_cheio === false ? '' : ok ? ' <span style="color:var(--farol-ok);">✓</span>' : ' <span style="color:var(--farol-fora);font-weight:700;">✗</span>';
    return `<td title="normais ${fz(h.horas_normais)} + férias/afastamento ${fz(h.horas_ferias_afastamento)} · carga ${fz(h.carga)}${h.mes_cheio === false ? ' · entrou ou saiu no mês' : ''}" style="${!ok && h.mes_cheio !== false ? 'color:var(--farol-fora);' : ''}">${fz(tot)}/${fz(h.carga)}${marca}</td>`;
  };
  const nConf = Q.filter((x) => alertas(x).length).length;
  const vis = Q.filter((x) => F.folhaCol !== 'conf' || alertas(x).length);
  const v0 = (v) => cgN(v) ? cgR(v) : '<span style="color:var(--tx-5);">–</span>';
  const soma = (arr, k) => arr.reduce((a, x) => a + cgN(x[k]), 0);
  // 05/11/2026 (dono, ajuste): "os por fora entrar na mesma tabela após o líquido CLT, a soma final que a Hellen deve pagar
  // para cada um seria o CLT + os por fora" — combinado · empréstimo/vale · bonificação → A pagar (vw_rh_folha_quadro)
  const comFora = Q.some((x) => 'valor_a_pagar' in x);
  const ncol = PV.length + DS.length + 5 + (comFora ? 4 : 0) + (temHB ? 1 : 0);
  const foraTot = (arr) => comFora ? `<td>${cgR(soma(arr, 'acrescimo_combinado'))}</td><td>− ${cgR(soma(arr, 'desconto_emprestimo'))}</td><td>${cgR(soma(arr, 'bonificacao'))}</td><td>${cgR(soma(arr, 'valor_a_pagar'))}</td>` : '';
  // 12/11/2026 (usabilidade pconf): a coluna Conferir veio para logo depois do Nome, para o aviso ficar à vista sem rolar
  const linhaTot = (rot, arr, cls) => `<tr class="${cls}"><td>${rot}</td><td></td>${temHB ? '<td></td>' : ''}${PV.map(([k]) => `<td>${cgR(soma(arr, k))}</td>`).join('')}<td>${cgR(soma(arr, 'proventos'))}</td>
    ${DS.map(([k]) => `<td>${cgR(soma(arr, k))}</td>`).join('')}<td>${cgR(soma(arr, 'descontos'))}</td><td>${cgR(soma(arr, 'liquido'))}</td>${foraTot(arr)}</tr>`;
  const socio = (x) => x.vinculo && /diretor/i.test(x.vinculo), saiu = (x) => /demiti|rescis|deslig/i.test(String(x.situacao || ''));
  const foraCel = (x) => {
    if (!comFora) return '';
    if (socio(x)) return '<td colspan="4" style="color:var(--tx-4);">sócio: pró-labore, sem por fora</td>';
    if (x.valor_a_pagar == null && saiu(x)) return '<td colspan="4" style="color:var(--tx-4);">saiu: a rescisão paga</td>';
    return `<td>${v0(x.acrescimo_combinado)}${x.combinado_tipo ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;min-width:140px;">${x.combinado_tipo === 'TOTAL' ? 'total combinado' : 'acréscimo fixo'}${x.combinado_motivo ? ' — ' + cgEsc(x.combinado_motivo) : ''}</div>` : ''}</td>
      <td>${cgN(x.desconto_emprestimo) ? '− ' + cgR(x.desconto_emprestimo) : v0(0)}${x.desconto_detalhe ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;">${cgEsc(x.desconto_detalhe)}</div>` : ''}</td>
      <td>${v0(x.bonificacao)}</td><td style="font-weight:700;">${x.valor_a_pagar == null ? '–' : cgR(x.valor_a_pagar)}</td>`;
  };
  let h = `<div class="section-label" style="margin-top:14px;">${comFora ? 'Folha da contabilidade e o que a Hellen paga a cada um' : 'Folha da contabilidade (por dentro) — até o líquido'}</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px;align-items:center;">${nConf
      ? `<button type="button" class="preset-btn ${F.folhaCol === 'conf' ? 'active' : ''}" style="border-color:var(--farol-perto);" onclick="CARGOS_F.folhaCol=CARGOS_F.folhaCol==='conf'?null:'conf';renderModuloCargos()" title="filtra a tabela: só as pessoas com algum aviso na coluna Conferir">${F.folhaCol === 'conf' ? `mostrando só as ${nConf} com aviso ✕` : `mostrar só as ${nConf} pessoas com aviso em "Conferir"`}</button>`
      : '<span style="font-size:12px;color:var(--farol-ok);">✓ todas as rubricas entraram e cada pessoa fecha com o extrato</span>'}</div>
    <div id="tabelaCgFolha" style="overflow-x:auto;"><table><thead>
      <tr><th rowspan="2">Nome</th><th rowspan="2">Conferir</th>${temHB ? '<th rowspan="2" title="horas normais + férias/afastamento na folha, contra a carga do contrato">Horas base</th>' : ''}<th colspan="${PV.length + 1}" style="text-align:center;cursor:pointer;" title="${G.prov ? 'fechar' : 'abrir'} o bloco" onclick="cgFolhaGrupoTroca('prov')">${G.prov ? '⊟' : '⊞'} Proventos</th><th colspan="${DS.length + 1}" style="text-align:center;cursor:pointer;" title="${G.desc ? 'fechar' : 'abrir'} o bloco" onclick="cgFolhaGrupoTroca('desc')">${G.desc ? '⊟' : '⊞'} Descontos</th><th rowspan="2">Líquido CLT</th>${comFora ? '<th colspan="4" style="text-align:center;">Depois do líquido</th>' : ''}</tr>
      <tr>${PV.map(([, r]) => `<th>${r}</th>`).join('')}<th>${G.prov ? 'Total' : 'Proventos'}</th>${DS.map(([, r]) => `<th>${r}</th>`).join('')}<th>${G.desc ? 'Total' : 'Descontos'}</th>${comFora ? '<th>Combinado</th><th>Empréstimo / vale</th><th>Bonificação</th><th>A pagar</th>' : ''}</tr></thead><tbody>`;
  const emps = [...new Set(vis.map((x) => x.empresa))];
  emps.forEach((e) => {
    const lin = vis.filter((x) => x.empresa === e).sort((a, b) => String(a.nome || a.apelido).localeCompare(String(b.nome || b.apelido)));
    h += `<tr class="sub"><td colspan="${ncol}"><b>${cgEsc(String(e).replace(/^\d+\s*-\s*/, ''))}</b></td></tr>`;
    lin.forEach((x) => {
      const k = `${x.empresa}|${x.matricula}`, ab = F.folhaAberta === k, al = alertas(x);
      const sit = String(x.situacao || '').toLowerCase();
      h += `<tr style="cursor:pointer;" onclick='cgFolhaAbrir(${cgEsc(JSON.stringify(k))})'>
        <td>${ab ? '▾' : '▸'} ${cgEsc(cgNome(x.nome || x.apelido))}${cg13Chip(x.pessoa_id, x.nome, comp)} <span style="font-size:11px;color:var(--tx-5);">${cgEsc(x.unidade || '')}${sit && sit !== 'trabalhando' ? ' · ' + cgEsc(sit) : ''}${x.vinculo && /diretor/i.test(x.vinculo) ? ' · sócio' : ''}</span></td>
        <td style="font-size:11.5px;color:var(--farol-perto);white-space:normal;min-width:160px;"${x.saipos_salario != null ? ` title="título de salário no Saipos: ${cgR(x.saipos_salario)}"` : ''}>${al.map(cgEsc).join('<br>')}</td>${hbCel(x)}
        ${PV.map(([kk]) => `<td>${v0(x[kk])}</td>`).join('')}<td style="font-weight:600;">${cgR(x.proventos)}</td>
        ${DS.map(([kk]) => `<td>${v0(x[kk])}</td>`).join('')}<td style="font-weight:600;">${cgR(x.descontos)}</td>
        <td style="font-weight:700;">${cgR(x.liquido)}</td>${foraCel(x)}</tr>
        ${ab ? `<tr><td colspan="${ncol}">${cgFolhaRubHtml(x)}</td></tr>` : ''}`;
    });
    h += linhaTot(`Subtotal ${cgEsc(String(e).replace(/^\d+\s*-\s*/, ''))}`, lin, 'sub');
  });
  h += `</tbody><tfoot>${linhaTot(`Total · ${vis.length} ${vis.length === 1 ? 'pessoa' : 'pessoas'}`, vis, 'liq')}</tfoot></table></div>`;
  return h;
}
// 05/11/2026 (dono 19:47): a conta de quem é por fora, campo a campo até o valor pago (proposta 2026-11-05-rh-rita-conta-detalhada)
function cgFfDoMes(x, comp) {
  if (x.liquido_folha != null) return null;
  if (CARGOS.adtFora === undefined) { cgAdtForaCarregar(); return null; }
  const nm = String(x.nome || '').trim().toUpperCase();
  return (CARGOS.adtFora || []).find((y) => String(y.nome || '').trim().toUpperCase() === nm && String(y.mes).slice(0, 10) === comp) || null;
}
function cgFfDescontos(ff) {   // vw_rh_a_descontar: a parcela da dívida que cai neste pagamento e os descontos marcados para depois
  const pn = String(ff.nome || '').trim().toUpperCase().split(/\s+/)[0], ven = String(ff.vence_saldo || '').slice(0, 10), mesV = ven.slice(0, 7);
  const D = (CARGOS.ffDescontar || []).filter((y) => String(y.colaborador || '').trim().toUpperCase() === pn && String(y.mes).slice(0, 7) === mesV);
  const divida = D.find((y) => y.credor !== 'EMPRESA' && String(y.data_desconto).slice(0, 10) <= ven) || null;
  const fora = D.filter((y) => String(y.data_desconto).slice(0, 10) > ven);
  return { divida, fora };
}
// 05/11/2026 (dono 19:52): "por coluna, cada coluna traz um numero e compoem o valor na horizontal" — a mesma régua na
// Conferência (Só por fora) e na aba Cálculos por fora. Sinal: 1 soma, −1 desconta, 0 resultado; o ajuste leva o próprio sinal.
const CG_FF_COLS = [['salario', 'Salário', 1], ['gratificacao_fixa', 'Gratif. fixa', 1], ['gratificacao_salao', 'Gratif. salão', 1], ['ajuste', 'Ajuste', 1],
  ['vale_transporte', '(−) VT', -1], ['desconto_consumo', '(−) Consumo', -1], ['adiantamento', '(−) Adiantamento', -1], ['desconto_divida', '(−) Reembolso / dívida', -1],
  ['saldo', '= Saldo por fora', 0], ['bonif', '(+) Bonificação', 1], ['apagar', '= A pagar', 0]];
function cgFfValores(ff, bonif, aPagar) {   // {chave: número} de uma linha; sem ff (não achou o mês) só o que o pagamento traz
  const o = {}; CG_FF_COLS.forEach(([k]) => { o[k] = ff && k in ff ? cgN(ff[k]) : 0; });
  o.bonif = cgN(bonif); o.apagar = aPagar != null ? cgN(aPagar) : o.saldo + o.bonif; return o;
}
function cgFfCelulas(ff, V, extraAPagar) {
  const sub = (t) => t ? `<div style="font-size:11px;font-weight:400;color:var(--tx-4);white-space:normal;">${t}</div>` : '';
  const pd = ff ? cgFfDescontos(ff).divida : null;
  return CG_FF_COLS.map(([k, , sg]) => {
    const v = V[k], neg = sg < 0 || (k === 'ajuste' && v < 0);
    const num = v ? `${neg ? '− ' : ''}${cgR(Math.abs(v))}` : '<span style="color:var(--tx-5);">–</span>';
    let s = '';
    if (ff && k === 'salario' && Number(ff.dias) < 30) s = `${ff.dias}/30 dias`;
    if (ff && k === 'adiantamento' && v) s = ff.adiantamento_pago_em ? `pago ${cgDiaMes(String(ff.adiantamento_pago_em))}` : ff.vence_adiantamento ? `vence ${cgDiaMes(String(ff.vence_adiantamento))}` : '';
    if (ff && k === 'desconto_divida' && v) s = pd ? `${cgEsc(cgNome(pd.credor))} ${pd.parcela}/${pd.parcelas_no_plano}` : '';
    if (k === 'apagar' && ff && ff.vence_saldo && !extraAPagar) s = `vence ${cgDiaMes(String(ff.vence_saldo))}`;
    const tit = ff && k === 'ajuste' && ff.ajuste_motivo ? ` title="${cgEsc(ff.ajuste_motivo)}"` : ff && k === 'desconto_divida' && ff.desconto_divida_motivo ? ` title="${cgEsc(ff.desconto_divida_motivo)}"` : '';
    return `<td${tit}${sg === 0 ? ' style="font-weight:700;"' : ''}>${num}${sub(s)}${k === 'apagar' ? extraAPagar || '' : ''}</td>`;
  }).join('');
}
function cgFfTotais(Vs) {
  return CG_FF_COLS.map(([k, , sg]) => { const v = Vs.reduce((a, V) => a + V[k], 0), neg = sg < 0 || (k === 'ajuste' && v < 0);
    return `<td>${v ? `${neg ? '− ' : ''}${cgR(Math.abs(v))}` : '–'}</td>`; }).join('');
}
function cgFfRecibos(ff, mes) {
  if (!ff) return '';
  const b = [];
  if (ff.adiantamento_pago_em) b.push(`<button type="button" class="preset-btn" style="margin:2px 4px 0 0;" onclick="ffReciboAbrir(${ff.pessoa_id},'${mes}','ADIANTAMENTO')">🧾 Adiantamento</button>`);
  if (ff.saldo_pago_em) b.push(`<button type="button" class="preset-btn" style="margin:2px 4px 0 0;" onclick="ffReciboAbrir(${ff.pessoa_id},'${mes}','SALDO')">🧾 Saldo</button>`);
  return b.join('');
}
function cgFolhaQuadroForaCols(comp, R) {
  if (CARGOS.adtFora === undefined) cgAdtForaCarregar();
  if (!CARGOS.adtFora) return '<div class="section-label" style="margin-top:18px;">Só por fora (sem registro)</div><div class="contexto">Lendo a conta de quem é por fora…</div>';
  const F = CARGOS_F, mp = R.find((x) => x.mes_pagamento) || {};
  const Q = (CARGOS.folha.quadro || []).filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade));
  const L = R.map((x) => { const ff = cgFfDoMes(x, comp); return { x, ff, V: cgFfValores(ff, x.bonificacao, x.valor_a_pagar) }; });
  const totPagina = Q.reduce((a, x) => a + cgN(x.valor_a_pagar), 0) + L.reduce((a, l) => a + l.V.apagar, 0);
  const nc = CG_FF_COLS.length + 2;
  let h = `<div class="section-label" style="margin-top:18px;">Só por fora (sem registro)${mp.mes_pagamento ? ` — paga em ${cgEsc(cgMesRot(mp.mes_pagamento))}` : ''}</div>
    <div id="tabelaCgFora" style="overflow-x:auto;"><table><thead><tr><th>Nome</th>${CG_FF_COLS.map(([, r]) => `<th>${r}</th>`).join('')}<th>Conferir</th></tr></thead><tbody>`;
  [...new Set(L.map((l) => l.x.empresa))].forEach((e) => {
    const G = L.filter((l) => l.x.empresa === e);
    h += `<tr class="sub"><td colspan="${nc}"><b>${cgEsc(e)}</b></td></tr>`;
    G.forEach(({ x, ff, V }) => {
      const extra = x.saiu ? '<div style="font-size:11px;font-weight:400;color:var(--tx-4);">saiu: a rescisão paga</div>'
        : ff ? `<div style="font-size:11px;font-weight:400;color:var(--tx-4);">${ffSituacaoTxt(ff, 'SALDO')}</div>${ff.saldo_pago_em ? `<button type="button" class="preset-btn" style="margin-top:4px;" onclick="ffReciboAbrir(${ff.pessoa_id},'${comp}','SALDO')">🧾 Recibo</button>` : ''}` : '';
      const fora = ff ? cgFfDescontos(ff).fora : [];
      h += `<tr><td>${cgEsc(cgNome(x.nome))}${cg13Chip(x.pessoa_id, x.nome, comp)} <span style="font-size:11px;color:var(--tx-5);">${cgEsc(x.unidade || '')}</span></td>${cgFfCelulas(ff, V, extra)}
        <td style="font-size:11.5px;white-space:normal;min-width:170px;" title="título de salário no Saipos: ${x.saipos_salario == null ? 'nenhum' : cgR(x.saipos_salario)}"><span style="color:var(--farol-perto);">${cgEsc(x.conferir_texto || '')}</span>
          ${fora.map((y) => `<div style="color:var(--tx-5);">${cgEsc(String(y.descricao || '').toLowerCase())} ${cgR(y.valor)}: desconto marcado para ${cgDiaMes(String(y.data_desconto))}, fora deste pagamento</div>`).join('')}</td></tr>`;
    });
    h += `<tr class="sub"><td>Subtotal ${cgEsc(e)}</td>${cgFfTotais(G.map((l) => l.V))}<td></td></tr>`;
  });
  // 12/11/2026: o "Total a pagar no mês" (totPagina) subiu para o cartão do topo da tela (cgFolhaTotalPagar)
  return h + `</tbody><tfoot><tr class="liq"><td>Total · ${L.length} ${L.length === 1 ? 'pessoa' : 'pessoas'}</td>${cgFfTotais(L.map((l) => l.V))}<td></td></tr></tfoot></table></div>`;
}
// Cálculos da folha › Cálculos por fora (05/11/2026, dono 19:52): o histórico mês a mês de quem é por fora, só leitura
function cgAbaFfCalc() {
  if (CARGOS.adtFora === undefined) { cgAdtForaCarregar(); return '<div class="contexto">Lendo os cálculos por fora…</div>'; }
  if (!CARGOS.adtFora) return '<div class="contexto">Lendo os cálculos por fora…</div>';
  const F = CARGOS_F, M = CARGOS.adtFora.filter((x) => !x.futuro && (!F.unidade || x.unidade === F.unidade));
  if (!M.length) return `${cgFiltroUnidade(CARGOS.pessoas)}<div class="contexto">Ninguém por fora com mês calculado.</div>`;
  const d10 = (v) => String(v || '').slice(0, 10);
  // 12/11/2026 (usabilidade, pcalc): uma grade só do mês escolhido; clicar no nome abre o histórico da pessoa
  const comV = (ff) => { const mes = d10(ff.mes), pid = ff.pessoa_id, nm = String(ff.nome || '').trim().toUpperCase();
    const pg = (CARGOS.ffPag || []).find((y) => d10(y.competencia) === mes && (y.pessoa_id === pid || String(y.nome || '').trim().toUpperCase() === nm));
    return { ff, mes, V: cgFfValores(ff, pg ? pg.bonificacao : 0, pg ? pg.valor_a_pagar : null) }; };
  const pago = (ff) => `<td style="font-size:11.5px;white-space:normal;min-width:150px;"><div>adiant.: ${ffSituacaoTxt(ff, 'ADIANTAMENTO')}</div><div>saldo: ${ffSituacaoTxt(ff, 'SALDO')}</div></td>`;
  const recibo = (ff, mes) => `<td>${cgFfRecibos(ff, mes) || '<span style="color:var(--tx-5);">–</span>'}</td>`;
  const meses = [...new Set(M.map((x) => d10(x.mes)))].sort().reverse();
  const mes = meses.includes(F.ffMes) ? F.ffMes : meses[0];
  const Ls = M.filter((x) => d10(x.mes) === mes).sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''))).map(comV);
  const aberta = F.ffPessoa != null && Ls.find((l) => String(l.ff.pessoa_id) === String(F.ffPessoa));
  let h = `${cgFiltroUnidade(CARGOS.pessoas)}${cgSelPeriodo('Mês', meses.slice().sort().map((m) => [m, cgMesRot(m)]), mes, "(v) => { CARGOS_F.ffMes = v; CARGOS_F.ffPessoa = null; renderModuloCargos(); }")}
    ${mes ? cgPassos([['calculado', true], cgCalcValidado('POR_FORA', mes)]) + cgCalcHtml('POR_FORA', mes) : ''}
    <div id="tabelaCgFfCalc" style="overflow-x:auto;"><table><thead><tr><th>Nome</th>${CG_FF_COLS.map(([, r]) => `<th>${r}</th>`).join('')}<th>Pago</th><th>Recibo</th></tr></thead><tbody>
    ${Ls.map(({ ff, mes: m, V }) => { const ab = aberta && aberta.ff === ff;
      return `<tr><td style="cursor:pointer;" onclick="CARGOS_F.ffPessoa=${ab ? 'null' : `'${cgEsc(String(ff.pessoa_id))}'`};renderModuloCargos()"><b>${ab ? '▾' : '▸'} ${cgEsc(cgNome(ff.nome))}</b><div style="font-size:11px;color:var(--tx-4);">${cgEsc(ff.unidade || '')} · conta ${cgEsc(ff.conta || '–')}</div></td>${cgFfCelulas(ff, V)}${pago(ff)}${recibo(ff, m)}</tr>`; }).join('')}
    </tbody><tfoot><tr class="liq"><td>Total · ${Ls.length} ${Ls.length === 1 ? 'pessoa' : 'pessoas'}</td>${cgFfTotais(Ls.map((l) => l.V))}<td colspan="2"></td></tr></tfoot></table></div>`;
  if (!aberta) return h;
  const pid = aberta.ff.pessoa_id;
  const H = M.filter((x) => String(x.pessoa_id) === String(pid)).sort((a, b) => d10(a.mes).localeCompare(d10(b.mes))).map(comV);
  return h + `<div class="section-label" style="margin-top:14px;">Histórico de ${cgEsc(cgNome(aberta.ff.nome))} <span style="font-weight:400;color:var(--tx-4);">· sem registro · sai da conta ${cgEsc(aberta.ff.conta || '–')}</span></div>
    <div id="tabelaCgFfHist" style="overflow-x:auto;"><table><thead><tr><th>Mês</th>${CG_FF_COLS.map(([, r]) => `<th>${r}</th>`).join('')}<th>Pago</th><th>Recibo</th></tr></thead><tbody>
    ${H.map(({ ff, mes: m, V }) => `<tr><td><b>${cgEsc(cgMesRot(m))}</b></td>${cgFfCelulas(ff, V)}${pago(ff)}${recibo(ff, m)}</tr>`).join('')}
    </tbody><tfoot><tr class="liq"><td>Total · ${H.length} ${H.length === 1 ? 'mês' : 'meses'}</td>${cgFfTotais(H.map((l) => l.V))}<td colspan="2"></td></tr></tfoot></table></div>`;
}
function cgFolhaQuadroFora(comp) {
  const F = CARGOS_F, Rall = CARGOS.folha.pag;
  if (!Rall) return '<div class="contexto">Não consegui ler o pagamento do mês (vw_rh_pagamento_mes).</div>';
  // 05/11/2026 (dono): "no quadro abaixo somente o que for por fora" — quem tem folha já está na tabela de cima
  const soFora = (CARGOS.folha.quadro || []).some((x) => 'valor_a_pagar' in x);
  const R = Rall.filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade) && (!soFora || x.liquido_folha == null));
  if (!R.length) return '';
  if (soFora) return cgFolhaQuadroForaCols(comp, R);
  const mp = R.find((x) => x.mes_pagamento) || {};
  const v0 = (v, neg) => cgN(v) ? (neg ? '− ' : '') + cgR(v) : '<span style="color:var(--tx-5);">–</span>';
  const soma = (arr, k) => arr.reduce((a, x) => a + cgN(x[k]), 0);
  const tot = (rot, arr, cls) => `<tr class="${cls}"><td>${rot}</td><td>${cgR(soma(arr, 'liquido_folha'))}</td><td>${cgR(soma(arr, 'acrescimo_combinado'))}</td><td>${cgR(soma(arr, 'saldo_fora'))}</td>
    <td>− ${cgR(soma(arr, 'desconto_emprestimo'))}</td><td>${cgR(soma(arr, 'bonificacao'))}</td><td>${cgR(soma(arr, 'valor_a_pagar'))}</td><td></td></tr>`;
  const Q = (CARGOS.folha.quadro || []).filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade));
  const totPagina = soFora ? Q.reduce((a, x) => a + cgN(x.valor_a_pagar), 0) + soma(R, 'valor_a_pagar') : null;
  let h = `<div class="section-label" style="margin-top:18px;">${soFora ? 'Só por fora (sem registro)' : 'Depois do líquido (por fora)'}${mp.mes_pagamento ? ` — paga em ${cgEsc(cgMesRot(mp.mes_pagamento))}` : ''}</div>
    <div id="tabelaCgFora" style="overflow-x:auto;"><table><thead><tr><th>Nome</th><th>Líquido da folha</th><th>Acréscimo combinado</th><th>Saldo por fora</th><th>Empréstimo / vale</th><th>Bonificação</th><th>A pagar</th><th>Conferir</th></tr></thead><tbody>`;
  [...new Set(R.map((x) => x.empresa))].forEach((e) => {
    const lin = R.filter((x) => x.empresa === e);
    h += `<tr class="sub"><td colspan="8"><b>${cgEsc(e)}</b></td></tr>`;
    lin.forEach((x) => {
      h += `<tr><td>${cgEsc(cgNome(x.nome))}${cg13Chip(x.pessoa_id, x.nome, comp)} <span style="font-size:11px;color:var(--tx-5);">${cgEsc(x.unidade || '')}</span></td>
        <td>${v0(x.liquido_folha)}</td>
        <td>${v0(x.acrescimo_combinado)}${x.combinado_tipo ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;">${x.combinado_tipo === 'TOTAL' ? 'total combinado ' + cgR(x.combinado_valor) : 'acréscimo fixo'}${x.combinado_motivo ? ' — ' + cgEsc(x.combinado_motivo) : ''}</div>` : ''}</td>
        <td>${v0(x.saldo_fora)}</td>
        <td title="${cgEsc(x.desconto_detalhe || '')}">${v0(x.desconto_emprestimo, true)}${x.desconto_detalhe ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;">${cgEsc(x.desconto_detalhe)}</div>` : ''}</td>
        <td>${v0(x.bonificacao)}</td>
        <td style="font-weight:700;">${x.saiu ? '<span style="font-weight:400;color:var(--tx-4);">saiu: a rescisão paga</span>' : cgR(x.valor_a_pagar)}${(() => {
          if (x.liquido_folha != null) return '';
          if (CARGOS.adtFora === undefined) cgAdtForaCarregar();
          const nm = String(x.nome || '').trim().toUpperCase();
          const f = (CARGOS.adtFora || []).find((y) => String(y.nome || '').trim().toUpperCase() === nm && String(y.mes).slice(0, 10) === comp);
          if (!f) return '';
          return `<div style="font-size:11px;font-weight:400;color:var(--tx-4);">${ffSituacaoTxt(f, 'SALDO')}</div>${f.saldo_pago_em ? `<button type="button" class="preset-btn" style="margin-top:4px;" onclick="ffReciboAbrir(${f.pessoa_id},'${comp}','SALDO')">🧾 Recibo</button>` : ''}`;
        })()}</td>
        <td style="font-size:11.5px;color:var(--farol-perto);white-space:normal;min-width:160px;" title="título de salário no Saipos: ${x.saipos_salario == null ? 'nenhum' : cgR(x.saipos_salario)}">${cgEsc(x.conferir_texto || '')}</td></tr>
`;
    });
    h += tot(`Subtotal ${cgEsc(e)}`, lin, 'sub');
  });
  return h + `</tbody><tfoot>${tot(`Total · ${R.length} ${R.length === 1 ? 'pessoa' : 'pessoas'}`, R, 'liq')}</tfoot></table></div>
    ${totPagina != null ? `<div class="contexto" style="text-align:left;margin-top:10px;"><b>Total a pagar no mês: ${cgR(totPagina)}</b> <span style="color:var(--tx-3);">(a tabela de cima + só por fora)</span></div>` : ''}`;
}
function cgFolhaCombForm(x) {
  const t = x.combinado_tipo || '';
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:8px;max-width:820px;">
    <b>${cgEsc(cgNome(x.nome))}</b>
    <select id="cgCombTipo" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
      <option value="TOTAL"${t === 'TOTAL' ? ' selected' : ''}>valor total combinado (paga a diferença do líquido)</option>
      <option value="ACRESCIMO"${t === 'ACRESCIMO' ? ' selected' : ''}>acréscimo fixo</option></select>
    <input id="cgCombValor" type="number" step="0.01" min="0" value="${x.combinado_valor != null ? cgN(x.combinado_valor) : ''}" placeholder="valor" style="width:120px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
    <input id="cgCombMotivo" type="text" value="${cgEsc(x.combinado_motivo || '')}" placeholder="motivo" style="flex:1 1 200px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
    ${cgBotaoPasso('Gravar', `cgFolhaCombSalvar(${x.pessoa_id},false)`)}
    ${t ? cgBotaoPasso('Tirar o combinado', `cgFolhaCombSalvar(${x.pessoa_id},true)`, true) : ''}</div>`;
}
async function cgFolhaCombSalvar(pessoa, tirar) {
  const tipo = tirar ? null : document.getElementById('cgCombTipo').value;
  const vEl = document.getElementById('cgCombValor'), valor = tirar ? null : (vEl && vEl.value !== '' ? Number(vEl.value) : null);
  const motivo = tirar ? null : (document.getElementById('cgCombMotivo').value || '').trim() || null;
  if (!tirar && valor == null) return avisoAcao('atencao', '! Escreva o valor combinado antes de gravar.');
  avisoAcao('atencao', '… gravando o combinado');
  const r = await trRpcSeguro('rh_folha_combinado_salvar', { p_pessoa: pessoa, p_tipo: tipo, p_valor: valor, p_motivo: motivo });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgFolhaCombSalvar(pessoa, tirar));
  CARGOS_F.combEd = null;
  CARGOS.comb = new Map((await consultarTudo('rh_folha_combinado?select=*&order=pessoa_id').catch(() => [])).map((c) => [c.pessoa_id, c]));
  if (CARGOS.folha) await cgFolhaCarregar(); else renderModuloCargos();
  avisoAcao('ok', `✓ ${tirar ? 'Combinado tirado' : 'Combinado gravado'}: o valor a pagar já mudou — às ${avisoHora()}.`);
}
async function cgFolhaAbrir(k) {
  CARGOS_F.folhaAberta = CARGOS_F.folhaAberta === k ? null : k; renderModuloCargos();
  const comp = CARGOS_F.folhaComp || [...new Set(CARGOS.folha.emp.map((x) => String(x.competencia).slice(0, 10)))].sort().pop();
  const kk = comp + '|' + k;
  if (!CARGOS_F.folhaAberta || CARGOS.folha.rub[kk] !== undefined) return;
  CARGOS.folha.rub[kk] = null;
  const [empresa, matricula] = k.split('|');
  try { CARGOS.folha.rub[kk] = await consultarTudo(`rh_folha_rubrica?select=*&competencia=eq.${comp}&empresa=eq.${encodeURIComponent(empresa)}&matricula=eq.${encodeURIComponent(matricula)}&order=ordem`); }
  catch (e) { CARGOS.folha.rub[kk] = { erro: e.message }; }
  renderModuloCargos();
}
function cgFolhaRubHtml(x) {
  const kk = String(x.competencia).slice(0, 10) + '|' + x.empresa + '|' + x.matricula, R = CARGOS.folha.rub[kk];
  if (!R) return '<span style="color:var(--tx-4);">Lendo as rubricas…</span>';
  if (R.erro) return `Não consegui ler: ${cgEsc(R.erro)}`;
  return `<div id="tabelaCgFolhaRub" style="overflow-x:auto;max-width:680px;"><table><thead><tr><th>Rubrica</th><th>Referência</th><th>Provento</th><th>Desconto</th></tr></thead><tbody>
    ${R.map((r) => `<tr><td>${cgEsc(r.codigo)} · ${cgEsc(r.rubrica)}</td><td style="color:var(--tx-4);">${cgEsc(r.referencia || '')}</td>
      <td style="color:var(--farol-ok);">${r.tipo === 'P' ? cgR(r.valor) : ''}</td><td style="color:var(--tx-3);">${r.tipo === 'D' ? cgR(r.valor) : ''}</td></tr>`).join('')}
    </tbody><tfoot><tr class="sub"><td colspan="4">Proventos ${cgR(x.proventos)} · descontos ${cgR(x.descontos)} · <b>líquido ${cgR(x.liquido)}</b></td></tr></tfoot></table></div>`;
}

// ---------- GRATIFICAÇÕES SALÃO (05/11/2026, proposta do RH 2026-11-05-rh-gratificacoes-salao.md; regra do dono 29/10) ----------
// Taxa de serviço do salão (26 a 25) − 30% da casa − fixo = parte dos funcionários, dividida igual entre os ativos,
// proporcional aos dias. Só consulta: a conta é do banco e o arquivo da contabilidade sai pelo Envio à contabilidade.
async function cgDezCarregar() {
  CARGOS.dez = null;
  try {
    const [res, pes] = await Promise.all([consultarTudo('vw_rh_dez_por_cento_resumo?select=*&order=competencia.desc,unidade'),
      consultarTudo('vw_rh_dez_por_cento?select=*&order=competencia.desc,unidade,nome,pessoa_id')]);
    CARGOS.dez = { res, pes };
  } catch (e) { CARGOS.dez = { erro: e.message }; }
  if (CARGOS_F.aba === 'dez') renderModuloCargos();
}
function cgAbaDez() {
  const F = CARGOS_F;
  if (CARGOS.dez === undefined) { cgDezCarregar(); return '<div class="contexto">Lendo as gratificações do salão…</div>'; }
  if (CARGOS.dez === null) return '<div class="contexto">Lendo as gratificações do salão…</div>';
  if (CARGOS.dez.erro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler as gratificações: ${cgEsc(CARGOS.dez.erro)}
    <button type="button" class="preset-btn" onclick="CARGOS.dez=undefined;renderModuloCargos()">Tentar de novo</button></div>`;
  const { res, pes } = CARGOS.dez, d10 = (v) => String(v || '').slice(0, 10);
  const comps = [...new Set(res.map((x) => d10(x.competencia)))].sort().reverse();
  if (!comps.length) return '<div class="contexto">Nenhuma competência calculada ainda.</div>';
  const fechadas = comps.filter((c) => res.some((x) => d10(x.competencia) === c && x.periodo_fechado));
  const comp = comps.includes(F.dezComp) ? F.dezComp : (fechadas[0] || comps[0]);
  const R = res.filter((x) => d10(x.competencia) === comp && (!F.unidade || x.unidade === F.unidade));
  const P = pes.filter((x) => d10(x.competencia) === comp && (!F.unidade || x.unidade === F.unidade));
  const parcial = R.length && R.every((x) => !x.periodo_fechado);
  let h = `${cgSelPeriodo('Mês', [...comps].sort().map((c) => [c, cgMesRot(c) + (res.some((x) => d10(x.competencia) === c && x.periodo_fechado) ? '' : ' (parcial)')]), comp, "(v) => { CARGOS_F.dezComp = v; renderModuloCargos(); }")}
    ${cgPassos([['calculado', true], cgCalcValidado('GRATIFICACAO', comp)])}${cgCalcHtml('GRATIFICACAO', comp)}
    ${R[0] ? `<div class="caption-label" style="text-align:left;">Período ${cgData(R[0].periodo_inicio)} a ${cgData(R[0].periodo_fim)}${parcial ? ' — <b>parcial até hoje</b>: a conta muda até o dia 25' : ''}.</div>` : ''}`;
  if (!R.length) return h + '<div class="contexto">Nenhuma unidade com gratificação nesta competência.</div>';
  const linhaEsc = (rot, v, forte, neg) => `<div style="display:flex;justify-content:space-between;gap:12px;${forte ? 'font-weight:700;border-top:1px solid var(--line);padding-top:3px;margin-top:3px;' : ''}"><span>${rot}</span><span>${neg ? '− ' : ''}${cgR(v)}</span></div>`;
  h += `<div class="cards">${R.map((r) => {
    const doGrupo = P.filter((x) => x.unidade === r.unidade), cotas = doGrupo.length ? cgN(doGrupo[0].cotas_do_grupo) : 0;
    const cota = cotas ? cgN(r.parte_funcionarios) / cotas : null;
    return `<div class="card neutral" style="text-align:left;${parcial ? 'opacity:.75;' : ''}">
      <div class="card-lbl">${cgEsc(r.unidade)}${parcial ? ' · parcial' : ''}</div>
      <div style="font-size:12.5px;line-height:1.7;margin-top:4px;">
        ${linhaEsc(`taxa de serviço do salão <span style="color:var(--tx-4);">(${cgN(r.vendas_salao)} vendas, ${cgR0(r.venda_bruta_salao)})</span>`, r.taxa_servico)}
        ${linhaEsc('casa 30%', r.parte_casa, false, true)}
        ${linhaEsc('fixo da casa', r.desconto_fixo, false, true)}
        ${cgN(r.quebra_salao) ? linhaEsc('quebra do salão', r.quebra_salao, false, true) : ''}
        ${linhaEsc('= parte dos funcionários', r.parte_funcionarios, true)}
        ${cota != null ? `<div style="display:flex;justify-content:space-between;gap:12px;"><span>÷ ${cotas.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} cotas = <b>cota cheia</b></span><b>${cgR(cota)}</b></div>` : ''}
      </div></div>`; }).join('')}</div>`;
  if (!P.length) return h + (parcial ? '<div class="contexto">A lista por pessoa sai quando o período fechar (dia 25).</div>' : '');
  h += cgFiltroUnidade(CARGOS.pessoas);
  const unids = [...new Set(P.map((x) => x.unidade))];
  h += `<div id="tabelaCgDez" style="overflow-x:auto;"><table><thead><tr><th>Nome</th><th>Dias</th><th>Valor</th><th>Pago na folha</th><th>Observação</th></tr></thead><tbody>`;
  unids.forEach((u) => {
    const L = P.filter((x) => x.unidade === u).sort((a, b) => (cgN(b.valor) > 0) - (cgN(a.valor) > 0) || String(a.nome || a.apelido).localeCompare(String(b.nome || b.apelido)));
    h += `<tr class="sub"><td colspan="5"><b>${cgEsc(u)}</b></td></tr>`;
    L.forEach((x) => {
      const zero = !cgN(x.valor), frac = cgN(x.fracao) < 1 && cgN(x.dias_periodo);
      const pago = x.pago_na_folha == null ? '<span style="color:var(--tx-5);">–</span>'
        : Math.abs(cgN(x.pago_na_folha) - cgN(x.valor)) < 0.01 ? `<span style="color:var(--farol-ok);">✓ ${cgR(x.pago_na_folha)}</span>`
        : `<span style="color:var(--farol-fora);font-weight:700;">✗ ${cgR(x.pago_na_folha)} (${cgN(x.pago_na_folha) > cgN(x.valor) ? '+' : '−'}${cgR(Math.abs(cgN(x.pago_na_folha) - cgN(x.valor)))})</span>`;
      h += `<tr style="${zero ? 'color:var(--tx-4);' : ''}"><td>${cgEsc(cgNome(x.nome || x.apelido))}</td>
        <td>${frac ? `${cgN(x.dias_trabalhados)}/${cgN(x.dias_periodo)}` : cgN(x.dias_periodo) ? `${cgN(x.dias_periodo)}/${cgN(x.dias_periodo)}` : 'todos'}</td>
        <td style="${zero ? '' : 'font-weight:700;'}">${cgR(x.valor)}</td><td>${pago}</td>
        <td style="white-space:normal;font-size:12px;color:var(--tx-3);">${cgEsc(x.observacao || '')}</td></tr>`;
    });
    h += `<tr class="sub"><td colspan="2">Subtotal ${cgEsc(u)}</td><td>${cgR(L.reduce((a, x) => a + cgN(x.valor), 0))}</td><td>${cgR(L.reduce((a, x) => a + cgN(x.pago_na_folha), 0))}</td><td></td></tr>`;
  });
  return h + `</tbody><tfoot><tr class="liq"><td colspan="2">Total geral</td><td>${cgR(P.reduce((a, x) => a + cgN(x.valor), 0))}</td><td>${cgR(P.reduce((a, x) => a + cgN(x.pago_na_folha), 0))}</td><td></td></tr></tfoot></table></div>`;
}

// ---------- ENVIO À CONTABILIDADE (05/11/2026, proposta do RH de 29/10: contexto/propostas-telas/2026-10-29-rh-fechamento-folha.md) ----------
// Lê vw_rh_fechamento_folha (uma linha por lançamento). Horas da Flash: horas DECIMAIS (ver cgEnvMin). Na tela vira HH:MM e a
// soma é em minutos; o arquivo leva o número cru (× 1000).
const CG_ENV_COLS = [
  ['he100', 'HE 100%', (x) => x.rubrica === '0200'],
  ['he70', 'HE 70%', (x) => x.medida === 'horas' && (x.rubrica === '0205' || x.rubrica === '0209')],
  ['not', 'Ad. noturno', (x) => x.rubrica === '0025'],
  ['falta', 'Faltas', (x) => x.rubrica === '0040'],
  ['atraso', 'Atrasos', (x) => x.rubrica === '8069'],
  ['grat', 'Gratif. salão', (x) => x.medida === 'R$' && (x.rubrica === '0203' || x.rubrica === '0205')],
  ['vt', 'VT do mês', (x) => x.rubrica === '0048'],
  ['adt', 'Adiantamento', (x) => x.rubrica === '0981'],
  // 05/11/2026 (dono): dias de falta sem atestado do ciclo, para o desconto do DSR (datas em `origem`)
  ['dsr', 'Dias de falta p/ DSR', (x) => x.rubrica === 'DSR'],
];
// 05/11/2026 (dono): "os campos que vem da Flash, baixamos de lá, o restante [...] em outro arquivo" — dois blocos
const CG_ENV_FLASH = ['he100', 'he70', 'not', 'falta', 'atraso'], CG_ENV_PAINEL = ['grat', 'vt', 'adt', 'dsr'];
// 05/11/2026 ~16h (RH, CORRIGIDO): as horas da Flash são DECIMAIS — minutos = valor × 60 (7,85 = 7:51; 18,80 = 18:48). A API da
// Flash dá, para o mesmo lançamento, 10.27 e 10:16. A leitura "hora + minutos" (48.99 = 49:39) estava errada.
function cgEnvMin(v) { return Math.round(cgN(v) * 60); }
function cgEnvHM(min) { if (!min) return ''; return Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0'); }
async function cgEnvioCarregar() {
  CARGOS.envio = null;
  try {
    const [lin, prev] = await Promise.all([consultarTudo('vw_rh_fechamento_folha?select=*&order=competencia.desc,empresa_codigo,matricula,rubrica,medida'),
      // 05/11/2026 (RH): o adiantamento do painel confere com o que a contabilidade descontou na folha (prévia ou fechada)
      consultarTudo('vw_rh_folha_conferencia_pessoa?select=competencia,empresa,matricula,nome,adiantamento&order=competencia,empresa,matricula').catch(() => [])]);
    // 05/11/2026 (RH): "Hellen conferiu" (um por competência) e o dia de cada falta (uma linha por dia)
    const [conf, fdias] = await Promise.all([consultarTudo('rh_fechamento_conferido?select=*&order=competencia').catch(() => []),
      consultarTudo('rh_falta_data?select=competencia,pessoa_id,data&order=competencia,pessoa_id,data').catch(() => [])]);
    CARGOS.envio = { lin, prev, conf, fdias };
  }
  catch (e) { CARGOS.envio = { erro: e.message }; }
  if (CARGOS_F.aba === 'envio') renderModuloCargos();
}
function cgEnvioDoMes() {
  const F = CARGOS_F, L = CARGOS.envio.lin;
  const comps = [...new Set(L.map((x) => String(x.competencia).slice(0, 10)))].sort().reverse();
  // abre no mês mais recente que já tem o txt da Flash (é ele que define o fechamento)
  const comFlash = comps.filter((c) => L.some((x) => String(x.competencia).slice(0, 10) === c && x.medida === 'horas'));
  const comp = comps.includes(F.envioComp) ? F.envioComp : (comFlash[0] || comps[0]);
  const M = L.filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade));
  return { comps, comp, M };
}
function cgEnvioPessoas(M) {
  const P = new Map();
  M.forEach((x) => {
    const k = x.empresa_codigo + '|' + x.matricula;
    if (!P.has(k)) P.set(k, { k, pid: x.pessoa_id, empresa: x.empresa_codigo, matricula: x.matricula, nome: x.nome, unidade: x.unidade, fora: !x.pessoa_id, lin: [] });
    const p = P.get(k); p.lin.push(x);
    const c = CG_ENV_COLS.find(([, , f]) => f(x));
    if (c) p[c[0]] = (p[c[0]] || 0) + (x.medida === 'horas' ? cgEnvMin(x.valor) : cgN(x.valor));
    if (c && c[0] === 'dsr') p.dsrOrigem = x.origem;
    // 05/11/2026 (dono): o 0048 vai à contabilidade como "desconta 5%" (medida %), não em reais — o VT é pago por nós
    if (c && c[0] === 'vt' && x.medida === '%') { p.vt = cgN(x.valor); p.vtPct = true; }
  });
  return [...P.values()].sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
}
function cgEnvVal(k, v, pct) {
  if (!v) return '<span style="color:var(--tx-5);">–</span>';
  if (k === 'vt' && pct) return `${String(v).replace('.', ',')}%`;
  if (k === 'dsr') return `${cgN(v)} ${cgN(v) === 1 ? 'dia' : 'dias'}`;
  return ['grat', 'vt', 'adt'].includes(k) ? cgR(v) : cgEnvHM(v);
}
function cgAbaEnvio() {
  const corpo = cgAbaEnvioCorpo(), E = CARGOS.etapas;
  // 30/11 (dono: "reserva também gera dúvidas"): o upload à mão só aparece quando o robô não baixou a Flash, com o motivo
  return corpo + (E && E.flash.st === 'erro' ? `<div class="contexto" style="text-align:left;margin-top:14px;border-color:var(--farol-fora);"><b style="color:var(--farol-fora);">O robô não baixou a Flash: ${cgEsc(E.flash.txt)}.</b> Suba os 3 arquivos à mão:${cgFlashTxtHtml()}</div>` : '');
}
// 30/11/2026 [dono] (10:58: "os botões deixem claro ao usuário o que foi feito e o que está pendente"): uma linha de etapas —
// fechou o ponto → Flash baixada → conferido → enviado à contabilidade — cada uma com ✓ e data, ⏳ (aguardando) ou ✗ com o motivo.
// Pedido do robô ABERTO há mais de 30 min sem resposta vira ✗ "o robô não respondeu" (em 27/11 ficou parado e a tela não disse nada).
const CG_PARADO_MIN = 30;
function cgEtapas(comp, empsFlash) {
  const P = cgPedidos(comp), ff = P.find((y) => y.tipo === 'FOLHA_FECHADA'), cf = P.find((y) => y.tipo === 'CONFERIDO');
  const parado = (x) => (x.status === 'ABERTO' || x.status === 'FAZENDO') && (Date.now() - new Date(x.criado_em).getTime()) > CG_PARADO_MIN * 60000;
  const quem = (x) => cgEsc(cgEnvQuem(x.quem));
  const est = (x, feitoTxt, esperaTxt) => !x ? { st: 'falta' }
    : x.status === 'FEITO' ? { st: 'ok', txt: feitoTxt(x) }
    : x.status === 'RECUSADO' ? { st: 'erro', txt: 'recusado' + (x.resposta ? ': ' + x.resposta : '') }
    : x.status === 'FOI_AO_DONO' ? { st: 'espera', txt: 'foi ao dono decidir' + (x.resposta ? ': ' + x.resposta : '') }
    : parado(x) ? { st: 'erro', txt: `o robô não respondeu desde ${cgEnvQuando(x.criado_em)}` }
    : { st: 'espera', txt: esperaTxt };
  let fech = ff ? { st: 'ok', txt: `${cgEnvQuando(ff.criado_em)} por ${quem(ff)}` } : { st: 'falta' };
  let flash;
  if (empsFlash.size) flash = { st: 'ok', txt: `${empsFlash.size} ${empsFlash.size === 1 ? 'empresa' : 'empresas'}${ff && ff.status === 'FEITO' && ff.atendido_em ? ' em ' + cgEnvQuando(ff.atendido_em) : ''}` };
  else if (!ff) flash = { st: 'falta' };
  else { const e = est(ff, () => 'feito, mas sem as horas no banco', 'o robô está baixando'); flash = e.st === 'ok' ? { st: 'erro', txt: 'o robô disse que baixou, mas as horas não chegaram' } : e; }
  let conf = cf ? { st: 'ok', txt: `${cgEnvQuando(cf.criado_em)} por ${quem(cf)}` } : { st: 'falta' };
  let envio = cf ? est(cf, (x) => `${cgEnvQuando(x.atendido_em)}${x.resposta ? ' — ' + x.resposta : ''}`, 'o robô vai juntar os arquivos e mandar') : { st: 'falta' };
  // 30/11 (RH, vw_rh_folha_situacao): Flash com data e empresas, correções abertas, envio e a última volta do robô (>15 min = parado)
  const S = (CARGOS.ped && CARGOS.ped.comp === comp && CARGOS.ped.sit) || null;
  if (S) {
    if (fech.st === 'falta' && (S.flash_baixada_em || S.enviado_em)) fech = { st: 'ok', txt: 'feito' };
    if (S.flash_baixada_em) flash = { st: 'ok', txt: `${cgEnvQuando(S.flash_baixada_em)}${S.flash_empresas ? ' · ' + S.flash_empresas.split(',').length + ' empresas' : ''}` };
    const ab = Number(S.correcoes_abertas) || 0;
    if (S.conferido_em) conf = { st: 'ok', txt: `${cgEnvQuando(S.conferido_em)}${cf ? ' por ' + quem(cf) : ''}${ab ? ` · ${ab} ${ab === 1 ? 'correção aberta' : 'correções abertas'}` : ''}` };
    else if (ab) conf = { st: 'falta', txt: `${ab} ${ab === 1 ? 'correção aberta' : 'correções abertas'}` };
    const volta = (() => { const m = /^(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})/.exec(String(S.robo_ultima_volta || '')); if (!m) return null;
      const y = new Date().getFullYear(); return new Date(`${y}-${m[2]}-${m[1]}T${m[3]}:${m[4]}:00-03:00`); })();
    const robo = !volta ? { st: 'erro', txt: 'o robô não deu sinal de vida — avise o RH' }
      : (Date.now() - volta.getTime()) > 15 * 60000 ? { st: 'erro', txt: `robô parado desde ${S.robo_ultima_volta} — avise o RH` } : null;
    if (S.enviado_em || S.envio_status === 'FEITO') envio = { st: 'ok', txt: cgEnvQuando(S.enviado_em) };
    else if (S.envio_status === 'RECUSADO' || (S.envio_resposta && !/^(ABERTO|FAZENDO)$/.test(S.envio_status || ''))) envio = { st: 'erro', txt: S.envio_resposta || 'recusado' };
    else if (S.envio_status === 'ABERTO' || S.envio_status === 'FAZENDO') envio = robo || { st: 'espera', txt: `aguardando o robô (última volta ${S.robo_ultima_volta})` };
  }
  return CARGOS.etapas = { ff, cf, fech, flash, conf, envio };
}
// 30/11/2026 [dono] (11:24, regra nova): o ciclo da folha com a contabilidade em 5 etapas, uma linha por folha do mês
// (mensal, 13º 1ª e 2ª parcela), de vw_rh_folha_ciclo: com data = ✓; a próxima sem data = ⏳; ⚠ se parada há mais de 3 dias
function cgCicloHtml(comp, soTipo) {
  const C = ((CARGOS.ped && CARGOS.ped.comp === comp && CARGOS.ped.ciclo) || []).filter((x) => !soTipo || x.tipo === soTipo);
  if (!C.length) return '';
  const tipoRot = { MENSAL: 'Folha do mês', '13_1': '13º · 1ª parcela', '13_2': '13º · 2ª parcela' };
  // 30/11 (RH): o texto de cada passo — feito, esperando (o que se espera) — e ⚠ "parado há N dias, avise o RH" depois de 3 dias
  const D = cgEnvQuando;
  const passo = (x, i) => {
    const P = [
      x.previa_em ? ['ok', D(x.previa_em)] : ['espera', 'prévia em conferência'],
      x.conferida_em ? ['ok', `${x.fechada_recebida_em ? 'recebida ' + D(x.fechada_recebida_em) + ', ' : ''}conferida ${D(x.conferida_em)}`]
        : x.fechada_recebida_em ? ['espera', 'o robô está conferindo contra a prévia'] : x.previa_em ? ['espera', 'aguardando a folha fechada da contabilidade'] : ['falta', ''],
      x.duvidas_em ? ['ok', D(x.duvidas_em) + (x.obs ? ' — ' + x.obs : '')] : x.ok_em ? ['ok', 'sem dúvidas'] : ['falta', ''],
      x.ok_em ? ['ok', D(x.ok_em)] : x.duvidas_em ? ['espera', 'aguardando a resposta das dúvidas'] : ['falta', ''],
      x.fechada_em ? ['ok', D(x.fechada_em)] : x.final_lancada_em ? ['espera', 'folha final lançada, falta marcar fechada'] : x.ok_em ? ['espera', 'aguardando a folha final'] : ['falta', '']][i];
    return P;
  };
  const ROT = ['Prévia', 'Folha fechada da contabilidade', 'Dúvidas', 'OK à contabilidade', 'Final e fechada'];
  return `<div class="section-label" style="margin-top:12px;">Ciclo da folha com a contabilidade</div>` + C.map((x) => {
    const velha = x.ultima_etapa_em && (Date.now() - new Date(x.ultima_etapa_em).getTime()) > 3 * 86400000;
    const dias = x.ultima_etapa_em ? Math.floor((Date.now() - new Date(x.ultima_etapa_em).getTime()) / 86400000) : 0;
    let marcou = false;
    const passos = ROT.map((rot, i) => {
      let [st, txt] = passo(x, i);
      if (st === 'espera' && !marcou) { marcou = true; if (velha) { st = 'alerta'; txt = `${txt} · parado há ${dias} dias, avise o RH`; } }
      const [ic, cor] = { ok: ['✓', 'var(--farol-ok)'], espera: ['⏳', 'var(--farol-perto)'], alerta: ['⚠', 'var(--farol-fora)'], falta: ['○', 'var(--tx-5)'] }[st];
      return `<div style="flex:1 1 150px;border:1px solid ${st === 'alerta' ? 'var(--farol-fora)' : 'var(--line)'};border-radius:10px;padding:8px 10px;">
        <div style="font-weight:700;font-size:13px;"><span style="color:${cor};">${ic}</span> ${i + 1} · ${rot}</div><div style="font-size:12px;color:var(--tx-3);">${cgEsc(txt)}</div></div>`; }).join('');
    return `<div style="margin:6px 0 10px;"><div style="font-size:13px;margin-bottom:4px;"><b>${cgEsc(tipoRot[x.tipo] || x.tipo)}</b> · <span style="color:var(--tx-3);">${cgEsc(x.etapa || '')}</span>${x.obs ? ` <span style="color:var(--tx-4);">· ${cgEsc(x.obs)}</span>` : ''}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">${passos}</div></div>`; }).join('');
}
// 30/11/2026 11:43 [dono] ("no quadro de fluxo aparece somente o que estiver no filtro, menos campos, informação mais objetiva"):
// UM quadro com as 5 etapas da folha do filtro (mês OU 13º 1ª OU 2ª). Cada cartão: ✓/⏳/✗/○ + nome + UMA data curta (o texto longo
// fica no "title"). A etapa 1 (prévia) junta ponto, Flash, conferido e envio: o detalhe abre ao clicar. Etapa feita implica as de
// antes feitas (sem contradição). Botão só na etapa pendente que é da Hellen.
const cgDCurta = (t) => { if (!t) return ''; const d = new Date(t); return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }); };
function cgQuadroHtml(comp, tipo, E) {
  const C = ((CARGOS.ped && CARGOS.ped.ciclo) || []).find((x) => x.tipo === tipo) || {};
  const ROT = ['Prévia', 'Folha fechada da contabilidade', 'Dúvidas', 'OK à contabilidade', 'Final e fechada'];
  // a data de cada etapa (null = não feita); "sem dúvidas" quando o OK veio sem dúvidas
  const D = [C.previa_em || (tipo === 'MENSAL' && E && E.envio.st === 'ok' ? (CARGOS.ped.sit || {}).enviado_em || true : null),
    C.conferida_em || null, C.duvidas_em || (C.ok_em ? 'sem dúvidas' : null), C.ok_em || null, C.fechada_em || null];
  for (let i = D.length - 2; i >= 0; i--) if (!D[i] && D.slice(i + 1).some(Boolean)) D[i] = true;   // a de depois feita = esta feita
  const prox = D.findIndex((d) => !d);
  const velha = C.ultima_etapa_em && (Date.now() - new Date(C.ultima_etapa_em).getTime()) > 3 * 86400000;
  // a etapa 1 do mês, enquanto pendente, mostra o estado das suas partes (o pior delas)
  const e1 = tipo === 'MENSAL' && E && prox === 0 ? [E.fech, E.flash, E.conf, E.envio].find((x) => x.st === 'erro') || [E.envio, E.conf, E.flash, E.fech].find((x) => x.st === 'espera') || null : null;
  const cards = ROT.map((rot, i) => {
    let ic = '○', cor = 'var(--tx-5)', txt = '', tit = '';
    if (D[i]) { ic = '✓'; cor = 'var(--farol-ok)'; txt = D[i] === true ? 'feito' : typeof D[i] === 'string' && !/^\d{4}-/.test(D[i]) ? D[i] : cgDCurta(D[i]); }
    else if (i === prox) {
      if (e1 && e1.st === 'erro') { ic = '✗'; cor = 'var(--farol-fora)'; txt = 'parado'; tit = e1.txt; }
      else if (velha) { ic = '⚠'; cor = 'var(--farol-fora)'; txt = 'parado ' + Math.floor((Date.now() - new Date(C.ultima_etapa_em).getTime()) / 86400000) + ' dias'; tit = 'avise o RH'; }
      else { ic = '⏳'; cor = 'var(--farol-perto)'; txt = 'aguardando'; tit = (e1 && e1.txt) || C.etapa || ''; }
    }
    const clic = i === 0 && tipo === 'MENSAL' ? ` style="cursor:pointer;" onclick="CARGOS_F.envioDet=!CARGOS_F.envioDet;renderModuloCargos()" title="ver o detalhe da prévia"` : tit ? ` title="${cgEsc(tit)}"` : '';
    return `<div${clic}><div style="flex:1 1 130px;min-width:130px;border:1px solid ${ic === '✗' || ic === '⚠' ? 'var(--farol-fora)' : 'var(--line)'};border-radius:10px;padding:8px 10px;height:100%;">
      <div style="font-weight:700;font-size:13px;"><span style="color:${cor};">${ic}</span> ${i + 1} · ${rot}${i === 0 && tipo === 'MENSAL' ? ` <span style="color:var(--tx-4);font-weight:400;">${CARGOS_F.envioDet ? '▾' : '▸'}</span>` : ''}</div>
      <div style="font-size:12px;color:${ic === '✗' || ic === '⚠' ? 'var(--farol-fora)' : 'var(--tx-3)'};">${cgEsc(txt)}</div></div></div>`; }).join('');
  // o botão da Hellen: só na etapa 1 do mês, e só o que é dela
  let bt = '';
  if (tipo === 'MENSAL' && prox === 0 && E) {
    if (E.fech.st === 'falta') bt = cgBotaoPasso('Folha ponto fechada', `cgPedido('FOLHA_FECHADA','${comp}')`);
    else if (E.conf.st === 'falta' && E.flash.st === 'ok') bt = cgBotaoPasso('Conferido, pode enviar', `cgPedido('CONFERIDO','${comp}')`);
  }
  // 30/11 (RH: rh_folha_ciclo_marcar): o botão da etapa só quando a anterior tem data; a 2 (recebida/conferida) é do robô
  const mk = (et, rot, sec) => cgBotaoPasso(rot, `cgCicloMarcar('${comp}','${tipo}','${et}')`, sec);
  if (prox === 2) bt = `${mk('ok', 'OK enviado à contabilidade')} ${CARGOS_F.cicloDuv ? '' : mk('duvidas', 'Dúvidas enviadas', true)}`
    + (CARGOS_F.cicloDuv ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;"><input id="cgCicloDuv" placeholder="quais dúvidas foram enviadas" style="flex:1 1 260px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;font:inherit;">
      <button type="button" class="preset-btn active" onclick="cgCicloMarcar('${comp}','${tipo}','duvidas',document.getElementById('cgCicloDuv').value)">Gravar as dúvidas</button>
      <button type="button" class="preset-btn" onclick="CARGOS_F.cicloDuv=false;renderModuloCargos()">Cancelar</button></div>` : '');
  else if (prox === 3) bt = mk('ok', 'OK enviado à contabilidade');
  else if (prox === 4) bt = C.final_lancada_em ? mk('fechada', 'Marcar como fechada') : mk('final', 'Folha final lançada');
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin:10px 0;">${cards}</div>${bt ? `<div style="margin:0 0 8px;">${bt}</div>` : ''}
    ${tipo === 'MENSAL' && CARGOS_F.envioDet && E ? cgEtapasHtml(comp, E, true) : ''}`;
}
function cgEtapasHtml(comp, E, soLeitura) {
  const ic = { ok: ['✓', 'var(--farol-ok)'], espera: ['⏳', 'var(--farol-perto)'], erro: ['✗', 'var(--farol-fora)'], falta: ['○', 'var(--tx-5)'] };
  const passo = (rot, e, botao) => { const [i, c] = ic[e.st];
    return `<div style="flex:1 1 200px;border:1px solid ${e.st === 'erro' ? 'var(--farol-fora)' : 'var(--line)'};border-radius:10px;padding:10px 12px;">
      <div style="font-weight:700;"><span style="color:${c};">${i}</span> ${rot}</div>
      <div style="font-size:12.5px;color:${e.st === 'erro' ? 'var(--farol-fora)' : 'var(--tx-3)'};margin-top:2px;">${e.txt ? cgEsc(e.txt) : e.st === 'falta' ? 'falta fazer' : ''}</div>
      ${botao && e.st === 'falta' ? `<div style="margin-top:8px;">${botao}</div>` : ''}</div>`; };
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;">
    ${passo('Ponto fechado', E.fech, soLeitura ? '' : cgBotaoPasso('Folha ponto fechada', `cgPedido('FOLHA_FECHADA','${comp}')`))}
    ${passo('Flash baixada', E.flash)}
    ${passo('Conferido', E.conf, !soLeitura && E.flash.st === 'ok' ? cgBotaoPasso('Conferido, pode enviar', `cgPedido('CONFERIDO','${comp}')`) : '')}
    ${passo('Enviado à contabilidade', E.envio)}</div>`;
}
// 27/11/2026 [dono] (18:53: "um botão na conferência com o dizer, folha fechada, a Hellen clica nele... se tiver erros, tem que ter um
// lugar pra ela te passar as correções, quando estiver ok, um botão que diz, conferido, pode enviar pra contabilidade"; RH, banco pronto):
// rh_folha_pedido_gravar(p_tipo, p_competencia, p_pessoa_id, p_linha, p_texto, p_motivo) e vw_rh_folha_pedido (o robô do RH atende)
const RH_PED_ST = { ABERTO: ['⏳ pedido feito, o robô pega em até 5 min', 'var(--farol-perto)'], FAZENDO: ['⏳ o robô está fazendo', 'var(--farol-perto)'],
  FEITO: ['✓ feito', 'var(--farol-ok)'], FOI_AO_DONO: ['→ foi ao dono decidir', 'var(--info)'], RECUSADO: ['✗ recusado', 'var(--farol-fora)'] };
function cgPedidos(comp) {
  if (!CARGOS.ped || CARGOS.ped.comp !== comp) { CARGOS.ped = { comp, L: null }; cgPedidosCarregar(comp); }
  return CARGOS.ped.L || [];
}
async function cgPedidosCarregar(comp) {
  try { const [r, rs] = await Promise.all([trFetch(`vw_rh_folha_pedido?select=*&competencia=eq.${comp}&order=criado_em.desc,id.desc`),
      trFetch(`vw_rh_folha_situacao?select=*&competencia=eq.${comp}`).catch(() => null)]);   // 30/11 (RH): a situação do mês numa linha
    const rc = await trFetch(`vw_rh_folha_ciclo?select=*&competencia=eq.${comp}&order=tipo`).catch(() => null);   // 30/11 11:24 (dono): as 5 etapas
    CARGOS.ped = { comp, L: r.ok ? await r.json() : [], sit: rs && rs.ok ? ((await rs.json()) || [])[0] || null : null, ciclo: rc && rc.ok ? await rc.json() : [] }; }
  catch (e) { CARGOS.ped = { comp, L: [] }; }
  if (CARGOS_F.aba === 'envio' || (CARGOS_F.aba === 'folha' && /^13_/.test(CARGOS_F.folhaComp || ''))) renderModuloCargos();   // 15/12: os passos do 13º também na Conferência
  clearTimeout(CARGOS.pedT);
  if (CARGOS.ped.L.some((x) => x.status === 'ABERTO' || x.status === 'FAZENDO')) CARGOS.pedT = setTimeout(() => cgPedidosCarregar(comp), 20000);
}
const cgPedSt = (x) => { const [t, c] = RH_PED_ST[x.status] || [String(x.status || '').toLowerCase(), 'var(--tx-3)'];
  return `<span style="color:${c};font-weight:700;">${t}</span>${x.resposta ? ` — ${cgEsc(x.resposta)}` : ''}${x.atendido_em && x.status === 'FEITO' ? ` <span style="color:var(--tx-4);">(${cgEnvQuando(x.atendido_em)})</span>` : ''}`; };
function cgFolhaFechadaHtml(comp) {
  const x = cgPedidos(comp).find((y) => y.tipo === 'FOLHA_FECHADA');
  return `<div class="contexto" style="text-align:left;margin:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
    ${x && x.status !== 'RECUSADO' ? `<span><b>Folha ponto fechada</b> · pedido por ${cgEsc(cgEnvQuem(x.quem))} em ${cgEnvQuando(x.criado_em)} · ${x.status === 'ABERTO' || x.status === 'FAZENDO' ? '<span style="color:var(--farol-perto);font-weight:700;">⏳ o robô está baixando a Flash…</span>' : cgPedSt(x)}</span>`
      : `${cgBotaoPasso('Folha ponto fechada', `cgPedido('FOLHA_FECHADA','${comp}')`)} <span class="caption-label" style="margin:0;">clique quando a folha de ponto do mês fechar: o robô baixa a Flash e monta a conferência</span>${x ? ' · último: ' + cgPedSt(x) : ''}`}</div>`;
}
function cgFolhaCorrecoesHtml(comp) {
  const L = cgPedidos(comp).filter((x) => x.tipo !== 'FOLHA_FECHADA' && x.tipo !== 'CONFERIDO');
  if (!L.length) return '';
  return `<div class="section-label" style="margin-top:16px;">Correções pedidas · ${L.length}</div>
    <div id="tabelaCgCorrecoes" style="overflow-x:auto;"><table><thead><tr><th>Quando</th><th>Pessoa</th><th>Linha</th><th>O que está errado</th><th>Situação</th></tr></thead><tbody>
    ${L.map((x) => `<tr><td>${cgEnvQuando(x.criado_em)}</td><td>${cgEsc(cgNome(x.nome || ''))}</td><td>${cgEsc(x.linha || '')}</td><td style="white-space:normal;">${cgEsc(x.texto || '')}${x.motivo ? `<div style="font-size:11.5px;color:var(--tx-4);">motivo: ${cgEsc(x.motivo)}</div>` : ''}</td><td style="white-space:normal;">${cgPedSt(x)}</td></tr>`).join('')}
    </tbody></table></div>`;
}
function cgFolhaConferidoHtml(comp) {
  const P = cgPedidos(comp), x = P.find((y) => y.tipo === 'CONFERIDO');
  const abertas = P.filter((y) => y.tipo !== 'FOLHA_FECHADA' && y.tipo !== 'CONFERIDO' && (y.status === 'ABERTO' || y.status === 'FAZENDO')).length;
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 12px;">${x && x.status !== 'RECUSADO'
      ? `<span><b>Conferido, pode enviar para a contabilidade</b> · ${cgEsc(cgEnvQuem(x.quem))} em ${cgEnvQuando(x.criado_em)} · ${x.status === 'FEITO' ? `<span style="color:var(--farol-ok);font-weight:700;">✓ enviado em ${cgEnvQuando(x.atendido_em)}</span>${x.resposta ? ' — ' + cgEsc(x.resposta) : ''}` : cgPedSt(x)}</span>`
      : `${cgBotaoPasso('Conferido, pode enviar para a contabilidade', `cgPedido('CONFERIDO','${comp}')`)}${abertas ? ` <span style="font-size:12.5px;color:var(--farol-perto);">${abertas} ${abertas === 1 ? 'correção ainda aberta' : 'correções ainda abertas'}</span>` : ''}${x ? ' · último: ' + cgPedSt(x) : ''}`}</div>`;
}
// 27/11 19:3x (dono: "faltou o botão pra Hellen informar as correções na tela"): "Pedir correção" e "Conferido…" no topo do mês,
// lado a lado; o formulário escolhe a pessoa e a linha; "Correções pedidas" logo abaixo, à vista
function cgFolhaTopoHtml(comp, PT) {
  const inp = 'padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;font:inherit;';
  const pes = (PT || []).filter((p) => p.pid).sort((a, b) => cgNome(a.nome).localeCompare(cgNome(b.nome), 'pt-BR'));
  const aberto = CARGOS_F.envioCorr === 'topo', pid = Number(CARGOS_F.corrPid) || null, pp = pes.find((p) => p.pid === pid);
  const form = !aberto ? '' : `<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;padding:8px;border:1px solid var(--line);border-radius:8px;">
    <select style="${inp}" onchange="CARGOS_F.corrPid=this.value;renderModuloCargos()"><option value="">pessoa…</option>${pes.map((p) => `<option value="${p.pid}"${p.pid === pid ? ' selected' : ''}>${cgEsc(cgNome(p.nome))}</option>`).join('')}</select>
    <select id="cgCorrTopo_l" style="${inp}max-width:260px;"><option value="">linha (opcional)</option>${pp ? pp.lin.map((x) => { const l = `${x.rubrica} · ${x.descricao}`; return `<option value="${cgEsc(l)}">${cgEsc(l)}</option>`; }).join('') : ''}</select>
    <input id="cgCorrTopo_t" placeholder="o que está errado" style="flex:1 1 220px;${inp}"><input id="cgCorrTopo_m" placeholder="motivo (opcional)" style="flex:1 1 160px;${inp}">
    <button type="button" class="preset-btn active" onclick="cgPedidoTopo('${comp}')">Enviar a correção</button>
    <button type="button" class="preset-btn" onclick="CARGOS_F.envioCorr=null;renderModuloCargos()">Cancelar</button></div>`;
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0;">
      ${aberto ? '' : cgBotaoPasso('Pedir correção', "CARGOS_F.envioCorr='topo';renderModuloCargos()", true)}
      ${(() => { const ab = cgPedidos(comp).filter((y) => y.tipo === 'CORRECAO' && (y.status === 'ABERTO' || y.status === 'FAZENDO')).length; return ab ? `<span style="font-size:12.5px;color:var(--farol-perto);">${ab} ${ab === 1 ? 'correção aberta' : 'correções abertas'}</span>` : ''; })()}
      ${form}</div>
    ${cgFolhaCorrecoesHtml(comp)}`;
}
function cgPedidoTopo(comp) {
  const pid = Number(CARGOS_F.corrPid) || null;
  if (!pid) return avisoAcao('atencao', '! Escolha a pessoa.');
  const l = (document.getElementById('cgCorrTopo_l') || {}).value || null;
  return cgPedido('CORRECAO', comp, pid, l, 'cgCorrTopo');
}
async function cgCicloMarcar(comp, tipo, etapa, obs) {
  if (etapa === 'duvidas' && obs === undefined) { CARGOS_F.cicloDuv = true; return renderModuloCargos(); }
  if (etapa === 'duvidas' && String(obs || '').trim().length < 3) return avisoAcao('atencao', '! Escreva quais dúvidas foram enviadas.');
  avisoAcao('enviando', '… gravando');
  const r = await trRpcSeguro('rh_folha_ciclo_marcar', { p_competencia: comp, p_tipo: tipo, p_etapa: etapa, p_obs: obs ? String(obs).trim() : null, p_desfazer: false });
  if (!r.ok) { const e = await trErroDe(r); return avisoAcao('erro', `✗ Não gravou: ${/permiss|denied/i.test(e) ? 'este login não pode marcar a etapa — fale com o Fabio' : e}`, () => cgCicloMarcar(comp, tipo, etapa, obs)); }
  CARGOS_F.cicloDuv = false;
  avisoAcao('ok', `✓ ${{ duvidas: 'Dúvidas registradas', ok: 'OK à contabilidade registrado', final: 'Folha final lançada', fechada: 'Folha marcada como fechada' }[etapa] || 'Gravado'} às ${avisoHora()}.`);
  CARGOS.ped = null; cgPedidos(comp);
}
async function cgPedido(tipo, comp, pid, linha, idCampo) {
  let texto = null, motivo = null;
  if (tipo === 'CORRECAO') {
    texto = ((document.getElementById(idCampo + '_t') || {}).value || '').trim(); motivo = ((document.getElementById(idCampo + '_m') || {}).value || '').trim();
    if (texto.length < 3) return avisoAcao('atencao', '! Escreva o que está errado nesta linha.');
  }
  if (tipo === 'CONFERIDO') { const ab = cgPedidos(comp).filter((y) => y.tipo === 'CORRECAO' && (y.status === 'ABERTO' || y.status === 'FAZENDO')).length;
    if (ab && !confirm(`Ainda há ${ab} ${ab === 1 ? 'correção aberta' : 'correções abertas'}. Marcar como conferido mesmo assim?`)) return; }
  avisoAcao('enviando', '… enviando');
  const r = await trRpcSeguro('rh_folha_pedido_gravar', { p_tipo: tipo, p_competencia: comp, p_pessoa_id: pid || null, p_linha: linha || null, p_texto: texto || null, p_motivo: motivo || null });
  if (!r.ok) { const e = await trErroDe(r); return avisoAcao('erro', `✗ Não foi: ${/permiss|denied/i.test(e) ? 'este login não pode fazer este pedido — fale com o Fabio' : e}`, () => cgPedido(tipo, comp, pid, linha, idCampo)); }
  CARGOS_F.envioCorr = null; CARGOS_F.corrPid = null;
  avisoAcao('ok', tipo === 'FOLHA_FECHADA' ? `✓ Pedido feito às ${avisoHora()}: o robô baixa a Flash em até 5 min.` : tipo === 'CONFERIDO' ? `✓ Conferido às ${avisoHora()}: o robô envia à contabilidade.` : `✓ Correção pedida às ${avisoHora()}: a resposta aparece em "Correções pedidas".`);
  await cgPedidosCarregar(comp);
}
// 30/11/2026 [dono] (Organizador 11:41: "coloca as parcelas do décimo no filtro, vai ficar melhor"): o seletor de mês ganha
// "13º 2026 – 1ª parcela" e "– 2ª parcela"; escolhida uma delas, a tela mostra o cálculo por pessoa (vw_rh_13_pessoa, mesma conta
// da vw_rh_13_previsto), a lista para imprimir e as 5 etapas do ciclo (vw_rh_folha_ciclo, tipo 13_1 / 13_2)
const CG_13_OPS = [['13_1', '13º 2026 – 1ª parcela'], ['13_2', '13º 2026 – 2ª parcela']];
// 30/11/2026 [dono] (RH c62b43c/a2ea607): holerite = parcela + adiantado; o adiantado sai como desconto; "a pagar" = parcela (soma dos
// títulos do Saipos). Quem tem CLT só no papel (Neto, Hellen) vem "no holerite, não soma"
function cg13Campos(x, um) {
  const n = (v) => Number(v) || 0, nulo = (um ? x.parcela1 : x.parcela2) == null;
  const pag = n(um ? x.parcela1 : x.parcela2), adt = n(um ? x.adiantado_p1 : x.adiantado_p2), pf = n(um ? x.por_fora_p1 : x.por_fora_p2);
  return { nulo, so: /^SÓ POR FORA/.test(String(x.tipo || '')), hol: pag + adt, adt, pag, pf, tot: n(um ? x.total_p1 : x.total_p2) };
}
// 15/12/2026 [dono] (11:52): IMPORTAR A FOLHA DO 13º e conferir pessoa por pessoa. A tela lê o PDF (folha-13-leitor.js), rh_13_importar
// confere a parcela, o ano, a empresa e as somas e grava em rh_13_folha (nunca na folha do mês); vw_rh_13_conferencia compara com o
// nosso cálculo. O que desconta por fora do holerite (Edgar, Maerson) e o "13º por fora" não são diferença. Ficha folha.md §9
async function cg13ImpCarregar(tipo) {
  let L = [];
  try { const r = await trFetch(`vw_rh_folha_importacao?select=id,nome,quem,enviado_em,atendido_em,ok,resultado,situacao&tipo=eq.${tipo}&order=enviado_em.desc,id.desc&limit=4`); L = r.ok ? await r.json() : []; }
  catch (e) { L = []; }
  CARGOS.imp13[tipo] = L;
  if (CARGOS_F.aba === 'folha') renderModuloCargos();
}
async function cg13ConfCarregar() {
  try { CARGOS.conf13 = await consultarTudo('vw_rh_13_conferencia?select=*&order=empresa,nome,parcela') || []; }
  catch (e) { CARGOS.conf13 = { erro: e.message }; }
  if (CARGOS_F.aba === 'folha') renderModuloCargos();
}
async function cg13Importar(inp, tipo) {
  const arqs = [...inp.files]; inp.value = '';
  if (!arqs.length) return;
  const b64 = (f) => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => erro(new Error('não consegui ler o arquivo')); r.readAsDataURL(f); });
  const lidas = [], ruins = [];
  for (let i = 0; i < arqs.length; i++) {
    const f = arqs[i];
    avisoAcao('enviando', `Lendo ${arqs.length > 1 ? (i + 1) + ' de ' + arqs.length + ' ' : ''}(${f.name})…`);
    try {
      if (f.size > 10000000) throw new Error('o arquivo é grande demais para ser a folha');
      let doc = null;
      try { doc = f13Ler(await f13Paginas(new Uint8Array(await f.arrayBuffer()))); }
      catch (e) { if (/leitor de PDF/.test(e.message)) throw e; }   // PDF que não abre cai na recusa "não é o Extrato nem o Recibo"
      const recusa = f13Recusa(doc, tipo, 2026);
      const r = await trRpcSeguro('rh_13_importar', { p_tipo: tipo, p_ano: 2026, p_nome: f.name.slice(0, 200), p_conteudo: recusa ? '' : await b64(f), p_doc: recusa ? { recusa } : doc });
      if (recusa) { ruins.push(`${f.name}: ${recusa}`); continue; }
      if (!r.ok) throw new Error(await trErroDe(r));
      const d = await r.json();
      if (d && d.ok) lidas.push(d.resultado); else ruins.push(`${f.name}: ${(d && d.resultado) || 'não gravou'}`);
    } catch (e) { ruins.push(`${f.name}: ${e.message}`); }
  }
  CARGOS.ped = null;
  await Promise.all([cg13ImpCarregar(tipo), cg13ConfCarregar()]);
  if (ruins.length) avisoAcao('erro', `✗ ${lidas.length ? `${lidas.length} de ${arqs.length} entraram. ` : 'Nada foi gravado. '}${ruins.join(' · ')}.`);
  else avisoAcao('ok', `✓ ${lidas.length === 1 ? lidas[0] : lidas.length + ' arquivos lidos e gravados'} às ${avisoHora()}. A conferência está logo abaixo.`);
}
// de onde vem a diferença, com os dois números; '' = nada a explicar
function cg13Motivo(x) {
  const m = [], tem = (v) => v !== null && v !== undefined, dif = (a, b, folga) => tem(a) && tem(b) && Math.abs(Number(a) - Number(b)) >= folga, q = (v) => String(Number(v)).replace('.', ',');
  if (x.situacao === 'FALTOU') return 'não veio no arquivo desta empresa';
  if (x.situacao === 'NA_RESCISAO') return `saiu em ${cgData(x.desligamento)}: o 13º foi acertado na rescisão`;
  if (x.situacao === 'SEM_CADASTRO') return 'não está no nosso cadastro';
  if (x.situacao === 'SOBROU') return x.desligamento ? `saiu em ${cgData(x.desligamento)}: o 13º já foi na rescisão` : 'não está no nosso cálculo do 13º desta empresa';
  if (x.situacao === 'BATE') return '';
  if (dif(x.nosso_avos, x.deles_avos, 0.01)) m.push(`meses: nós ${q(x.nosso_avos)} × eles ${q(x.deles_avos)}`);
  if (dif(x.nosso_salario, x.deles_salario, 0.01)) m.push(`salário: nós ${cgR(x.nosso_salario)} × eles ${cgR(x.deles_salario)}`);
  if (dif(x.nossa_media, x.deles_media, 0.15)) m.push(`média por mês: nós ${cgR(x.nossa_media)} × eles ${cgR(x.deles_media)}`);
  if (dif(x.primeira_holerite, x.deles_primeira, 0.01)) m.push(`1ª parcela: o holerite foi ${cgR(x.primeira_holerite)}, eles descontaram ${cgR(x.deles_primeira)}`);
  else if (dif(x.nossa_primeira, x.deles_primeira, 0.01)) m.push(`1ª parcela: nós previmos ${cgR(x.nossa_primeira)}, o holerite foi ${cgR(x.deles_primeira)}`);
  if (dif(x.nosso_inss, x.deles_inss, 0.01)) m.push(`INSS: nós ${cgR(x.nosso_inss)} × eles ${cgR(x.deles_inss)}`);
  if (cgN(x.deles_irrf)) m.push(`IRRF no holerite: ${cgR(x.deles_irrf)}`);
  if (cgN(x.deles_outros_prov)) m.push(`outros valores a mais: ${cgR(x.deles_outros_prov)}`);
  if (cgN(x.deles_outros_desc)) m.push(`outros descontos: ${cgR(x.deles_outros_desc)}`);
  return m.join(' · ');
}
const CG_13_SIT = { FALTOU: [0, '✗ faltou', 'var(--farol-fora)'], SOBROU: [1, '✗ sobrou', 'var(--farol-fora)'], SEM_CADASTRO: [1, '✗ sobrou', 'var(--farol-fora)'],
  DIFERENCA: [2, 'diferença', 'var(--farol-perto)'], NA_RESCISAO: [3, 'na rescisão', 'var(--tx-3)'], BATE: [4, '✓ bate', 'var(--farol-ok)'] };
function cg13Linhas(tipo) {
  const par = tipo === '13_1' ? 1 : 2, C = Array.isArray(CARGOS.conf13) ? CARGOS.conf13 : [];
  return C.filter((x) => Number(x.parcela) === par && (!CARGOS_F.unidade || !x.unidade || x.unidade === CARGOS_F.unidade));   // sem cadastro = sem loja: aparece sempre
}
function cg13ConferenciaHtml(tipo) {
  if (CARGOS.conf13 === undefined) { CARGOS.conf13 = null; cg13ConfCarregar(); }
  if (CARGOS.conf13 === null) return '<div class="contexto">Lendo a conferência do 13º…</div>';
  if (CARGOS.conf13.erro) return `<div class="contexto" style="border-color:var(--farol-fora);">✗ Não consegui ler a conferência: ${cgEsc(CARGOS.conf13.erro)}</div>`;
  const T = cg13Linhas(tipo), P = T.filter((x) => x.situacao !== 'AGUARDANDO');
  if (!P.length) return '<div class="contexto" style="text-align:left;">A conferência com a contabilidade aparece aqui depois de importar os arquivos das 4 empresas.</div>';
  const S = (Q, k) => Q.reduce((a, x) => a + cgN(x[k]), 0), sinal = (v) => `${v > 0 ? '+ ' : v < 0 ? '− ' : ''}${cgR(Math.abs(v))}`;
  const emps = [...new Set(T.map((x) => x.empresa))].sort(), qt = (Q, ...s) => Q.filter((x) => s.includes(x.situacao)).length;
  const resumo = (Q) => [[qt(Q, 'BATE'), 'bate', 'batem'], [qt(Q, 'DIFERENCA'), 'diferença', 'diferenças'], [qt(Q, 'FALTOU'), 'faltou', 'faltaram'], [qt(Q, 'SOBROU', 'SEM_CADASTRO'), 'sobrou', 'sobraram'], [qt(Q, 'NA_RESCISAO'), 'na rescisão', 'na rescisão']]
    .filter(([n]) => n).map(([n, u, p]) => `${n} ${n === 1 ? u : p}`).join(' · ');
  const O = [...P].sort((a, b) => CG_13_SIT[a.situacao][0] - CG_13_SIT[b.situacao][0] || Math.abs(cgN(b.diferenca)) - Math.abs(cgN(a.diferenca)) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  const pend = qt(P, 'DIFERENCA', 'FALTOU', 'SOBROU', 'SEM_CADASTRO'), par2 = tipo === '13_2';
  return `<div class="section-label" style="margin-top:14px;">Conferência com a contabilidade</div>
    ${par2 ? '<div style="font-size:12px;color:var(--tx-4);margin:0 0 8px;">Calculamos = 13º do ano − 1ª parcela já paga − INSS. A lista "O que vamos pagar" ainda conta metade na 1ª, por isso o total dela é outro.</div>' : ''}
    <div class="cards">${emps.map((e) => { const Q = P.filter((x) => x.empresa === e);
      return `<div class="card ${!Q.length || qt(Q, 'FALTOU', 'SOBROU', 'SEM_CADASTRO') ? 'highlight' : 'neutral'}" style="text-align:left;"><div class="card-lbl">${cgEsc(e)}</div>
        <div class="card-val" style="font-size:18px;">${Q.length ? `${cgR(S(Q, 'recebido'))} <span style="font-size:12px;color:var(--tx-4);font-weight:600;">no holerite</span>` : '⏳ falta o arquivo'}</div>
        <div class="card-pct">${Q.length ? resumo(Q) : 'importe o PDF desta empresa'}</div></div>`; }).join('')}</div>
    <div id="tabelaCg13Conf" style="overflow-x:auto;"><table><thead><tr><th>Quem</th><th>Calculamos</th><th>Contabilidade</th><th>Diferença</th><th>Situação</th></tr></thead><tbody>
    ${O.map((x) => { const [, rot, cor] = CG_13_SIT[x.situacao], mot = cg13Motivo(x);
      return `<tr><td>${cgEsc(cgNome(x.nome))}<div style="font-size:11px;color:var(--tx-4);">${cgEsc(x.empresa)}</div></td><td>${x.calculado == null ? '–' : cgR(x.calculado)}</td><td>${x.recebido == null ? '–' : cgR(x.recebido)}</td>
      <td>${x.diferenca == null ? '–' : x.situacao === 'BATE' ? cgR(0) : `<b>${sinal(cgN(x.diferenca))}</b>`}</td>
      <td style="white-space:normal;min-width:220px;text-align:left;"><b style="color:${cor};">${rot}</b>${mot ? `<div style="font-size:12px;color:var(--tx-3);">${cgEsc(mot)}</div>` : ''}${
        cgN(x.fora_holerite) && x.recebido != null ? `<div style="font-size:12px;color:var(--tx-4);">no pagamento desconta ${cgR(x.fora_holerite)}, por fora do holerite</div>` : ''}</td></tr>`; }).join('')}
    </tbody><tfoot><tr class="liq"><td>Total · ${P.length}</td><td>${cgR(S(P, 'calculado'))}</td><td>${cgR(S(P, 'recebido'))}</td><td>${sinal(S(P, 'recebido') - S(P, 'calculado'))}</td><td></td></tr></tfoot></table></div>
    ${pend ? `<div style="margin:8px 0 4px;">${cgBotaoPasso('Copiar as diferenças para a contabilidade', `cg13Copiar('${tipo}')`, true)}</div>` : ''}`;
}
async function cg13Copiar(tipo) {
  const P = cg13Linhas(tipo).filter((x) => ['DIFERENCA', 'FALTOU', 'SOBROU', 'SEM_CADASTRO'].includes(x.situacao));
  const l = (x) => `- ${cgNome(x.nome)}: ${x.recebido == null ? `não veio no arquivo (nossa conta: ${cgR(x.calculado)})` : x.calculado == null ? `veio ${cgR(x.recebido)}; ${cg13Motivo(x)}` : `no holerite ${cgR(x.recebido)}, nossa conta ${cgR(x.calculado)}${cg13Motivo(x) ? ` (${cg13Motivo(x)})` : ''}`}`;
  const txt = `13º de 2026, ${tipo === '13_1' ? '1ª' : '2ª'} parcela: podem conferir estes pontos?\n` + [...new Set(P.map((x) => x.empresa))].sort().map((e) => `\n${e}\n${P.filter((x) => x.empresa === e).map(l).join('\n')}`).join('\n');
  try { await navigator.clipboard.writeText(txt); avisoAcao('ok', `✓ Texto copiado às ${avisoHora()}. Cole no e-mail ou no WhatsApp da contabilidade e clique em "Dúvidas enviadas".`); }
  catch (e) { avisoAcao('erro', '✗ Não copiou. Tente de novo.', () => cg13Copiar(tipo)); }
}
function cgEnvio13Html(comps, tipo, campo) {
  campo = campo || 'envioComp';   // 30/11 11:45 (dono): o 13º também no filtro da Conferência da folha (folhaComp)
  if (CARGOS.t13 === undefined) { CARGOS.t13 = null; consultarTudo('vw_rh_13_lista?select=*&order=empresa,tipo,nome').then((L) => { CARGOS.t13 = L || []; renderModuloCargos(); }).catch((e) => { CARGOS.t13 = { erro: e.message }; renderModuloCargos(); }); }
  const sel = cgSelPeriodo('Mês', [...comps].sort().map((c) => [c, cgMesRot(c)]).concat(CG_13_OPS), tipo,
    `(v) => { CARGOS_F.${campo} = v; CARGOS_F.envioEmp = null; CARGOS_F.envioAberta = null; CARGOS_F.folhaCol = null; CARGOS_F.folhaAberta = null; renderModuloCargos(); }`);
  const um = tipo === '13_1', L = CARGOS.t13;
  // as etapas do ciclo: a linha do tipo, em qualquer competência
  cgPedidos('2026-11-01');   // carrega o ciclo (vw_rh_folha_ciclo)
  const imp = campo === 'folhaComp' ? cgFolhaImportarHtml(tipo) : '';   // 15/12 [dono]: o mesmo botão da folha do mês
  let h = sel + imp + `<div class="caption-label" style="text-align:left;">${um ? '1ª parcela: a folha é o holerite aprovado (27/11); o por fora vem dos títulos "13 SALARIO POR FORA". Vence em 30/11.' : '2ª parcela: o total menos a 1ª, menos o INSS (e o que sobrou de adiantamento), mais o por fora. Pagamento em 18/12.'}</div>`;
  h += cgQuadroHtml('2026-11-01', tipo, null);
  // 30/11/2026 [dono] (18:08: "pra esse o envio à contabilidade e conferência ficou igual"): o 13º mora na Conferência da folha (lista,
  // imprimir, etapas); o Envio mostra só as etapas do ciclo e o atalho para a lista
  if (campo === 'envioComp') return h + `<div class="contexto" style="text-align:left;">A lista do 13º (folha, por fora e total, por empresa) e o botão de imprimir ficam na <b>Conferência da folha</b>.
    <div style="margin-top:8px;"><button type="button" class="preset-btn active" onclick="try { sessionStorage.setItem('cg13', '${tipo}'); } catch (e) {} mostrarModulo('pconf')">Ver a lista na Conferência da folha →</button></div></div>`;
  h += cg13ConferenciaHtml(tipo) + '<div class="section-label" style="margin-top:14px;">O que vamos pagar</div>';
  if (L === null) return h + '<div class="contexto">Lendo o 13º…</div>';
  if (L && L.erro) return h + `<div class="contexto" style="border-color:var(--farol-fora);">✗ Não consegui ler o 13º: ${cgEsc(L.erro)}</div>`;
  // 30/11/2026 [dono] (15:16: "não está considerando e mostrando os por fora que combinamos, meu, Hellen, Rita..."; RH): vw_rh_13_lista —
  // a folha (1ª = holerite aprovado) + o por fora dos títulos "13 SALARIO POR FORA" do Saipos; quem só tem por fora vem como "SÓ POR FORA"
  const P = (L || []).filter((x) => !CARGOS_F.unidade || x.unidade === CARGOS_F.unidade), n = (v) => Number(v) || 0;
  const C = (x) => cg13Campos(x, um), fol = (x) => C(x).pag, pf = (x) => C(x).pf, tot = (x) => C(x).tot, adt = (x) => C(x).adt, hol = (x) => C(x).nulo ? 0 : C(x).hol;
  const S = (Q, f) => Q.reduce((a, x) => a + f(x), 0);
  const emps = [...new Set(P.map((x) => x.empresa))];
  const venc = (P.find((x) => um ? x.venc_p1 : x.venc_p2) || {});
  h += `<div class="cards">${emps.map((e) => { const Q = P.filter((x) => x.empresa === e);
    return `<div class="card neutral" style="text-align:left;"><div class="card-lbl">${cgEsc(e)}</div><div class="card-val" style="font-size:18px;">${cgR(S(Q, tot))}</div>
      <div class="card-pct">folha ${cgR(S(Q, fol))} · por fora ${cgR(S(Q, pf))}</div></div>`; }).join('')}
    <div class="card neutral" style="text-align:left;"><div class="card-lbl">Total geral${(um ? venc.venc_p1 : venc.venc_p2) ? ' · vence ' + cgEsc(String(um ? venc.venc_p1 : venc.venc_p2).slice(8, 10) + '/' + String(um ? venc.venc_p1 : venc.venc_p2).slice(5, 7)) : ''}</div><div class="card-val" style="font-size:18px;">${cgR(S(P, tot))}</div>
      <div class="card-pct">folha ${cgR(S(P, fol))} · por fora ${cgR(S(P, pf))}</div></div></div>`;
  const linha = (x) => { const c = C(x);
    return `<tr><td>${cgEsc(cgNome(x.nome))}${c.so ? ' <span style="font-size:11px;color:var(--tx-4);">só por fora</span>' : ''}</td><td style="font-size:12px;">${cgEsc(x.empresa)}</td>
      <td>${c.nulo ? '<span style="font-size:12px;color:var(--tx-4);">no holerite, não soma</span>' : c.hol ? cgR(c.hol) : '–'}</td>
      <td>${c.adt ? `<span style="color:var(--farol-perto);">− ${cgR(c.adt)}</span><div style="font-size:11px;color:var(--tx-4);">adiantado, desconto por fora</div>` : '–'}</td>
      <td>${c.nulo ? '–' : cgR(c.pag)}</td><td>${c.pf ? cgR(c.pf) : '–'}</td><td><b>${cgR(c.tot)}</b></td></tr>`; };
  const cab = '<th>Nome</th><th>Empresa</th><th>Holerite</th><th>Adiantado</th><th>Folha a pagar</th><th>Por fora</th><th>Total</th>';
  const tot5 = (Q) => `<td>${cgR(S(Q, hol))}</td><td>${S(Q, adt) ? '− ' + cgR(S(Q, adt)) : '–'}</td><td>${cgR(S(Q, fol))}</td><td>${cgR(S(Q, pf))}</td><td>${cgR(S(Q, tot))}</td>`;
  h += `<div style="margin:6px 0;"><button type="button" class="preset-btn" onclick="cgEnvio13Imprimir('${tipo}')">🖨️ Imprimir a lista</button></div>
    <div id="tabelaCg13" style="overflow-x:auto;"><table><thead><tr>${cab}</tr></thead><tbody>
    ${emps.map((e) => { const Q = P.filter((x) => x.empresa === e);
      return Q.map(linha).join('') + `<tr style="font-weight:700;background:var(--surface-2);"><td>Total ${cgEsc(e)} · ${Q.length}</td><td></td>${tot5(Q)}</tr>`; }).join('')}
    </tbody><tfoot><tr class="liq"><td>Total geral · ${P.length}</td><td></td>${tot5(P)}</tr></tfoot></table></div>`;
  return h;
}
function cgEnvio13Imprimir(tipo) {
  const L = (CARGOS.t13 || []).filter((x) => !CARGOS_F.unidade || x.unidade === CARGOS_F.unidade), um = tipo === '13_1', n = (v) => Number(v) || 0;
  const w = window.open('', '_blank');
  if (!w) return avisoAcao('erro', '✗ O navegador bloqueou a janela de impressão: libere as janelas (pop-ups) e clique de novo.');
  const e = (t) => cgEsc(String(t == null ? '' : t));
  const emps = [...new Set(L.map((x) => x.empresa))];
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>13º 2026 — ${um ? '1ª' : '2ª'} parcela</title><style>
    body{font-family:Arial,sans-serif;margin:18px 24px;color:#000}h1{font-size:18px;margin:0 0 4px}h2{font-size:14px;margin:16px 0 4px}
    table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #bbb;padding:5px 6px;font-size:12.5px;text-align:left}th{font-size:10px;text-transform:uppercase;color:#45443f}
    .v{text-align:right;white-space:nowrap}.t td{font-weight:bold;border-top:2px solid #000}</style></head><body>
    <h1>13º salário 2026 — ${um ? '1ª parcela' : '2ª parcela (pagamento 18/12)'}</h1><div style="font-size:12px;color:#45443f;">impresso em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</div>
    ${emps.map((em) => { const Q = L.filter((x) => x.empresa === em);
      const C = (x) => cg13Campos(x, um), S = (R, f) => R.reduce((a, x) => a + f(x), 0);
      const fo = (x) => C(x).pag, pf = (x) => C(x).pf, to = (x) => C(x).tot, ad = (x) => C(x).adt, ho = (x) => C(x).nulo ? 0 : C(x).hol;
      return `<h2>${e(em)}</h2><table><thead><tr><th>Nome</th><th class="v">Holerite</th><th class="v">Adiantado</th><th class="v">Folha a pagar</th><th class="v">Por fora</th><th class="v">Total</th></tr></thead><tbody>
      ${Q.map((x) => { const c = C(x); return `<tr><td>${e(cgNome(x.nome))}${c.so ? ' (só por fora)' : ''}</td><td class="v">${c.nulo ? 'no holerite, não soma' : c.hol ? cgR(c.hol) : '–'}</td><td class="v">${c.adt ? '− ' + cgR(c.adt) : '–'}</td>
        <td class="v">${c.nulo ? '–' : cgR(c.pag)}</td><td class="v">${c.pf ? cgR(c.pf) : '–'}</td><td class="v">${cgR(c.tot)}</td></tr>`; }).join('')}
      <tr class="t"><td>Total · ${Q.length}</td><td class="v">${cgR(S(Q, ho))}</td><td class="v">${S(Q, ad) ? '− ' + cgR(S(Q, ad)) : '–'}</td><td class="v">${cgR(S(Q, fo))}</td><td class="v">${cgR(S(Q, pf))}</td><td class="v">${cgR(S(Q, to))}</td></tr></tbody></table>`; }).join('')}
    <h2>Total geral: ${cgR(L.reduce((a, x) => a + cg13Campos(x, um).tot, 0))} (folha ${cgR(L.reduce((a, x) => a + cg13Campos(x, um).pag, 0))} + por fora ${cgR(L.reduce((a, x) => a + cg13Campos(x, um).pf, 0))})</h2>
    <div style="font-size:11px;color:#45443f;margin-top:8px;">Holerite = folha a pagar + adiantado (o adiantado é descontado por fora). "No holerite, não soma": CLT só no papel; o valor é o por fora.</div>
    </body></html>`);
  w.document.close(); setTimeout(() => w.print(), 300);
}
function cgAbaEnvioCorpo() {
  const F = CARGOS_F;
  if (F.envioComp === '13_1' || F.envioComp === '13_2') {
    if (CARGOS.envio === undefined) { cgEnvioCarregar(); return '<div class="contexto">Lendo…</div>'; }
    const comps = CARGOS.envio && CARGOS.envio.lin ? [...new Set(CARGOS.envio.lin.map((x) => String(x.competencia).slice(0, 10)))] : [];
    return cgEnvio13Html(comps, F.envioComp);
  }
  if (CARGOS.envio === undefined) { cgEnvioCarregar(); return '<div class="contexto">Lendo o fechamento da folha…</div>'; }
  if (CARGOS.envio === null) return '<div class="contexto">Lendo o fechamento da folha…</div>';
  // 05/11/2026: a prévia ainda não abre para o login do painel (o RH está liberando a leitura do adiantamento)
  if (CARGOS.envio.erro && /permission denied/i.test(CARGOS.envio.erro)) return `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b>Envio à contabilidade — o RH está liberando os números deste mês.</b>
    <div style="margin-top:6px;">Assim que liberar, aparecem aqui as horas da Flash, as gratificações, o VT e o adiantamento de cada pessoa, com o arquivo e a planilha para baixar.</div></div>`;
  if (CARGOS.envio.erro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler o fechamento da folha: ${cgEsc(CARGOS.envio.erro)}
    <div style="margin-top:6px;"><button type="button" class="preset-btn" onclick="CARGOS.envio=undefined;renderModuloCargos()">Tentar de novo</button></div></div>`;
  const { comps, comp, M } = cgEnvioDoMes();
  if (!comps.length) return '<div class="contexto">Nenhum fechamento no banco ainda: falta carregar o txt da Flash do mês.</div>';
  const emps = [...new Set(M.map((x) => x.empresa_codigo))].sort();
  const ini = new Date(comp + 'T12:00:00'); const de = new Date(ini.getFullYear(), ini.getMonth() - 1, 26), ate = new Date(ini.getFullYear(), ini.getMonth(), 25);
  const tem = (f) => M.some(f);
  const empsFlash = new Set(M.filter((x) => x.medida === 'horas').map((x) => x.empresa_codigo));
  const conf = (CARGOS.envio.conf || []).find((x) => String(x.competencia).slice(0, 10) === comp);
  // Dias das faltas ✓ quando toda pessoa com falta (0040) no arquivo da Flash tem a linha DSR (RH 05/11)
  const PT = cgEnvioPessoas(M), fComF = PT.filter((p) => p.falta).length, fPend = PT.filter((p) => p.falta && !p.dsr).length;
  // 12/11/2026 (usabilidade penvio): o mês na lista suspensa, como nas outras telas de Pessoas; "Marcar como conferido" desceu
  // para o fim, depois das duas tabelas que se conferem
  const empNome = new Map();
  (CARGOS.envio.prev || []).concat(CARGOS.pessoas || []).forEach((x) => { const m = /^(\d+)\s*-\s*(.+)$/.exec(String(x.empresa || '')); if (m && !empNome.has(m[1])) empNome.set(m[1], m[2]); });
  const empRot = (e) => empNome.has(String(e)) ? `${cgEsc(empNome.get(String(e)))} (${cgEsc(e)})` : `Empresa ${cgEsc(e)}`;
  let h = `${cgSelPeriodo('Mês', [...comps].sort().map((c) => [c, cgMesRot(c)]).concat(CG_13_OPS), comp,
      "(v) => { CARGOS_F.envioComp = v; CARGOS_F.envioEmp = null; CARGOS_F.envioAberta = null; renderModuloCargos(); }")}
    <div class="caption-label" style="text-align:left;">Período ${de.toLocaleDateString('pt-BR')} a ${ate.toLocaleDateString('pt-BR')}.</div>
    ${cgQuadroHtml(comp, 'MENSAL', cgEtapas(comp, empsFlash))}
    ${cgFolhaTopoHtml(comp, PT)}`;
  const botaoConferido = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 12px;">${conf
      ? `<span style="font-size:12.5px;color:var(--farol-ok);">✓ Conferido — pode enviar à contabilidade.</span> ${cgBotaoPasso('Desfazer a conferência', `cgEnvioConferir('${comp}',false)`, true)}`
      : cgBotaoPasso('Marcar como conferido', `cgEnvioConferir('${comp}',true)`)}</div>`;
  // um cartão por empresa: clicar filtra a tabela
  h += `<div class="cards">${emps.map((e) => {
      const L = M.filter((x) => x.empresa_codigo === e), P = cgEnvioPessoas(L), ativo = F.envioEmp === e;
      const us = [...new Set(L.map((x) => x.unidade).filter(Boolean))].join(' · ');
      const soma = (k) => P.reduce((a, p) => a + (p[k] || 0), 0);
      return `<div class="card ${ativo ? 'highlight' : 'neutral'}" style="text-align:left;cursor:pointer;" onclick="CARGOS_F.envioEmp=CARGOS_F.envioEmp==='${cgEsc(e)}'?null:'${cgEsc(e)}';CARGOS_F.envioAberta=null;renderModuloCargos()">
        <div class="card-lbl">${empRot(e)}${us ? ' · ' + cgEsc(us) : ''}${ativo ? ' ✕' : ''}</div>
        <div class="card-val" style="font-size:18px;">${P.length} <span style="font-size:12px;color:var(--tx-4);font-weight:600;">${P.length === 1 ? 'pessoa' : 'pessoas'} · ${L.length} lançamentos</span></div>
        <div class="card-pct" style="line-height:1.6;">horas extras ${cgEnvHM(soma('he100') + soma('he70')) || '–'} · faltas ${cgEnvHM(soma('falta') + soma('atraso')) || '–'}<br>
          gratificações ${cgR0(soma('grat'))} · VT ${P.some((p) => p.vtPct) ? P.filter((p) => p.vt).length + ' com desconto' : cgR0(soma('vt'))} · adiantamento ${cgR0(soma('adt'))}</div></div>`; }).join('')}</div>`;
  h += cgFiltroUnidade(CARGOS.pessoas);
  const P = cgEnvioPessoas(M.filter((x) => !F.envioEmp || x.empresa_codigo === F.envioEmp));
  const fora = P.filter((p) => p.fora).length;
  // adiantamento: o do painel × o que a folha da contabilidade descontou (só quando a folha do mês já voltou)
  const prevC = (CARGOS.envio.prev || []).filter((x) => String(x.competencia).slice(0, 10) === comp
    && (!F.envioEmp || String(x.empresa).split(' ')[0] === F.envioEmp));
  const adtDif = [];
  if (prevC.length) {
    const pm = new Map(P.map((p) => [p.k, p]));
    const prevK = new Map(prevC.map((x) => [String(x.empresa).split(' ')[0] + '|' + x.matricula, x]));
    new Set([...prevK.keys(), ...P.filter((p) => p.adt).map((p) => p.k)]).forEach((k) => {
      const p = pm.get(k), x = prevK.get(k), a = (p && p.adt) || 0, b = cgN(x && x.adiantamento);
      if (F.unidade && !p) return;
      if (Math.abs(a - b) >= 0.01) adtDif.push({ k, nome: (p && p.nome) || (x && x.nome), a, b });
    });
  }
  const adtDifK = new Set(adtDif.map((d) => d.k));
  const avisos = `${fora ? `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);">${fora} ${fora === 1 ? 'matrícula da Flash não está' : 'matrículas da Flash não estão'} no cadastro: conferir antes de enviar.</div>` : ''}
    ${adtDif.length ? `<div class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b>Adiantamento: o painel e a folha da contabilidade não batem em ${adtDif.length} ${adtDif.length === 1 ? 'pessoa' : 'pessoas'}.</b>
      <div style="margin-top:4px;">${adtDif.map((d) => `${cgEsc(cgNome(d.nome))}: painel ${d.a ? cgR(d.a) : 'sem adiantamento'} × contabilidade ${d.b ? cgR(d.b) : 'sem desconto'}`).join('<br>')}</div></div>` : ''}`;
  const tabela = (id, ks) => {
    const C = CG_ENV_COLS.filter(([k]) => ks.includes(k)), Q = P.filter((p) => ks.some((k) => p[k]));
    if (!Q.length) return '<div class="contexto">Nada neste mês.</div>';
    // 12/11/2026 (usabilidade penvio): "Empresa · matr." foi para a última coluna (é de conferência, não de leitura); ▸ no nome
    return `<div id="${id}" style="overflow-x:auto;"><table><thead><tr><th>Nome</th>${C.map(([, r]) => `<th>${r}</th>`).join('')}<th>Empresa · matr.</th></tr></thead><tbody>
    ${Q.map((p) => { const ab = F.envioAberta === id + p.k;
      return `<tr style="cursor:pointer;" onclick='CARGOS_F.envioAberta=CARGOS_F.envioAberta===${cgEsc(JSON.stringify(id + p.k))}?null:${cgEsc(JSON.stringify(id + p.k))};renderModuloCargos()'>
        <td>${ab ? '▾' : '▸'} ${cgEsc(cgNome(p.nome))}${cg13Chip(p.pessoa_id, p.nome, comp)} <span style="font-size:11px;color:var(--tx-5);">${cgEsc(p.unidade || '')}</span>${p.fora ? ' <span style="font-size:11px;color:var(--farol-perto);">fora do cadastro</span>' : ''}</td>
        ${C.map(([k]) => `<td${k === 'adt' && adtDifK.has(p.k) ? ' style="color:var(--farol-perto);font-weight:700;" title="não bate com a folha da contabilidade"'
          : k === 'dsr' && p.dsrOrigem ? ` title="${cgEsc(p.dsrOrigem)}"` : k === 'falta' && p.falta && !p.dsr ? ' style="color:var(--farol-perto);" title="falta sem a linha de dias para o DSR"' : ''}>${cgEnvVal(k, p[k], p.vtPct)}${k === 'dsr' && p.dsrOrigem ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;">${cgEsc(String(p.dsrOrigem).replace(/^.*?:\s*/, ''))}</div>` : ''}</td>`).join('')}
        <td style="color:var(--tx-4);">${cgEsc(p.empresa)} · ${cgEsc(p.matricula)}</td></tr>
        ${ab ? `<tr><td colspan="${C.length + 2}">${cgEnvioLinhasHtml({ ...p, lin: p.lin.filter((x) => { const c = CG_ENV_COLS.find(([, , f]) => f(x)); return c && ks.includes(c[0]); }) })}</td></tr>` : ''}`; }).join('')}
    </tbody><tfoot><tr class="sub"><td>${Q.length} ${Q.length === 1 ? 'pessoa' : 'pessoas'}</td>
      ${C.map(([k]) => { const pct = k === 'vt' && Q.some((p) => p.vtPct), n = Q.filter((p) => p[k]).length;
        return `<td>${pct ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'}` : cgEnvVal(k, Q.reduce((a, p) => a + (p[k] || 0), 0))}</td>`; }).join('')}<td></td></tr></tfoot></table></div>`;
  };
  const E = CARGOS.etapas || { flash: { st: 'falta' }, envio: { st: 'falta' } };
  const stTit = (e, ok) => e.st === 'ok' ? `<span style="color:var(--farol-ok);">✓ ${ok}</span>` : e.st === 'erro' ? `<span style="color:var(--farol-fora);">✗ ${cgEsc(e.txt)}</span>` : e.st === 'espera' ? `<span style="color:var(--farol-perto);">⏳ ${cgEsc(e.txt)}</span>` : '<span style="color:var(--tx-4);">ainda não</span>';
  h += avisos + `<div class="section-label" style="margin-top:14px;">Horas da Flash · ${stTit(E.flash, 'baixadas pelo robô' + (E.flash.txt ? ' · ' + cgEsc(E.flash.txt) : ''))}</div>
    <${E.flash.st === 'ok' ? 'details style="display:none;"' : 'details class="caption-label" style="text-align:left;line-height:1.7;"'}><summary style="cursor:pointer;">Se precisar baixar à mão na Flash <span style="color:var(--tx-4);">(passo a passo)</span></summary>
      Flash › Controle de jornada › Integrações › Domínio › <b>Exportar arquivo</b> › código da empresa (945 / 944 / 413) › Período fechado (mês/ano) ›
      conjunto "Exportação para contabilidade" › Selecionar pessoas: <b>só os registrados da empresa que batem ponto</b>${comp >= '2026-11-01' ? ' › "Exportar apenas funcionários com espelho de ponto FECHADO" = <b>Sim</b>' : ''}.
      Cidadão AV (350) não tem arquivo. O txt baixado é o que vale: a Conferência da folha compara com ele.</details>
    ${tabela('tabelaCgEnvioFlash', CG_ENV_FLASH)}
    <div class="section-label" style="margin-top:18px;">O que vai à contabilidade · ${E.envio.st === 'ok' ? `<span style="color:var(--farol-ok);">✓ enviado ${cgEsc(E.envio.txt)}</span>` : E.envio.st === 'falta' ? '<span style="color:var(--tx-4);">o robô envia depois do "Conferido"</span>' : stTit(E.envio)}</div>
    <div class="caption-label" style="text-align:left;margin:2px 0 8px;">O robô junta este arquivo com o da Flash e manda para a contabilidade. <a href="javascript:void(0)" onclick="cgEnvioXlsx()">baixar uma cópia (.xlsx)</a></div>
    ${tabela('tabelaCgEnvioPainel', CG_ENV_PAINEL)}`;
  CARGOS.envComp = comp;   // a linha de cada pessoa usa no "Pedir correção"
  void botaoConferido;   // 27/11: o "Marcar como conferido" antigo deu lugar ao pedido CONFERIDO
  return h;
}
function cgEnvioLinhasHtml(p) {
  const comp = CARGOS.envComp, inp = 'padding:5px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;font:inherit;';
  return `<div id="tabelaCgEnvioLin" onclick="event.stopPropagation()" style="overflow-x:auto;max-width:860px;"><table><thead><tr><th>Rubrica</th><th>Valor</th><th>Na Flash</th><th>De onde vem</th><th></th></tr></thead><tbody>
    ${p.lin.map((x, i) => { const lin = `${x.rubrica} · ${x.descricao}`, id = `cgCorr_${p.pid || 0}_${i}`, ab = CARGOS_F.envioCorr === id;
      return `<tr><td>${cgEsc(x.rubrica)} · ${cgEsc(x.descricao)}</td>
      <td>${x.medida === 'horas' ? cgEnvHM(cgEnvMin(x.valor)) : cgR(x.valor)}</td>
      <td style="color:var(--tx-4);">${x.medida === 'horas' ? cgEsc(cgN(x.valor).toFixed(2)) : ''}</td>
      <td style="color:var(--tx-4);">${cgEsc(x.origem)}</td>
      <td>${comp && p.pid && !ab ? `<button type="button" class="preset-btn" onclick="CARGOS_F.envioCorr='${id}';renderModuloCargos()">Pedir correção</button>` : ''}</td></tr>
      ${ab ? `<tr><td colspan="5"><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        <input id="${id}_t" placeholder="o que está errado" style="flex:1 1 220px;${inp}"><input id="${id}_m" placeholder="motivo (opcional)" style="flex:1 1 160px;${inp}">
        <button type="button" class="preset-btn active" onclick='cgPedido("CORRECAO","${comp}",${Number(p.pid)},${cgEsc(JSON.stringify(lin))},"${id}")'>Enviar a correção</button>
        <button type="button" class="preset-btn" onclick="CARGOS_F.envioCorr=null;renderModuloCargos()">Cancelar</button></div></td></tr>` : ''}`; }).join('')}</tbody></table></div>`;
}
// ---- dia de cada falta (rh_falta_data) e "conferido" (rh_fechamento_conferido), do RH em 05/11/2026 ----
function cgEnvDias(comp, pid) { return (CARGOS.envio.fdias || []).filter((x) => String(x.competencia).slice(0, 10) === comp && x.pessoa_id === pid).map((x) => String(x.data).slice(0, 10)).sort(); }
function cgEnvQuem(e) { return cgNome(String(e || '').split('@')[0]) || '–'; }
function cgEnvQuando(t) { if (!t) return ''; const d = new Date(t); return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }); }
function cgEnvDiasRot(comp, pid) {
  const n = cgEnvDias(comp, pid).length;
  return n ? `<div style="font-size:11px;color:var(--tx-4);">${n} ${n === 1 ? 'dia' : 'dias'}</div>` : '<div style="font-size:11px;color:var(--farol-perto);">falta o dia</div>';
}
function cgEnvDiasHtml(comp, p) {
  const ds = cgEnvDias(comp, p.pid), ini = new Date(comp + 'T12:00:00');
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const de = iso(new Date(ini.getFullYear(), ini.getMonth() - 1, 26)), ate = iso(new Date(ini.getFullYear(), ini.getMonth(), 25));
  return `<div onclick="event.stopPropagation()" style="margin:4px 0 10px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;max-width:760px;">
    <b style="font-size:12.5px;">Dias das faltas</b> <span style="font-size:12px;color:var(--tx-4);">— ${cgEnvHM(p.falta)} de falta na Flash</span>
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;">
      ${ds.map((d) => `<span class="preset-btn" style="cursor:default;">${cgData(d)} <a href="javascript:void(0)" title="tirar este dia" onclick="cgEnvDiasSalvar('${comp}',${p.pid},${cgEsc(JSON.stringify(ds.filter((x) => x !== d)))})" style="color:var(--tx-4);margin-left:4px;">✕</a></span>`).join('') || '<span style="font-size:12px;color:var(--farol-perto);">nenhum dia informado</span>'}
      <input type="date" id="cgEnvDia_${p.pid}" min="${de}" max="${ate}" style="padding:5px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
      ${cgBotaoPasso('Acrescentar o dia', `cgEnvDiaMais('${comp}',${p.pid})`, true)}</div></div>`;
}
function cgEnvDiaMais(comp, pid) {
  const el = document.getElementById('cgEnvDia_' + pid), d = el && el.value;
  if (!d) return avisoAcao('atencao', '! Escolha o dia da falta no calendário e clique em "Acrescentar o dia".');
  const ds = cgEnvDias(comp, pid);
  if (ds.includes(d)) return avisoAcao('atencao', `! O dia ${cgData(d)} já está na lista.`);
  cgEnvDiasSalvar(comp, pid, ds.concat(d).sort());
}
async function cgEnvDiasSalvar(comp, pid, dias) {
  avisoAcao('atencao', '… gravando os dias da falta');
  const r = await trRpcSeguro('rh_falta_datas_salvar', { p_competencia: comp, p_pessoa_id: pid, p_datas: dias });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgEnvDiasSalvar(comp, pid, dias));
  CARGOS.envio.fdias = (CARGOS.envio.fdias || []).filter((x) => !(String(x.competencia).slice(0, 10) === comp && x.pessoa_id === pid))
    .concat(dias.map((d) => ({ competencia: comp, pessoa_id: pid, data: d })));
  renderModuloCargos();
  avisoAcao('ok', `✓ ${dias.length ? `${dias.length} ${dias.length === 1 ? 'dia de falta gravado' : 'dias de falta gravados'}` : 'Dias de falta apagados'} às ${avisoHora()}.`);
}
async function cgEnvioConferir(comp, sim) {
  avisoAcao('atencao', sim ? '… marcando como conferido' : '… desfazendo a conferência');
  const r = await trRpcSeguro('rh_fechamento_conferir', { p_competencia: comp, p_conferido: sim });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgEnvioConferir(comp, sim));
  const quando = sim ? await r.json().catch(() => null) : null;
  CARGOS.envio.conf = (CARGOS.envio.conf || []).filter((x) => String(x.competencia).slice(0, 10) !== comp)
    .concat(sim ? [{ competencia: comp, conferido_por: ((typeof rmbSessao === 'function' && rmbSessao()) || {}).email || '', conferido_em: quando || new Date().toISOString() }] : []);
  renderModuloCargos();
  avisoAcao('ok', sim ? `✓ ${cgMesRot(comp)} marcado como conferido às ${avisoHora()}.` : `✓ Conferência de ${cgMesRot(comp)} desfeita às ${avisoHora()}.`);
}
function cgEnvioBaixar(nome, texto, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// Layout do txt da Flash (43 caracteres): "10" · matrícula (10) · AAAAMM · rubrica (4) · "11" · valor (10) · empresa (9).
// Horas: o número cru da Flash × 1000. R$: × 100 — é TESTE (dono 29/10 12:59): a contabilidade diz se o Domínio aceita R$ no mesmo arquivo.
function cgEnvioArquivo(emp) {
  try {
    const { comp, M } = cgEnvioDoMes();
    const L = M.filter((x) => x.empresa_codigo === emp && cgN(x.valor));
    if (!L.length) return avisoAcao('atencao', `! A empresa ${emp} não tem lançamento neste mês: nada a gerar.`);
    const am = comp.slice(0, 4) + comp.slice(5, 7), z = (v, n) => String(v).padStart(n, '0');
    const ruins = L.filter((x) => !/^\d+$/.test(String(x.matricula)) || !/^\d{4}$/.test(String(x.rubrica)));
    if (ruins.length) return avisoAcao('erro', `✗ Não gerou: ${ruins.length} lançamento(s) sem matrícula ou rubrica válida (ex.: ${ruins[0].nome}). Corrija o cadastro e tente de novo.`, () => cgEnvioArquivo(emp));
    const txt = L.map((x) => '10' + z(x.matricula, 10) + am + x.rubrica + '11'
      + z(Math.round(cgN(x.valor) * (x.medida === 'horas' ? 1000 : 100)), 10) + z(emp, 9)).join('\r\n') + '\r\n';
    cgEnvioBaixar(`contabilidade-${emp}-${am}-TESTE.txt`, txt, 'text/plain');
    avisoAcao('ok', `✓ Arquivo de TESTE da empresa ${emp} gerado (${L.length} linhas) às ${avisoHora()}. Está na pasta de downloads.`);
  } catch (e) { avisoAcao('erro', `✗ Não gerou o arquivo: ${e.message}.`, () => cgEnvioArquivo(emp)); }
}
// ---- .xlsx montado no navegador (zip sem compressão + SpreadsheetML), sem biblioteca (05/11/2026) ----
function cgCrc32(b) {
  let t = cgCrc32.t; if (!t) { t = cgCrc32.t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
}
function cgZip(arquivos) {   // [{nome, texto}] → Blob (método 0 = guardado)
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
  const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  arquivos.forEach((a) => {
    const nome = enc.encode(a.nome), dado = enc.encode(a.texto), crc = cgCrc32(dado);
    const loc = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(dado.length), ...u32(dado.length), ...u16(nome.length), ...u16(0)]);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(dado.length), ...u32(dado.length),
      ...u16(nome.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), nome);
    partes.push(loc, nome, dado); pos += loc.length + nome.length + dado.length;
  });
  const tamC = central.reduce((a, x) => a + x.length, 0);
  const fim = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(arquivos.length), ...u16(arquivos.length), ...u32(tamC), ...u32(pos), ...u16(0)]);
  return new Blob([...partes, ...central, fim], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function cgXlsx(abas) {   // [{nome, linhas: [[valor]]}]; número vira célula numérica, o resto texto
  const x = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = (i) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const folha = (L) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${L.map((r, i) =>
    `<row r="${i + 1}">${r.map((v, j) => typeof v === 'number' ? `<c r="${col(j)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const nomes = abas.map((a) => x(String(a.nome).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)));
  return cgZip([
    { nome: '[Content_Types].xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${abas.map((a, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
    { nome: '_rels/.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nome: 'xl/workbook.xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nomes.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
    { nome: 'xl/_rels/workbook.xml.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((a, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>` },
    ...abas.map((a, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, texto: folha(a.linhas) })),
  ]);
}
// "Arquivo do painel" para a contabilidade: uma aba por empresa, só as rubricas do painel (gratificação, VT, adiantamento, DSR)
function cgEnvioXlsx() {
  try {
    const { comp, M } = cgEnvioDoMes();
    const ehPainel = (x) => { const c = CG_ENV_COLS.find(([, , f]) => f(x)); return c && CG_ENV_PAINEL.includes(c[0]); };
    const L = M.filter((x) => ehPainel(x) && cgN(x.valor));
    if (!L.length) return avisoAcao('atencao', '! Nada do painel a enviar neste mês (gratificação, VT, adiantamento ou dias de falta).');
    const emps = [...new Set(L.map((x) => x.empresa_codigo))].sort();
    const abas = emps.map((e) => {
      const E = L.filter((x) => x.empresa_codigo === e).sort((a, b) => String(a.nome).localeCompare(String(b.nome)) || String(a.rubrica).localeCompare(String(b.rubrica)));
      const linhas = [[`Empresa ${e} · ${cgMesRot(comp)}`], [], ['Matrícula', 'Nome', 'Rubrica', 'Descrição', 'Valor', 'Observação']];
      E.forEach((x) => linhas.push([String(x.matricula), cgNome(x.nome), String(x.rubrica), x.descricao || '', Math.round(cgN(x.valor) * 100) / 100,
        x.rubrica === 'DSR' ? `${cgN(x.valor)} dia(s) — ${String(x.origem || '').replace(/^.*?:\s*/, '')}` : x.medida === '%' ? '%' : 'R$']));
      linhas.push([], ['Total por rubrica']);
      [...new Set(E.map((x) => x.rubrica))].forEach((r) => { const R = E.filter((x) => x.rubrica === r);
        if (R[0].medida === '%') { linhas.push(['', '', String(r), R[0].descricao || '', R.length, 'pessoas']); return; }
        linhas.push(['', '', String(r), R[0].descricao || '', Math.round(R.reduce((a, x) => a + cgN(x.valor), 0) * 100) / 100, r === 'DSR' ? 'dias' : 'R$']); });
      return { nome: 'Empresa ' + e, linhas };
    });
    const blob = cgXlsx(abas), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `contabilidade-painel-${comp.slice(0, 7)}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    avisoAcao('ok', `✓ Arquivo gerado às ${avisoHora()} (${emps.length} ${emps.length === 1 ? 'empresa' : 'empresas'}, ${L.length} linhas). Está na pasta de downloads.`);
  } catch (e) { avisoAcao('erro', `✗ Não gerou o arquivo: ${e.message}.`, cgEnvioXlsx); }
}
function cgEnvioPlanilha() {
  try {
    const F = CARGOS_F, { comp, M } = cgEnvioDoMes();
    const L = M.filter((x) => !F.envioEmp || x.empresa_codigo === F.envioEmp);
    if (!L.length) return avisoAcao('atencao', '! Nada a pôr na planilha neste mês.');
    const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"', br = (v) => cgN(v).toFixed(2).replace('.', ',');
    const cab = ['Competência', 'Empresa', 'Matrícula', 'Nome', 'Unidade', 'Rubrica', 'Descrição', 'Medida', 'Valor (horas em HH:MM)', 'Valor da Flash', 'De onde vem'];
    const lin = L.map((x) => [cgMesRot(comp), x.empresa_codigo, x.matricula, x.nome, x.unidade, x.rubrica, x.descricao, x.medida,
      x.medida === 'horas' ? cgEnvHM(cgEnvMin(x.valor)) : br(x.valor), x.medida === 'horas' ? br(x.valor) : '', x.origem].map(q).join(';'));
    cgEnvioBaixar(`conferencia-folha-${comp.slice(0, 7)}${F.envioEmp ? '-' + F.envioEmp : ''}.csv`, '﻿' + [cab.map(q).join(';')].concat(lin).join('\r\n'), 'text/csv;charset=utf-8');
    avisoAcao('ok', `✓ Planilha de conferência gerada (${L.length} linhas) às ${avisoHora()}. Está na pasta de downloads.`);
  } catch (e) { avisoAcao('erro', `✗ Não gerou a planilha: ${e.message}.`, cgEnvioPlanilha); }
}

// ---------- FÉRIAS (29/10/2026, chat RH) ----------
// Período aquisitivo contado da admissão do registro; prazo de gozo = fim do concessivo (depois dele, dobro). Valor é estimativa:
// (salário + média de HE, ad. noturno, confiança e 10% das folhas no banco) ÷ 30 × dias × 4/3. Programar é na Flash (Hellen).
// situação da vw_rh_ferias (refeita 29/10 a partir da programação da contabilidade): vale o começo do texto
const CG_FER_COR = [['em dobro', 'var(--farol-fora)'], ['obrigatória', 'var(--farol-perto)'], ['pode dar', 'var(--tx-1)'], ['programada', 'var(--farol-ok)'],
                    ['em formação', 'var(--tx-4)'], ['fora do cadastro', 'var(--farol-perto)'], ['saiu', 'var(--tx-4)']];
async function cgFeriasCarregar() {
  CARGOS.ferias = null;
  try {
    const [per, gozo, aPagar] = await Promise.all([consultarTudo('vw_rh_ferias?select=*&order=limite_gozo.nullslast,nome'),
                                           consultarTudo('vw_rh_ferias_gozo?select=*&order=inicio.desc').catch(() => []),
                                           // regime (auditoria #64): férias a pagar = CAIXA (o dia em que sai do banco)
                                           consultarTudo('vw_rh_previsao_a_pagar?select=dia,unidade,valor,confianca&tipo=eq.FERIAS').catch(() => null)]);
    CARGOS.ferias = { per, gozo, aPagar };
  } catch (e) { CARGOS.ferias = { erro: e.message }; }
  if (CARGOS_F.aba === 'ferias') renderModuloCargos();
}
function cgAbaFerias() {
  const F = CARGOS_F;
  if (CARGOS.ferias === undefined) { cgFeriasCarregar(); return '<div class="contexto">Lendo as férias…</div>'; }
  if (CARGOS.ferias === null) return '<div class="contexto">Lendo as férias…</div>';
  if (CARGOS.ferias.erro) return `<div class="contexto">Não consegui ler as férias: ${cgEsc(CARGOS.ferias.erro)}</div>`;
  const { per, gozo } = CARGOS.ferias;
  const sit = (x) => String(x.situacao || '');
  const cor = (s) => (CG_FER_COR.find(([k]) => s.startsWith(k)) || [null, 'var(--tx-3)'])[1];
  const alerta = (x) => /^(em dobro|obrigatória)/.test(sit(x));
  // 30/10/2026: quem precisa começar em menos de 90 dias e não tem nada marcado na Flash
  const perto = (x) => /^pode dar/.test(sit(x)) && !cgN(x.dias_programados) && cgN(x.dias_ate_o_limite) < 90;
  const formacao = (x) => /^em formação/.test(sit(x));
  const marcada = (x) => cgN(x.dias_programados) > 0;
  // quem saiu vai para Rescisões; quem está fora do cadastro vira alerta em Cargos e salários
  const U = per.filter((x) => !/^(saiu|fora do cadastro)/.test(sit(x)) && (!F.unidade || x.unidade === F.unidade));
  const podem = U.filter((x) => /^(pode dar|obrigatória|em dobro)/.test(sit(x)));
  const A = U.filter((x) => alerta(x) || perto(x));
  const dataBase = per.map((x) => x.data_base).filter(Boolean).sort().pop();
  let h = dataBase ? `<h3 style="margin:8px 0;">Programação da contabilidade de ${cgData(dataBase)}</h3>` : '';
  // 11/11/2026 (dono 17:35, chat RH; proposta 2026-11-11-rh-ferias-vence-a-segunda): a regra à vista
  h += '<div class="contexto" style="text-align:left;"><b>Férias são obrigatórias antes de vencer a segunda.</b> Depois disso, paga em dobro.</div>';
  if (A.length) h += `<div class="contexto" style="text-align:left;border-color:${A.some(alerta) ? 'var(--farol-fora)' : 'var(--farol-perto)'};">${A.map((x) =>
      `<div style="color:${alerta(x) ? cor(sit(x)) : 'var(--farol-perto)'};font-weight:700;">${cgEsc(cgNome(x.nome || x.apelido))} — ${cgN(x.dias_a_gozar)} dias — começar até ${cgData(x.limite_gozo)} — ${alerta(x) ? cgEsc(sit(x)) : 'perto do limite'}</div>`).join('')}</div>`;
  else h += `<div class="contexto" style="text-align:left;border-color:var(--farol-ok);"><b style="color:var(--farol-ok);">✓ Nenhuma férias em dobro, obrigatória ou perto do limite agora.</b></div>`;
  const card = (id, rot, L, pe) => `<div class="card neutral" style="cursor:pointer;${F.ferCard === id ? ' outline:2px solid var(--marca-amarelo);' : ''}" onclick="CARGOS_F.ferCard=CARGOS_F.ferCard==='${id}'?null:'${id}';renderModuloCargos()"><div class="card-lbl">${rot}</div><div class="card-val">${L.length}</div><div class="card-pct">${pe}</div></div>`;
  const totalDe = (L) => cgR0(L.reduce((a, x) => a + cgN(x.valor_estimado), 0));
  // 30/10/2026 (dono): marcada na Flash entra como provisão (a aprovar) e vira despesa depois de aprovada
  const ate60 = new Date(Date.now() + 60 * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const P60 = CARGOS.ferias.aPagar && CARGOS.ferias.aPagar.filter((x) => String(x.dia) <= ate60 && (!F.unidade || x.unidade === F.unidade));
  const soma60 = (c) => P60.filter((x) => !c || x.confianca === c).reduce((a, x) => a + cgN(x.valor), 0);
  h += `<div class="cards">
      ${card('podem', 'Podem tirar', podem, totalDe(podem))}
      ${card('marcadas', 'Marcadas na Flash', U.filter(marcada), cgR0(U.filter(marcada).reduce((a, x) => a + cgN(x.valor_programado), 0)))}
      ${card('formacao', 'Em formação', U.filter(formacao), `provisão ${totalDe(U.filter(formacao))}`)}
      ${P60 ? `<div class="card neutral"><div class="card-lbl">A pagar em 60 dias</div><div class="card-val">${cgR0(soma60())}</div><div class="card-pct">provisão ${cgR0(soma60('ESTIMATIVA'))} · despesa ${cgR0(soma60('CALCULADO'))} · pelo caixa (dia do pagamento)</div></div>` : ''}
    </div>
    ${cgFiltroUnidade(CARGOS.pessoas)}`;
  const vis = (F.ferCard === 'podem' ? podem : F.ferCard === 'marcadas' ? U.filter(marcada) : F.ferCard === 'formacao' ? U.filter(formacao) : U.filter((x) => !formacao(x) || marcada(x)))
    .slice().sort((a, b) => String(a.limite_gozo || '9999').localeCompare(String(b.limite_gozo || '9999')) || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));   // quem está mais perto do limite primeiro
  const maisUmAno = (d) => { if (!d) return null; const x = new Date(String(d).slice(0, 10) + 'T12:00:00'); x.setFullYear(x.getFullYear() + 1); return x.toLocaleDateString('en-CA'); };
  // "Vence a 2ª" = último dia em que as férias podem terminar: limite_gozo + dias a gozar − 1 (o limite da contabilidade já estica
  // pelo afastamento; RH 11/11, caso do Alexandre). Sem dias a gozar (programada), fica fim do aquisitivo + 1 ano.
  const venceSegunda = (x) => {
    const n = cgN(x.dias_a_gozar);
    if (x.limite_gozo && n > 0) { const d = new Date(String(x.limite_gozo).slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n - 1); return d.toLocaleDateString('en-CA'); }
    return maisUmAno(x.aquisitivo_fim);
  };
  // farol do "Começar até": verde acima de 90 dias (ou já marcada dentro do prazo), amarelo abaixo, vermelho quando passou (com o dobro)
  const comecar = (x) => {
    if (!x.limite_gozo) return '–';
    const n = x.dias_ate_o_limite == null ? null : cgN(x.dias_ate_o_limite);
    if (formacao(x)) return `<span style="color:var(--tx-4);">${cgData(x.limite_gozo)}</span>`;
    if (n !== null && n < 0) return `<b style="color:var(--farol-fora);">${cgData(x.limite_gozo)}</b> <span style="color:var(--farol-fora);font-size:12px;">passou há ${-n} ${n === -1 ? 'dia' : 'dias'}${cgN(x.valor_estimado) ? ' · em dobro: ' + cgR(2 * cgN(x.valor_estimado)) : ''}</span>`;
    if (marcada(x)) return `<b style="color:var(--farol-ok);">${cgData(x.limite_gozo)}</b> <span style="color:var(--farol-ok);font-size:12px;">programada</span>`;
    const c = n !== null && n < 90 ? 'var(--farol-perto)' : 'var(--farol-ok)';
    return `<b style="color:${c};">${cgData(x.limite_gozo)}</b>${n === null ? '' : ` <span style="color:${c};font-size:12px;">${n === 0 ? 'é hoje' : `faltam ${n} ${n === 1 ? 'dia' : 'dias'}`}</span>`}`;
  };
  const goz = (pid) => (gozo || []).filter((g) => g.pessoa_id === pid);
  h += `<div id="tabelaCgFerias" style="overflow-x:auto;"><table><thead><tr><th>Nome</th><th>Loja</th><th>Última tirada</th><th>Venceu a 1ª</th><th>Vence a 2ª</th><th>Começar até</th>
      <th style="text-align:right;">Dias a gozar</th><th>Marcado na Flash</th><th style="text-align:right;">Valor estimado</th><th>Situação</th></tr></thead><tbody>
    ${vis.map((x) => { const k = `${x.pessoa_id}|${x.aquisitivo_inicio}`, ab = F.ferAberta === k, G = goz(x.pessoa_id);
      return `<tr style="cursor:pointer;" onclick="CARGOS_F.ferAberta=CARGOS_F.ferAberta==='${k}'?null:'${k}';renderModuloCargos()">
        <td>${cgEsc(cgNome(x.nome || x.apelido))}</td><td>${cgEsc(x.unidade || '')}</td>
        <td>${(() => { const u = G.map((g) => String(g.inicio || '')).filter(Boolean).sort().pop(); return u ? cgData(u) : '–'; })()}</td>
        <td title="período aquisitivo: ${cgData(x.aquisitivo_inicio)} a ${cgData(x.aquisitivo_fim)}">${formacao(x) ? `<span style="color:var(--tx-4);">vence em ${cgData(x.aquisitivo_fim)}</span>` : cgData(x.aquisitivo_fim)}</td>
        <td>${venceSegunda(x) ? cgData(venceSegunda(x)) : '–'}</td><td style="white-space:normal;">${comecar(x)}</td>
        <td style="text-align:right;">${cgN(x.dias_a_gozar)}${cgN(x.dias_gozados) || cgN(x.faltas) ? ` <span style="font-size:11px;color:var(--tx-4);">de ${cgN(x.dias_direito)}</span>` : ''}</td>
        <td style="font-size:12px;">${cgN(x.dias_programados) ? cgEsc(cgFerMarcado(x)) : '<span style="color:var(--tx-5);">nada</span>'}</td>
        <td style="text-align:right;">${marcada(x) ? cgR(x.valor_programado) : cgN(x.valor_estimado) ? cgR(x.valor_estimado) : '–'}</td>
        <td style="color:${cor(sit(x))};font-weight:700;white-space:normal;">${cgEsc(sit(x))}</td></tr>
        ${ab ? `<tr><td colspan="10"><b>Férias conhecidas de ${cgEsc(cgNome(x.nome || x.apelido))}:</b> ${G.length ? G.map((g) => `${cgData(g.inicio)} a ${cgData(g.fim)} (${cgN(g.dias_quitados)} dias · ${cgEsc(g.origem || '')})`).join(' · ') : 'nenhuma registrada.'}${cgN(x.dias_afastamento) ? ` · afastamento de ${cgN(x.dias_afastamento)} dias estica o limite` : ''}${cgN(x.faltas) ? ` · ${cgN(x.faltas)} faltas reduzem os dias` : ''}${cgFerSimHtml(x)}</td></tr>` : ''}`; }).join('')}
    </tbody></table></div>`;
  return h;
}
// O QUE FAZER HOJE (dono, 02/11/2026): tudo o que está pendente em Pessoas, numa lista só, por urgência. Inclui as Pendências da Flash
// (dono, 30/10/2026 16:14; proposta do chat RH): a Hellen acompanha aqui para entrar o mínimo na Flash; a ação é abrir a Flash ou copiar o PIX; pagar é dela.
async function cgHojeCarregar() {
  CARGOS.hoje = null;
  const ler = (q) => consultarTudo(q).catch((e) => ({ erro: e.message }));
  try {
    const [L, r, calc, fer] = await Promise.all([ler('vw_rh_flash_caixa?select=*&order=faltam_dias.asc.nullslast,parado_dias.desc.nullslast'), trRpcSeguro('rh_flash_caixa_leitura', {}),
      // regime (auditoria #62): os cálculos da folha são COMPETÊNCIA (o mês trabalhado); a legenda da tela diz isso
      ler('vw_rh_calculos_mes?select=*&order=data_limite'), ler('vw_rh_ferias_alertas?select=*&order=limite_gozo')]);
    if (!r.ok) throw new Error(await trErroDe(r));
    const lemb = await ler('vw_rh_lembretes_hoje?select=*&order=data,tipo,lembrete_id,pessoa_id');
    // 12/11/2026 (dono, agenda 137; proposta 2026-11-12-rh-flash-aprovar.md): a Hellen marca e o robô aprova na Flash
    const apr = await ler('vw_rh_flash_aprovar?select=chave,situacao_robo,texto_robo,nota,marcado_por');
    CARGOS.hoje = { L, calc, fer, lemb, apr: new Map((Array.isArray(apr) ? apr : []).map((a) => [a.chave, a])), aprErro: apr && apr.erro, leitura: (await r.json())[0] || {} };
  } catch (e) { CARGOS.hoje = { erro: e.message }; }
  if (CARGOS_F.aba === 'hoje') renderModuloCargos();
}
function cgFaltamDias(iso) {
  if (!iso) return null;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return Math.round((Date.parse(String(iso).slice(0, 10)) - Date.parse(hoje)) / 86400000);
}
function cgFcPrazo(x) {
  if (x.prazoTxt) return x.prazoTxt;
  const f = x.faltam_dias === null || x.faltam_dias === undefined ? null : Number(x.faltam_dias), p = cgN(x.parado_dias), ferias = x.tipo === 'FERIAS', L = [];
  if (f !== null) {
    const v = ferias ? ['começa', 'começou'] : ['vence', 'venceu'];
    L.push(f === 0 ? `${v[0]} hoje` : f > 0 ? `${v[0]} em ${f} ${f === 1 ? 'dia' : 'dias'}` : `${v[1]} há ${-f} ${f === -1 ? 'dia' : 'dias'}`);
  }
  if (p) L.push(`parado há ${p} ${p === 1 ? 'dia' : 'dias'}`);
  const alerta = (/^FERIAS/.test(x.tipo || '') && f !== null && f <= 15) || p >= 3 || (f !== null && f <= 3);
  return `<span style="${alerta ? 'color:var(--farol-perto);font-weight:700;' : ''}">${L.join(' · ') || '–'}</span>`;
}
function cgHojeItens() {
  const F = CARGOS_F, H = CARGOS.hoje, itens = [];
  // 06/11/2026 (dono): cada linha leva à aba certa — a aba vai por pesAbaPedida (cgEntrarTela lê uma vez)
  const irPara = (tela, r, aba) => `<button type="button" class="preset-btn" onclick="${aba ? `try{sessionStorage.setItem('pesAbaPedida','${aba}')}catch(e){};` : ''}mostrarModulo('${tela}')">${r}</button>`;
  const CALC_ABA = { ADIANTAMENTO: 'adt', DEZ_POR_CENTO: 'dez', VT_VA: 'vtva', BONIFICACAO: 'bonif' };
  const daLoja = (u) => !F.unidade || !u || u === F.unidade;
  // 06/11/2026 (dono: "direcionar para a tela certa dentro da Flash"): a Flash abre na empresa do ?company=; sem ele cai na última usada
  // e a pendência de São Braz aparecia na lista vazia da Água Verde. Com o id do ponto (flash_ponto_id) abre o espelho da própria pessoa.
  const FLASH_EMPRESA = { 'AGUA VERDE': 'rqnYiy_xbQ_tEHSWtt8Xo', 'SÃO BRAZ': 'u7u6gvHUmX6DcouyfNIir', 'SAO BRAZ': 'u7u6gvHUmX6DcouyfNIir', 'AHU': 'dJDYVezbaM-6JxDuDK4aP' };
  const linkFlash = (x) => {
    const emp = FLASH_EMPRESA[String(x.empresa || '').toUpperCase()], q = emp ? `company=${emp}` : '';
    if (x.flash_ponto_id && /^PONTO|^EVENTO/.test(x.tipo || '')) { const r = String(x.referencia || cgHojeIso()).slice(0, 10);
      return `https://hros.flashapp.com.br/time-and-attendance/person-details/${x.flash_ponto_id}/timesheet?month=${Number(r.slice(5, 7))}&year=${r.slice(0, 4)}${q ? '&' + q : ''}`; }
    return x.link_flash ? x.link_flash + (q ? (x.link_flash.includes('?') ? '&' : '?') + q : '') : '';
  };
  const acaoFlash = (x) => {
    const emp = `<div style="font-size:11px;color:var(--tx-4);">${cgEsc(x.empresa || '')}</div>`;
    if (x.grupo === 'Pagar' && x.pix_copia_cola) return `<b>${cgR(x.valor)}</b> <button type="button" class="preset-btn" data-pix="${cgEsc(x.pix_copia_cola)}" onclick="cgFcCopiar(this)">Copiar PIX</button>`;
    return `${x.grupo === 'Pagar' ? `<b>${cgR(x.valor)}</b> ` : ''}${x.grupo === 'Aprovar' ? cgFlashRoboHtml(x) : ''}${linkFlash(x) ?`<a class="preset-btn" style="text-decoration:none;display:inline-block;" href="${cgEsc(linkFlash(x))}" target="_blank" rel="noopener">Abrir na Flash</a>` : ''}${emp}`;
  };
  if (Array.isArray(H.L)) for (const x of H.L) if (daLoja(x.empresa)) itens.push({ ...x, sub: [x.empresa, x.gestor ? 'gestor: ' + cgNome(x.gestor) : ''].filter(Boolean).join(' · '), acao: acaoFlash(x) });
  for (const i of cgFlashDaLoja(CARGOS.flash)) itens.push({ grupo: 'Corrigir', o_que: 'Flash: ' + (CG_FLASH_TIPO[i.tipo] || i.tipo), nome: i.nome, sub: i.empresa || i.unidade, detalhe: i.o_que_fazer, acao: `<a class="preset-btn" style="text-decoration:none;display:inline-block;" href="https://hros.flashapp.com.br/employees${FLASH_EMPRESA[String(i.empresa || i.unidade || '').toUpperCase()] ? '?company=' + FLASH_EMPRESA[String(i.empresa || i.unidade || '').toUpperCase()] : ''}" target="_blank" rel="noopener">Abrir na Flash</a>` });
  for (const p of CARGOS.pessoas) if (p.ativo && daLoja(p.unidade)) for (const a of cgAlertasCadastro(p)) itens.push({ grupo: 'Cadastro', o_que: 'Cadastro', nome: p.nome, sub: p.unidade, detalhe: a.todo, acao: irPara('cargos', 'Abrir cadastro') });
  for (const a of CARGOS.adm || []) {
    const p = CARGOS.pessoas.find((x) => x.id === a.pessoa_id) || {};
    if (!daLoja(p.unidade)) continue;
    const motivo = [a.flash_situacao === 'ERRO' ? `Flash: ${a.flash_motivo || 'não chegou'}` : '', a.contab_situacao === 'ERRO' ? `Contabilidade: ${a.contab_motivo || 'não chegou'}` : '', a.flash_aviso || ''].filter(Boolean).join(' · ');
    if (motivo) itens.push({ grupo: 'Admissão', o_que: 'Admissão', nome: p.nome, sub: p.unidade, detalhe: motivo, faltam_dias: 0, acao: irPara('cargos', 'Abrir cadastro') });
  }
  // adiantamento não tem marca de envio no banco: depois do prazo não dá para dizer que ficou por fazer
  if (Array.isArray(H.calc)) for (const c of H.calc) {
    const f = cgFaltamDias(c.data_limite);
    if (c.fechado_em || c.enviado_em || f === null || f > 30 || (c.calculo === 'ADIANTAMENTO' && f < 0)) continue;
    itens.push({ grupo: 'Folha', o_que: c.nome, detalhe: c.calculado_em ? `calculado: ${cgN(c.pessoas)} pessoas, ${cgR(c.total)}` : 'ainda não calculado', faltam_dias: f, acao: irPara('pcalc', 'Abrir cálculos', CALC_ABA[c.calculo]) });
  }
  // 05/11/2026: férias já programadas vencem no PAGAMENTO (2 dias antes do início, a mesma data que a mensagem diz),
  // não no primeiro dia — "pagamento até 08/11 vence em 5 dias" contava até 10/11. E "30.00 dias" vira "30 dias".
  if (Array.isArray(H.fer)) for (const x of H.fer) if (daLoja(x.unidade)) {
    // 05/11/2026 (RH): programada vence no PAGAMENTO, que o banco já dá em pagar_ate (dia útil: a sexta 06/11, não o domingo 08/11)
    const prog = x.situacao === 'programada' && (x.pagar_ate || x.limite_gozo);
    const ref = prog ? (x.pagar_ate || new Date(Date.parse(String(x.limite_gozo).slice(0, 10)) - 2 * 86400000).toISOString().slice(0, 10)) : x.limite_gozo;
    // 07/11/2026 (dono: "sempre espere o tempo de conciliação"): pago e ainda não conciliado não é atraso (vw_rh_ferias_alertas.pagamento)
    const aguarda = prog && x.pagamento === 'AGUARDANDO_CONCILIACAO';
    const prazoTxt = aguarda ? `<span style="color:var(--tx-4);">⏳ aguardando conciliação${x.extrato_ate ? ' (extrato até ' + cgDiaMes(String(x.extrato_ate)) + ')' : ''}</span>`
      : prog && x.pagamento === 'NAO_PAGO' ? `<span style="color:var(--farol-fora);font-weight:700;">não pago: venceu ${cgDiaMes(String(ref))}</span>` : null;
    itens.push({ grupo: prog ? 'Pagar' : 'Férias', tipo: 'FERIAS_ALERTA', o_que: prog ? 'Pagar as férias' : 'Férias', nome: x.nome, sub: x.unidade, valor: prog ? x.valor_estimado : null, prazoTxt, aguarda,
      detalhe: String(x.mensagem || '').replace(/(\d+)\.00\b/g, '$1'), faltam_dias: cgFaltamDias(ref),
      acao: prog ? `${x.valor_estimado != null ? `<b>cerca de ${cgR(x.valor_estimado)}</b><div style="font-size:11px;color:var(--tx-4);">o valor certo é o do recibo</div>` : ''}${irPara('pferias', 'Abrir férias')}` : irPara('pferias', 'Abrir férias') });
  }
  // 06/11/2026 (dono: "ordenar por ordem de prioridade"): 0 vence hoje ou venceu · 1 parado há 3+ dias ou vence em até 3 ·
  // 2 qualquer parado, férias/pagamento em até 15 dias · 3 o resto (prazo longe, sem prazo); dentro da faixa, o prazo mais perto e depois o mais parado
  const fd = (x) => (x.faltam_dias === null || x.faltam_dias === undefined ? null : Number(x.faltam_dias));
  const faixa = (x) => { const f = fd(x), p = cgN(x.parado_dias);
    if (x.aguarda) return 3;   // pago, esperando a conciliação: não é urgência
    if (f !== null && f <= 0) return 0;
    if (p >= 3 || (f !== null && f <= 3)) return 1;
    if (p > 0 || (f !== null && f <= 15 && (x.grupo === 'Pagar' || /FERIAS/.test(x.tipo || '')))) return 2;   // parado é ação de agora
    return 3; };
  return itens.sort((a, b) => faixa(a) - faixa(b) || (fd(a) ?? 999) - (fd(b) ?? 999) || cgN(b.parado_dias) - cgN(a.parado_dias));
}
// LEMBRETES DO RH (dono 06/11/2026 18:18: "um campo de lembretes para a Hellen ... coisas que envolvem RH e não vem na tela" e
// "alertas de vencimento de experiencia, a primeira é 30 dias após registro, a segunda é 90"). Fonte vw_rh_lembretes_hoje.
function cgLembretesHtml() {
  const H = CARGOS.hoje || {}, L = Array.isArray(H.lemb) ? H.lemb : [], hoje = cgHojeIso();
  const quando = (x) => { const f = Number(x.faltam_dias); return f === 0 ? 'hoje' : f > 0 ? `faltam ${f} ${f === 1 ? 'dia' : 'dias'}` : `venceu há ${-f} ${f === -1 ? 'dia' : 'dias'}`; };
  const linha = (x) => {
    const exp = /^EXPERIENCIA/.test(x.tipo || ''), f = Number(x.faltam_dias);
    const cor = f < 0 ? 'var(--farol-fora)' : f <= 1 ? 'var(--farol-perto)' : 'var(--tx-3)';
    const oque = exp ? `${x.tipo === 'EXPERIENCIA_30' ? '1º vencimento da experiência (30 dias)' : 'fim da experiência (90 dias)'}: <b>${cgEsc(cgNome(x.nome || ''))}</b>` : cgEsc(x.o_que || '');
    const rep = x.repetir === 'SEMANAL' ? ' · toda semana' : x.repetir === 'MENSAL' ? ' · todo mês' : '';
    return `<div style="display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:6px 0;border-top:1px solid var(--line);">
      <span style="flex:1 1 260px;">${exp ? '📅 ' : '📝 '}${oque}${x.o_que && exp ? ` <span style="color:var(--tx-4);">— ${cgEsc(x.o_que)}</span>` : ''}</span>
      <span style="color:${cor};font-weight:700;white-space:nowrap;">${cgData(x.data)} · ${quando(x)}${rep}</span>
      ${x.lembrete_id ? cgBotaoPasso('✓ Feito', `cgLembreteFeito(${x.lembrete_id},false)`, true) : ''}</div>`;
  };
  const erro = H.lemb && H.lemb.erro ? `<div style="color:var(--farol-fora);">✗ Não li os lembretes: ${cgEsc(H.lemb.erro)}</div>` : '';
  return `<div class="contexto" style="text-align:left;margin-bottom:12px;">
    <div style="font-weight:800;margin-bottom:6px;">Lembretes do RH${L.length ? ` (${L.length})` : ''}</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <input id="cgLembTxt" type="text" placeholder="lembrar de… (ex.: pedir o exame da Ana)" style="flex:1 1 260px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
      <input id="cgLembData" type="date" value="${hoje}" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
      <select id="cgLembRep" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;"><option value="NAO">não repete</option><option value="SEMANAL">toda semana</option><option value="MENSAL">todo mês</option></select>
      ${cgBotaoPasso('Adicionar', 'cgLembreteSalvar()')}</div>
    ${erro}${L.map(linha).join('') || '<div style="color:var(--tx-4);margin-top:6px;">Nada para lembrar até amanhã.</div>'}
    ${CARGOS.lembFeito ? `<div style="font-size:12px;color:var(--tx-4);margin-top:6px;">✓ ${cgEsc(CARGOS.lembFeito.txt)} <a href="javascript:void(0)" onclick="cgLembreteFeito(${CARGOS.lembFeito.id},true)">desfazer</a></div>` : ''}</div>`;
}
async function cgLembreteSalvar() {
  const t = document.getElementById('cgLembTxt'), d = document.getElementById('cgLembData'), r0 = document.getElementById('cgLembRep');
  const texto = (t && t.value || '').trim();
  if (!texto) return avisoAcao('atencao', '! Escreva o lembrete.');
  avisoAcao('enviando', '… gravando o lembrete');
  const r = await trRpcSeguro('rh_lembrete_salvar', { p_id: null, p_texto: texto, p_quando: d && d.value || cgHojeIso(), p_repetir: r0 ? r0.value : 'NAO' });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou o lembrete: ${await trErroDe(r)}`, cgLembreteSalvar);
  await cgHojeCarregar();
  avisoAcao('ok', `✓ Lembrete gravado às ${avisoHora()}${d && d.value > cgHojeIso() ? ` — aparece aqui a partir da véspera (${cgData(d.value)})` : ''}.`);
}
async function cgLembreteFeito(id, desfazer) {
  avisoAcao('enviando', desfazer ? '… desfazendo' : '… marcando como feito');
  const r = await trRpcSeguro('rh_lembrete_feito', { p_id: id, p_desfazer: !!desfazer });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgLembreteFeito(id, desfazer));
  const x = ((CARGOS.hoje || {}).lemb || []).find((l) => l.lembrete_id === id);
  CARGOS.lembFeito = desfazer ? null : { id, txt: x ? (x.o_que || 'lembrete') + (x.repetir && x.repetir !== 'NAO' ? ' (passou para a próxima data)' : '') : 'lembrete' };
  await cgHojeCarregar();
  avisoAcao('ok', desfazer ? `✓ Desfeito às ${avisoHora()}.` : `✓ Feito às ${avisoHora()}.`);
}
// ADMISSÕES (tela própria, 06/11/2026): a inclusão (+ Nova admissão) e o acompanhamento
function cgAbaAdm() {
  const F = CARGOS_F;
  // 12/11/2026 (usabilidade, padm): quem está em andamento fica só na caixa de cima
  const rec = (CARGOS.adm || []).filter((a) => !cgAdmEmAndamento(a)).slice(0, 15);
  const pes = (a) => CARGOS.pessoas.find((p) => p.id === a.pessoa_id) || {};
  // 07/11/2026 (dono 11:54, chat RH): editar a admissão enquanto está em andamento ou falta documento obrigatório
  const pEd = F.formando ? CARGOS.pessoas.find((p) => p.id === F.formando) : null;
  const edita = pEd && cgAdmDaPessoa(pEd.id);
  let h = `<div style="display:flex;gap:8px;align-items:center;margin:0 0 10px;">${F.formando === 0 || edita ? '' : '<button type="button" class="preset-btn active" onclick="cgFormAbrir(0)">+ Nova admissão</button>'}<a href="../guia-admissao.html" target="_blank" rel="noopener" class="preset-btn" style="text-decoration:none;" title="o passo a passo da admissão, de quem faz cada parte (18/11, pedido do dono na agenda, item 647)">Como funciona (guia)</a></div>
    ${F.formando === 0 ? `<div class="section-label" style="text-align:left;">Nova admissão</div>${cgFormPessoa(null)}` : ''}
    ${edita ? `<div id="cgAdmEditando" class="section-label" style="text-align:left;">Editar admissão · ${cgEsc(cgNome(pEd.nome))}</div>${cgFormPessoa(pEd, true)}` : ''}
    ${cgAdmAndamento()}`;
  if (rec.length) h += `<div class="section-label" style="text-align:left;">Últimas admissões</div><div id="tabelaCgAdm" style="overflow-x:auto;"><table><thead><tr><th>Nome completo</th><th>Loja</th><th>Cargo</th><th>Criada em</th><th>Situação</th><th>Ação</th></tr></thead><tbody>
    ${rec.map((a) => `<tr><td>${cgEsc(cgNome(pes(a).nome || ''))}</td><td>${cgEsc(pes(a).unidade || '')}</td><td>${cgEsc(cgNome(pes(a).cargo || ''))}</td><td>${a.criado_em ? cgData(a.criado_em) : '–'}</td><td style="white-space:normal;">${cgAdmEtapas(a)}${cgAdmFaltaDocs(a).length ? `<div style="color:var(--farol-perto);font-weight:700;margin-top:4px;">! falta anexar: ${cgAdmFaltaDocs(a).join(', ')}</div>` : ''}</td><td>${cgAdmBotaoEditar(a)}</td></tr>`).join('')}</tbody></table></div>`;
  return h;
}
function cgAbaHoje() {
  const F = CARGOS_F;
  if (CARGOS.hoje === undefined) { cgHojeCarregar(); return '<div class="contexto">Lendo as pendências…</div>'; }
  if (CARGOS.hoje === null) return '<div class="contexto">Lendo as pendências…</div>';
  if (CARGOS.hoje.erro) return `<div class="contexto" style="color:var(--farol-fora);">✗ Não consegui ler as pendências: ${cgEsc(CARGOS.hoje.erro)} <button type="button" class="preset-btn" onclick="cgHojeCarregar()">Tentar de novo</button></div>`;
  const H = CARGOS.hoje;
  const { lido_em: lido, atrasada } = H.leitura;
  // 05/11/2026 (dono, chat RH): "Atualizar na Flash" no TOPO, em destaque, com o "lida em" junto (não mais no rodapé)
  const topoFlash = `<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 12px;">${cgFlashPedidoHtml()}
    <span class="caption-label" style="margin:0;">${lido ? `Flash lida em ${new Date(lido).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')}` : 'Flash ainda não lida'}</span></div>`;
  const rodape = '';
  // com a leitura atrasada ou uma fonte fora, "nada pendente" não pode ser afirmado
  const falhou = [[H.L, 'a Flash'], [H.calc, 'os cálculos da folha'], [H.fer, 'as férias']].filter(([v]) => v && v.erro).map(([, r]) => r);
  const atraso = (atrasada ? '<div class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b style="color:var(--farol-perto);">Leitura da Flash atrasada: pode faltar pendência nesta lista.</b></div>' : '')
    + (falhou.length ? `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);"><b style="color:var(--farol-fora);">✗ Não consegui ler ${falhou.join(', ')}: pode faltar pendência.</b> <button type="button" class="preset-btn" onclick="cgHojeCarregar()">Tentar de novo</button></div>` : '');
  const T = cgHojeItens();
  if (!T.length) return `${cgLembretesHtml()}${topoFlash}${atraso}${atrasada || falhou.length ? '' : '<div class="contexto" style="text-align:left;border-color:var(--farol-ok);"><b style="color:var(--farol-ok);">✓ Nada pendente em Pessoas.</b></div>'}${rodape}`;
  const de = (g) => T.filter((x) => x.grupo === g);
  const card = (g) => { const n = de(g), pe = g === 'Pagar' ? cgR(n.reduce((a, x) => a + cgN(x.valor), 0)) : ''; return n.length ? `<div class="card neutral" style="cursor:pointer;${F.fcGrupo === g ? ' outline:2px solid var(--marca-amarelo);' : ''}" onclick="CARGOS_F.fcGrupo=CARGOS_F.fcGrupo==='${g}'?null:'${g}';renderModuloCargos()"><div class="card-lbl">${g}</div><div class="card-val">${n.length}</div>${pe ? `<div class="card-pct">${pe}</div>` : ''}</div>` : ''; };
  const vis = F.fcGrupo && de(F.fcGrupo).length ? de(F.fcGrupo) : T;
  return `${cgLembretesHtml()}${topoFlash}${atraso}<div class="cards">${['Aprovar', 'Corrigir', 'Pagar', 'Admissão', 'Cadastro', 'Folha', 'Férias'].map(card).join('')}</div>
    <div id="tabelaCgHoje" style="overflow-x:auto;"><table><thead><tr><th>O quê</th><th>Quem</th><th>Detalhe</th><th>Prazo</th><th>Ação</th></tr></thead><tbody>
    ${vis.map((x) => `<tr><td>${cgEsc(x.o_que || '')}</td>
      <td>${x.nome ? cgEsc(cgNome(x.nome)) : '–'}${x.sub ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;">${cgEsc(x.sub)}</div>` : ''}</td>
      <td style="white-space:normal;">${cgEsc(x.detalhe || '')}</td><td>${cgFcPrazo(x)}</td><td>${x.acao}</td></tr>`).join('')}
    </tbody></table></div>${rodape}`;
}
// LER A FLASH AGORA (dono 05/11/2026: "se conseguirmos efetivar essas mudanças de forma mais rápida seria uma boa"). O pedido vai
// para rh_flash_leitura_pedido; o robô do mini PC atende em até 5 min. A tela relê o pedido de 30 em 30 s.
let CG_FLASH_PED = null, CG_FLASH_TIMER = null;
const cgHM = (t) => t ? new Date(t).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '';
function cgFlashPedidoHtml() {
  const P = CG_FLASH_PED;
  if (P && P.estado === 'pedido') return `<span style="color:var(--info);">pedido às ${cgHM(P.em)} — o robô lê em até 5 min</span>`;
  if (P && P.estado === 'falhou') return `<span style="color:var(--farol-fora);">✗ não consegui ler a Flash</span> ${cgBotaoPasso('Tentar de novo', 'cgFlashLerAgora()', true)}`;
  return `${cgBotaoPasso('↻ Atualizar na Flash', 'cgFlashLerAgora()')}${P && P.estado === 'ok' ? ` <span style="color:var(--farol-ok);">✓ Flash lida às ${cgHM(P.em)}</span>` : ''}`;
}
async function cgFlashLerAgora() {
  const r = await trRpcSeguro('rh_flash_ler_agora', {});
  if (!r.ok) return avisoAcao('erro', `✗ Não pedi a leitura: ${await trErroDe(r)}`, cgFlashLerAgora);
  const em = await r.json().catch(() => null);
  CG_FLASH_PED = { estado: 'pedido', em: em || new Date().toISOString() };
  avisoAcao('ok', `✓ Leitura da Flash pedida às ${cgHM(CG_FLASH_PED.em)} — o robô lê em até 5 min; esta tela atualiza sozinha.`);
  renderModuloCargos();
  clearInterval(CG_FLASH_TIMER);
  CG_FLASH_TIMER = setInterval(cgFlashPedidoVer, 30000);
}
async function cgFlashPedidoVer() {
  try {
    const r = await trFetch('rh_flash_leitura_pedido?select=id,pedido_em,atendido_em,resultado&order=id.desc&limit=1');
    if (!r.ok) return;
    const x = (await r.json())[0];
    if (!x || !x.atendido_em) return;
    clearInterval(CG_FLASH_TIMER); CG_FLASH_TIMER = null;
    if (/^FALHOU/i.test(String(x.resultado || ''))) { CG_FLASH_PED = { estado: 'falhou' }; avisoAcao('erro', '✗ Não consegui ler a Flash.', cgFlashLerAgora); renderModuloCargos(); return; }
    CG_FLASH_PED = { estado: 'ok', em: x.atendido_em };
    await cgHojeCarregar();
    avisoAcao('ok', `✓ Flash lida às ${cgHM(x.atendido_em)}: as pendências já estão atualizadas.`);
  } catch (e) {}
}
// APROVAR PELO ROBÔ (12/11/2026): rh_flash_aprovar_marcar(chave, true/false); o robô passa 3x/dia; desde 07/12 o robô do Fabio (horário dele, sem promessa na tela)
const CG_FLASH_ENVIANDO = new Set();
function cgFlashRoboHtml(x) {
  const H = CARGOS.hoje || {}, a = H.apr && H.apr.get(x.chave), s = a ? a.situacao_robo : 'NAO_MARCADO', k = cgEsc(String(x.chave || '')).replace(/'/g, '&#39;');
  if (!x.chave) return '';
  if (CG_FLASH_ENVIANDO.has(x.chave)) return '<div style="color:var(--info);margin-bottom:4px;">enviando…</div>';
  if (s === 'NAO_MARCADO') {
    const daPessoa = (Array.isArray(H.L) ? H.L : []).filter((y) => y.grupo === 'Aprovar' && y.nome === x.nome && y.empresa === x.empresa && y.chave !== x.chave
      && !((H.apr.get(y.chave) || {}).situacao_robo || '').match(/^(MARCADO|APROVADO|CONFIRMADO)$/)).length;
    return `<div style="margin-bottom:4px;"><button type="button" class="preset-btn active" onclick="cgFlashAprovar('${k}',true)">Aprovar pelo robô</button>${daPessoa
      ? ` <a href="javascript:void(0)" style="font-size:11px;white-space:nowrap;" onclick="cgFlashAprovarPessoa('${k}')">marcar todos desta pessoa (${daPessoa + 1})</a>` : ''}</div>`;
  }
  const cor = s === 'CONFIRMADO' ? 'var(--farol-ok)' : /NAO_ACHEI|FALHOU/.test(s) ? 'var(--farol-fora)' : 'var(--info)';
  const txt = s === 'MARCADO' ? 'na fila do robô do Fabio' : a.texto_robo || s;
  return `<div style="margin-bottom:4px;white-space:normal;max-width:240px;"><span style="color:${cor};font-weight:700;">${cgEsc(txt)}</span>${a.nota && s !== 'FALHOU' ? `<div style="font-size:11px;color:var(--tx-4);">${cgEsc(a.nota)}</div>` : ''}
    ${s === 'MARCADO' || /NAO_ACHEI|FALHOU/.test(s) ? ` <button type="button" class="preset-btn" onclick="cgFlashAprovar('${k}',${s === 'MARCADO' ? 'false' : 'true'})">${s === 'MARCADO' ? 'Desfazer' : 'Tentar de novo'}</button>` : ''}</div>`;
}
async function cgFlashAprovar(chave, aprovar, semRecarregar) {
  CG_FLASH_ENVIANDO.add(chave);
  if (!semRecarregar) { avisoAcao('enviando', aprovar ? '… enviando ao robô' : '… desfazendo'); renderModuloCargos(); }
  const r = await trRpcSeguro('rh_flash_aprovar_marcar', { p_chave: chave, p_aprovar: !!aprovar });
  CG_FLASH_ENVIANDO.delete(chave);
  if (!r.ok) { const e = await trErroDe(r); if (!semRecarregar) { renderModuloCargos(); avisoAcao('erro', `✗ Não deu: ${e}`, () => cgFlashAprovar(chave, aprovar)); } return e; }
  if (semRecarregar) return null;
  await cgHojeCarregar();
  avisoAcao('ok', aprovar ? `✓ Na fila do robô às ${avisoHora()} — o robô do Fabio aprova na Flash.` : `✓ Desfeito às ${avisoHora()}: o robô não vai aprovar este.`);
  return null;
}
async function cgFlashAprovarPessoa(chave) {
  const H = CARGOS.hoje || {}, x = (H.L || []).find((y) => y.chave === chave);
  if (!x) return;
  const ks = H.L.filter((y) => y.grupo === 'Aprovar' && y.nome === x.nome && y.empresa === x.empresa && !((H.apr.get(y.chave) || {}).situacao_robo || '').match(/^(MARCADO|APROVADO|CONFIRMADO)$/)).map((y) => y.chave);
  avisoAcao('enviando', `… enviando ${ks.length} ao robô`);
  ks.forEach((k) => CG_FLASH_ENVIANDO.add(k)); renderModuloCargos();
  const erros = [];
  for (const k of ks) { const e = await cgFlashAprovar(k, true, true); if (e) erros.push(e); }
  await cgHojeCarregar();
  if (erros.length) avisoAcao('erro', `✗ ${erros.length} de ${ks.length} não foram: ${erros[0]}`, () => cgFlashAprovarPessoa(chave));
  else avisoAcao('ok', `✓ ${ks.length} na fila do robô às ${avisoHora()} — o robô do Fabio aprova na Flash.`);
}
async function cgFcCopiar(b) {
  try {
    await navigator.clipboard.writeText(b.dataset.pix);
    b.textContent = '✓ copiado';
    avisoAcao('ok', `✓ PIX copiado — às ${avisoHora()}.`);
  } catch (e) { avisoAcao('erro', '✗ Não copiou o PIX. Tente de novo.', () => cgFcCopiar(b)); }
}
// "25/01/27 (20d, a aprovar)" com 30 dias marcados vira "25/01 · 20 dias + 10 vendidos · a aprovar": 30 dias sozinho parece que tira 30
function cgFerMarcado(x) {
  const m = String(x.programado_na_flash || '').match(/^(\d\d\/\d\d)\/\d\d \((\d+)d(?:, *([^)]*))?\)$/);
  if (!m) return `${cgN(x.dias_programados)} dias${x.programado_na_flash ? ' · ' + x.programado_na_flash : ''}`;
  const vendidos = cgN(x.dias_programados) - Number(m[2]);
  return [m[1], `${m[2]} dias${vendidos > 0 ? ` + ${vendidos} vendidos` : ''}`, m[3]].filter(Boolean).join(' · ');
}
// Simulador (30/10/2026): só simula, a conta é da rh_ferias_simular e marcar continua sendo na Flash. A lei não deixa começar nos 2 dias antes de feriado ou folga.
let CG_FER_SIM = null, CG_FER_CAL;
const CG_DOW = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function cgFerSimDe(x) {
  const k = `${x.pessoa_id}|${x.aquisitivo_inicio}`;
  if (!CG_FER_SIM || CG_FER_SIM.k !== k) CG_FER_SIM = { k, pessoa: x.pessoa_id, n: cgN(x.dias_a_gozar) || 30, inicio: '', formato: 'todos', dias: '', res: null, erro: null, lendo: false, seq: 0 };
  return CG_FER_SIM;
}
function cgFerSimHtml(x) {
  const s = cgFerSimDe(x);
  const bt = (f, r) => `<button type="button" class="preset-btn ${s.formato === f ? 'active' : ''}" onclick="cgFerSimCampo('formato','${f}',true)">${r}</button>`;
  const cx = 'padding:6px 8px;border-radius:6px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);font:inherit;font-size:13px;';
  return `<div style="margin-top:10px;white-space:normal;">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;"><b>Simular:</b>
        <label style="font-size:12px;">Início <input type="date" style="${cx}" value="${cgEsc(s.inicio)}" onchange="cgFerSimCampo('inicio',this.value)"></label>
        ${bt('todos', `${s.n} dias`)}${s.n === 30 ? bt('venda', '20 + 10 vendidos') : ''}${bt('dividido', 'dividido')}
        ${s.formato === 'dividido' ? `<label style="font-size:12px;">Dias agora <input type="number" min="5" max="${s.n}" style="${cx}width:70px;" value="${cgEsc(s.dias)}" oninput="cgFerSimCampo('dias',this.value)"></label>` : ''}
      </div>
      <div id="cgFerSimRes" style="margin-top:8px;">${cgFerSimResHtml()}</div></div>`;
}
function cgFerSimResHtml() {
  const s = CG_FER_SIM;
  if (!s || !s.inicio) return '<span style="color:var(--tx-4);">Escolha a data de início.</span>';
  if (s.formato === 'dividido' && !Number(s.dias)) return '<span style="color:var(--tx-4);">Informe os dias.</span>';
  if (s.erro) return `<div style="color:var(--farol-fora);">✗ Não calculou: ${cgEsc(s.erro)}</div>`;
  if (!s.res) return '<span style="color:var(--tx-4);">Calculando…</span>';
  const P = s.res.filter((r) => r.tipo === 'provento'), pagar = s.res.find((r) => r.ordem === 10), per = s.res.find((r) => r.ordem === 11);
  const avisos = cgFerSimAvisos();
  if (per && /ATENÇÃO/.test(per.referencia)) avisos.unshift(per.referencia.split('— ATENÇÃO:')[1].trim().replace(/^./, (c) => c.toUpperCase()));
  return `<div style="font-weight:700;">Total ${cgR(P.reduce((a, r) => a + cgN(r.valor), 0))}${pagar ? ` · pagar até ${cgEsc(pagar.referencia.split(' ')[0])}` : ''}</div>
    <div style="font-size:12px;color:var(--tx-3);">${P.map((r) => `${cgEsc(r.verba)} ${cgR(r.valor)}`).join(' · ')}</div>
    ${per ? `<div style="font-size:12px;color:var(--tx-3);">${cgEsc(per.referencia.split(' — ATENÇÃO')[0].replace(/\.00 dias/, ' dias'))}</div>` : ''}
    ${avisos.map((a) => `<div style="color:var(--farol-perto);font-weight:700;">! ${cgEsc(a)}</div>`).join('')}`;
}
function cgFerSimAvisos() {
  const s = CG_FER_SIM, L = [], ini = new Date(s.inicio + 'T12:00:00');
  const iso = (d) => d.toLocaleDateString('en-CA');
  const pagar = new Date(ini); pagar.setDate(ini.getDate() - 2);
  if (iso(pagar) < new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })) L.push('O dia de pagar já passou.');
  if (s.formato === 'dividido') { const r = s.n - Number(s.dias); if (r > 0 && r < 5) L.push(`Sobram ${r} dias: cada parte precisa ter ao menos 5.`); }
  if (CG_FER_CAL === undefined) return L;
  if (!CG_FER_CAL) { L.push('Não consegui conferir feriado e folga: confira antes de marcar.'); return L; }
  const dow = CG_FER_CAL.folga.get(s.pessoa);
  for (const n of [1, 2]) {
    const d = new Date(ini); d.setDate(ini.getDate() + n);
    const f = CG_FER_CAL.feriados.get(iso(d));
    if (f) L.push(`Começa a menos de 2 dias de ${f} (${cgData(iso(d))}): a lei não deixa.`);
    if (dow && dow.includes(d.getDay())) L.push(`Começa a menos de 2 dias da folga (${CG_DOW[d.getDay()]}): a lei não deixa.`);
  }
  if (!dow || !dow.length) L.push('A folga desta pessoa não está no sistema: confira antes de marcar.');
  return L;
}
async function cgFerSimCalendario() {
  if (CG_FER_CAL !== undefined) return;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  try {
    const [fer, r, fixa] = await Promise.all([consultarTudo(`feriados?select=data,nome&data=gte.${hoje}`), trRpcSeguro('rh_folga_semanal', { p_ate: hoje }), consultarTudo('rh_pessoa?select=id,folga_fixa_dow&folga_fixa_dow=not.is.null')]);
    if (!r.ok) throw new Error(await trErroDe(r));
    const folga = new Map((await r.json()).map((x) => [x.pessoa_id, x.folga_dow || []]));
    fixa.forEach((x) => folga.set(x.id, x.folga_fixa_dow));
    CG_FER_CAL = { feriados: new Map(fer.map((x) => [String(x.data).slice(0, 10), x.nome])), folga };
  } catch (e) { CG_FER_CAL = null; }
}
function cgFerSimCampo(c, v, redesenha) {
  const s = CG_FER_SIM; if (!s) return;
  s[c] = v; s.res = null; s.erro = null;
  if (redesenha) renderModuloCargos(); else { const e = document.getElementById('cgFerSimRes'); if (e) e.innerHTML = cgFerSimResHtml(); }
  clearTimeout(cgFerSimCampo._t); cgFerSimCampo._t = setTimeout(cgFerSimCalcular, 300);
}
async function cgFerSimCalcular() {
  const s = CG_FER_SIM; if (!s || !s.inicio) return;
  const dias = s.formato === 'venda' ? 20 : s.formato === 'dividido' ? Number(s.dias) : s.n;
  if (!dias) return;
  const seq = ++s.seq;
  const [r] = await Promise.all([trRpcSeguro('rh_ferias_simular', { p_pessoa: s.pessoa, p_inicio: s.inicio, p_dias: dias, p_vende_terco: s.formato === 'venda' }), cgFerSimCalendario()]);
  if (s !== CG_FER_SIM || seq !== s.seq) return;
  if (r.ok) { s.res = await r.json(); s.erro = null; } else { s.res = null; s.erro = await trErroDe(r); }
  const e = document.getElementById('cgFerSimRes'); if (e) e.innerHTML = cgFerSimResHtml();
}

// ---------- RESCISÕES: SIMULADOR (dono, 30/10/2026 12:40: "ali no simulador vc coloca os parametros que precisa pra fazer o calculo
// mais preciso possível"; proposta do chat RH) ----------
// Pessoa, data, tipo e aviso chamam rh_rescisao_parametros, que preenche o formulário; o campo que a pessoa editou não é sobrescrito
// quando muda a data, o tipo ou o aviso. Cada mudança recalcula em rh_rescisao_calcular e redesenha só o resultado, sem tirar o foco.
const RESC = { pessoa: '', saida: '', tipo: 'sem_justa_causa', aviso: 'trabalhado', a: null, fontes: {}, editados: new Set(), res: null, erro: null, seq: 0 };
const RESC_TIPOS = [['sem_justa_causa', 'Sem justa causa'], ['pedido', 'Pedido de demissão'], ['acordo', 'Acordo'], ['justa_causa', 'Justa causa'],
  ['fim_experiencia', 'Fim da experiência (no prazo)'], ['experiencia_antes_empresa', 'Experiência: empresa encerra antes (art. 479)'],
  ['experiencia_antes_pessoa', 'Experiência: pessoa sai antes (art. 480)']];
// 08/12/2026 (dono 16:06 "fim de contrato"): contrato de experiência não tem aviso; o fim é admissão + 29 (30 dias) ou + 89 (90)
const RESC_EXP = (t) => String(t || '').includes('experiencia');
const RESC_BLOCO_EXP = [['termo', 'Fim da experiência (em branco = 30 ou 90 dias)', 'date', 'calcula']];
const RESC_BLOCO_480 = [['desconto_art480', 'Descontar prejuízo (art. 480; em branco = o limite, 0 = não descontar)', 'num']];   // 09/12: dono 08/12 23:54 — descontar sempre que for direito
// 07/11/2026 (dono 02:52: "temos que ver as variáveis que precisam ser informadas pra simular a rescisão"; proposta do RH em
// contexto/propostas-telas/2026-11-07-rescisao-simulador.md): o aviso ganhou 'parcial' e a tela, 3 blocos — o que aconteceu,
// o que o painel já sabe (âmbar = conferir) e o que se informa se houver.
const RESC_AVISOS = [['trabalhado', 'Trabalhado (inteiro)'], ['parcial', 'Cumpriu parte e foi dispensado do resto'], ['indenizado', 'Indenizado'],
  ['descontado', 'Pedido: descontado'], ['dispensado', 'Pedido: dispensado']];
// [chave, rótulo, tipo, em branco]
const RESC_BLOCO_A = [['data_aviso', 'Data em que o aviso foi entregue', 'date'], ['ultimo_dia', 'Último dia trabalhado', 'date'],
  ['reducao', 'Redução no aviso (não muda o valor)', 'reducao']];
const RESC_BLOCO_B = [
  ['Salário', [['salario', 'Salário', 'num'], ['adicionais', 'Adicionais', 'num'], ['dias_saldo', 'Dias de saldo', 'num'], ['pega_vt', 'Desconta VT', 'sim']]],
  ['Médias', [['media_variavel', 'Média variável (só vale para média em branco)', 'num'], ['media_aviso', 'Média no aviso', 'num'], ['media_13', 'Média no 13º', 'num'], ['media_ferias', 'Média nas férias proporcionais', 'num'], ['media_ferias_vencidas', 'Média nas férias vencidas', 'num']]],
  ['Faltas', [['faltas_dias', 'Faltas no mês (dias)', 'num'], ['atraso_horas', 'Atrasos (horas)', 'num'], ['faltas_aquisitivo', 'Faltas no período aquisitivo', 'num']]],
  ['Férias, vales e descontos', [['ferias_vencidas_dias', 'Férias vencidas (dias)', 'num'], ['adiantamentos', 'Adiantamento do mês', 'num'],
    ['vt_nao_usado', 'VT do mês seguinte já creditado', 'num'], ['va_nao_usado', 'VA do mês seguinte já creditado', 'num'], ['gratificacao_salao', 'Gratificação do salão do mês', 'num'],
    ['salario_familia_cotas', 'Salário-família (cotas = filhos até 14 anos)', 'num']]],
  ['FGTS', [['saldo_fgts', 'Saldo do FGTS', 'num']]],
];
const RESC_BLOCO_C = [['dsr_dias', 'DSR perdido (dias)', 'num'], ['atestado_dias', 'Dias de atestado no mês', 'num'], ['decimo_pago', '13º já adiantado no ano', 'num'],
  ['va_rescisao', 'VA na rescisão', 'num'], ['descontos', 'Outros descontos', 'num'], ['descontos_motivo', 'Motivo dos outros descontos', 'txt'],
  ['anos_aviso', 'Anos para o aviso (só para forçar)', 'num', 'calcula'], ['avos13', 'Avos do 13º (só para forçar)', 'num', 'calcula'], ['avos_ferias', 'Avos de férias (só para forçar)', 'num', 'calcula']];
// campos que o painel estima e alguém precisa conferir: âmbar até editar ou tocar em "confere"
const RESC_CONFERIR = new Set(['faltas_dias', 'faltas_aquisitivo', 'media_variavel', 'media_aviso', 'media_13', 'media_ferias', 'media_ferias_vencidas', 'salario_familia_cotas', 'saldo_fgts']);
// 09/12/2026 (dono 10:15 "pintar de amarelo claro apenas os campos que o usuário tem que digitar"): datas do aviso e o bloco 3
const RESC_DIGITAR = new Set([...RESC_BLOCO_A, ...RESC_BLOCO_EXP, ...RESC_BLOCO_480, ...RESC_BLOCO_C].map((x) => x[0]));
const RESC_INPUT = 'width:100%;box-sizing:border-box;padding:6px 8px;border-radius:6px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);font:inherit;font-size:13px;';
function cgRescPessoas() {
  const hoje = trHoje(), limite = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  return (CARGOS.pessoas || []).filter((p) => (!CARGOS_F.unidade || p.unidade === CARGOS_F.unidade) && (!p.desligamento || String(p.desligamento) >= limite) && (p.desligamento || p.ativo !== false))
    .sort((x, y) => String(cgNome(x.nome)).localeCompare(String(cgNome(y.nome)), 'pt-BR')).map((p) => ({ id: p.id, rot: cgNome(p.nome) + (p.desligamento && String(p.desligamento) <= hoje ? ' (saiu)' : '') }));
}
// 09/12/2026 (dono 14:32): saiu da simulação = tem rescisão em conferência (qualquer situação) ou desligamento até hoje
function cgRescJaSaiu(pid) {
  const p = (CARGOS.pessoas || []).find((x) => String(x.id) === String(pid));
  return (RESCC.L || []).some((r) => String(r.pessoa_id) === String(pid)) || !!(p && p.desligamento && String(p.desligamento).slice(0, 10) <= trHoje());
}
function cgRescOpcoes(L, v) { return L.map(([k, r]) => `<option value="${k}"${k === v ? ' selected' : ''}>${r}</option>`).join(''); }
// 09/12/2026 (dono 10:15, pelo Organizador 11:09 "agiliza as telas da rescisão"): a tela tem duas partes — Simular e Conferir
// a da contabilidade (o "Subir" saiu do meio do simulador); amarelo claro só no que se digita; botão Voltar; imprimir o resumo.
function cgRescModo(m) { RESC.modo = m; renderModuloCargos(); }
function cgRescVoltar() {
  RESC.pessoa = ''; RESC.a = null; RESC.res = null; RESC.erro = null; RESC.editados = new Set(); RESC.fontes = {}; RESC.daConf = null; RESC.avisoConf = null;
  RESCC.digitar = false; RESC.seq++;
  renderModuloCargos();
  try { window.scrollTo(0, 0); } catch (e) {}
}
function cgAbaResc() {
  if (!RESC.saida) RESC.saida = trHoje();
  if (!RESC.modo) RESC.modo = 'simular';
  if (RESCC.L === null && !RESCC.erro) cgRescConfCarregar();   // a conferência também preenche o simulador (tipo, aviso, datas)
  const lab = (rot, campo) => `<label style="font-size:12px;color:var(--tx-3);display:block;">${rot}${campo}</label>`;
  const grade = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;align-items:end;text-align:left;margin-bottom:12px;';
  const titulo = (t, sub) => `<h4 style="margin:4px 0 6px;font-size:13.5px;">${t}${sub ? ` <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">${sub}</span>` : ''}</h4>`;
  const nConfs = (RESCC.L || []).filter((r) => r.atual && !cgRescPaga(r) && (!CARGOS_F.unidade || r.unidade === CARGOS_F.unidade)).length;   // 09/12: só as em aberto
  const selPessoa = `<select class="resc-digitar" style="${RESC_INPUT}" onchange="cgRescEscolher('pessoa', this.value)"><option value="">escolha</option>${cgRescPessoas().filter((p) => RESC.modo === 'conferir' || !cgRescJaSaiu(p.id) || String(p.id) === String(RESC.pessoa)).map((p) => `<option value="${p.id}"${String(p.id) === String(RESC.pessoa) ? ' selected' : ''}>${cgEsc(p.rot)}</option>`).join('')}</select>`;
  let h = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;">
      ${RESC.pessoa ? `<button type="button" class="preset-btn" onclick="cgRescVoltar()">← Voltar</button>` : ''}
      <span class="abas" style="margin:0;"><button type="button" class="aba ${RESC.modo === 'simular' ? 'on' : ''}" onclick="cgRescModo('simular')">Simular uma rescisão</button><button type="button" class="aba ${RESC.modo === 'conferir' ? 'on' : ''}" onclick="cgRescModo('conferir')">Conferir a da contabilidade${nConfs ? ` (${nConfs})` : ''}</button></span>
      <span class="caption-label" style="margin:0;">os campos em amarelo claro são os que você preenche</span></div>`;
  if (RESC.modo === 'conferir') {
    h += `<div style="${grade}">${lab('Pessoa', selPessoa)}</div>`;
    h += `<div id="rescConf">${cgRescConfHtml()}</div>`;
    return h;
  }
  h += titulo('1. Quem sai e como', 'escolha a pessoa, o tipo de saída e a data') + `<div style="${grade}">
      ${lab('Pessoa', selPessoa)}
      ${lab('Tipo', `<select class="resc-digitar" style="${RESC_INPUT}" onchange="cgRescEscolher('tipo', this.value)">${cgRescOpcoes(RESC_TIPOS, RESC.tipo)}</select>`)}
      ${RESC_EXP(RESC.tipo) ? lab('Aviso', `<div style="${RESC_INPUT}color:var(--tx-3);">experiência não tem aviso</div>`)
        : lab('Aviso', `<select class="resc-digitar" style="${RESC_INPUT}" onchange="cgRescEscolher('aviso', this.value)">${cgRescOpcoes(RESC_AVISOS, RESC.aviso)}</select>`)}
      ${lab('Data da rescisão (saída)', `<input type="date" class="resc-digitar" style="${RESC_INPUT}" value="${cgEsc(RESC.saida)}" onchange="cgRescEscolher('saida', this.value)">`)}
      ${RESC.a ? (RESC_EXP(RESC.tipo) ? RESC_BLOCO_EXP.concat(RESC.tipo === 'experiencia_antes_pessoa' ? RESC_BLOCO_480 : [])
        : RESC_BLOCO_A.filter(([k]) => k !== 'ultimo_dia' || ['trabalhado', 'parcial'].includes(RESC.aviso))).map(cgRescCampoHtml).join('') : ''}
    </div>`;
  if (RESC.a && RESC.aviso === 'parcial' && RESC.a.data_aviso && RESC.a.ultimo_dia) {
    const cump = Math.max(0, Math.round((new Date(RESC.a.ultimo_dia + 'T12:00:00') - new Date(RESC.a.data_aviso + 'T12:00:00')) / 864e5));
    h += `<div class="caption-label" style="text-align:left;margin:-6px 0 10px;">Cumpriu ${cump} ${cump === 1 ? 'dia' : 'dias'} do aviso (o aviso começa no dia seguinte à entrega); o resto é indenizado.</div>`;
  }
  if (!RESC.pessoa) h += `<div id="rescPorVir">${cgRescPorVirHtml()}</div><div id="rescSalvas">${cgRescSalvasHtml()}</div>`;   // 08/12: o que vem por aí; 09/12: as salvas
  // 09/12/2026: a conferência da contabilidade mora na parte "Conferir a da contabilidade"; aqui só o atalho
  // 09/12/2026 (dono 14:32: "a simulação tem que sair dessa tela, depois que ela virar rescisão certo, vai pra conferencia"):
  // quem já tem a rescisão da contabilidade não se simula mais — tudo dela vive em "Conferir a da contabilidade".
  if (RESC.pessoa && cgRescJaSaiu(RESC.pessoa)) return h + `<div class="contexto" style="text-align:left;">Esta pessoa já saiu: a rescisão dela está em <a href="javascript:void 0" onclick="cgRescModo('conferir')"><b>Conferir a da contabilidade</b></a>, com a simulação salva junto. Aqui ficam só as previsões de quem ainda não saiu.</div>`;
  if (!RESC.pessoa) return h;
  if (!RESC.a) return h + '<div class="contexto">Lendo os dados da pessoa…</div>';
  const nConf = [...RESC_CONFERIR].filter((k) => !RESC.editados.has(k)).length;   // (bloco 3: o que se digita, em amarelo claro)
  h += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;align-items:start;">
      <div>
        ${titulo('2. O que o painel já sabe', nConf ? `${nConf} em âmbar para conferir` : 'tudo conferido')}
        ${RESC_BLOCO_B.map(([g, C]) => `<div style="font-size:11.5px;font-weight:700;color:var(--tx-3);margin:2px 0 4px;">${g}</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px;">${C.map(cgRescCampoHtml).join('')}</div>`).join('')}
        ${titulo('3. Informar se houver', 'começa em zero')}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px;">${RESC_BLOCO_C.map(cgRescCampoHtml).join('')}</div>
      </div>
      <div id="rescResultado">${cgRescResultadoHtml()}</div></div>
    <div id="rescSalvas">${cgRescSalvasHtml()}</div>`;
  return h;
}
// ---------- RESCISÕES: CONFERÊNCIA COM A CONTABILIDADE (dono 09/11/2026 17:49: "um botão na tela de rescisões pra Hellen subir
// direto pelo painel a rescisão para comparar com a simulação, vc analisa e mostra na tela as considerações"; proposta
// contexto/propostas-telas/2026-11-09-rh-rescisao-conferencia.md). Sobe em rh-rescisao/<pessoa>/<arquivo>, grava por
// rh_rescisao_conferencia_enviar; a rotina rh-admissao-leitura lê e analisa (até 10 min); a tela lê vw_rh_rescisao_conferencia.
const RESCC = { L: null, erro: null, lendo: false, aberto: null, anteriores: false, timer: null, digitar: false };
// 08/12/2026: quando o PDF não se lê, a Hellen digita os valores do termo; o robô sem IA (rh_rescisao_regua.py) confere igual
const RESC_DIGITAVEIS = [['saldo', 'Saldo de salário', 'P'], ['variaveis', 'Horas extras, noturno, DSR e gratificação do mês', 'P'],
  ['aviso', 'Aviso prévio indenizado', 'P'], ['decimo', '13º salário', 'P'], ['ferias_vencidas', 'Férias vencidas', 'P'],
  ['ferias_prop', 'Férias proporcionais', 'P'], ['terco', '1/3 das férias', 'P'], ['outros_proventos', 'Outros proventos', 'P'],
  ['aviso_desconto', 'Aviso prévio descontado', 'D'], ['decimo_adiantado', '13º já adiantado', 'D'], ['faltas', 'Faltas e atrasos', 'D'],
  ['inss', 'INSS', 'D'], ['irrf', 'IRRF', 'D'], ['vt', 'Vale-transporte', 'D'], ['adiantamento', 'Adiantamento', 'D'], ['outros_descontos', 'Outros descontos', 'D']];
const RESC_MOTIVOS = ['Dispensa sem justa causa', 'Pedido de demissão', 'Acordo (art. 484-A)', 'Justa causa', 'Término do contrato de experiência',
  'Término antecipado da experiência pelo empregador (art. 479)', 'Término antecipado da experiência pelo empregado (art. 480)'];
function cgRescDigitarHtml(at) {
  const d = (at && at.digitado) || {}, va = d.valores || {};
  const inp = (id, val, tipo) => `<input id="${id}" type="${tipo || 'text'}" inputmode="${tipo ? '' : 'decimal'}" value="${cgEsc(val == null ? '' : String(val).replace('.', ','))}" style="width:100%;">`;
  const lin = (rot, campo) => `<label style="display:flex;flex-direction:column;gap:2px;font-size:12px;">${rot}${campo}</label>`;
  const grade = (lado) => RESC_DIGITAVEIS.filter((x) => x[2] === lado).map(([k, rot]) => lin(rot, inp('rdg_' + k, va[k]))).join('');
  return `<div class="contexto" style="text-align:left;"><b>Digitar os valores do termo da contabilidade</b>
    <div style="font-size:12px;color:var(--tx-3);margin:2px 0 8px;">Copie do termo de rescisão (TRCT). Deixe em branco o que não aparece. O painel confere em até 10 min.</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">
      ${lin('Motivo da saída', `<select id="rdg_motivo" style="width:100%;">${RESC_MOTIVOS.map((m) => `<option${m === d.motivo ? ' selected' : ''}>${m}</option>`).join('')}</select>`)}
      ${lin('Data do aviso (se teve)', inp('rdg_data_aviso', d.data_aviso, 'date'))}${lin('Data de saída', inp('rdg_data_demissao', d.data_demissao, 'date'))}
      ${lin('Data do pagamento', inp('rdg_data_pagamento', d.data_pagamento, 'date'))}${lin('Líquido a pagar', inp('rdg_liquido', d.liquido))}${lin('Multa do FGTS (se veio)', inp('rdg_multa_fgts', d.multa_fgts))}</div>
    <h4 style="margin:10px 0 4px;font-size:12.5px;">O que a pessoa recebe</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">${grade('P')}</div>
    <h4 style="margin:10px 0 4px;font-size:12.5px;">Descontos</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">${grade('D')}</div>
    <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="preset-btn active" onclick="cgRescDigitarGravar()">Conferir estes valores</button>
      <button type="button" class="preset-btn" onclick="RESCC.digitar=false;cgRescConfPintar()">Cancelar</button></div></div>`;
}
async function cgRescDigitarGravar() {
  const val = (id) => (document.getElementById(id) || {}).value || '';
  const n = (id) => { let t = val(id).trim().replace(/^R\$\s*/, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); if (!t) return null; const x = Number(t); return Number.isFinite(x) ? Math.round(x * 100) / 100 : NaN; };
  const valores = {};
  for (const [k, rot] of RESC_DIGITAVEIS) { const x = n('rdg_' + k); if (Number.isNaN(x)) return avisoAcao('atencao', `! ${rot}: número inválido.`); if (x) valores[k] = x; }
  if (!Object.keys(valores).length) return avisoAcao('atencao', '! Digite ao menos um valor do termo.');
  if (!val('rdg_data_demissao')) return avisoAcao('atencao', '! Informe a data de saída.');
  const liq = n('rdg_liquido'), multa = n('rdg_multa_fgts');
  if (Number.isNaN(liq) || Number.isNaN(multa)) return avisoAcao('atencao', '! Líquido ou multa: número inválido.');
  const dados = { motivo: val('rdg_motivo'), data_aviso: val('rdg_data_aviso') || null, data_demissao: val('rdg_data_demissao'),
    data_pagamento: val('rdg_data_pagamento') || null, liquido: liq, multa_fgts: multa, valores };
  avisoAcao('enviando', 'Gravando os valores…');
  const r = await trRpcSeguro('rh_rescisao_conferencia_digitar', { p_pessoa: Number(RESC.pessoa), p_dados: dados });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgRescDigitarGravar());
  RESCC.digitar = false;
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}. A conferência aparece aqui em até 10 min.`);
  await cgRescConfCarregar();
}
async function cgRescConfCarregar() {
  if (RESCC.lendo) return;
  RESCC.lendo = true;
  const primeira = RESCC.L === null;
  try {
    [RESCC.L, RESCC.P] = await Promise.all([consultarTudo('vw_rh_rescisao_conferencia?select=*&order=enviado_em.desc,id.desc'),
      // 09/12/2026 (dono 16:07): paga (extrato, tarefa de pagamento feita ou baixa no fluxo) vai para "Resolvidas"
      consultarTudo('vw_rh_rescisao_paga?select=conferencia_id,paga,como').catch(() => [])]);
    RESCC.erro = null;
  }
  catch (e) { RESCC.erro = e.message; }
  RESCC.lendo = false;
  if (primeira && RESC.modo !== 'conferir' && !RESCC.erro && typeof renderModuloCargos === 'function') renderModuloCargos();   // a lista de pessoas do Simular tira quem já saiu
  cgRescConfPintar();
  if (cgRescDaConferencia() && !RESC.editados.size) { RESC.a = null; RESC.res = null; cgRescParametros(); }
}
function cgRescConfPintar() {
  const el = document.getElementById('rescConf'); if (el) el.innerHTML = cgRescConfHtml();
  // enquanto a análise não terminou, relê de minuto em minuto (só com a aba aberta)
  clearTimeout(RESCC.timer);
  const at = (RESCC.L || []).find((r) => r.atual && String(r.pessoa_id) === String(RESC.pessoa));
  if (at && ['ESPERANDO', 'COMPARADA'].includes(at.situacao))
    RESCC.timer = setTimeout(() => { if (document.getElementById('rescConf') && document.visibilityState === 'visible') cgRescConfCarregar(); }, 60000);
}
function cgRescDia(d) {
  if (!d) return '–';
  const x = new Date(String(d).slice(0, 10) + 'T12:00:00');
  return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][x.getDay()] + ' ' + x.toLocaleDateString('pt-BR');
}
// 09/12/2026 (dono 16:07): devolve "como foi paga" quando a conferência está paga (vw_rh_rescisao_paga), senão ''
function cgRescPaga(r) {
  const p = (RESCC.P || []).find((x) => String(x.conferencia_id) === String(r.id));
  return p && p.paga ? (p.como || 'paga') : '';
}
// 09/12/2026 (dono 17:00: "aqui faltou o status, pago, a pagar, conferido, a conferir"): situação em passos
// A conferir → Tem erro (com o quê) / Conferido → A pagar (data) → Pago (desce para Resolvidas). Pago = vw_rh_rescisao_paga.
function cgRescPasso(r) {
  if (cgRescPaga(r)) return { passo: 'Pago', txt: 'Pago · ' + cgRescPaga(r), cor: 'var(--farol-ok)' };
  if (r.veredito === 'CONFERIR_COM_A_CONTABILIDADE' || r.situacao === 'ERRO') {
    const cons = Array.isArray(r.consideracoes) ? r.consideracoes : [];
    const p = cons.find((c) => c.nivel === 'pedido') || cons.find((c) => c.nivel === 'erro') || cons[0];
    const oque = r.situacao === 'ERRO' ? 'a leitura do arquivo falhou' : ((p && p.texto) || r.veredito_texto || 'diferença com a nossa conta');
    return { passo: 'Tem erro', txt: 'Tem erro · ' + String(oque).replace(/\s*\n[\s\S]*$/, '').replace(/^Ol[áa]!?[^:]*corrigir:\s*/i, '').slice(0, 140), cor: 'var(--farol-fora)' };
  }
  // 15/12/2026 (dono pelo Organizador 14:03/14:28): "A pagar" só com "Bate" (CONFERE; o aceite do dono por pessoa também vira
  // CONFERE). "Bate, com ressalvas" ainda tem diferença sem prova: espera a conferência fechar ou o aceite do dono.
  if (r.veredito === 'CONFERE_COM_RESSALVAS')
    return { passo: 'Conferido', txt: 'Conferido, com ressalvas · o pagamento espera o aceite do dono ou a correção', cor: 'var(--farol-perto)' };
  if (r.veredito === 'CONFERE') {
    if (r.data_pagamento) return { passo: 'A pagar', txt: 'A pagar · ' + cgRescDia(r.data_pagamento), cor: 'var(--farol-perto)' };
    return { passo: 'Conferido', txt: 'Conferido · falta a data de pagamento', cor: 'var(--farol-perto)' };
  }
  return { passo: 'A conferir', txt: 'A conferir' + (['ESPERANDO', 'COMPARADA'].includes(r.situacao) ? ' · o robô está lendo' : ''), cor: 'var(--tx-3)' };
}
function cgRescPassoHtml(r) {
  const s = cgRescPasso(r), passos = ['A conferir', 'Conferido', 'A pagar', 'Pago'];
  const atual = s.passo === 'Tem erro' ? 0 : passos.indexOf(s.passo);
  return `<div class="resc-passos" style="font-size:11px;color:var(--tx-4);margin-bottom:2px;">${passos.map((p, i) => i === atual && s.passo !== 'Tem erro' ? `<b style="color:${s.cor};">${p}</b>` : (i === 1 && s.passo === 'Tem erro' ? `<b style="color:${s.cor};">Tem erro</b>` : p)).join(' → ')}</div><div>${cgEsc(s.txt)}</div>`;
}
// 10/12/2026 (dono, pelo Organizador): de quem é cada diferença, pela regra (CCT 2026/27 e CLT, skill trabalhista).
// · contabilidade errou → a Hellen pede à Tereza (o texto pronto sai em "Pedir correção à contabilidade"):
//   média que ficou fora (CCT cl. 12: variável em 13º, férias e rescisão = média dos últimos 6 meses), falta/atraso do ponto
//   não descontado (regra do ciclo 26–25, Flash), e o que a régua já manda "pedir correção";
// · consequência → INSS e FGTS acompanham a base: mudam junto com as verbas acima, não são um erro à parte;
// · conferir → depende de um dado da pessoa (ex.: usa vale-transporte? CCT cl. 20, desconto de até 5%);
// · nossa conta → a contabilidade lançou e o painel não tem (ponto/gratificação não informados): corrigir do nosso lado.
function cgRescCausa(g) {
  const m = String(g.motivo || '').trim();
  const limpo = m.replace(/^pedir corre[çc][ãa]o [àa] contabilidade:\s*/i, '');
  if (/acompanha a base/i.test(m)) return { quem: 'consequencia', rot: 'Consequência', cor: 'var(--tx-2)', txt: 'muda junto com as verbas acima (' + limpo.replace(/^acompanha a base:?\s*/i, '') + ')' };
  if (/confira se|conferir se/i.test(m)) return { quem: 'conferir', rot: 'Conferir', cor: 'var(--farol-perto)', txt: limpo };
  if (/a contabilidade lan[çc]ou e o painel n[ãa]o tem/i.test(m)) return { quem: 'nossa', rot: 'Nossa conta', cor: 'var(--info)', txt: limpo.replace(/^a contabilidade lan[çc]ou e o painel n[ãa]o tem:\s*/i, 'faltou informar ao painel: ') };
  if (/^pedir corre/i.test(m) || /deixou fora da m[ée]dia/i.test(m) || /n[ãa]o foram descontad|n[ãa]o descontad/i.test(m))
    return { quem: 'contabilidade', rot: 'Contabilidade errou', cor: 'var(--farol-fora)', txt: limpo + (/m[ée]dia/i.test(m) ? ' — a média é dos últimos 6 meses (CCT cl. 12)' : '') };
  return { quem: 'conferir', rot: 'Conferir', cor: 'var(--farol-perto)', txt: limpo || 'diferença sem motivo da régua' };
}
function cgRescConfHtml() {
  if (RESCC.L === null && !RESCC.erro) cgRescConfCarregar();
  if (RESCC.erro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler as conferências: ${cgEsc(RESCC.erro)} <button type="button" class="preset-btn" onclick="RESCC.erro=null;cgRescConfCarregar()">Tentar de novo</button></div>`;
  const L = RESCC.L || [];
  const tit = (t, sub) => `<h4 style="margin:8px 0 6px;font-size:13.5px;">${t}${sub ? ` <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">${sub}</span>` : ''}</h4>`;
  const sit = (r) => r.veredito_texto || r.situacao_texto || r.situacao || '';
  if (!RESC.pessoa) {
    const todas = L.filter((r) => r.atual && (!CARGOS_F.unidade || r.unidade === CARGOS_F.unidade));
    if (!todas.length) return '<div class="caption-label" style="text-align:left;margin-bottom:12px;">Nenhuma rescisão da contabilidade enviada. Escolha a pessoa para subir o cálculo da contabilidade.</div>';
    // 09/12/2026 (dono 16:07: "as rescisões que já foram pagas, podem ir pra um novo bloco abaixo com resolvidas"): régua em vw_rh_rescisao_paga
    const pg = cgRescPaga;
    const at = todas.filter((r) => !pg(r)), resol = todas.filter((r) => pg(r));
    const linha = (r, extraHtml) => `<tr style="cursor:pointer;" onclick="cgRescEscolher('pessoa','${r.pessoa_id}')"><td>${cgEsc(cgNome(r.nome || ''))}</td><td>${r.enviado_em ? cgEnvQuando(r.enviado_em) : '–'}</td><td style="white-space:normal;">${extraHtml}</td><td>${r.liquido_contabilidade == null ? '–' : cgR(r.liquido_contabilidade)}</td></tr>`;
    return (at.length ? tit('Rescisões enviadas', 'clique para abrir') + `<div id="tabelaRescEnviadas" style="overflow-x:auto;margin-bottom:12px;"><table><thead><tr><th>Pessoa</th><th>Enviada em</th><th>Situação</th><th>Líquido da contabilidade</th></tr></thead><tbody>
      ${at.map((r) => linha(r, cgRescPassoHtml(r))).join('')}</tbody></table></div>` : '<div class="caption-label" style="text-align:left;margin-bottom:12px;">Nenhuma rescisão em aberto.</div>')
      + (resol.length ? tit('Resolvidas', 'já pagas · clique para abrir') + `<div id="tabelaRescResolvidas" style="overflow-x:auto;margin-bottom:12px;opacity:.85;"><table><thead><tr><th>Pessoa</th><th>Enviada em</th><th>Situação</th><th>Líquido da contabilidade</th></tr></thead><tbody>
      ${resol.map((r) => linha(r, cgRescPassoHtml(r))).join('')}</tbody></table></div>` : '');
  }
  const minhas = L.filter((r) => String(r.pessoa_id) === String(RESC.pessoa));
  const at = minhas.find((r) => r.atual) || minhas[0];
  let h = tit('Rescisão da contabilidade', 'analítico do cálculo, termo de rescisão e guia do FGTS')
    + `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;"><label class="preset-btn active" style="cursor:pointer;">${at ? 'Subir mais arquivos' : 'Subir a rescisão da contabilidade'}<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" style="display:none;" onchange="cgRescConfSubir(this)"></label>
      ${cgRescLeituraFalhou(at) ? '<button type="button" class="preset-btn" onclick="RESCC.digitar=!RESCC.digitar;cgRescConfPintar()">Digitar os valores</button>' : ''}
      ${at ? '<span class="caption-label" style="margin:0;">o envio novo é lido junto com os arquivos anteriores</span>' : ''}</div>`;
  // 09/12/2026 (dono, passagem 09i): "Digitar os valores" só aparece quando a leitura do arquivo falha
  if (RESCC.digitar && cgRescLeituraFalhou(at)) h += cgRescDigitarHtml(at);
  if (!at) return h;
  const cor = { CONFERE: 'var(--farol-ok)', CONFERE_COM_RESSALVAS: 'var(--farol-perto)', CONFERIR_COM_A_CONTABILIDADE: 'var(--farol-fora)' }[at.veredito] || 'var(--line)';
  if (at.situacao === 'ERRO') h += `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);"><b style="color:var(--farol-fora);">✗ A leitura não deu certo:</b> ${cgEsc(at.motivo_erro || 'sem motivo')} · <a href="javascript:void(0)" onclick="RESCC.digitar=true;cgRescConfPintar()">digitar os valores</a> ou <a href="javascript:void(0)" onclick="cgRescConfReler(${at.id})">ler de novo</a></div>`;
  else h += `<div class="contexto" style="text-align:left;border-color:${cor};"><b style="color:${at.veredito ? cor : 'var(--tx-2)'};">${cgEsc(sit(at))}</b>${at.resumo ? `<div style="margin-top:4px;">${cgEsc(at.resumo)}</div>` : ''}
    <div style="font-size:11.5px;color:var(--tx-4);margin-top:4px;">${at.origem ? 'conferido pelo ' + cgEsc(at.origem) + ' · ' : ''}enviada ${at.enviado_em ? cgEnvQuando(at.enviado_em) : ''}${at.enviado_por ? ' por ' + cgEsc(at.enviado_por) : ''}${['ESPERANDO', 'COMPARADA'].includes(at.situacao) ? ' · a tela se atualiza sozinha' : ''}</div></div>`;
  const dif = at.liquido_diferenca == null ? null : cgN(at.liquido_diferenca);
  const card = (lbl, val, pct, cls) => `<div class="card ${cls || 'neutral'}"><div class="card-lbl">${lbl}</div><div class="card-val">${val}</div>${pct ? `<div class="card-pct">${pct}</div>` : ''}</div>`;
  if (at.liquido_contabilidade != null || at.liquido_simulado != null)
    h += `<div class="cards">${card('Líquido da contabilidade', at.liquido_contabilidade == null ? '–' : cgR(at.liquido_contabilidade))}${card('Nossa conta', at.liquido_simulado == null ? '–' : cgR(at.liquido_simulado))}
      ${card('Diferença', dif == null ? '–' : (dif > 0 ? '+' : '') + cgR(dif), 'contabilidade − nossa conta', dif == null || Math.abs(dif) < 0.01 ? 'neutral' : 'highlight')}
      ${card('Guia do FGTS', at.guia_fgts == null ? '–' : cgR(at.guia_fgts), at.guia_fonte ? cgEsc(at.guia_fonte) : '')}${card('Pagamento', cgRescDia(at.data_pagamento))}</div>`;
  // 09/12/2026 (dono, passagem 09i): "Levar ao fluxo" mora aqui, na Conferência — vai o valor da contabilidade (líquido + guia)
  RESCC.atual = at;
  if (at.liquido_contabilidade != null)
    h += `<div style="margin:0 0 10px;">${cgBotaoPasso(`Levar ao fluxo · ${cgR(cgN(at.liquido_contabilidade) - cgN(at.desconto_por_fora) + cgN(at.guia_fgts))} em ${cgData(cgRescDataFluxoConf(at))}`, 'cgRescFluxoConf()')}</div>`;
  const consT = Array.isArray(at.consideracoes) ? at.consideracoes : [];
  const cons = consT.filter((c) => c.nivel !== 'pedido'), ped = consT.find((c) => c.nivel === 'pedido');
  // 09/12/2026 (dono 12:58): o que pedir à contabilidade sai pronto para a Hellen copiar
  if (ped) h += `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);"><b>Pedir correção à contabilidade</b> <span style="font-size:11.5px;color:var(--tx-4);">texto pronto para a Hellen mandar</span>
    <div id="rescPedidoTxt" style="margin:6px 0;white-space:pre-wrap;">${cgEsc(ped.texto || '')}</div><button type="button" class="preset-btn active" onclick="cgRescPedidoCopiar()">📋 Copiar texto</button></div>`;
  if (cons.length) {
    const marca = { ok: ['✓', 'var(--farol-ok)'], atencao: ['!', 'var(--farol-perto)'], conferir: ['✗', 'var(--farol-fora)'], regra: ['simulador', 'var(--info)'] };
    h += tit('Considerações') + cons.map((c) => { const [m, k] = marca[c.nivel] || ['·', 'var(--tx-4)'];
      return `<div style="display:flex;gap:8px;align-items:baseline;margin:3px 0;text-align:left;"><b style="color:${k};min-width:18px;font-size:12px;">${m}</b><span>${cgEsc(c.texto || '')}</span></div>`; }).join('');
  }
  const comp = Array.isArray(at.comparacao) ? at.comparacao : [];
  if (comp.length) {
    const v = (x) => x == null ? '–' : cgR(x);
    const itens = (L2) => (L2 || []).map((i) => `<div>${cgEsc(i.nome || '')}${i.ref ? ` <span style="color:var(--tx-4);">(${cgEsc(String(i.ref))})</span>` : ''}: <b>${cgR(i.valor)}</b></div>`).join('') || '<div style="color:var(--tx-4);">—</div>';
    // 10/12/2026 (dono, pelo Organizador, print da Cristina: "o que confunde eu acho é saber o que é desconto e o que é provento"):
    // a grade em blocos — A RECEBER (proventos) com subtotal, DESCONTOS com subtotal, LÍQUIDO = a receber − descontos e o FGTS à parte
    // (guia, não entra no líquido). A coluna Diferença é o EFEITO NO LÍQUIDO (+ a contabilidade paga mais, − paga menos) e a soma das
    // diferenças fecha com a diferença do líquido. Cada diferença diz de quem é (cgRescCausa). Teste rescisoes_casos c35; ficha regra 19.
    const ef = (g) => g.diferenca == null ? null : (g.lado === 'D' ? -cgN(g.diferenca) : cgN(g.diferenca));
    const sinal = (x) => x == null ? '' : (Math.abs(x) < 0.005 ? cgR(0) : (x > 0 ? '+' : '−') + cgR(Math.abs(x)));
    const linhaV = (g) => { const i = comp.indexOf(g), ab = RESCC.aberto === i, e = ef(g), ruim = g.bate === false && e != null && Math.abs(e) >= 0.005;
      const c = ruim ? cgRescCausa(g) : null;
      return `<tr class="resc-verba" style="cursor:pointer;" onclick="RESCC.aberto=RESCC.aberto===${i}?null:${i};cgRescConfPintar()"><td>${ab ? '▼' : '▶'} ${cgEsc(g.rotulo || g.grupo || '')}</td><td>${v(g.simulado)}</td><td>${v(g.contabilidade)}</td>
        <td${ruim ? ` style="color:${e > 0 ? 'var(--farol-ok)' : 'var(--farol-fora)'};font-weight:700;"` : ''}>${e == null ? '' : sinal(e)}${ruim ? '' : g.bate ? ' <span style="color:var(--farol-ok);">✓</span>' : ''}</td>
        <td class="resc-causa" style="white-space:normal;font-size:12px;color:var(--tx-3);min-width:200px;">${c ? `<b style="color:${c.cor};">${cgEsc(c.rot)}:</b> ${cgEsc(c.txt)}` : ''}</td></tr>`
        + (ab ? `<tr><td colspan="5" style="white-space:normal;"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;font-size:12.5px;">
          <div><b>Nossa conta</b>${itens(g.itens_simulado)}</div><div><b>Contabilidade</b>${itens(g.itens_contabilidade)}</div></div></td></tr>` : ''); };
    const P = comp.filter((g) => g.lado !== 'D' && g.lado !== 'T' && g.lado !== 'G'), D = comp.filter((g) => g.lado === 'D');
    const T = comp.find((g) => g.lado === 'T'), G = comp.filter((g) => g.lado === 'G');
    const soma = (L2, k) => L2.reduce((a, g) => a + cgN(g[k]), 0);
    const pS = soma(P, 'simulado'), pC = soma(P, 'contabilidade'), dS = soma(D, 'simulado'), dC = soma(D, 'contabilidade');
    const efTot = P.concat(D).reduce((a, g) => a + (ef(g) || 0), 0);
    const difLiq = T && T.diferenca != null ? cgN(T.diferenca) : (pC - dC) - (pS - dS);
    const fecha = Math.abs(efTot - difLiq) < 0.015;
    const cab = (t, sub) => `<tr class="resc-bloco"><td colspan="5" style="background:var(--surface-2);font-weight:700;letter-spacing:.3px;">${t}${sub ? ` <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">${sub}</span>` : ''}</td></tr>`;
    const sub = (t, s, c) => `<tr class="resc-subtotal" style="font-weight:700;"><td>${t}</td><td>${cgR(s)}</td><td>${cgR(c)}</td><td></td><td></td></tr>`;
    h += tit('Verba a verba', 'clique na verba para ver os lançamentos') + `<div id="tabelaRescConf" style="overflow-x:auto;"><table><thead><tr><th>Verba</th><th>Nossa conta</th><th>Contabilidade</th><th>Diferença no líquido</th><th>Por quê</th></tr></thead><tbody>
      ${cab('A RECEBER', 'proventos')}${P.map(linhaV).join('')}${sub('Total a receber', pS, pC)}
      ${cab('DESCONTOS', 'saem do que a pessoa recebe')}${D.map(linhaV).join('')}${sub('Total de descontos', dS, dC)}
      <tr class="resc-liquido" style="font-weight:800;border-top:2px solid var(--line);"><td>LÍQUIDO <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">= a receber − descontos</span></td><td>${cgR(pS - dS)}</td><td>${cgR(pC - dC)}</td>
        <td style="color:${Math.abs(difLiq) < 0.005 ? 'var(--farol-ok)' : 'var(--tx-1)'};">${sinal(difLiq)}</td><td style="white-space:normal;font-size:12px;color:var(--tx-3);">soma das diferenças ${sinal(efTot)} ${fecha ? '= diferença do líquido ✓' : '≠ diferença do líquido: confira as verbas'}</td></tr>
      ${G.length ? cab('FGTS', 'guia à parte, não entra no líquido') + G.map((g) => { const d = g.diferenca == null ? null : cgN(g.diferenca), ruim = g.bate === false && d != null && Math.abs(d) >= 0.005, c = ruim ? cgRescCausa(g) : null;
        return `<tr class="resc-fgts"><td>${cgEsc(g.rotulo || g.grupo || '')}</td><td>${v(g.simulado)}</td><td>${v(g.contabilidade)}</td><td>${d == null ? '' : sinal(d) + ' <span style="font-size:11px;color:var(--tx-4);">na guia</span>'}</td><td style="white-space:normal;font-size:12px;color:var(--tx-3);">${c ? `<b style="color:${c.cor};">${cgEsc(c.rot)}:</b> ${cgEsc(c.txt)}` : ''}</td></tr>`; }).join('') : ''}
      </tbody></table></div>`;
  }
  if (at.situacao === 'ANALISADA') {
    const est = cons.some((c) => /^Desconto por fora|^Desconto em folha em aberto não descontado/.test(c.texto || '')) ? 'falta' : cons.some((c) => /^Desconto em folha em aberto \(/.test(c.texto || '')) ? 'ok' : undefined;
    h += cgRescDescontosHtml(at.pessoa_id, at.liquido_contabilidade, est);
  }
  const arqs = Array.isArray(at.arquivos) ? at.arquivos : [];
  h += `<div style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:10px 0;font-size:12.5px;">${arqs.map((a) => `<a href="${cgEsc(a.link || '#')}" target="_blank" rel="noopener">📄 ${cgEsc(a.nome || 'arquivo')}</a>`).join('')}
    ${String(at.fluxo || '').startsWith('fluxo:') ? `<span style="color:var(--tx-3);">${cgEsc(at.fluxo)}</span>` : ''}
    ${at.situacao !== 'ESPERANDO' ? `<button type="button" class="preset-btn" onclick="cgRescConfReler(${at.id})">Ler de novo</button>` : ''}</div>`;
  h += cgRescSalvasHtml(at.pessoa_id);   // 09/12/2026 (dono 14:32): a simulação salva de quem já saiu fica arquivada aqui
  const ant = minhas.filter((r) => r !== at);
  if (ant.length) h += `<details${RESCC.anteriores ? ' open' : ''} ontoggle="RESCC.anteriores=this.open"><summary style="cursor:pointer;font-size:12.5px;color:var(--tx-3);">ver ${ant.length} ${ant.length === 1 ? 'envio anterior' : 'envios anteriores'}</summary>
    ${ant.map((r) => `<div style="font-size:12.5px;margin:4px 0 4px 12px;">${r.enviado_em ? cgEnvQuando(r.enviado_em) : ''} · ${cgEsc(sit(r))}${r.liquido_contabilidade != null ? ' · ' + cgR(r.liquido_contabilidade) : ''}</div>`).join('')}</details>`;
  return h;
}
async function cgRescConfSubir(inp) {
  const fs = [...(inp.files || [])]; inp.value = '';
  if (!fs.length || !RESC.pessoa) return;
  if (fs.length > 10) return avisoAcao('atencao', '! Mande de 1 a 10 arquivos.');
  const ruim = fs.find((f) => !/^(application\/pdf|image\/jpeg|image\/png)$/.test(f.type) || f.size > 15 * 1048576);
  if (ruim) return avisoAcao('atencao', `! ${ruim.name}: precisa ser PDF, JPG ou PNG de até 15 MB.`);
  avisoAcao('enviando', `Subindo ${fs.length} ${fs.length === 1 ? 'arquivo' : 'arquivos'}…`);
  try {
    await rmbGarantirTokenValido();
    const pedir = (url, opt) => fetch(url, { ...opt, headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${rmbSessao().access_token}`, ...opt.headers } });
    const arquivos = [];
    for (const f of fs) {
      const limpo = f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').slice(-80);
      const caminho = `${Number(RESC.pessoa)}/${Date.now()}-${limpo}`;
      const up = await pedir(`${SUPABASE_URL}/storage/v1/object/rh-rescisao/${caminho}`, { method: 'POST', headers: { 'Content-Type': f.type }, body: f });
      if (!up.ok) throw new Error(`${f.name} não subiu (${up.status})`);
      const sg = await pedir(`${SUPABASE_URL}/storage/v1/object/sign/rh-rescisao/${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 2592000 }) });
      const d = sg.ok ? await sg.json() : {};
      if (!d.signedURL) throw new Error(`${f.name} não subiu (${sg.status})`);
      arquivos.push({ nome: f.name, caminho, link: `${SUPABASE_URL}/storage/v1${d.signedURL}` });
    }
    const r = await trRpcSeguro('rh_rescisao_conferencia_enviar', { p_pessoa: Number(RESC.pessoa), p_arquivos: arquivos });
    if (!r.ok) throw new Error(await trErroDe(r));
  } catch (e) { avisoAcao('erro', `✗ Não subiu: ${e.message}. Escolha os arquivos de novo no botão "Subir".`); return; }
  avisoAcao('ok', `✓ Recebido às ${avisoHora()}. A análise aparece aqui em até 10 min.`);
  await cgRescConfCarregar();
}
async function cgRescConfReler(id) {
  avisoAcao('enviando', 'Pedindo a leitura de novo…');
  const r = await trRpcSeguro('rh_rescisao_conferencia_reler', { p_id: id });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgRescConfReler(id));
  avisoAcao('ok', `✓ Pedido às ${avisoHora()}. A análise nova aparece aqui em até 10 min.`);
  await cgRescConfCarregar();
}
function cgRescCampoHtml([k, rot, tipo, branco]) {
  const a = RESC.a, v = a[k] == null ? '' : a[k];
  const editado = RESC.editados.has(k);
  const fonte = editado ? 'editado aqui' : (RESC.fontes[k] || '');
  const conferir = RESC_CONFERIR.has(k) && !editado;
  const borda = conferir ? 'border-color:var(--farol-perto);' : '';
  const muda = `onchange="cgRescCampo('${k}', '${tipo}', this)"` + (RESC_DIGITAR.has(k) ? ' class="resc-digitar"' : '');
  const campo = tipo === 'sim' ? `<select style="${RESC_INPUT}" ${muda}><option value="1"${a[k] ? ' selected' : ''}>Sim</option><option value="0"${a[k] ? '' : ' selected'}>Não</option></select>`
    : tipo === 'reducao' ? `<select style="${RESC_INPUT}" ${muda}>${cgRescOpcoes([['', 'Nenhuma'], ['2_horas', '2 horas por dia'], ['7_dias', '7 dias corridos']], String(v))}</select>`
    : `<input style="${RESC_INPUT}${borda}" type="${tipo === 'date' ? 'date' : tipo === 'num' ? 'number' : 'text'}"${tipo === 'num' ? ' step="0.01" min="0"' : ''} value="${cgEsc(v)}"${branco ? ` placeholder="${cgEsc(branco)}"` : ''} ${muda}>`;
  const nota = conferir ? `<div style="font-size:10.5px;line-height:1.25;margin-top:2px;color:var(--farol-perto);">conferir · <a href="javascript:void 0" style="color:inherit;" onclick="cgRescConfere('${k}', this)">confere</a></div>`
    : editado ? '<div style="font-size:10.5px;line-height:1.25;margin-top:2px;color:var(--tx-4);">editado aqui</div>' : '';
  return `<label title="${cgEsc(fonte)}" style="font-size:12px;color:var(--tx-3);display:block;">${rot}${campo}${nota}</label>`;
}
function cgRescConfere(k, el) {
  RESC.editados.add(k);
  const lab = el.closest('label'), inp = lab && lab.querySelector('input');
  if (inp) inp.style.borderColor = '';
  if (lab) { const d = lab.querySelector('div'); if (d) { d.textContent = 'conferido'; d.style.color = 'var(--tx-4)'; } }
}
function cgRescTotais() {
  const L = RESC.res || [], soma = (f) => L.filter(f).reduce((s, x) => s + cgN(x.valor), 0);
  const liquido = soma((x) => Number(x.ordem) === 90), guia = soma((x) => x.tipo === 'guia');
  return { liquido, guia, total: liquido + guia };
}
function cgRescDataFluxo() { const d = new Date(RESC.saida + 'T12:00:00'); d.setDate(d.getDate() + 10); return d.toISOString().slice(0, 10); }
function cgRescResultadoHtml() {
  if (RESC.erro) return `<div class="contexto" style="color:var(--farol-fora);">✗ Não calculou: ${cgEsc(RESC.erro)}</div>`;
  if (!RESC.res) return '<div class="contexto">Calculando…</div>';
  const T = cgRescTotais(), ver = RESC.res.filter((x) => Number(x.ordem) !== 90 && x.tipo !== 'informativo'), base = RESC.res.filter((x) => Number(x.ordem) !== 90 && x.tipo === 'informativo');
  const cor = (x) => x.tipo === 'desconto' ? 'var(--farol-fora)' : x.tipo === 'guia' ? 'var(--tx-3)' : 'var(--tx-1)';
  return `<div class="cards" style="margin-top:0;">
      <div class="card neutral"><div class="card-lbl">Líquido</div><div class="card-val">${cgR0(T.liquido)}</div></div>
      <div class="card neutral"><div class="card-lbl">Guia do FGTS</div><div class="card-val">${cgR0(T.guia)}</div></div>
      <div class="card blue"><div class="card-lbl">Custo total</div><div class="card-val">${cgR0(T.total)}</div></div></div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px;">${''/* 09/12/2026 (dono): "Levar ao fluxo" saiu do Simular — vai ao fluxo o valor da Conferência (cgRescFluxoConf) */}
      <button type="button" class="preset-btn" onclick="cgRescSalvar()">Salvar simulação</button>
      <button type="button" class="preset-btn" onclick="cgRescImprimir()">Imprimir / PDF</button></div>
    <div id="tabelaRescVerbas"><table><thead><tr><th>Verba</th><th>Referência</th><th style="text-align:right;">Valor</th></tr></thead><tbody>
      ${ver.map((x) => `<tr><td style="white-space:normal;">${cgEsc(x.verba)}</td><td>${cgEsc(x.referencia || '')}</td><td style="text-align:right;color:${cor(x)};">${x.tipo === 'desconto' ? '− ' : ''}${cgR(x.valor)}</td></tr>`).join('')}
      ${base.map((x) => `<tr><td colspan="2" style="white-space:normal;color:var(--tx-4);">${cgEsc(x.verba)}${x.referencia ? ' · ' + cgEsc(x.referencia) : ''}</td><td style="text-align:right;color:var(--tx-4);">${Number(x.ordem) !== 99 ? cgR(x.valor) : /^Proje/.test(x.verba) ? `${cgN(x.valor)} dias indenizados` : `salário ${cgR(x.valor)}`}</td></tr>`).join('')}
    </tbody><tfoot><tr class="sub"><td colspan="2">Líquido</td><td style="text-align:right;">${cgR(T.liquido)}</td></tr></tfoot></table></div>
    <div class="caption-label" style="text-align:left;margin-top:6px;">Estimativa. O valor oficial é o da contabilidade (TRCT).</div>
    ${cgRescDescontosHtml(RESC.pessoa, T.liquido)}`;
}
// 09/12/2026 (dono 12:58: "lá depois do líquido, temos que verificar se o funcionário tem algum desconto em folha por fora em aberto e
// trazer pra tela"): vale/empréstimo da base de descontos em folha ainda em aberto, na simulação e na conferência. Falta = parcelas
// abertas, nunca mais que valor − já descontado (a mesma conta do robô: rh_rescisao_regua.item_saldo).
const RESCD = {};
async function cgRescDescontosCarregar(pid) {
  RESCD[pid] = { carregando: true };
  try {
    const P = await consultarTudo(`vw_rh_a_descontar?select=chave,descricao,credor,valor&pessoa_id=eq.${Number(pid)}`);
    const ch = [...new Set(P.map((x) => x.chave))];
    const E = ch.length ? await consultarTudo(`vw_rh_emprestimos?select=chave,valor_total,descontado&chave=in.(${ch.map((c) => `"${c}"`).join(',')})`) : [];
    const itens = ch.map((c) => {
      const pp = P.filter((x) => x.chave === c), e = E.find((x) => x.chave === c) || {};
      const parcelas = pp.reduce((s, x) => s + cgN(x.valor), 0), conta = e.valor_total == null ? null : Math.max(cgN(e.valor_total) - cgN(e.descontado), 0);
      return { descricao: pp[0].descricao, credor: pp[0].credor, valor_total: e.valor_total, descontado: e.descontado, parcelas,
        falta: Math.round((conta == null ? parcelas : Math.min(parcelas, conta)) * 100) / 100 };
    });
    RESCD[pid] = { itens, saldo: itens.reduce((s, x) => s + x.falta, 0) };
  } catch (e) { RESCD[pid] = { erro: (e && e.message) || String(e) }; }
  const a = document.getElementById('rescResultado');
  if (a && String(RESC.pessoa) === String(pid) && RESC.res) a.innerHTML = cgRescResultadoHtml();
  cgRescConfPintar();
}
function cgRescDescontosHtml(pid, liquido, estado) {   // estado: 'falta' (contabilidade não descontou) | 'ok' | nada (simulação)
  if (!pid) return '';
  const D = RESCD[pid];
  if (!D) { cgRescDescontosCarregar(pid); return ''; }
  const tit = '<h4 style="margin:12px 0 6px;font-size:13.5px;text-align:left;">Descontos por fora desta pessoa <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">vale, empréstimo ou compra em aberto · não entram na rescisão, saem depois do líquido</span></h4>';
  if (D.carregando) return tit + '<div class="caption-label" style="text-align:left;">Conferindo a base de descontos…</div>';
  if (D.erro) return tit + `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler os descontos em folha: ${cgEsc(D.erro)}. Confira na tela Descontos em folha antes de pagar.</div>`;
  if (!D.itens.length || D.saldo < 0.01) return tit + '<div style="text-align:left;"><b style="color:var(--farol-ok);">✓</b> Nenhum desconto em folha em aberto.</div>';
  // 09/12/2026 (dono: "o desconto por fora não entra no calculo de rescisão, ele deve ser conferido, avisado a Hellen e entrar após o
  // líquido, nesses casos pagamos em dinheiro a rescisão"): não é erro da contabilidade; sai depois do líquido, rescisão em DINHEIRO.
  const cor = estado === 'ok' ? 'var(--farol-ok)' : 'var(--farol-perto)';
  const pagar = liquido == null ? null : Math.round((cgN(liquido) - D.saldo) * 100) / 100;
  const msg = estado === 'ok' ? `✓ A contabilidade já descontou ${cgR(D.saldo)} na rescisão.`
    : `! Desconto por fora: ${cgR(D.saldo)} não entra na rescisão; sai depois do líquido.` + (pagar == null ? '' : ` Pagar a rescisão em DINHEIRO: ${cgR(liquido)} − ${cgR(D.saldo)} = <span id="rescPagarDinheiro">${cgR(pagar)}</span>.`) + ' Avisar a Hellen.';
  return tit + `<div id="tabelaRescDescontos" style="overflow-x:auto;"><table><thead><tr><th>O quê</th><th>De quem é o dinheiro</th><th>Valor</th><th>Já descontado</th><th>Falta descontar</th></tr></thead><tbody>
    ${D.itens.map((x) => `<tr><td>${cgEsc(x.descricao || '')}</td><td>${x.credor === 'EMPRESA' ? 'empresa' : cgEsc(cgNome(x.credor || ''))}</td><td>${x.valor_total == null ? '–' : cgR(x.valor_total)}</td><td>${x.descontado == null ? '–' : cgR(x.descontado)}</td>
      <td><b>${cgR(x.falta)}</b>${x.parcelas - x.falta > 0.009 ? `<div style="font-size:11px;color:var(--tx-4);white-space:normal;">as parcelas abertas somam ${cgR(x.parcelas)}, mais do que falta do vale: confira a planilha</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <div class="contexto" style="text-align:left;border-color:${cor};margin-top:6px;"><b style="color:${cor};">${msg}</b></div>`;
}
function cgRescPedidoCopiar() {
  const el = document.getElementById('rescPedidoTxt');
  navigator.clipboard.writeText(el ? el.textContent : '').then(() => avisoAcao('ok', `✓ Texto copiado às ${avisoHora()}: cole no WhatsApp ou no e-mail da contabilidade.`),
    () => avisoAcao('erro', '✗ Não copiou: selecione o texto e copie à mão.'));
}
// 09/12/2026 (dono 10:15 "gera um arquivo impresso ou em PDF com um resumo?"): resumo de 1 página numa janela própria; o PDF
// sai do "Salvar como PDF" da impressão. Mesmos números da tela (RESC.res), sem dado pessoal além do nome.
function cgRescImprimir(sim) {
  const S = sim || { nome: cgNome((cgRescPessoas().find((p) => String(p.id) === String(RESC.pessoa)) || {}).rot || ''), tipo: RESC.tipo, aviso: RESC.aviso,
    saida: RESC.saida, res: RESC.res || [], quando: new Date().toISOString() };
  if (!S.res || !S.res.length) return avisoAcao('atencao', '! Espere o cálculo terminar para imprimir.');
  const L = S.res, soma = (f) => L.filter(f).reduce((t, x) => t + cgN(x.valor), 0);
  const liq = soma((x) => Number(x.ordem) === 90), guia = soma((x) => x.tipo === 'guia');
  const rot = (lista, k) => (lista.find((x) => x[0] === k) || [k, k])[1];
  const e = (t) => cgEsc(t);
  const linhas = L.filter((x) => Number(x.ordem) !== 90 && Number(x.ordem) !== 99 && x.tipo !== 'informativo')
    .map((x) => `<tr><td>${e(x.verba)}</td><td>${e(x.referencia || '')}</td><td class="v">${x.tipo === 'desconto' ? '− ' : ''}${cgR(x.valor)}</td></tr>`).join('');
  const notas = L.filter((x) => x.tipo === 'informativo' && Number(x.ordem) !== 90).map((x) => `<li>${e(x.verba)}${x.referencia ? ' · ' + e(x.referencia) : ''}</li>`).join('');
  const w = window.open('', '_blank');
  if (!w) return avisoAcao('atencao', '! O navegador bloqueou a janela de impressão: libere as janelas deste site e tente de novo.');
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Simulação de rescisão · ${e(S.nome)}</title>
    <style>body{font:13px/1.4 system-ui,sans-serif;color:#111;margin:24px;}h1{font-size:18px;margin:0 0 4px;}.s{color:#555;margin:0 0 14px;}
    table{border-collapse:collapse;width:100%;margin:10px 0;}td,th{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left;}.v{text-align:right;white-space:nowrap;}
    .t{display:flex;gap:24px;margin:8px 0 4px;}.t div{border:1px solid #ccc;border-radius:6px;padding:6px 10px;}.t b{display:block;font-size:16px;}
    ul{color:#555;font-size:12px;padding-left:18px;}.n{font-size:12px;color:#555;border-top:1px solid #ccc;padding-top:8px;margin-top:14px;}</style></head><body>
    <h1>Simulação de rescisão · ${e(S.nome)}</h1>
    <p class="s">${e(rot(RESC_TIPOS, S.tipo))}${RESC_EXP(S.tipo) ? '' : ' · aviso: ' + e(rot(RESC_AVISOS, S.aviso))} · saída ${cgData(S.saida)} · simulada em ${new Date(S.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>
    <div class="t"><div>Líquido<b>${cgR(liq)}</b></div><div>Guia do FGTS<b>${cgR(guia)}</b></div><div>Custo total<b>${cgR(liq + guia)}</b></div></div>
    <table><thead><tr><th>Verba</th><th>Referência</th><th class="v">Valor</th></tr></thead><tbody>${linhas}</tbody>
    <tfoot><tr><th colspan="2">Líquido</th><th class="v">${cgR(liq)}</th></tr></tfoot></table>
    ${!sim && RESCD[RESC.pessoa] && RESCD[RESC.pessoa].saldo > 0.009 ? `<p><b>Desconto em folha em aberto: ${cgR(RESCD[RESC.pessoa].saldo)} — descontar na rescisão.</b> Líquido depois do desconto: ${cgR(liq - RESCD[RESC.pessoa].saldo)}.</p>` : ''}
    ${notas ? `<ul>${notas}</ul>` : ''}
    <p class="n">Estimativa do painel Cidadão do Mundo. O valor oficial é o do termo de rescisão (TRCT) da contabilidade.</p>
    <script>window.onload=function(){window.print();};<\/script></body></html>`);
  w.document.close();
}
// 09/12/2026 (dono 10:15 "Ela fica salva pra consulta?"): a simulação salva fica no banco (rh_rescisao_simulacao_salvar recalcula
// no servidor) e aparece em "Simulações salvas" — todas sem pessoa escolhida, só as da pessoa com ela escolhida.
const RESCS = { L: null, erro: null, lendo: false };
async function cgRescSalvasCarregar() {
  if (RESCS.lendo) return;
  RESCS.lendo = true;
  try { RESCS.L = await consultarTudo('vw_rh_rescisao_simulacao?select=id,pessoa_id,nome,unidade,tipo,aviso,saida,resultado,liquido,guia_fgts,custo_total,criado_em,criado_por,ja_saiu&order=criado_em.desc&limit=200'); RESCS.erro = null; }
  catch (e) { RESCS.erro = e.message; }
  RESCS.lendo = false;
  const el = document.getElementById('rescSalvas'); if (el) el.innerHTML = cgRescSalvasHtml();
  if (document.getElementById('rescConf')) cgRescConfPintar();
}
// 09/12/2026 (dono 14:32): no Simular só quem ainda não saiu; a simulação de quem já tem a rescisão da contabilidade fica
// arquivada junto da conferência (pidConf).
function cgRescSalvasHtml(pidConf) {
  if (RESCS.L === null && !RESCS.erro) { cgRescSalvasCarregar(); return ''; }
  if (RESCS.erro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler as simulações salvas: ${cgEsc(RESCS.erro)} <button type="button" class="preset-btn" onclick="RESCS.erro=null;cgRescSalvasCarregar()">Tentar de novo</button></div>`;
  const L = (RESCS.L || []).filter((r) => pidConf ? String(r.pessoa_id) === String(pidConf)
    : (!CARGOS_F.unidade || r.unidade === CARGOS_F.unidade) && !r.ja_saiu && (!RESC.pessoa || String(r.pessoa_id) === String(RESC.pessoa)));
  if (!L.length) return '';
  const rot = (lista, k) => (lista.find((x) => x[0] === k) || [k, k])[1];
  return `<h4 style="margin:14px 0 6px;font-size:13.5px;text-align:left;">${pidConf ? 'Simulação salva antes da rescisão' : 'Simulações salvas'} <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">${L.length} · ${pidConf ? 'arquivada aqui, só para consulta' : 'imprimir ou apagar'}</span></h4>
    <div id="tabelaRescSalvas" style="overflow-x:auto;margin-bottom:12px;"><table><thead><tr><th>Salva em</th><th>Pessoa</th><th>Tipo</th><th>Saída</th><th>Líquido</th><th>Guia FGTS</th><th>Custo total</th><th></th></tr></thead><tbody>
    ${L.map((r) => `<tr><td>${new Date(r.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}<div style="font-size:11px;color:var(--tx-4);">${cgEsc(String(r.criado_por || '').split('@')[0])}</div></td>
      <td>${cgEsc(cgNome(r.nome || ''))}</td><td style="white-space:normal;">${cgEsc(rot(RESC_TIPOS, r.tipo))}${RESC_EXP(r.tipo) ? '' : `<div style="font-size:11px;color:var(--tx-4);">aviso ${cgEsc(rot(RESC_AVISOS, r.aviso).toLowerCase())}</div>`}</td>
      <td>${cgData(r.saida)}</td><td>${cgR(r.liquido)}</td><td>${cgR(r.guia_fgts)}</td><td><b>${cgR(r.custo_total)}</b></td>
      <td style="white-space:nowrap;"><button type="button" class="preset-btn" onclick="cgRescSalvaImprimir(${r.id})">Imprimir</button> <button type="button" class="preset-btn" onclick="cgRescSalvaApagar(${r.id})">Apagar</button></td></tr>`).join('')}
    </tbody></table></div>`;
}
async function cgRescSalvar() {
  if (!RESC.pessoa || !RESC.a || !RESC.res) return avisoAcao('atencao', '! Espere o cálculo terminar para salvar.');
  avisoAcao('enviando', 'Salvando a simulação…');
  const r = await trRpcSeguro('rh_rescisao_simulacao_salvar', { p_pessoa: Number(RESC.pessoa), p_parametros: RESC.a });
  if (!r.ok) return avisoAcao('erro', `✗ Não salvou: ${await trErroDe(r)}`, () => cgRescSalvar());
  avisoAcao('ok', `✓ Simulação salva às ${avisoHora()}. Ela fica em "Simulações salvas", aqui embaixo.`);
  RESCS.L = null; await cgRescSalvasCarregar();
}
function cgRescSalvaImprimir(id) {
  const r = (RESCS.L || []).find((x) => x.id === id); if (!r) return;
  cgRescImprimir({ nome: cgNome(r.nome || ''), tipo: r.tipo, aviso: r.aviso, saida: r.saida, res: r.resultado || [], quando: r.criado_em });
}
async function cgRescSalvaApagar(id) {
  if (!confirm('Apagar esta simulação salva?')) return;
  const r = await trRpcSeguro('rh_rescisao_simulacao_apagar', { p_id: id });
  if (!r.ok) return avisoAcao('erro', `✗ Não apagou: ${await trErroDe(r)}`, () => cgRescSalvaApagar(id));
  avisoAcao('ok', `✓ Apagada às ${avisoHora()}.`);
  RESCS.L = null; await cgRescSalvasCarregar();
}
// 08/12/2026 (dono 16:06: "ver valores de rescisões que estão por vir"): rescisões lançadas no fluxo e experiências que
// terminam nos próximos 30 dias, com o valor simulado (vw_rh_rescisao_por_vir). Clicar abre o simulador já com a pessoa.
const RESCV = { L: null, erro: null, lendo: false };
async function cgRescPorVirCarregar() {
  if (RESCV.lendo) return;
  RESCV.lendo = true;
  try { RESCV.L = await consultarTudo('vw_rh_rescisao_por_vir?select=*&order=data.asc'); RESCV.erro = null; }
  catch (e) { RESCV.erro = e.message; }
  RESCV.lendo = false;
  const el = document.getElementById('rescPorVir'); if (el) el.innerHTML = cgRescPorVirHtml();
}
function cgRescPorVirHtml() {
  if (RESCV.L === null && !RESCV.erro) { cgRescPorVirCarregar(); return '<div class="caption-label" style="text-align:left;">Lendo o que vem por aí…</div>'; }
  if (RESCV.erro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler o que vem por aí: ${cgEsc(RESCV.erro)} <button type="button" class="preset-btn" onclick="RESCV.erro=null;cgRescPorVirCarregar()">Tentar de novo</button></div>`;
  const L = (RESCV.L || []).filter((r) => !CARGOS_F.unidade || r.unidade === CARGOS_F.unidade);
  const tit = `<h4 style="margin:8px 0 6px;font-size:13.5px;">O que vem por aí <span style="font-weight:400;font-size:11.5px;color:var(--tx-4);">próximos 30 dias · clique para simular</span></h4>`;
  if (!L.length) return tit + '<div class="caption-label" style="text-align:left;margin-bottom:12px;">Nenhuma rescisão prevista nem experiência terminando nos próximos 30 dias.</div>';
  const tot = L.reduce((t, r) => t + cgN(r.custo_total), 0);
  return tit + `<div id="tabelaRescPorVir" style="overflow-x:auto;margin-bottom:12px;"><table><thead><tr><th>Data</th><th>Pessoa</th><th>O que é</th><th>Líquido</th><th>Guia FGTS</th><th>Custo total</th></tr></thead><tbody>
    ${L.map((r) => `<tr style="cursor:pointer;" onclick="cgRescPorVirEscolher('${r.pessoa_id}','${String(r.data).slice(0, 10)}','${r.tipo}')"><td>${cgRescDia(r.data)}</td><td>${cgEsc(cgNome(r.nome || ''))}</td>
      <td style="white-space:normal;">${cgEsc(r.o_que || '')}<div style="font-size:11px;color:var(--tx-4);">${cgEsc(r.origem || '')}</div></td>
      <td>${r.valor_liquido == null ? '–' : cgR(r.valor_liquido)}${cgN(r.desconto_por_fora) > 0 ? `<div style="font-size:11px;color:var(--tx-4);white-space:nowrap;">${cgR(r.liquido_contabilidade)} − por fora ${cgR(r.desconto_por_fora)}<br>em dinheiro</div>` : ''}</td><td>${r.guia_fgts == null ? '–' : cgR(r.guia_fgts)}</td><td><b>${cgR(r.custo_total)}</b></td></tr>`).join('')}
    <tr><td colspan="5"><b>Total</b></td><td><b>${cgR(tot)}</b></td></tr></tbody></table></div>`;
}
function cgRescPorVirEscolher(pessoa, data, tipo) {
  // 09/12/2026 (dono 14:32): quem já tem a rescisão da contabilidade abre a Conferência, não o simulador
  if (cgRescJaSaiu(pessoa)) { RESC.modo = 'conferir'; return cgRescEscolher('pessoa', pessoa); }
  if (String(tipo).startsWith('EXPERIENCIA')) RESC.tipo = 'fim_experiencia';
  RESC.saida = data;
  cgRescEscolher('pessoa', pessoa);
}
function cgRescEscolher(campo, valor) {
  RESC[campo] = valor;
  // 09/12/2026 (dono 08/12 23:54: "sempre que for nosso direito descontar o aviso, a regra é descontar, só temos que cuidar pra não
  // fazer descontos indevidos"; livro chat-frente-rh/respostas/aviso-previo-descontar-sempre-que-for-direito): pedido de demissão
  // abre com o aviso DESCONTADO; nos outros tipos o desconto não vale (volta a "trabalhado")
  if (campo === 'tipo') {
    if (valor === 'pedido' && !['trabalhado', 'parcial', 'descontado'].includes(RESC.aviso)) RESC.aviso = 'descontado';
    else if (valor === 'pedido' && RESC.aviso === 'trabalhado') RESC.aviso = 'descontado';
    else if (valor !== 'pedido' && ['descontado', 'dispensado'].includes(RESC.aviso)) RESC.aviso = 'trabalhado';
  }
  if (campo === 'pessoa') { RESC.a = null; RESC.res = null; RESC.erro = null; RESC.editados = new Set(); RESC.fontes = {}; RESC.daConf = null; RESC.avisoConf = null; cgRescDaConferencia(); }
  cgRescParametros();
}
// 09/11/2026 (RH, teste do Diego): com conferência da contabilidade, o simulador abre com o tipo, o aviso e as datas dela,
// para os dois números saírem iguais (antes abria em "Sem justa causa" e saída hoje). Uma vez por pessoa; depois vale o que mexerem.
function cgRescDaConferencia() {
  if (!RESC.pessoa || RESC.daConf === RESC.pessoa) return false;
  const at = (RESCC.L || []).find((r) => r.atual && String(r.pessoa_id) === String(RESC.pessoa));
  if (!at) return false;
  RESC.daConf = RESC.pessoa;
  if (at.simulado_tipo && RESC_TIPOS.some(([k]) => k === at.simulado_tipo)) RESC.tipo = at.simulado_tipo;
  if (at.simulado_aviso && RESC_AVISOS.some(([k]) => k === at.simulado_aviso)) RESC.aviso = at.simulado_aviso;
  if (at.data_demissao) RESC.saida = String(at.data_demissao).slice(0, 10);
  RESC.avisoConf = at.data_aviso ? String(at.data_aviso).slice(0, 10) : null;
  return true;
}
async function cgRescParametros() {
  const seq = ++RESC.seq;
  if (!RESC.pessoa || !RESC.saida) { renderModuloCargos(); return; }
  if (!RESC.a) renderModuloCargos();
  const r = await trRpcSeguro('rh_rescisao_parametros', { p_pessoa: Number(RESC.pessoa), p_saida: RESC.saida, p_tipo: RESC.tipo, p_aviso: RESC.aviso });
  if (seq !== RESC.seq) return;
  if (!r.ok) { avisoAcao('erro', `✗ Não consegui ler os dados da pessoa: ${await trErroDe(r)}.`, cgRescParametros); return; }
  const p = await r.json();
  const a = RESC.a || {};
  Object.keys(p).forEach((k) => { if (k !== 'fontes' && !RESC.editados.has(k)) a[k] = p[k]; });
  if (RESC.avisoConf && !RESC.editados.has('data_aviso')) a.data_aviso = RESC.avisoConf;   // a data do aviso da conferência
  RESC.a = a; RESC.fontes = p.fontes || {};
  avisoAcao(null);
  renderModuloCargos();
  cgRescCalcular();
}
function cgRescCampo(k, tipo, el) {
  const v = el.value;
  RESC.a[k] = tipo === 'sim' ? v === '1' : v === '' ? null : tipo === 'num' ? Number(v) : v;
  RESC.editados.add(k);
  el.style.borderColor = '';
  const f = el.parentElement.querySelector('div');
  if (f) { f.textContent = 'editado aqui'; f.style.color = 'var(--tx-4)'; }
  if (k === 'data_aviso' || k === 'ultimo_dia') renderModuloCargos();   // os dias cumpridos do aviso parcial mudam
  cgRescCalcular();
}
async function cgRescCalcular() {
  const seq = ++RESC.seq;
  const r = await trRpcSeguro('rh_rescisao_calcular', { p_pessoa: Number(RESC.pessoa), a: RESC.a });
  if (seq !== RESC.seq) return;
  if (r.ok) { RESC.res = await r.json(); RESC.erro = null; }
  else { RESC.res = null; RESC.erro = await trErroDe(r); }
  const c = document.getElementById('rescResultado');
  if (c) c.innerHTML = cgRescResultadoHtml();
}
async function cgRescFluxo() {
  const T = cgRescTotais(), data = cgRescDataFluxo();
  if (T.total <= 0) return avisoAcao('atencao', '! Sem valor para levar ao fluxo.');
  const pes = cgRescPessoas().find((p) => String(p.id) === String(RESC.pessoa)) || {};
  avisoAcao('enviando', 'Levando ao fluxo…');
  const r = await trRpcSeguro('rh_previsao_gravar', { p_tipo: 'RESCISAO', p_pessoa: Number(RESC.pessoa), p_data: data, p_valor: T.total,
    p_obs: `VALOR SIMULADO: líquido ${cgR(T.liquido)} + guia ${cgR(T.guia)}; rescisão em ${cgData(RESC.saida)}` });
  if (!r.ok) return avisoAcao('erro', `✗ NÃO foi ao fluxo: ${await trErroDe(r)}.`, cgRescFluxo);
  avisoAcao('ok', `✓ ${pes.rot || 'Rescisão'}: ${cgR(T.total)} no fluxo em ${cgData(data)} — às ${avisoHora()}.`);
}

// 09/12/2026 (dono, passagem 09i): "Digitar os valores" só quando a leitura do arquivo da contabilidade falhou
function cgRescLeituraFalhou(at) { return !!at && at.situacao === 'ERRO'; }
function cgRescDataFluxoConf(at) {
  if (at && at.data_pagamento) return String(at.data_pagamento).slice(0, 10);
  if (RESC.saida) return cgRescDataFluxo();
  return new Date().toISOString().slice(0, 10);
}
// 09/12/2026 (dono, passagem 09i): Levar ao fluxo pela Conferência — líquido da contabilidade + guia do FGTS, no dia do pagamento
async function cgRescFluxoConf() {
  const at = RESCC.atual;
  if (!at || at.liquido_contabilidade == null) return avisoAcao('atencao', '! A conferência ainda não tem o líquido da contabilidade.');
  // 09/12/2026 (dono): desconto por fora sai depois do líquido e a rescisão é paga em dinheiro → o fluxo leva o que sai do caixa
  const fora = cgN(at.desconto_por_fora), pagar = Math.round((cgN(at.liquido_contabilidade) - fora) * 100) / 100;
  const total = Math.round((pagar + cgN(at.guia_fgts)) * 100) / 100, data = cgRescDataFluxoConf(at);
  if (total <= 0) return avisoAcao('atencao', '! Sem valor para levar ao fluxo.');
  avisoAcao('enviando', 'Levando ao fluxo…');
  const r = await trRpcSeguro('rh_previsao_gravar', { p_tipo: 'RESCISAO', p_pessoa: Number(at.pessoa_id), p_data: data, p_valor: total,
    p_obs: `CONTABILIDADE: líquido ${cgR(at.liquido_contabilidade)}${fora > 0 ? ` − desconto por fora ${cgR(fora)} = ${cgR(pagar)} em DINHEIRO` : ''} + guia ${cgR(at.guia_fgts)}` });
  if (!r.ok) return avisoAcao('erro', `✗ NÃO foi ao fluxo: ${await trErroDe(r)}.`, cgRescFluxoConf);
  avisoAcao('ok', `✓ ${cgNome(at.nome || '') || 'Rescisão'}: ${cgR(total)} no fluxo em ${cgData(data)} — às ${avisoHora()}.`);
}

// ---------- ADIANTAMENTO DO DIA 20 ----------
// IMPRIMIR A LISTA DO PAGAMENTO (06/11/2026, dono 14:53: "imprimir PDF ... pra Hellen imprimir a lista pra usar no lançamento no banco").
// Só o que ela precisa para lançar: empresa (uma página cada), nome completo e valor, subtotal e total. grupos = [{nome, linhas: [{nome, valor, obs}]}]
function cgImprimirPagamento(titulo, grupos) {
  try {
    const G = grupos.map((g) => ({ ...g, linhas: g.linhas.filter((l) => cgN(l.valor) > 0.004).sort((a, b) => String(a.nome).localeCompare(String(b.nome))) })).filter((g) => g.linhas.length);
    if (!G.length) return avisoAcao('atencao', '! Nada a pagar nesta lista.');
    const R = (v) => 'R$ ' + cgN(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const tot = G.reduce((a, g) => a + g.linhas.reduce((b, l) => b + cgN(l.valor), 0), 0), nTot = G.reduce((a, g) => a + g.linhas.length, 0);
    const w = window.open('', '_blank');
    if (!w) throw new Error('o navegador bloqueou a janela de impressão — libere pop-ups para o painel');
    const e = cgEsc;
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(titulo)}</title><style>
      body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:24px;} h1{font-size:18px;margin:0 0 2px;} .sub{font-size:12px;color:#000;margin:0 0 14px;}
      h2{font-size:15px;margin:0 0 8px;} table{border-collapse:collapse;width:100%;font-size:13px;} th,td{border:1px solid #ccc;padding:5px 8px;text-align:left;}
      th{background:#ccc;} td.v{white-space:nowrap;} tr.t td{font-weight:bold;background:#ccc;} .grupo{page-break-after:always;margin-bottom:18px;} .grupo:last-child{page-break-after:auto;}
      .obs{font-size:11px;color:#000;} @media print{body{margin:10mm;} .noprint{display:none;}}</style></head><body>
      <div class="noprint" style="margin-bottom:12px;"><button onclick="window.print()" style="font-size:14px;padding:8px 14px;">Imprimir / salvar em PDF</button></div>
      ${G.map((g) => { const st = g.linhas.reduce((a, l) => a + cgN(l.valor), 0);
        return `<div class="grupo"><h1>${e(titulo)}</h1><p class="sub">${nTot} pessoas · total ${R(tot)} · impresso em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>
        <h2>${e(g.nome)}</h2><table><thead><tr><th style="width:36px;">#</th><th>Nome completo</th><th style="width:130px;">Valor</th><th style="width:70px;">Pago</th></tr></thead><tbody>
        ${g.linhas.map((l, i) => `<tr><td>${i + 1}</td><td>${e(cgNome(l.nome))}${l.obs ? ` <span class="obs">${e(l.obs)}</span>` : ''}</td><td class="v">${R(l.valor)}</td><td></td></tr>`).join('')}
        <tr class="t"><td></td><td>Subtotal · ${g.linhas.length} ${g.linhas.length === 1 ? 'pessoa' : 'pessoas'}</td><td class="v">${R(st)}</td><td></td></tr></tbody></table></div>`; }).join('')}
      <script>setTimeout(function(){window.print();},300);<\/script></body></html>`);
    w.document.close();
    avisoAcao('ok', `✓ Lista aberta às ${avisoHora()} (${nTot} pessoas, ${R(tot)}) — na janela de impressão, escolha a impressora ou "Salvar como PDF".`);
  } catch (err) { avisoAcao('erro', '✗ Não abriu a lista: ' + err.message, () => cgImprimirPagamento(titulo, grupos)); }
}
// IMPRIMIR OS CÁLCULOS DA FOLHA (18/11/2026, dono 18:33 pelo Organizador): a mesma folha limpa da Conferência
// (cgImprimirPagamento), com a grade que a aba mostra agora — uma linha por pessoa, as mesmas colunas, os totais da tela —
// e no cabeçalho a tela, a aba, a loja, o mês e a hora. Imprime o que a tela mostra: quem não vê um valor na tela não o vê no papel.
function cgImprimirTela() {
  try {
    const alvo = cgAlvo(), F = CARGOS_F, T = CG_TELAS[F.tela || 'cargos'] || {};
    const aba = ((T.abas || []).find(([k]) => k === F.aba) || [null, ''])[1];
    const tabs = [...alvo.querySelectorAll('table')].filter((t) => t.offsetParent !== null && !t.closest('details:not([open])'));
    if (!tabs.length) return avisoAcao('atencao', '! Nada para imprimir nesta aba.');
    const limpa = (t) => { const c = t.cloneNode(true);
      c.querySelectorAll('input, select, textarea').forEach((i) => { const sp = document.createElement('span'); sp.textContent = i.tagName === 'SELECT' ? (i.selectedOptions[0] || {}).text || '' : i.type === 'checkbox' ? (i.checked ? '✓' : '') : i.value; i.replaceWith(sp); });
      c.querySelectorAll('button, .noprint, script').forEach((b) => b.remove());
      c.querySelectorAll('[style]').forEach((x) => x.removeAttribute('style'));
      c.querySelectorAll('[onclick]').forEach((x) => x.removeAttribute('onclick'));
      return c.outerHTML; };
    const sel = [...alvo.querySelectorAll('select')].find((x) => x.offsetParent !== null && /\b(20\d\d|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i.test((x.selectedOptions[0] || {}).text || ''));
    const mes = sel ? (sel.selectedOptions[0] || {}).text : '';
    const loja = F.unidade ? cgEmpresaCurta(F.unidade) : 'Todas as lojas';
    const titulo = `${T.titulo || 'Cálculos da folha'}${aba ? ' — ' + aba : ''}`;
    const w = window.open('', '_blank');
    if (!w) throw new Error('o navegador bloqueou a janela de impressão — libere pop-ups para o painel');
    const e = cgEsc;
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(titulo)}</title><style>
      body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:24px;} h1{font-size:18px;margin:0 0 2px;} .sub{font-size:12px;color:#000;margin:0 0 14px;}
      table{border-collapse:collapse;width:100%;font-size:12px;margin-bottom:16px;} th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;color:#000;background:none;}
      th{background:#ccc;} tfoot td, tr.total td, tr.t td{font-weight:bold;background:#ccc;} a{color:#000;text-decoration:none;}
      @media print{body{margin:10mm;} .noprint{display:none;}}</style></head><body>
      <div class="noprint" style="margin-bottom:12px;"><button onclick="window.print()" style="font-size:14px;padding:8px 14px;">Imprimir / salvar em PDF</button></div>
      <h1>${e(titulo)}</h1><p class="sub">${e(loja)}${mes ? ' · ' + e(mes) : ''} · impresso em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>
      ${tabs.map(limpa).join('')}
      <script>setTimeout(function(){window.print();},300);<\/script></body></html>`);
    w.document.close();
    avisoAcao('ok', `✓ Lista aberta às ${avisoHora()} — na janela de impressão, escolha a impressora ou "Salvar como PDF".`);
  } catch (err) { avisoAcao('erro', '✗ Não abriu a lista: ' + err.message, () => cgImprimirTela()); }
}
function cgImprimirAdt(mes) {
  const F = CARGOS_F, emp = (x) => cgEmpresaCurta(x.empresa || x.unidade || '');
  const L = CARGOS.adt.filter((a) => String(a.mes).slice(0, 10) === mes && (!F.unidade || a.unidade === F.unidade));
  const fora = (CARGOS.adtFora || []).filter((x) => String(x.mes).slice(0, 10) === mes && cgN(x.adiantamento) > 0 && (!F.unidade || x.unidade === F.unidade));
  const dia = (L[0] && L[0].dia_pagamento) || (mes.slice(0, 8) + '20');
  const grupos = [...new Set(L.map(emp))].sort().map((g) => ({ nome: g, linhas: L.filter((a) => emp(a) === g).map((a) => ({ nome: a.nome, valor: a.valor })) }));
  if (fora.length) grupos.push({ nome: 'Sem registro (por fora)', linhas: fora.map((x) => ({ nome: x.nome, valor: x.adiantamento, obs: x.conta ? 'sai da conta ' + x.conta : '' })) });
  cgImprimirPagamento(`Adiantamento de ${cgMesRot(mes)} — pagamento ${cgData(dia)}`, grupos);
}
function cgImprimirFolha(comp) {
  const F = CARGOS_F;
  const Q = (CARGOS.folha.quadro || []).filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade) && !(x.vinculo && /diretor/i.test(x.vinculo)));
  const R = (CARGOS.folha.pag || []).filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || x.unidade === F.unidade) && x.liquido_folha == null);
  const ff = (CARGOS.adtFora || []).find((y) => String(y.mes).slice(0, 10) === comp && y.vence_saldo);
  const mp = (R.find((x) => x.mes_pagamento) || (CARGOS.folha.pag || []).find((x) => String(x.competencia).slice(0, 10) === comp && x.mes_pagamento) || {}).mes_pagamento;
  const quando = ff ? 'pagamento ' + cgData(ff.vence_saldo) : mp ? 'paga em ' + cgMesRot(mp) : '';
  const grupos = [...new Set(Q.map((x) => cgEmpresaCurta(x.empresa)))].map((g) => ({ nome: g, linhas: Q.filter((x) => cgEmpresaCurta(x.empresa) === g).map((x) => ({ nome: x.nome, valor: x.valor_a_pagar })) }));
  if (R.length) grupos.push({ nome: 'Sem registro (por fora)', linhas: R.map((x) => ({ nome: x.nome, valor: x.valor_a_pagar })) });
  // 04/12/2026 [dono]: desde novembro/2026, o grupo "Sócios — pró-labore" (Jane e Fabio): AV = PL; SB = PL + o 10% do garçom (não é 10% do PL)
  // — valores do Saipos (vw_rh_pl_socios_impressao); os diretores seguem fora das linhas de cada empresa (o filtro /diretor/ acima)
  if (comp >= '2026-11-01') {
    const uniDe = (emp) => /S.O BRAZ/i.test(emp) ? 'SÃO BRAZ' : /AHU/i.test(emp) ? 'AHU' : 'AGUA VERDE';
    const S = (CARGOS.folha.plSocios || []).filter((x) => String(x.competencia).slice(0, 10) === comp && (!F.unidade || uniDe(x.empresa) === F.unidade));
    if (S.length) grupos.push({ nome: 'Sócios — pró-labore', linhas: S.map((x) => ({ nome: x.nome, valor: x.valor,
      obs: (uniDe(x.empresa) === 'SÃO BRAZ' ? 'SB' : 'AV') + ' · PL ' + cgN(x.pro_labore).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
        + (cgN(x.dez_por_cento) > 0 ? ' + 10% ' + cgN(x.dez_por_cento).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '') })) });
  }
  cgImprimirPagamento(`Folha de ${cgMesRot(comp)}${quando ? ' — ' + quando : ''}`, grupos);
}
function cgAbaAdt() {
  const F = CARGOS_F;
  const meses = [...new Set(CARGOS.adt.map((a) => String(a.mes).slice(0, 10)))];
  const atual = cgMesIso(0), prox = cgMesIso(1);
  for (const m of [prox, atual]) if (!meses.includes(m)) meses.push(m);
  meses.sort().reverse();
  // abre no próximo vencimento: o do mês, até o dia 20; depois, o do mês que vem
  const proxVenc = new Date().getDate() <= 20 ? atual : prox;
  const mes = meses.includes(F.mesAdt) ? F.mesAdt : proxVenc;
  const linhas = CARGOS.adt.filter((a) => String(a.mes).slice(0, 10) === mes && (!F.unidade || a.unidade === F.unidade));
  // 05/11/2026 (dono): quem é por fora entra NA MESMA lista, marcado "por fora", e soma no total que a Hellen paga
  if (CARGOS.adtFora === undefined) cgAdtForaCarregar();
  const fora = (CARGOS.adtFora || []).filter((x) => String(x.mes).slice(0, 10) === mes && cgN(x.adiantamento) > 0 && (!F.unidade || x.unidade === F.unidade));
  const tot = linhas.reduce((s, a) => s + cgN(a.valor), 0) + fora.reduce((s, x) => s + cgN(x.adiantamento), 0);
  const enviado = linhas.find((a) => a.enviado_em);
  const dia = (linhas[0] && linhas[0].dia_pagamento) || (mes.slice(0, 8) + '20');
  const pago = cgHojeIso() > String(dia).slice(0, 10);
  const travado = !!enviado || pago;
  let h = `${cgSelPeriodo('Mês', [...meses].sort().map((m) => [m, cgMesRot(m)]), mes, "(v) => { CARGOS_F.mesAdt = v; renderModuloCargos(); }")}
    <h3 style="margin:8px 0 0;">Adiantamento de ${cgMesRot(mes)} · paga ${cgData(dia)}</h3>
    ${cgPassos([['calculado', linhas.length > 0], cgCalcValidado('ADIANTAMENTO', mes), ['enviado ao RH', !!enviado, enviado ? cgDiaMes(enviado.enviado_em) : ''], ['pago', pago, cgDiaMes(dia)]])}
    ${linhas.length ? cgCalcHtml('ADIANTAMENTO', mes) : ''}
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">
      ${travado ? '' : cgBotaoPasso(linhas.length ? 'Recalcular' : 'Calcular', `cgAdtGerar('${mes}')`, linhas.length > 0)}
      ${linhas.length || fora.length ? cgBotaoPasso('🖨 Imprimir / PDF da lista', `cgImprimirAdt('${mes}')`, true) : ''}
    </div>
    <div class="cards" style="max-width:520px;">
      <div class="card neutral"><div class="card-lbl">Total</div><div class="card-val">${cgR0(tot)}</div></div>
      <div class="card neutral"><div class="card-lbl">Pessoas</div><div class="card-val">${linhas.length + fora.length}</div>${fora.length ? `<div class="card-pct">${fora.length} por fora</div>` : ''}</div>
    </div>`;
  if (!linhas.length && !fora.length) return h;
  h += `<div id="tabelaCgAdt"><table>
    <thead><tr><th>Loja</th><th>Nome</th><th>Cargo</th><th>Salário</th><th>Dias</th><th>Adiantamento</th></tr></thead>
    <tbody>${linhas.map((a) => `<tr>
      <td>${cgEsc(a.unidade)}</td><td>${cgEsc(cgNome(a.nome))}${a.editado ? ` <div style="font-size:11px;color:var(--farol-perto);white-space:normal;">ajustado${a.motivo ? ': ' + cgEsc(a.motivo) : ''}</div>` : ''}</td>
      <td>${cgEsc(cgNome(a.cargo))}</td><td>${cgR(a.salario)}</td><td>${a.dias}/30</td>
      <td style="font-weight:600;">${cgR(a.valor)}</td></tr>`).join('')}
    ${fora.map((x) => `<tr><td>${cgEsc(x.unidade || '')}</td><td>${cgEsc(cgNome(x.nome))} <span title="sem registro: sai da conta ${cgEsc(x.conta || '')}, não pela folha" style="font-size:11px;font-weight:700;border:1px solid var(--line-2);border-radius:999px;padding:1px 7px;color:var(--tx-2);">por fora</span>
        <div style="font-size:11px;color:var(--tx-4);">${ffSituacaoTxt(x, 'ADIANTAMENTO')}</div></td>
      <td>–</td><td>${cgR(x.salario)}</td><td>${x.dias != null ? x.dias + '/30' : ''}</td>
      <td style="font-weight:600;">${cgR(x.adiantamento)}${x.adiantamento_pago_em ? ` <button type="button" class="preset-btn" style="margin-left:6px;" onclick="ffReciboAbrir(${x.pessoa_id},'${String(x.mes).slice(0, 10)}','ADIANTAMENTO')">🧾 Recibo</button>` : ''}</td></tr>`).join('')}</tbody>
    <tfoot><tr class="sub"><td colspan="5">Total${fora.length ? ' (com quem é por fora)' : ''}</td><td>${cgR(tot)}</td></tr></tfoot>
  </table></div>`;
  return h;
}
async function cgAdtForaCarregar() {
  CARGOS.adtFora = null;
  try {
    const [m, p, d, b] = await Promise.all([consultarTudo('vw_rh_ff_meses?select=pessoa_id,mes,salario,dias,gratificacao_fixa,gratificacao_salao,ajuste,ajuste_motivo,desconto_consumo,vale_transporte,desconto_divida,desconto_divida_motivo,adiantamento,vence_adiantamento,adiantamento_pago_em,adiantamento_pago,saldo,vence_saldo,saldo_pago_em,saldo_pago,futuro&order=pessoa_id,mes'),
      consultarTudo('rh_ff_pessoas?select=id,nome,unidade,conta&order=id'),
      consultarTudo('vw_rh_a_descontar?select=mes,data_desconto,colaborador,descricao,credor,parcela,parcelas_no_plano,valor,chave&order=data_desconto.asc,chave').catch(() => []),
      consultarTudo('vw_rh_pagamento_mes?select=competencia,nome,pessoa_id,bonificacao,valor_a_pagar&liquido_folha=is.null&order=competencia,nome,pessoa_id').catch(() => [])]);
    CARGOS.ffPag = b || [];
    CARGOS.adtFora = m.map((x) => { const q = p.find((y) => y.id === x.pessoa_id) || {}; return { ...x, nome: q.nome, unidade: q.unidade, conta: q.conta }; });
    CARGOS.ffDescontar = d || [];
  } catch (e) { CARGOS.adtFora = []; }
  if (['adt', 'folha', 'ffcalc'].includes(CARGOS_F.aba)) renderModuloCargos();
}
// situação da parcela por fora: a baixa é do robô (rh_ff_baixa_automatica, mesmo com diferença — dono 05/11)
function ffSituacaoTxt(x, parcela) {
  const ad = parcela === 'ADIANTAMENTO', em = ad ? x.adiantamento_pago_em : x.saldo_pago_em;
  const valor = cgN(ad ? x.adiantamento : x.saldo), pago = ad ? x.adiantamento_pago : x.saldo_pago;
  if (!em) return 'vence ' + cgData(ad ? x.vence_adiantamento : x.vence_saldo);
  const dif = pago != null ? Math.round((cgN(pago) - valor) * 100) / 100 : 0;
  return `<span style="color:var(--farol-ok);">✓ pago em ${cgData(em)} (Saipos)</span>${Math.abs(dif) >= 0.01 ? ` <span style="color:var(--farol-perto);">pago ${cgR(pago)}, diferença ${cgR(dif)}</span>` : ''}`;
}
// o Recibo abre das linhas onde a Hellen paga (Adiantamento e Conferência); usa o mesmo gerador (ffRecibo)
async function ffReciboAbrir(pessoaId, mes, parcela) {
  try {
    if (!FF || !FF.meses.some((m) => m.pessoa_id === pessoaId && m.mes === mes)) {
      avisoAcao('enviando', 'Montando o recibo…');
      const [pp, mm] = await Promise.all([consultarTudo('rh_ff_pessoas?select=*&order=id'), consultarTudo('vw_rh_ff_meses?select=*&order=pessoa_id,mes')]);
      FF = { pessoas: pp, meses: mm, saipos: [], lancado: null, editando: null };
    }
    if (!FF.meses.some((m) => m.pessoa_id === pessoaId && m.mes === mes)) throw new Error('não achei a parcela de ' + cgMesRot(mes));
    ffRecibo(pessoaId, mes, parcela);
    avisoAcao('ok', `✓ Recibo aberto às ${avisoHora()} — imprima ou salve em PDF.`);
  } catch (e) { avisoAcao('erro', '✗ Não consegui abrir o recibo: ' + e.message, () => ffReciboAbrir(pessoaId, mes, parcela)); }
}
async function cgAdtGerar(mes) {
  avisoAcao('enviando', 'Gravando…');
  const r = await trRpcSeguro('rh_adiantamento_gerar', { p_mes: mes });
  if (!r.ok) { cgAviso('Não deu: ' + await trErroDe(r), false); return; }
  CARGOS_F.mes = mes; await cgRecarregar('Lista montada pelo cadastro.');
}

// ---------- BONIFICAÇÃO TRIMESTRAL (vw_rh_bonificacao_ciclo; proposta da frente RH, 19/10/2026) ----------
// Dono, 19/10: "sempre atualizadas com a lista da última folha ... 600 (200 de cada mês) ... lançar pelo valor cheio
// de cada mês trabalhado"; 22/08: proporcional no mês em que a pessoa entra. A conta é toda do banco
// (script/sql/rh_bonificacao.sql); a tela só soma. As horas de falta da Flash aparecem para conferir — ainda não descontam.
function cargosCiclo(c) { CARGOS_F.ciclo = c; CARGOS_F.bonifCel = null; renderModuloCargos(); }

// ---------- BONIFICAÇÃO MÊS A MÊS (05/11/2026, proposta do RH 2026-11-05-rh-bonificacao-mes-a-mes.md) ----------
// O modelo é a aba "Bonificacoes" da planilha de pagamento do dono: por empresa, uma linha por pessoa, os 3 meses (26 a 25)
// e o total; cada célula pintada pelo motivo. Desde 05/11 (dono) conta por MÊS FECHADO (1º ao último dia). Fonte vw_rh_bonificacao_mes; ajuste por rh_bonificacao_ajustar.
// Enquanto a view não existir no banco, a aba segue com a tela do ciclo (cgAbaBonifCiclo).
const CG_BON_COR = {
  FORA_REGISTRO: ['var(--bonif-fora)', 'Fora do período de registro (admitido no mês: proporcional)'],
  FALTA_ATESTADO: ['var(--bonif-falta)', 'Perda por falta ou atestado'],
  FERIAS: ['var(--bonif-ferias)', 'Férias'],
  ADVERTENCIA: ['var(--bonif-adv)', 'Advertência ou suspensão'],
  AJUSTE: ['var(--bonif-ajuste)', 'Zerado pelo gestor (azul claro)'],
};
async function cgBonifMesCarregar() {
  CARGOS.bonifMes = null;
  try { CARGOS.bonifMes = { lin: await consultarTudo('vw_rh_bonificacao_mes?select=*&order=pagamento,empresa,nome,n') }; }
  catch (e) { CARGOS.bonifMes = { erro: e.message }; }
  if (CARGOS_F.aba === 'bonif') renderModuloCargos();
}
function cgAbaBonif() {
  if (CARGOS.bonifMes === undefined) { cgBonifMesCarregar(); return '<div class="contexto">Lendo a bonificação…</div>'; }
  if (CARGOS.bonifMes === null) return '<div class="contexto">Lendo a bonificação…</div>';
  if (CARGOS.bonifMes.erro || !CARGOS.bonifMes.lin.length) return cgAbaBonifCiclo();
  const F = CARGOS_F, L = CARGOS.bonifMes.lin, hoje = trHoje(), d10 = (v) => String(v || '').slice(0, 10);
  const pags = [...new Set(L.map((x) => d10(x.pagamento)))].sort();
  const pag = pags.includes(F.bonifPag) ? F.bonifPag : (pags.find((p) => p >= hoje) || pags[pags.length - 1]);
  const doPag = L.filter((x) => d10(x.pagamento) === pag && (!F.unidade || !x.unidade || x.unidade === F.unidade));
  const meses = [1, 2, 3].map((n) => doPag.find((x) => Number(x.n) === n)).filter(Boolean);
  const mesRot = (x) => new Date(d10(x.mes) + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase();
  const pk = (x) => String(x.pessoa_id != null ? x.pessoa_id : x.nome);
  const emps = [...new Set(doPag.map((x) => x.empresa))];
  const soma = (arr) => arr.reduce((a, x) => a + cgN(x.valor), 0);
  // com MANTER a view devolve cor nula: a cor original sai do motivo, com a marca "mantido" (RH 05/11)
  const corDoMotivo = (m) => /ADVERTENCIA|SUSPENSAO/.test(m || '') ? 'ADVERTENCIA' : /FALTA|ATESTADO/.test(m || '') ? 'FALTA_ATESTADO' : /FERIAS/.test(m || '') ? 'FERIAS' : null;
  const corDe = (x) => x.ajuste === 'ZERAR' ? 'AJUSTE' : x.ajuste === 'MANTER' ? corDoMotivo(x.motivo) : x.cor;
  const cel = (x) => {
    if (!x) return '<td style="color:var(--tx-5);">–</td>';
    const c = CG_BON_COR[corDe(x)], k = pk(x) + '|' + x.n, sel = F.bonifCel === k;
    const est = c ? `background:${c[0]};color:var(--bg);` : '';
    const tit = x.ajuste === 'ZERAR' ? `zerado por ${String(x.ajuste_por || '').split('@')[0] || 'gestor'}${x.ajuste_motivo ? ': ' + x.ajuste_motivo : ''}${x.motivo ? ' · ' + x.motivo : ''}` : (x.motivo || '');
    return `<td title="${cgEsc(tit)}" style="cursor:pointer;${est}${sel ? 'outline:2px solid var(--brand);outline-offset:-2px;' : ''}" onclick="CARGOS_F.bonifCel=CARGOS_F.bonifCel==='${cgEsc(k)}'?null:'${cgEsc(k)}';renderModuloCargos()">${cgR(x.valor)}${x.ajuste === 'MANTER' ? ' <span style="font-size:10.5px;font-weight:700;">mantido</span>' : ''}</td>`;
  };
  const triRot = (p) => { const M = [1, 2, 3].map((n) => L.find((x) => d10(x.pagamento) === p && Number(x.n) === n)).filter(Boolean);
    return `paga ${cgData(p)}${M.length ? ` · ${M.map((m) => mesRot(m)).join(', ')}` : ''}`; };
  let h = `${cgSelPeriodo('Trimestre', pags.map((p) => [p, triRot(p)]), pag, "(v) => { CARGOS_F.bonifPag = v; CARGOS_F.bonifCel = null; renderModuloCargos(); }")}
    ${pag ? cgPassos([['calculado', true], cgCalcValidado('BONIFICACAO', String(pag).slice(0, 10))]) + cgCalcHtml('BONIFICACAO', String(pag).slice(0, 10)) : ''}
    <div class="cards">${emps.map((e) => { const l = doPag.filter((x) => x.empresa === e); const np = new Set(l.map(pk)).size;
      return `<div class="card neutral"><div class="card-lbl">${cgEsc(cgEmpresaCurta(e))}</div><div class="card-val">${cgR0(soma(l))}</div><div class="card-pct">${np} ${np === 1 ? 'pessoa' : 'pessoas'}</div></div>`; }).join('')}
      <div class="card blue"><div class="card-lbl">Total geral</div><div class="card-val">${cgR0(soma(doPag))}</div><div class="card-pct">paga ${cgData(pag)}</div></div></div>
    ${cgFiltroUnidade(CARGOS.pessoas)}
    <div style="display:flex;flex-wrap:wrap;gap:12px;margin:6px 0 8px;font-size:12px;color:var(--tx-3);">${Object.entries(CG_BON_COR).map(([k, [c, r]]) =>
      `<span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${c};border:1px solid var(--line);vertical-align:-2px;margin-right:4px;"></span>${r}</span>`).join('')}</div>
    <div id="tabelaCgBonifMes" style="overflow-x:auto;"><table><thead><tr><th>Nome</th>
      ${meses.map((m) => `<th>${mesRot(m)} <span style="font-weight:400;color:var(--tx-4);">${cgDiaMes(d10(m.periodo_ini))}–${cgDiaMes(d10(m.periodo_fim))}</span></th>`).join('')}<th>Total</th></tr></thead><tbody>`;
  emps.forEach((e) => {
    const l = doPag.filter((x) => x.empresa === e), ps = [...new Set(l.map(pk))];
    h += `<tr class="sub"><td colspan="${meses.length + 2}"><b>${cgEsc(cgEmpresaCurta(e))}</b></td></tr>`;
    ps.forEach((p) => {
      const lp = l.filter((x) => pk(x) === p);
      h += `<tr><td>${cgEsc(cgNome(lp[0].nome))}</td>${meses.map((m) => cel(lp.find((x) => Number(x.n) === Number(m.n)))).join('')}<td style="font-weight:700;">${cgR(soma(lp))}</td></tr>`;
      const aberta = lp.find((x) => F.bonifCel === pk(x) + '|' + x.n);
      if (aberta) h += `<tr><td colspan="${meses.length + 2}">${cgBonifDetalhe(aberta)}</td></tr>`;
    });
    h += `<tr class="sub"><td>Subtotal ${cgEsc(cgEmpresaCurta(e))}</td>${meses.map((m) => `<td>${cgR(soma(l.filter((x) => Number(x.n) === Number(m.n))))}</td>`).join('')}<td>${cgR(soma(l))}</td></tr>`;
  });
  h += `</tbody><tfoot><tr class="liq"><td>Total geral</td>${meses.map((m) => `<td>${cgR(soma(doPag.filter((x) => Number(x.n) === Number(m.n))))}</td>`).join('')}<td>${cgR(soma(doPag))}</td></tr></tfoot></table></div>`;
  return h;
}
function cgBonifDetalhe(x) {
  const d10 = (v) => String(v || '').slice(0, 10), id = `cgBonMot_${String(x.pessoa_id)}_${x.n}`;
  const pessoa = x.pessoa_id != null ? x.pessoa_id : 'null', mes = d10(x.mes);
  return `<div style="padding:8px 10px;border:1px solid var(--line);border-radius:8px;max-width:760px;">
    <b>${cgEsc(cgNome(x.nome))}</b> · período ${cgData(x.periodo_ini)} a ${cgData(x.periodo_fim)} · <b>${cgR(x.valor)}</b>${cgN(x.perdido) ? ` <span style="color:var(--farol-perto);">(perdeu ${cgR(x.perdido)})</span>` : ''}
    <div style="margin-top:4px;color:var(--tx-2);">${x.motivo ? cgEsc(x.motivo) : 'Mês cheio, sem motivo de desconto.'}</div>
    ${x.ajuste ? `<div style="margin-top:4px;color:var(--tx-3);">${x.ajuste === 'ZERAR' ? 'Zerado' : 'Mantido'} por ${cgEsc(String(x.ajuste_por || '').split('@')[0])}${x.ajuste_em ? ' em ' + cgData(x.ajuste_em) : ''}: ${cgEsc(x.ajuste_motivo || '')}</div>` : ''}
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px;">
      ${x.ajuste ? cgBotaoPasso('Desfazer ajuste', `cgBonifAjustar(${pessoa},'${mes}',null)`, true)
        : `<input id="${id}" type="text" placeholder="motivo (obrigatório)" style="flex:1 1 220px;padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;">
           ${cgBotaoPasso('Zerar o mês', `cgBonifAjustar(${pessoa},'${mes}','ZERAR','${id}')`, true)}
           ${x.motivo ? cgBotaoPasso('Manter o mês', `cgBonifAjustar(${pessoa},'${mes}','MANTER','${id}')`, true) : ''}`}</div></div>`;
}
async function cgBonifAjustar(pessoa, mes, acao, idMotivo) {
  const el = idMotivo && document.getElementById(idMotivo), motivo = el ? el.value.trim() : null;
  if (acao && !motivo) return avisoAcao('atencao', '! Escreva o motivo antes de zerar ou manter o mês.');
  avisoAcao('atencao', '… gravando o ajuste da bonificação');
  const r = await trRpcSeguro('rh_bonificacao_ajustar', { p_pessoa: pessoa, p_mes: mes, p_tipo: acao, p_motivo: motivo });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => cgBonifAjustar(pessoa, mes, acao, idMotivo));
  CARGOS.bonif = await consultarTudo('vw_rh_bonificacao_ciclo?select=*&order=unidade,nome').catch(() => CARGOS.bonif);
  await cgBonifMesCarregar();
  avisoAcao('ok', `✓ ${acao === 'ZERAR' ? 'Mês zerado' : acao === 'MANTER' ? 'Mês mantido (paga cheio)' : 'Ajuste desfeito'}: o total já mudou — às ${avisoHora()}.`);
}
function cgAbaBonifCiclo() {
  const F = CARGOS_F;
  const todos = CARGOS.bonif || [];
  if (!todos.length) return '<div class="contexto">A bonificação ainda não tem ciclo calculado.</div>';
  const hoje = trHoje();
  const ciclos = [...new Set(todos.map(b => String(b.ciclo_inicio).slice(0, 10)))].sort();
  const aPagar = ciclos.find(c => todos.some(b => String(b.ciclo_inicio).slice(0, 10) === c && String(b.pagamento).slice(0, 10) >= hoje)) || ciclos[ciclos.length - 1];
  const ciclo = ciclos.includes(F.ciclo) ? F.ciclo : aPagar;
  const doCiclo = todos.filter(b => String(b.ciclo_inicio).slice(0, 10) === ciclo);
  const linhas = doCiclo.filter(b => !F.unidade || b.unidade === F.unidade);
  const mesRot = (k) => { const d = new Date(ciclo + 'T12:00:00'); d.setMonth(d.getMonth() + k); return d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''); };
  const nomeCiclo = (c) => { const b = todos.find(x => String(x.ciclo_inicio).slice(0, 10) === c); const d = new Date(c + 'T12:00:00');
    const m = (k) => { const x = new Date(d); x.setMonth(d.getMonth() + k); return x.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''); };
    return `${m(0)}–${m(1)}–${m(2)} · paga ${b ? cgData(b.pagamento) : ''}`; };
  const pag = doCiclo[0] ? doCiclo[0].pagamento : null;
  const unids = [...new Set(doCiclo.map(b => b.unidade))];
  const soma = (l) => l.reduce((s, b) => s + cgN(b.total), 0);
  const temDesc = linhas.some(b => cgN(b.desconto) !== 0);
  const falta = (hh) => cgN(hh) ? `<div style="font-size:11px;color:var(--tx-4);">falta ${String(Math.round(cgN(hh) * 10) / 10).replace('.', ',')} h</div>` : '';
  const mesCel = (v, hh) => `<td>${cgR(v)}${falta(hh)}</td>`;
  const naoRecebem = CARGOS.pessoas.filter(p => p.ativo && p.contrato === 'CLT' && (!F.unidade || p.unidade === F.unidade) && !linhas.some(b => b.pessoa_id === p.id));
  let h = `${cgSelPeriodo('Trimestre', ciclos.map(c => [c, nomeCiclo(c)]), ciclo, "(v) => cargosCiclo(v)")}
    ${cgFiltroUnidade(doCiclo)}
    <div class="cards">
      ${unids.map(u => { const l = doCiclo.filter(b => b.unidade === u); return `<div class="card neutral"><div class="card-lbl">${cgEsc(u)}</div><div class="card-val">${cgR0(soma(l))}</div><div class="card-pct">${l.length} ${l.length === 1 ? 'pessoa' : 'pessoas'}</div></div>`; }).join('')}
      <div class="card blue"><div class="card-lbl">Rede</div><div class="card-val">${cgR0(soma(doCiclo))}</div><div class="card-pct">${doCiclo.length} pessoas${pag ? ` · paga ${cgData(pag)}` : ''}</div></div>
    </div>
    <div id="tabelaCgBonif" style="overflow-x:auto;"><table>
      <thead><tr><th>Loja</th><th>Nome</th><th>Admissão</th><th>${mesRot(0)}</th><th>${mesRot(1)}</th><th>${mesRot(2)}</th>${temDesc ? '<th>Desconto</th>' : ''}<th>Total</th></tr></thead>
      <tbody>${linhas.map(b => `<tr>
        <td>${cgEsc(b.unidade)}</td><td>${cgEsc(cgNome(b.nome))}</td><td>${cgData(b.admissao)}</td>
        ${mesCel(b.mes1, b.falta_h_mes1)}${mesCel(b.mes2, b.falta_h_mes2)}${mesCel(b.mes3, b.falta_h_mes3)}
        ${temDesc ? `<td>${cgN(b.desconto) ? cgR(-cgN(b.desconto)) : '–'}</td>` : ''}
        <td style="font-weight:600;">${cgR(b.total)}</td></tr>`).join('')}</tbody>
      <tfoot><tr class="sub"><td colspan="3">Total</td><td>${cgR(linhas.reduce((s, b) => s + cgN(b.mes1), 0))}</td><td>${cgR(linhas.reduce((s, b) => s + cgN(b.mes2), 0))}</td><td>${cgR(linhas.reduce((s, b) => s + cgN(b.mes3), 0))}</td>${temDesc ? `<td>${cgR(-linhas.reduce((s, b) => s + cgN(b.desconto), 0))}</td>` : ''}<td>${cgR(soma(linhas))}</td></tr></tfoot>
    </table></div>
    ${naoRecebem.length ? `<div class="contexto" style="margin-top:8px;">Não recebem neste ciclo: ${naoRecebem.map(p => cgEsc(cgNome(p.nome))).join(', ')}. Para mudar, marque "recebe bonificação" na aba Pessoas.</div>` : ''}`;
  return h;
}

// ---------- ACERTOS NO SAIPOS (a parte da folha da fila do robô, vw_rh_saipos_acertos) ----------
const CG_SAIPOS_ACAO = { ALTERAR: 'Trocar o valor', ABRIR: 'Abrir a provisão', JA_CERTO: 'Já certo', PARE: 'Parado' };
// 05/11/2026 (Financeiro, com o "Pode" do dono): SEM_PROVISAO com vencimento por vir é ABRIR e o robô abre; excluir título
// é a única coisa que fica com a Hellen (apaga sem volta) e o robô avisa. Regra do dono (05/11): o número do título não
// aparece no Saipos — para achar, conta · data · descrição · valor.
const CG_SAIPOS_MOTIVO = { SEM_PROVISAO: 'o robô abre a provisão', PROVISAO_SOBRANDO: 'provisão para quem não recebe: a Hellen exclui',
  DESLIGADO_SOBRANDO: 'provisão de quem saiu: a Hellen exclui', NAO_FECHADO: 'esperando fechar o VT/VA no painel',
  PAGO_DIFERENTE: 'já pago com outro valor: o robô não mexe em título pago', SEM_TITULO_VENCIDO: 'venceu sem provisão: o robô não abre (pagaria em dobro)' };
const cgSaiposExcluir = (s) => s.acao === 'PARE' && /SOBRANDO$/.test(s.motivo_codigo || '');
const cgSaiposAchar = (s) => [s.conta, cgData(s.vencimento), String(s.descricao || '').replace(/\s*\(parc\.[^)]*\)\s*$/i, ''), cgR(s.valor_saipos)].filter(Boolean).join(' · ');
// 12/11/2026 (usabilidade, pacertos): os cartões filtram a grade; abre em 'Excluir' quando há o que excluir
function cgSaiposFiltrar(k) { CARGOS_F.saiposFiltro = CARGOS_F.saiposFiltro === k ? 'todas' : k; renderModuloCargos(); }
function cgAbaSaipos() {
  const F = CARGOS_F;
  if (CARGOS.saipos === null) return '<div class="contexto">✗ Não consegui ler os acertos no Saipos agora (o banco demorou ou deu erro). O resto da folha abriu normal; recarregue a página (F5) daqui a pouco.</div>';
  const todas = (CARGOS.saipos || []).filter(s => !F.unidade || s.unidade_pagadora === F.unidade);
  const nCerto = todas.filter(s => s.acao === 'JA_CERTO').length;
  const linhas = todas.filter(s => s.acao !== 'JA_CERTO');   // "já certo" não pede nada: só a contagem embaixo
  if (!linhas.length) return `<div class="contexto">Nada da folha esperando acerto no Saipos${nCerto ? ` (${nCerto} lançamentos já certos)` : ''}.</div>`;
  const n = (a, m) => linhas.filter(s => s.acao === a && (!m || s.motivo_codigo === m)).length;
  // a mesma recorrência (pessoa + tipo + conta) sai inteira com "excluir este e os próximos" na primeira: as seguintes
  // não contam e dizem "sai junto" (Financeiro 05/11; o aviso do robô à Hellen já agrupa assim)
  const grupoExcl = {}, junto = new Map(), temMais = new Set();
  [...linhas].filter(cgSaiposExcluir).sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento))).forEach((s) => {
    const k = [s.quem, s.tipo, s.conta].join('|');
    if (grupoExcl[k]) { junto.set(s, grupoExcl[k]); temMais.add(grupoExcl[k]); } else grupoExcl[k] = s;
  });
  const nExcl = Object.keys(grupoExcl).length, nAbrir = linhas.filter(s => s.acao === 'ABRIR').length;
  const nParado = linhas.filter(s => s.acao === 'PARE' && !cgSaiposExcluir(s) && s.motivo_codigo !== 'NAO_FECHADO').length;
  const rot = { FOLHA_ADIANTAMENTO: 'Adiantamento', FOLHA_VT: 'Vale-transporte', FOLHA_VA: 'Vale-alimentação', FOLHA_BONIFICACAO: 'Bonificação', FORA_DA_FOLHA: 'Salário por fora', FOLHA_SALARIO: 'Salário' };
  const ordem = (s) => cgSaiposExcluir(s) ? 0 : s.acao === 'PARE' && s.motivo_codigo !== 'NAO_FECHADO' ? 1 : s.acao === 'ALTERAR' ? 2 : s.acao === 'ABRIR' ? 3 : 4;
  const grupoDe = (s) => cgSaiposExcluir(s) ? 'excluir' : s.acao === 'PARE' ? (s.motivo_codigo === 'NAO_FECHADO' ? 'espera' : 'parado') : s.acao === 'ALTERAR' ? 'trocar' : s.acao === 'ABRIR' ? 'abrir' : 'outro';
  if (!F.saiposFiltro) F.saiposFiltro = nExcl ? 'excluir' : 'todas';
  const filtro = F.saiposFiltro;
  const ord = [...linhas].filter(s => filtro === 'todas' || grupoDe(s) === filtro)
    .sort((a, b) => ordem(a) - ordem(b) || String(a.vencimento).localeCompare(String(b.vencimento)));
  const cartao = (k, classe, lbl, val, pct) => `<div class="card ${filtro === k ? 'highlight' : classe}" style="cursor:pointer;" onclick="cgSaiposFiltrar('${k}')" title="${filtro === k ? 'clique para ver todas' : 'clique para ver só estas'}"><div class="card-lbl">${lbl}${filtro === k ? ' ✕' : ''}</div><div class="card-val">${val}</div><div class="card-pct">${pct}</div></div>`;
  return cgFiltroUnidade(linhas.map(s => ({ unidade: s.unidade_pagadora }))) + `
    <div class="cards">
      ${cartao('excluir', nExcl ? 'neg' : 'neutral', 'Excluir no Saipos', nExcl, 'a Hellen exclui — o robô avisa')}
      ${nParado ? cartao('parado', 'neg', 'Parado', nParado, 'o robô não mexe: conferir') : ''}
      ${cartao('trocar', 'neutral', 'Trocar o valor', n('ALTERAR'), 'o robô troca')}
      ${cartao('abrir', 'neutral', 'Abrir a provisão', nAbrir, 'o robô abre')}
      ${cartao('espera', 'neutral', 'Esperando fechar', n('PARE', 'NAO_FECHADO'), 'VT e VA do mês seguinte')}
    </div>
    ${filtro !== 'todas' ? `<div style="margin:0 0 8px;"><button type="button" class="preset-btn" onclick="cgSaiposFiltrar('todas')">ver todas (${linhas.length})</button></div>` : ''}
    <div id="tabelaCgSaipos" style="overflow-x:auto;"><table>
      <thead><tr><th>Vence</th><th>O quê</th><th>Loja</th><th>Quem</th><th>No painel</th><th>No Saipos</th><th>Quem faz</th><th>Situação</th></tr></thead>
      <tbody>${ord.length ? '' : '<tr><td colspan="8">Nada neste cartão.</td></tr>'}${ord.map(s => `<tr>
        <td>${cgData(s.vencimento)}</td><td>${cgEsc(rot[s.tipo] || s.tipo)}</td><td>${cgEsc(s.unidade_pagadora)}</td><td>${cgEsc(cgNome(s.quem))}</td>
        <td>${cgR(s.valor_painel)}</td><td style="color:var(--tx-4);">${s.valor_saipos != null ? cgR(s.valor_saipos) : '–'}</td>
        <td>${cgSaiposExcluir(s) ? '<b>Hellen</b>' : (s.acao === 'ALTERAR' || s.acao === 'ABRIR') ? 'robô' : s.acao === 'PARE' && s.motivo_codigo !== 'NAO_FECHADO' ? 'conferir' : '—'}</td>
        <td style="font-size:12px;white-space:normal;">${s.acao === 'PARE' ? `<span style="color:var(--farol-perto);">${cgEsc(CG_SAIPOS_MOTIVO[s.motivo_codigo] || s.motivo || 'parado')}</span>` : s.acao === 'ABRIR' ? 'o robô abre' : s.acao === 'ALTERAR' ? 'o robô troca o valor' : cgEsc(CG_SAIPOS_ACAO[s.acao] || s.acao)}${cgSaiposExcluir(s) ? (junto.has(s)
          ? `<div style="margin-top:3px;color:var(--tx-3);">sai junto com a de ${cgData(junto.get(s).vencimento)} (mesma recorrência)</div>`
          : `<div style="margin-top:3px;color:var(--tx-2);" title="título ${cgEsc(s.id_titulo || '')}">No Saipos: <b>${cgEsc(cgSaiposAchar(s))}</b>${temMais.has(s) ? ` — excluir "este e os próximos"` : ''}</div>`) : ''}</td></tr>`).join('')}</tbody>
    </table></div>
    <div class="caption-label" style="text-align:left;margin-top:8px;">O robô troca e abre; excluir é com a Hellen. O painel atualiza ~2 h depois.${nCerto ? ` · ${nCerto} lançamentos já certos` : ''}</div>`;
}

// ---------- CORREÇÕES NA FLASH (também a tela 'flash', da Arissa) ----------
const CG_FLASH_TIPO = { 'NAO ESTA NA FLASH': 'Cadastrar', 'INATIVO NA FLASH': 'Reativar', 'DESLIGADO ATIVO NA FLASH': 'Desativar',
  'EMPRESA': 'Empresa', 'CARGO': 'Cargo', 'DEPARTAMENTO': 'Departamento', 'MATRICULA': 'Matrícula', 'ADMISSAO': 'Admissão',
  'ATIVO NA FLASH FORA DO CADASTRO': 'Fora da folha' };
function cgFlashDaLoja(lista) { const v = pesLojaVista(); return v ? (lista || []).filter((i) => i.unidade === v) : (lista || []); }
function cgListaFlash(lista) {
  lista = cgFlashDaLoja(lista);
  if (!lista.length) return '<div class="contexto">A Flash bate com a folha do painel. Nada a corrigir.</div>';
  const pessoas = {};
  for (const i of lista) (pessoas[i.nome] = pessoas[i.nome] || { unidade: i.unidade, itens: [] }).itens.push(i);
  const porTipo = {};
  for (const i of lista) porTipo[i.tipo] = (porTipo[i.tipo] || 0) + 1;
  const lido = lista[0].flash_lido_em;
  return `<div class="cards">
      <div class="card highlight"><div class="card-lbl">Correções na Flash</div><div class="card-val">${lista.length}</div><div class="card-pct">em ${Object.keys(pessoas).length} pessoas</div></div>
      ${[['Só pela tela da Flash', lista.filter((i) => i.como === 'PORTAL')], ['Pela API (com o sim do dono)', lista.filter((i) => i.como !== 'PORTAL')]].filter(([, L]) => L.length).map(([rot, L]) => {
        // 05/11/2026: a legenda era fixa ("admissão, empresa, cadastro") e o "O resto" repetia todos os tipos; agora cada
        // cartão conta só o que é dele, por tipo
        const t = {}; for (const i of L) t[i.tipo] = (t[i.tipo] || 0) + 1;
        return `<div class="card neutral"><div class="card-lbl">${rot}</div><div class="card-val">${L.length}</div><div class="card-pct">${Object.entries(t).map(([k, n]) => `${(CG_FLASH_TIPO[k] || k).toLowerCase()}: ${n}`).join(' · ')}</div></div>`;
      }).join('')}
    </div>
    <div class="contexto">A folha do painel manda; a Flash tem de ficar igual. Corrigiu na Flash, o item some sozinho na leitura seguinte (Flash lida ${lido ? new Date(lido).toLocaleString('pt-BR') : '–'}).</div>
    <div id="tabelaCgFlash" style="overflow-x:auto;"><table>
      <thead><tr><th>Loja</th><th>Pessoa</th><th>O quê</th><th>Na Flash</th><th>Tem de ficar</th><th>O que fazer</th><th>Quem faz</th></tr></thead>
      <tbody>${Object.entries(pessoas).map(([nome, p]) => p.itens.map((i, k) => `<tr>
        ${k === 0 ? `<td rowspan="${p.itens.length}">${cgEsc(p.unidade)}</td><td rowspan="${p.itens.length}" style="font-weight:600;">${cgEsc(cgNome(nome))}</td>` : ''}
        <td>${cgEsc(CG_FLASH_TIPO[i.tipo] || i.tipo)}</td><td style="color:var(--tx-4);">${cgEsc(i.na_flash || '–')}</td>
        <td>${cgEsc(i.no_painel || '–')}</td><td style="font-size:12px;">${cgEsc(i.o_que_fazer)}</td>
        <td style="font-size:12px;white-space:nowrap;">${i.como === 'API' ? '<span style="color:var(--tx-4);">API (com o sim do dono)</span>' : '<b>Hellen, na tela da Flash</b>'}</td></tr>`).join('')).join('')}</tbody>
    </table></div>`;
}
let FLASHRH = null;
async function entrarFlashRh() {
  const alvo = document.getElementById('view-flash');
  if (!alvo) return;
  await pesLojaPreparar();
  alvo.innerHTML = '<div class="contexto">Carregando a lista...</div>';
  try { FLASHRH = await consultarTudo('vw_rh_flash_pendencias?select=*&order=unidade,nome,ordem'); }
  catch (e) { alvo.innerHTML = `<div class="contexto">Não consegui carregar: ${cgEsc(e.message)}</div>`; return; }
  alvo.innerHTML = `<div class="section-label" style="border-top:none;margin-top:0;padding-top:0;">Correções na Flash</div>` + cgListaFlash(FLASHRH);
}

async function entrarRh() {
  const alvo = document.getElementById('view-rh');
  if (!alvo) return;
  if (RH) { renderModuloRh(); return; }
  alvo.innerHTML = '<div class="contexto">Carregando os descontos em folha...</div>';
  try {
    // 06/11/2026 (dono 11:44, proposta 2026-11-06-rh-descontos-ativos-historico-nome-completo): base ativa × histórico de quem saiu,
    // depósito da Rita à parte, conferência "sai na folha" e nome completo (o vale de um Alexandre caiu no outro pelo primeiro nome)
    const [colab, aberto, credor, credorDet, diverg, conf, hist, dep] = await Promise.all([
      consultarTudo('vw_rh_colaboradores?select=*&order=a_descontar.desc,colaborador'),
      consultarTudo('vw_rh_a_descontar?select=*&order=data_desconto.asc,colaborador,chave,parcela_n'),
      consultarTudo('vw_rh_credor?select=*&order=devolver_agora.desc,credor'),
      consultarTudo('vw_rh_credor_detalhe?select=*&order=data_concessao.asc,chave'),
      consultarTudo('vw_rh_divergencias?select=*&order=diferenca.desc,chave'),
      consultarTudo('vw_rh_desconto_conferencia?select=*&order=mes_pagamento,nome_completo,pessoa_id').catch(() => []),
      consultarTudo('vw_rh_desconto_historico?select=*&order=nome_completo,data_concessao,chave').catch(() => []),
      consultarTudo('vw_rh_a_receber_deposito?select=*&order=data_deposito,chave').catch(() => []),
    ]);
    const lida = await consultarTudo('rh_descontos?select=atualizado_em&order=atualizado_em.desc.nullslast&limit=1').catch(() => []);
    // 12/11/2026 (dono 10:25, agenda #14): o detalhe do Quem deve mostra o emprestado, as parcelas já pagas e a saída do dinheiro;
    // (dono 10:27, proposta 2026-11-12-rh-quem-deve-vales-novos.md): vale novo do Saipos que a Hellen parcela aqui
    // 27/11/2026 [dono] (17:16, repetido: "aparecer o total parcelado de cada um, a Hellen tem que enxergar o total de descontos em cada
    // folha de pagamento"; RH, proposta 2026-11-27-descontos-folha-total-e-por-folha): total por pessoa e visão por folha
    const [totPes, porFolha] = await Promise.all([
      consultarTudo('vw_rh_desconto_total_pessoa?select=*').catch(() => []),
      consultarTudo('vw_rh_desconto_por_folha?select=*&order=data_desconto,nome_completo').catch(() => []),
    ]);
    const [emp, pagos, novos, pesAtivas] = await Promise.all([
      consultarTudo('vw_rh_emprestimos?select=chave,colaborador,descricao,valor_total,descontado,data_concessao,credor').catch(() => []),
      consultarTudo('rh_descontos?select=emprestimo,parcela,parcelas_no_plano,valor,data_desconto&status=eq.PAGO&order=data_desconto').catch(() => []),
      consultarTudo('vw_rh_emprestimo_novo?select=*&situacao=eq.A_PARCELAR&order=data').catch((e) => ({ erro: e.message })),
      consultarTudo('rh_pessoa?select=id,nome&ativo=is.true&order=nome').catch(() => [])]);
    // 03/12 [dono] (rodada 1b, Organizador 16:09): diferença já aceita pelo dono em 06/11 ("passado fechado") não leva ⚠
    const aceitas = await consultarTudo('rh_desconto_divergencia_aceita?select=chave,diferenca,aceito_em').catch(() => []);
    RH = { colab, aberto, credor, credorDet, diverg, conf, hist, dep, lidaEm: (lida[0] || {}).atualizado_em || null, totPes, porFolha,
      emp: new Map(emp.map((e) => [e.chave, e])), pagos, novos, pesAtivas, aceitas: new Map((aceitas || []).map((x) => [x.chave, x])) };
  } catch (e) {
    alvo.innerHTML = `<div class="contexto">Não consegui carregar os descontos em folha: ${cgEsc(e.message)}</div>`;
    return;
  }
  renderModuloRh();
}
let RH_ABA = 'ativos', RH_DIA = null, RH_CREDOR = null, RH_FOLHA = null;
// POR FOLHA DE PAGAMENTO (dono 27/11 17:16): seletor da folha (padrão: a próxima a pagar), o total da folha e a lista por pessoa.
// Prova na própria tela: o card é a soma das linhas daquela folha; se não bater, avisa.
function rhPorFolhaHtml(P) {
  const L = RH.porFolha || [];
  if (!L.length) return '';
  const n = (v) => Number(v) || 0, R = (v) => 'R$ ' + fmt(n(v)), hoje = cgHojeIso();
  const chave = (x) => String(x.data_desconto).slice(0, 10) + '|' + x.folha;
  const folhas = [...new Map(L.map((x) => [chave(x), x])).values()].sort((a, b) => chave(a).localeCompare(chave(b)));
  const prox = folhas.find((x) => String(x.data_desconto).slice(0, 10) >= hoje) || folhas[folhas.length - 1];
  const k = RH_FOLHA && folhas.some((x) => chave(x) === RH_FOLHA) ? RH_FOLHA : chave(prox);
  const sel = L.filter((x) => chave(x) === k && (!P || x.colaborador === P));
  const f = folhas.find((x) => chave(x) === k) || {};
  const soma = L.filter((x) => chave(x) === k).reduce((a, x) => a + n(x.valor), 0), total = n(f.total_da_folha);
  const nome = (x) => cgEsc(cgNome(x.nome_completo || x.colaborador || ''));
  const rot = (x) => `${cgData(x.data_desconto)} · ${String(x.folha || '').toLowerCase()}`;
  return `<div class="section-label">Por folha de pagamento</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 8px;">
      <select onchange="RH_FOLHA=this.value;renderModuloRh()" style="padding:6px 8px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:8px;font:inherit;">
        ${folhas.map((x) => `<option value="${cgEsc(chave(x))}"${chave(x) === k ? ' selected' : ''}>${rot(x)}${chave(x) === chave(prox) ? ' (a próxima)' : ''}</option>`).join('')}</select></div>
    <div class="cards"><div class="card blue"><div class="card-lbl">Total de descontos desta folha</div><div class="card-val">${R(total)}</div>
      <div class="card-pct">${rot(f)} · ${new Set(L.filter((x) => chave(x) === k).map((x) => x.colaborador)).size} pessoas${Math.abs(soma - total) > 0.005 ? ` · <span style="color:var(--farol-fora);font-weight:700;">✗ a soma das linhas dá ${R(soma)}</span>` : ''}</div></div></div>
    <div id="tabelaRhPorFolha" style="overflow-x:auto;"><table><thead><tr><th>Nome completo</th><th>Parcelas</th><th>Valor</th><th>Situação</th><th>O quê</th></tr></thead><tbody>
      ${sel.map((x) => `<tr><td>${nome(x)}</td><td>${x.parcela_n_total ? `<b>${cgEsc(x.parcela_n_total)}</b>` : cgEsc(String(x.parcelas == null ? '' : x.parcelas))}${x.faltam_depois != null ? ` <span style="font-size:12px;color:var(--tx-4);">${Number(x.faltam_depois) ? `faltam ${Number(x.faltam_depois)} (${R(x.saldo_depois)})` : 'última'}</span>` : ''}</td><td>${R(x.valor)}</td><td>${cgEsc(String(x.situacao || '').toLowerCase())}</td><td style="white-space:normal;">${cgEsc(x.descricoes || '')}</td></tr>`).join('') || '<tr><td colspan="5">Nada nesta folha.</td></tr>'}
    </tbody><tfoot><tr class="liq"><td>Total${P ? ' desta pessoa' : ''}</td><td></td><td>${R(sel.reduce((a, x) => a + n(x.valor), 0))}</td><td></td><td></td></tr></tfoot></table></div>`;
}
// SAÍDA DO DINHEIRO (dono 12/11/2026 10:25): procura no extrato um débito do mesmo valor até 5 dias da concessão. É busca, não prova:
// a tela diz o que achou e diz quando não achou. Dinheiro de terceiro (credor ≠ EMPRESA) não passa pelas contas da empresa.
const RH_SAIDA = {};
function rhSaidaHtml(k, e, r0) {
  const credor = e.credor || r0.credor;
  if (credor && credor !== 'EMPRESA') return `<span style="color:var(--tx-4);">Saída: o dinheiro foi de ${cgEsc(cgNome(credor))}, não das contas da empresa.</span> `;
  if (!e.data_concessao || !(Number(e.valor_total) > 0)) return '';
  const S = RH_SAIDA[k];
  if (!S) return `<a href="javascript:void(0)" onclick="rhSaidaBuscar('${cgEsc(k)}')">procurar a saída do dinheiro no extrato</a> `;
  if (S === 'lendo') return '<span style="color:var(--info);">procurando no extrato…</span> ';
  if (S.erro) return `<span style="color:var(--farol-fora);">✗ não consegui ler o extrato: ${cgEsc(S.erro)}</span> <a href="javascript:void(0)" onclick="rhSaidaBuscar('${cgEsc(k)}')">tentar de novo</a> `;
  if (!S.L.length) return `<span style="color:var(--farol-perto);">Saída: nenhum débito de R$ ${fmt(Number(e.valor_total))} no extrato entre ${cgData(S.de)} e ${cgData(S.ate)}${S.de < '2026-01-02' ? ' (o extrato começa em 02/01/2026)' : ''}.</span> `;
  return `Saída no extrato: ${S.L.map((x) => `<b>${cgData(x.data)}</b> · ${cgEsc(x.conta)} · R$ ${fmt(Math.abs(Number(x.valor)))} · <span style="color:var(--tx-4);">${cgEsc(String(x.memo || '').slice(0, 90))}</span>`).join('<br>')}${S.L.length > 1 ? '<div style="color:var(--farol-perto);">mais de um débito com este valor: conferir qual é</div>' : ''} `;
}
async function rhSaidaBuscar(k) {
  const e = (RH.emp && RH.emp.get(k)) || {};
  const d0 = String(e.data_concessao).slice(0, 10), de = fxSomaDias(d0, -5), ate = fxSomaDias(d0, 5);
  RH_SAIDA[k] = 'lendo'; renderModuloRh();
  try { RH_SAIDA[k] = { de, ate, L: await consultarTudo(`fin_extrato_banco?select=data,conta,valor,memo&valor=eq.${-Number(e.valor_total)}&data=gte.${de}&data=lte.${ate}&order=data`) }; }
  catch (x) { RH_SAIDA[k] = { erro: x.message }; }
  renderModuloRh();
}
// VALES NOVOS (dono 12/11/2026 10:27): o robô pega o vale do Saipos e a Hellen decide aqui como parcelar
const RH_NOVO = { id: null, parcelas: 1, inicio: '', pessoa: '', enviando: false };
function rhProxMes() { const d = new Date(cgHojeIso() + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 7); }
function rhValesNovosHtml() {
  const V = RH.novos;
  if (V && V.erro) return `<div class="contexto" style="text-align:left;border-color:var(--farol-fora);">✗ Não consegui ler os vales novos: ${cgEsc(V.erro)}</div>`;
  if (!Array.isArray(V) || !V.length) return '';
  const R0 = (v) => 'R$ ' + fmt(Number(v) || 0);
  const inp = 'padding:4px 6px;background:var(--surface-2);color:var(--tx-1);border:1px solid var(--line);border-radius:6px;';
  const linha = (x) => {
    const ab = RH_NOVO.id === x.id_titulo, np = Math.max(1, Number(RH_NOVO.parcelas) || 1);
    const form = !ab ? '' : `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      ${x.pessoa_id ? '' : `<select style="${inp}" onchange="RH_NOVO.pessoa=this.value"><option value="">quem é?</option>${(RH.pesAtivas || []).map((p) => `<option value="${p.id}"${String(RH_NOVO.pessoa) === String(p.id) ? ' selected' : ''}>${cgEsc(cgNome(p.nome))}</option>`).join('')}</select>`}
      <label>em <input type="number" min="1" max="24" value="${np}" style="${inp}width:56px;" onchange="RH_NOVO.parcelas=this.value;renderModuloRh()"> ${np === 1 ? 'parcela' : 'parcelas'}</label>
      <label>a partir de <input type="month" value="${RH_NOVO.inicio || rhProxMes()}" style="${inp}" onchange="RH_NOVO.inicio=this.value;renderModuloRh()"></label>
      <b>${np} × ${R0(Number(x.valor) / np)}</b>
      <button type="button" class="preset-btn active" ${RH_NOVO.enviando ? 'disabled' : ''} onclick="rhNovoParcelar(${x.id_titulo})">${RH_NOVO.enviando ? 'enviando…' : 'Confirmar'}</button>
      <button type="button" class="preset-btn" onclick="RH_NOVO.id=null;renderModuloRh()">Cancelar</button></div>`;
    return `<tr><td>${cgData(x.data)}</td><td>${x.pessoa_nome ? cgEsc(cgNome(x.pessoa_nome)) : `<span style="color:var(--farol-perto);font-weight:700;">a identificar</span>${x.nome_lido ? ` <span style="font-size:11px;color:var(--tx-4);">(${cgEsc(x.nome_lido)})</span>` : ''}`}</td>
      <td style="white-space:normal;">${cgEsc(x.descricao || '')}${x.credor && x.credor !== 'EMPRESA' ? ` <span style="font-size:11px;color:var(--tx-4);">de ${cgEsc(cgNome(x.credor))}</span>` : ''}${x.duplicado_na_planilha ? ' <span style="color:var(--farol-perto);font-weight:700;font-size:11px;">duplicado na planilha — apagar de um dos dois</span>' : ''}${form}</td>
      <td>${cgEsc(x.conta || '')}</td><td>${R0(x.valor)}</td>
      <td style="white-space:nowrap;">${ab ? '' : `<button type="button" class="preset-btn active" onclick="RH_NOVO.id=${x.id_titulo};RH_NOVO.parcelas=1;RH_NOVO.inicio='';RH_NOVO.pessoa='';renderModuloRh()">Parcelar</button> <button type="button" class="preset-btn" onclick="rhNovoDescartar(${x.id_titulo})">Não é empréstimo</button>`}</td></tr>`;
  };
  return `<div class="section-label">Vales novos (${V.length})</div><div id="tabelaRhNovos" style="overflow-x:auto;"><table><thead><tr><th>Data</th><th>Nome completo</th><th>O quê</th><th>Conta</th><th>Valor</th><th></th></tr></thead><tbody>${V.map(linha).join('')}</tbody></table></div>`;
}
async function rhNovosReler() { RH.novos = await consultarTudo('vw_rh_emprestimo_novo?select=*&situacao=eq.A_PARCELAR&order=data').catch((e) => ({ erro: e.message })); }
async function rhNovoParcelar(id) {
  const x = (RH.novos || []).find((v) => v.id_titulo === id);
  if (x && !x.pessoa_id && !RH_NOVO.pessoa) return avisoAcao('atencao', '! Escolha de quem é o vale.');
  RH_NOVO.enviando = true; renderModuloRh(); avisoAcao('enviando', '… parcelando');
  const r = await trRpcSeguro('rh_emprestimo_parcelar', { p_id_titulo: id, p_parcelas: Math.max(1, Number(RH_NOVO.parcelas) || 1), p_inicio: (RH_NOVO.inicio || rhProxMes()) + '-01', p_pessoa_id: RH_NOVO.pessoa ? Number(RH_NOVO.pessoa) : null });
  RH_NOVO.enviando = false;
  if (!r.ok) { const e = await trErroDe(r); renderModuloRh(); return avisoAcao('erro', `✗ Não parcelou: ${e}`, () => rhNovoParcelar(id)); }
  const txt = await r.json().catch(() => '');
  RH_NOVO.id = null; await rhNovosReler(); renderModuloRh();
  avisoAcao('ok', `✓ ${typeof txt === 'string' && txt ? txt : 'Parcelado'} — às ${avisoHora()}.`);
}
async function rhNovoDescartar(id) {
  const m = prompt('Por que não é empréstimo?');
  if (m === null) return;
  if (!m.trim()) return avisoAcao('atencao', '! Escreva o motivo.');
  avisoAcao('enviando', '… gravando');
  const r = await trRpcSeguro('rh_emprestimo_descartar', { p_id_titulo: id, p_motivo: m.trim() });
  if (!r.ok) return avisoAcao('erro', `✗ Não gravou: ${await trErroDe(r)}`, () => rhNovoDescartar(id));
  await rhNovosReler(); renderModuloRh();
  avisoAcao('ok', `✓ Marcado como "não é empréstimo" às ${avisoHora()}.`);
}
// 03/12/2026 [dono] (13:24, rodada 1 de contexto/ajustes/pessoas-descontos.md): parcela por parcela — nº/total, valor, data, status e a
// folha em que foi descontada; a soma das parcelas tem de dar o emprestado (teste script/testes/pessoas_casos.py)
// 04/12/2026 [dono] (proposta 2026-12-04-descontos-historico, chat Transição): na pessoa escolhida, o que JÁ foi descontado —
// uma linha por parcela paga, da mais nova para a mais velha; últimos 6 meses e "Ver tudo" (o antigo é só consulta); por empréstimo, "pago X de Y"
let RH_JA_TUDO = false;
function rhJaDescontadoHtml(col) {
  const n = (v) => Number(v) || 0, R = (v) => 'R$ ' + fmt(n(v));
  // a mesma pessoa pode ter dois nomes na base (VINICIUS e VINICIUS EVANGELISTA, pessoa 32): casa pelo pessoa_id
  const c0 = RH.colab.find((c) => c.colaborador === col) || {}, nomes = new Set([col, ...RH.colab.filter((c) => c0.pessoa_id && c.pessoa_id === c0.pessoa_id).map((c) => c.colaborador)]);
  const E = new Map([...((RH && RH.emp) || new Map()).values()].filter((e) => nomes.has(e.colaborador)).map((e) => [e.chave, e]));
  const L = (RH.pagos || []).filter((x) => E.has(x.emprestimo))
    .sort((a, b) => String(b.data_desconto).localeCompare(String(a.data_desconto)) || n(b.parcela) - n(a.parcela));
  if (!L.length) return '';
  const d6 = new Date(cgHojeIso() + 'T12:00:00'); d6.setMonth(d6.getMonth() - 6);
  const corte = d6.toISOString().slice(0, 10), V = RH_JA_TUDO ? L : L.filter((x) => String(x.data_desconto).slice(0, 10) >= corte);
  const tot = L.reduce((a, x) => a + n(x.valor), 0);
  const porEmp = [...E.values()].map((e) => ({ e, pago: L.filter((x) => x.emprestimo === e.chave).reduce((a, x) => a + n(x.valor), 0) })).filter((y) => y.pago > 0)
    .sort((a, b) => String(b.e.data_concessao).localeCompare(String(a.e.data_concessao)));
  return `<div class="caption-label" style="text-align:left;margin:10px 0 2px;">Já descontado · ${R(tot)}</div>
    <table style="font-size:12.5px;"><thead><tr><th>Data</th><th>O quê</th><th>Parcela</th><th>Valor</th></tr></thead><tbody>
    ${V.map((x) => { const e = E.get(x.emprestimo) || {}; return `<tr><td>${cgData(x.data_desconto)}</td><td>${cgEsc(e.descricao || '')}</td><td>${n(x.parcela) || 1} de ${n(x.parcelas_no_plano) || 1}</td><td>${R(x.valor)}</td></tr>`; }).join('')
      || '<tr><td colspan="4" style="color:var(--tx-4);">Nenhum desconto nos últimos 6 meses.</td></tr>'}</tbody></table>
    ${V.length < L.length || RH_JA_TUDO ? `<a href="javascript:void(0)" onclick="RH_JA_TUDO = !RH_JA_TUDO; renderModuloRh();" style="font-size:12.5px;">${RH_JA_TUDO ? 'Só os últimos 6 meses' : 'Ver tudo (' + L.length + ')'}</a>` : ''}
    <div style="font-size:12px;color:var(--tx-3);margin-top:4px;">${porEmp.map((y) => `${cgEsc(y.e.descricao || '')} de ${cgData(y.e.data_concessao)}: pago ${R(y.pago)} de ${R(y.e.valor_total)}`).join(' · ')}</div>`;
}
function rhParcelasHtml(e, L, pg) {
  const n = (v) => Number(v) || 0, R = (v) => 'R$ ' + fmt(n(v)), hoje = cgHojeIso();
  const folha = (d) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', '/') : '';
  const linhas = [...(pg || []).map((x) => ({ n: n(x.parcela), d: x.data_desconto, v: n(x.valor), pago: true })),
    ...(L || []).map((r) => ({ n: n(r.parcela_n), d: r.data_desconto, v: n(r.valor), pago: false }))].sort((a, b) => String(a.d).localeCompare(String(b.d)) || a.n - b.n);
  if (!linhas.length) return '';
  const tot = Math.max(linhas.length, ...(L || []).map((r) => n(r.parcelas_total)));
  const soma = Math.round(linhas.reduce((a, x) => a + x.v, 0) * 100) / 100, emp = e && e.valor_total != null ? n(e.valor_total) : null;
  const st = (x) => x.pago ? `<span style="color:var(--farol-ok);">✓ descontada na folha de ${folha(x.d)}</span>`
    : String(x.d).slice(0, 10) < hoje ? '<span style="color:var(--farol-fora);font-weight:700;">atrasada: não foi descontada</span>' : 'a vencer';
  // rodada 1b (Organizador 03/12 16:09): a diferença aceita pelo dono em 06/11 (rh_desconto_divergencia_aceita, mesmo valor) = passado fechado
  const ac = e && e.chave && RH && RH.aceitas ? RH.aceitas.get(e.chave) : null;
  const aceita = ac && emp != null && Math.abs((emp - soma) - n(ac.diferenca)) < 0.005;
  const bate = emp == null ? '' : Math.abs(soma - emp) < 0.005 ? `<span style="color:var(--farol-ok);">✓ soma ${R(soma)} = emprestado</span>`
    : aceita ? `<span style="color:var(--tx-3);">passado fechado (aceito em ${cgData(ac.aceito_em)}) · soma ${R(soma)}, emprestado ${R(emp)}</span>`
    : `<span style="color:var(--farol-perto);font-weight:700;">⚠ soma das parcelas ${R(soma)} ≠ emprestado ${R(emp)}</span>`;
  return `<details style="margin-top:4px;" open><summary style="cursor:pointer;color:var(--tx-3);">parcela por parcela (${linhas.length}) · ${bate}</summary>
    <table style="font-size:12.5px;margin-top:4px;"><thead><tr><th>Parcela</th><th>Valor</th><th>Data</th><th>Status</th></tr></thead><tbody>
    ${linhas.map((x, i) => `<tr><td>${x.n || i + 1}/${tot}</td><td>${R(x.v)}</td><td>${cgData(x.d)}</td><td>${st(x)}</td></tr>`).join('')}</tbody></table></details>`;
}
function rhIr(campo, v) {
  if (campo === 'aba') { RH_ABA = v; RH_PESSOA = null; }
  else if (campo === 'dia') RH_DIA = RH_DIA === v ? null : v;
  else if (campo === 'credor') RH_CREDOR = RH_CREDOR === v ? null : v;
  else if (campo === 'pessoa') RH_PESSOA = RH_PESSOA === v ? null : v;
  else if (campo === 'pessoaSel') RH_PESSOA = v || null;   // 03/12 [dono]: o seletor do alto escolhe (não alterna)
  renderModuloRh();
}
function renderModuloRh() {
  const alvo = document.getElementById('view-rh');
  if (!alvo || RH === null) return;
  const n = (v) => Number(v) || 0;
  const R = (v) => 'R$ ' + fmt(n(v));
  const ddmm = (d) => d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) : '—';
  const mesTxt = (d) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '') : '—';
  const NC = (x) => cgEsc(cgNome(x.nome_completo || x.colaborador || ''));   // nome completo do cadastro, nunca o primeiro nome
  const js = (v) => cgEsc(JSON.stringify(v));
  const hoje = cgHojeIso();
  const lida = (() => {
    if (!RH.lidaEm) return '<span style="color:var(--farol-perto);font-weight:700;">planilha sem data de leitura</span>';
    const d = new Date(RH.lidaEm), dias = Math.floor((Date.now() - d.getTime()) / 86400000);
    return `<span title="${dias > 7 ? `há ${dias} dias: o que mudou depois não está aqui` : ''}" style="${dias > 7 ? 'color:var(--farol-fora);font-weight:700;' : 'color:var(--tx-4);'}">planilha lida ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })}</span>`;
  })();
  const ativos = RH.colab.filter((c) => c.situacao_base !== 'HISTORICO');
  const histC = RH.colab.filter((c) => c.situacao_base === 'HISTORICO' && n(c.a_descontar_historico) > 0);
  const P = RH_PESSOA && RH.colab.some((c) => c.colaborador === RH_PESSOA) ? RH_PESSOA : null;
  const cP = P ? RH.colab.find((c) => c.colaborador === P) : null;
  const soP = (arr) => P ? arr.filter((r) => r.colaborador === P) : arr;
  // 27/11/2026 [dono] (17:44: "já tínhamos definido que os antigos ficariam apenas para consulta"): a tela mostra só 3 coisas —
  // o desconto de cada folha, o parcelado por pessoa (ativos) e o Histórico (só consulta), recolhido no fim. Sem abas.
  RH_ABA = 'ativos';
  // 03/12/2026 [dono] (13:24, fila pessoas-descontos rodada 1: "uma opção de escolher a pessoa e aparecer o detalhes das parcelas delas,
  // com valor data e status, parcela por parcela"): seletor de pessoa no alto; escolhida, cada empréstimo abre parcela por parcela
  const pesSel = [...ativos.filter((c) => n(c.a_descontar) > 0), ...histC].sort((a, b) => cgNome(a.nome_completo || a.colaborador).localeCompare(cgNome(b.nome_completo || b.colaborador)));
  const abas = `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px;"><label style="font-size:13px;">Pessoa <select id="rhPessoaSel" onchange="rhIr('pessoaSel', this.value)" style="padding:6px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);font:inherit;">
      <option value="">todas</option>${pesSel.map((c) => `<option value="${cgEsc(c.colaborador)}"${P === c.colaborador ? ' selected' : ''}>${NC(c)}</option>`).join('')}</select></label><span style="margin-left:auto;font-size:12px;">${lida}</span></div>
    ${P ? `<div style="margin:0 0 10px;"><button type="button" class="preset-btn active" onclick="rhIr('pessoa',null)">${cgEsc(cgNome(cP.nome_completo || P))} ✕</button></div>` : ''}`;
  const titulo = '<h2 style="margin-top:0;">Descontos em folha</h2>';

  const histHtml = () => {
    if (!histC.length) return '';
    const H = RH.hist, tot = histC.reduce((a, c) => a + n(c.a_descontar_historico), 0);
    const pessoa = (c) => H.filter((h) => h.colaborador === c.colaborador);
    let h = `<details style="margin-top:18px;"${P && histC.some((c) => c.colaborador === P) ? ' open' : ''}><summary class="section-label" style="cursor:pointer;">Histórico (só consulta) · ${histC.length} ${histC.length === 1 ? 'pessoa que saiu' : 'pessoas que saíram'}</summary>
      <div id="tabelaRhHist" style="overflow-x:auto;"><table><thead><tr><th>Nome completo</th><th>Ficou devendo</th><th>Último desconto pago</th><th>Quem emprestou</th></tr></thead><tbody>`;
    histC.forEach((c) => {
      const L = pessoa(c), ult = L.map((x) => x.ultimo_pago).filter(Boolean).sort().pop();
      const cred = [...new Set(L.filter((x) => n(x.a_descontar) > 0).map((x) => x.credor === 'EMPRESA' ? 'empresa' : cgNome(x.credor)))].join(', ');
      const ab = P === c.colaborador;
      h += `<tr style="cursor:pointer;${ab ? 'background:var(--surface-2);' : ''}" onclick='rhIr("pessoa",${js(c.colaborador)})'><td>${ab ? '▾ ' : '▸ '}${NC(c)}</td><td>${R(c.a_descontar_historico)}</td><td>${ult ? cgData(ult) : '—'}</td><td>${cgEsc(cred || '—')}</td></tr>`;
      if (ab) h += `<tr><td colspan="4"><table style="font-size:12.5px;"><thead><tr><th>Empréstimo</th><th>Data</th><th>Valor</th><th>Descontado</th><th>Ficou</th><th>Último pago</th></tr></thead><tbody>
        ${L.sort((a, b) => n(b.a_descontar) - n(a.a_descontar)).map((x) => `<tr style="${n(x.a_descontar) > 0 ? '' : 'color:var(--tx-4);'}"><td>${cgEsc(x.descricao || '')}${x.credor && x.credor !== 'EMPRESA' ? ` <span style="font-size:11px;color:var(--tx-4);">de ${cgEsc(cgNome(x.credor))}</span>` : ''}</td>
          <td>${cgData(x.data_concessao)}</td><td>${R(x.valor_total)}</td><td>${R(x.descontado)}</td><td>${n(x.a_descontar) ? R(x.a_descontar) : 'quitado'}</td><td>${x.ultimo_pago ? cgData(x.ultimo_pago) : '—'}</td></tr>`).join('')}</tbody></table></td></tr>`;
    });
    h += `</tbody><tfoot><tr class="liq"><td>Total</td><td>${R(tot)}</td><td></td><td></td></tr></tfoot></table></div></details>`;
    // 06/11/2026 (dono): "pode tirar esses avisos de falta parcela" — o histórico é só consulta, sem conferência de parcelas
    return h;
  };

  // ---------------- aba Em dia (ativos) ----------------
  const aberto = soP(RH.aberto);
  const dias = [...new Set(RH.aberto.map((r) => String(r.data_desconto).slice(0, 10)))].sort();
  const prox = dias.find((d) => d >= hoje) || dias[dias.length - 1] || null;
  const dia = RH_DIA && dias.includes(RH_DIA) ? RH_DIA : prox;
  const mesPag = dia ? dia.slice(0, 7) + '-01' : null;
  const pidP = cP ? cP.pessoa_id : null;
  const confDia = (RH.conf || []).filter((x) => String(x.mes_pagamento).slice(0, 10) === mesPag && (!P || x.pessoa_id === pidP));
  const naoBate = confDia.filter((x) => x.situacao === 'DIFERENTE');
  const doDia = aberto.filter((r) => String(r.data_desconto).slice(0, 10) === dia);
  const totDia = doDia.reduce((a, r) => a + n(r.valor), 0), pesDia = new Set(doDia.map((r) => r.colaborador)).size;
  const ativosP = P ? ativos.filter((c) => c.colaborador === P) : ativos.filter((c) => n(c.a_descontar) > 0);
  const falta = ativosP.reduce((a, c) => a + n(c.a_descontar), 0), ultima = ativosP.map((c) => c.quitacao_prevista).filter(Boolean).sort().pop();
  const depAll = soP(RH.dep || []), depAb = depAll.filter((d) => d.status !== 'PAGO');
  // 06/11/2026 (dono 12:54): só o futuro aberto na planilha — o que se repassa a quem emprestou conforme desconta
  const credor = RH.credor.filter((c) => n(c.a_reembolsar) > 0), devolver = credor.reduce((a, c) => a + n(c.a_reembolsar), 0);
  const situacaoConf = !confDia.length ? (dia && dia <= hoje ? '' : 'a conferir quando o pagamento entrar')
    : naoBate.length ? `<span style="color:var(--farol-fora);font-weight:700;">✗ ${naoBate.length} não ${naoBate.length === 1 ? 'bate' : 'batem'}</span>`
    : confDia.every((x) => x.situacao === 'CONFERE') ? '<span style="color:var(--farol-ok);font-weight:700;">✓ bate com o pagamento</span>' : 'previsto';
  let h = `${titulo}${abas}`;
  if (!P) h += rhValesNovosHtml();
  h += rhPorFolhaHtml(P);
  // Bloco 3: quem deve (o seletor da tela)
  // o depósito da Rita não é parcela de folha; e só o empréstimo com parcela aberta (dono 06/11 12:54: o passado é só consulta)
  const chavesAbertas = new Set(RH.aberto.map((r) => r.chave));
  const dvA = RH.diverg.filter((d) => d.situacao_base === 'ATIVO' && d.forma !== 'DEPOSITO' && chavesAbertas.has(d.chave));
  // 06/11/2026 (RH, dono): a coluna Situação saiu — a diferença da planilha era de parcelas já pagas (Alyson), o futuro está certo
  const sit = (c) => { const D = dvA.filter((d) => d.colaborador === c.colaborador); if (!D.length) return '<span style="color:var(--farol-ok);">em dia</span>';
    const fp = D.filter((d) => d.tipo === 'FALTA PARCELA').reduce((a, d) => a + n(d.diferenca), 0), pm = D.filter((d) => d.tipo !== 'FALTA PARCELA').reduce((a, d) => a + Math.abs(n(d.diferenca)), 0);
    return [fp ? `<span style="color:var(--farol-perto);" title="sobrou valor sem parcela lançada: ninguém está cobrando">falta parcela ${R(fp)}</span>` : '', pm ? `<span style="color:var(--farol-perto);" title="quase sempre vale replanejado com a parcela antiga ainda na planilha">parcela a mais ${R(pm)}</span>` : ''].filter(Boolean).join('<br>'); };
  const quem = ativos.filter((c) => n(c.a_descontar) > 0);
  // 27/11 [dono]: o total parcelado de cada um (vw_rh_desconto_total_pessoa): total · já descontado · saldo · parcelas · próximo desconto
  const TP = new Map((RH.totPes || []).map((x) => [x.colaborador, x]));
  h += `<div class="section-label">Quem deve: o total parcelado de cada um</div><div id="tabelaRhColab" style="overflow-x:auto;"><table><thead><tr><th>Nome completo</th><th>Valor total</th><th>Descontado neste parcelamento</th><th>Saldo devedor</th><th>Parcelas</th><th>Próximo desconto</th><th>Última</th></tr></thead><tbody>
    ${quem.map((c) => { const ab = P === c.colaborador, t0 = TP.get(c.colaborador) || {};
      // 27/11 20:00 (dono: "coloca em parcelas qual é e quantas falta, tipo 3/4... 2/5"): a próxima / o total, e quantas faltam
      const parc = t0.parcelas_pagas != null ? (n(t0.parcelas_a_pagar) ? `<b>${n(t0.parcelas_pagas) + 1}/${n(t0.parcelas_pagas) + n(t0.parcelas_a_pagar)}</b> <span style="font-size:12px;color:var(--tx-4);">faltam ${n(t0.parcelas_a_pagar)}</span>` : `${n(t0.parcelas_pagas)}/${n(t0.parcelas_pagas)} quitado`) : n(c.parcelas_abertas) + ' a pagar';
      let t = `<tr style="cursor:pointer;${ab ? 'background:var(--surface-2);' : ''}" onclick='rhIr("pessoa",${js(c.colaborador)})' title="${ab ? 'clique para soltar' : 'clique para a tela falar só desta pessoa'}">
        <td>${ab ? '▾ ' : '▸ '}${NC(c)}${c.onde === 'POR FORA' ? ' <span style="font-size:11px;color:var(--tx-4);">por fora</span>' : ''}</td><td>${t0.valor_total != null ? R(t0.valor_total) : '—'}</td><td>${t0.ja_descontado != null ? R(t0.ja_descontado) : '—'}</td>
        <td><b>${R(t0.saldo_devedor != null ? t0.saldo_devedor : c.a_descontar)}</b></td><td>${parc}</td><td>${cgData(t0.proximo_desconto || c.proximo_desconto)}${t0.proxima_parcela != null ? ' · ' + R(t0.proxima_parcela) : ''}</td><td>${mesTxt(c.quitacao_prevista)}</td></tr>`;
      if (ab) { const E = [...new Set(RH.aberto.filter((r) => r.colaborador === c.colaborador).map((r) => r.chave))].map((k) => RH.aberto.filter((r) => r.chave === k && r.colaborador === c.colaborador));
        t += `<tr><td colspan="7"><div class="caption-label" style="text-align:left;margin:2px 0;">Empréstimos de ${NC(c)}</div><table style="font-size:12.5px;"><thead><tr><th>Empréstimo</th><th>Emprestado</th><th>Já descontado</th><th>Parcelas que faltam</th><th>Falta</th><th>Próxima</th><th>Última</th></tr></thead><tbody>
          ${E.map((L) => { const k = L[0].chave, e = (RH.emp && RH.emp.get(k)) || {}, pg = (RH.pagos || []).filter((x) => x.emprestimo === k);   // (colspan 7)
            return `<tr><td>${cgEsc(L[0].descricao || '')}${L[0].credor && L[0].credor !== 'EMPRESA' ? ` <span style="font-size:11px;color:var(--tx-4);">de ${cgEsc(cgNome(L[0].credor))}</span>` : ''}</td>
            <td>${e.valor_total != null ? R(e.valor_total) : '—'}${e.data_concessao ? `<div style="font-size:11px;color:var(--tx-4);">em ${cgData(e.data_concessao)}</div>` : ''}</td>
            <td>${R(pg.reduce((a, x) => a + n(x.valor), 0))}<div style="font-size:11px;color:var(--tx-4);">${pg.length} ${pg.length === 1 ? 'parcela' : 'parcelas'}</div></td>
            <td>${L.length}${L[0].parcelas_total ? ` (de ${L[0].parcelas_total})` : ''}</td><td>${R(L.reduce((a, r) => a + n(r.valor), 0))}</td><td>${cgData(L[0].data_desconto)}</td><td>${cgData(L[L.length - 1].data_desconto)}</td></tr>
            <tr><td colspan="7" style="white-space:normal;font-size:12px;padding-top:0;">${rhSaidaHtml(k, e, L[0])}${rhParcelasHtml(e, L, pg)}</td></tr>`; }).join('')}</tbody></table>${rhJaDescontadoHtml(c.colaborador)}</td></tr>`; }
      return t; }).join('')}
    </tbody><tfoot><tr class="liq"><td>Total · ${quem.length} ${quem.length === 1 ? 'pessoa' : 'pessoas'}</td><td>${R(quem.reduce((a, c) => a + n((TP.get(c.colaborador) || {}).valor_total), 0))}</td><td>${R(quem.reduce((a, c) => a + n((TP.get(c.colaborador) || {}).ja_descontado), 0))}</td><td>${R(quem.reduce((a, c) => a + n((TP.get(c.colaborador) || {}).saldo_devedor != null ? TP.get(c.colaborador).saldo_devedor : c.a_descontar), 0))}</td><td></td><td></td><td></td></tr></tfoot></table></div>`;

  // Bloco 4: depósitos da Rita (Vales Cidadão) — ela deposita na conta, não sai da folha
  // 12/11/2026 (usabilidade): sem deposito em aberto, o bloco fica recolhido
  if (depAll.length) h += `<details${depAb.length ? ' open' : ''}><summary class="section-label" style="cursor:pointer;">Depósitos da Rita (Vales Cidadão)${depAb.length ? '' : ' · nada em aberto'}</summary><div id="tabelaRhDeposito" style="overflow-x:auto;"><table><thead><tr><th>Data</th><th>Nome completo</th><th>Valor</th><th>Situação</th></tr></thead><tbody>
    ${depAll.map((d) => `<tr><td>${cgData(d.data_deposito)}</td><td>${NC(d)}</td><td>${R(d.valor)}</td><td>${d.status === 'PAGO' ? '<span style="color:var(--farol-ok);">✓ depositou</span>' : (String(d.data_deposito).slice(0, 10) < hoje ? '<span style="color:var(--farol-perto);font-weight:700;">aguardando (passou da data)</span>' : 'aguardando')}</td></tr>`).join('')}</tbody><tfoot><tr class="liq"><td>Total</td><td>${depAll.length} ${depAll.length === 1 ? 'depósito' : 'depósitos'}</td><td>${R(depAll.reduce((a, d) => a + n(d.valor), 0))}</td><td>${depAb.length ? R(depAb.reduce((a, d) => a + n(d.valor), 0)) + ' aguardando' : ''}</td></tr></tfoot></table></div></details>`;

  // Bloco 5: devolver a quem emprestou (só quando há o que devolver; o detalhe abre no clique)
  if (credor.length && !P) h += `<div class="section-label">A repassar a quem emprestou</div><div id="tabelaRhCredor" style="overflow-x:auto;"><table><thead><tr><th>Quem emprestou</th><th>Emprestado</th><th>A repassar (conforme desconta)</th></tr></thead><tbody>
    ${credor.map((c) => { const ab = RH_CREDOR === c.credor;
      let t = `<tr style="cursor:pointer;" onclick='rhIr("credor",${js(c.credor)})'><td>${ab ? '▾ ' : '▸ '}${cgEsc(cgNome(c.credor))}</td><td>${R(c.emprestado)}</td><td style="font-weight:700;">${R(c.a_reembolsar)}</td></tr>`;
      if (ab) t += `<tr><td colspan="3"><table style="font-size:12.5px;"><thead><tr><th>Funcionário</th><th>O quê</th><th>Falta descontar (a repassar)</th></tr></thead><tbody>
        ${RH.credorDet.filter((d) => d.credor === c.credor && n(d.a_reembolsar) > 0).map((d) => { const pc = RH.colab.find((x) => x.colaborador === d.colaborador) || d;
          return `<tr><td>${NC(pc)}</td><td>${cgEsc(d.descricao || '')} <span style="font-size:11px;color:var(--tx-4);">${cgData(d.data_concessao)}</span></td><td>${R(d.a_reembolsar)}</td></tr>`; }).join('')}</tbody></table></td></tr>`;
      return t; }).join('')}</tbody><tfoot><tr class="liq"><td>Total</td><td>${R(credor.reduce((a, c) => a + n(c.emprestado), 0))}</td><td>${R(devolver)}</td></tr></tfoot></table></div>`;
  h += histHtml();
  alvo.innerHTML = h;
}

// ---------------------------------------------------------------- Acertos dos motoboys
// 30/10/2026 (dono): "Vamos começar a registrar os acertos da Hellen pra chegar na conta correta". Só registra o que já foi feito no Pix;
// não é a tela do Pagar Motoboys. Proposta: contexto/propostas-telas/2026-10-30-acertos-motoboys.md. A pessoa é o id_entregador, nunca o nome.
const MB_MOTIVOS = ['Pedido não achado', 'Refrigerante', 'Comida de pedido cancelado', 'Acerto de outro dia'];
const mbDataSP = (delta) => { const d = new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) + 'T12:00:00'); d.setDate(d.getDate() + delta); return d.toLocaleDateString('sv-SE'); };
const MB = { dia: mbDataSP(-1), de: mbDataSP(-30), ate: mbDataSP(0), opcoes: null, lista: null, erro: null, semAcesso: false, chave: '', sentido: null, valor: '', motivo: '', cancelando: null, motivoCancela: '', enviando: false };
const mbAlvo = () => document.getElementById('view-macertos');
const mbNumero = (t) => { t = String(t).trim(); return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
async function mbLerDia() {
  MB.opcoes = null;
  const r = await trRpcSeguro('motoboy_do_dia', { p_dia: MB.dia });
  if (r.ok) { MB.opcoes = await r.json(); return; }
  const m = await trErroDe(r);
  if (/permiss/i.test(m)) MB.semAcesso = true; else MB.erro = m;
}
async function mbLerLista() {
  try { MB.lista = await consultarTudo(`motoboy_acerto?select=*&dia=gte.${MB.de}&dia=lte.${MB.ate}&order=lancado_em.desc`); MB.erro = null; }
  catch (e) { MB.erro = e.message; }
}
async function entrarMotoboyAcertos() {
  await pesLojaPreparar();
  const alvo = mbAlvo(); if (!alvo) return;
  alvo.innerHTML = '<div class="contexto">Lendo os acertos…</div>';
  MB.semAcesso = false; MB.erro = null;
  await mbLerLista();
  await mbLerDia();
  mbRender();
}
function mbMudarDia(v) { if (!v) return; MB.dia = v; MB.chave = ''; mbLerDia().then(mbRender); }
function mbMudarPeriodo(campo, v) { if (!v) return; MB[campo] = v; mbLerLista().then(mbRender); }
function mbMarcar(campo, v) { MB[campo] = v; mbRender(); }
function mbRender() {
  const alvo = mbAlvo(); if (!alvo) return;
  if (MB.semAcesso) { alvo.innerHTML = '<div class="contexto">Nada para mostrar — este login não vê dados de pessoal.</div>'; return; }
  const loja = pesLojaVista(), daLoja = (x) => !loja || x.unidade === loja;
  const ops = (MB.opcoes || []).filter(daLoja), V = (MB.lista || []).filter(daLoja), vivos = V.filter((x) => !x.cancelado_em);
  const soma = (f) => vivos.filter(f).reduce((a, x) => a + cgN(x.valor), 0);
  const bt = (on, txt, click) => `<button type="button" class="preset-btn${on ? ' active' : ''}" onclick="${click}">${txt}</button>`;
  const rot = 'style="display:block;font-size:12px;color:var(--tx-3);margin-bottom:4px;"';
  alvo.innerHTML = `<h2 style="margin:0 0 12px;">Acertos dos motoboys</h2>
    ${MB.erro ? `<div class="contexto" style="color:var(--farol-fora);">✗ Não consegui ler: ${cgEsc(MB.erro)}</div>` : ''}
    <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end;margin-bottom:10px;">
      <div><label for="mbDia" ${rot}>Dia do trabalho</label><input id="mbDia" type="date" max="${mbDataSP(0)}" value="${MB.dia}" onchange="mbMudarDia(this.value)"></div>
      <div style="min-width:280px;flex:1;"><label for="mbQuem" ${rot}>Motoboy</label><select id="mbQuem" style="width:100%;" onchange="MB.chave=this.value">
        <option value="">${MB.opcoes === null ? 'Sem lista deste dia' : ops.length ? 'Escolha' : 'Nenhuma entrega neste dia'}</option>
        ${ops.map((o) => { const k = `${o.id_entregador}|${o.unidade}`; return `<option value="${cgEsc(k)}"${MB.chave === k ? ' selected' : ''}>${cgEsc(cgNome(o.motoboy))} · ${cgEsc(o.unidade)} · ${cgN(o.entregas)} entregas · ${cgR(o.taxas)}</option>`; }).join('')}</select></div>
      <div><span ${rot}>O que foi feito</span>${bt(MB.sentido === -1, 'Descontou', "mbMarcar('sentido',-1)")} ${bt(MB.sentido === 1, 'Pagou a mais', "mbMarcar('sentido',1)")}</div>
      <div><label for="mbValor" ${rot}>Valor</label><input id="mbValor" type="text" inputmode="decimal" value="${cgEsc(MB.valor)}" style="width:90px;text-align:right;" oninput="MB.valor=this.value"></div>
    </div>
    <div style="margin-bottom:6px;"><label for="mbMotivo" ${rot}>Motivo</label><input id="mbMotivo" type="text" maxlength="300" value="${cgEsc(MB.motivo)}" style="width:100%;" oninput="MB.motivo=this.value"></div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:16px;">${MB_MOTIVOS.map((m) => bt(MB.motivo === m, m, `mbMarcar('motivo','${m}')`)).join('')}
      <button type="button" class="preset-btn active" style="margin-left:auto;" onclick="mbLancar()"${MB.enviando ? ' disabled' : ''}>Registrar acerto</button></div>
    <div class="cards"><div class="card neutral"><div class="card-lbl">Descontado</div><div class="card-val">${cgR(Math.abs(soma((x) => cgN(x.valor) < 0)))}</div></div>
      <div class="card neutral"><div class="card-lbl">Pago a mais</div><div class="card-val">${cgR(soma((x) => cgN(x.valor) > 0))}</div></div></div>
    <div style="display:flex;gap:12px;align-items:flex-end;margin:6px 0 10px;"><div><label for="mbDe" ${rot}>Dia de</label><input id="mbDe" type="date" value="${MB.de}" onchange="mbMudarPeriodo('de',this.value)"></div>
      <div><label for="mbAte" ${rot}>até</label><input id="mbAte" type="date" value="${MB.ate}" onchange="mbMudarPeriodo('ate',this.value)"></div></div>
    ${V.length ? `<div id="tabelaMbAcertos" style="overflow-x:auto;"><table><thead><tr><th>Dia</th><th>Motoboy</th><th>Loja</th><th style="text-align:right;">Valor</th><th>Motivo</th><th>Quem lançou</th><th>Quando</th><th></th></tr></thead><tbody>${V.map(mbLinha).join('')}</tbody></table></div>`
      : `<div class="contexto">${MB.lista === null ? 'Lendo…' : 'Nenhum acerto neste período.'}</div>`}`;
}
function mbLinha(x) {
  const risco = x.cancelado_em ? 'text-decoration:line-through;color:var(--tx-4);' : '';
  const quem = (e) => cgEsc(cgNome(String(e || '').split('@')[0]));
  const hora = (t) => new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const fim = x.cancelado_em ? `<span style="font-size:12px;color:var(--tx-3);white-space:normal;">cancelado por ${quem(x.cancelado_por)} em ${hora(x.cancelado_em)}: ${cgEsc(x.motivo_cancelamento)}</span>`
    : MB.cancelando === x.id ? `<input id="mbCancMotivo" type="text" maxlength="300" placeholder="Motivo do cancelamento" value="${cgEsc(MB.motivoCancela)}" style="width:180px;" oninput="MB.motivoCancela=this.value"> <button type="button" class="preset-btn active" onclick="mbCancelar(${x.id})">Confirmar</button> <button type="button" class="preset-btn" onclick="MB.cancelando=null;mbRender()">Voltar</button>`
    : `<button type="button" class="preset-btn" onclick="MB.cancelando=${x.id};MB.motivoCancela='';mbRender()">Cancelar</button>`;
  return `<tr><td style="${risco}">${cgData(x.dia)}</td><td style="${risco}">${cgEsc(cgNome(x.motoboy))}</td><td style="${risco}">${cgEsc(x.unidade)}</td><td style="text-align:right;${risco}">${cgR(x.valor)}</td><td style="white-space:normal;${risco}">${cgEsc(x.motivo)}</td><td style="${risco}">${quem(x.lancado_por)}</td><td style="${risco}">${hora(x.lancado_em)}</td><td>${fim}</td></tr>`;
}
async function mbLancar() {
  if (MB.enviando) return;
  const o = (MB.opcoes || []).find((x) => `${x.id_entregador}|${x.unidade}` === MB.chave), v = mbNumero(MB.valor), motivo = MB.motivo.trim();
  const falta = !o ? 'escolha o motoboy' : !MB.sentido ? 'marque Descontou ou Pagou a mais' : !(v > 0) ? 'digite o valor' : !motivo ? 'diga o motivo' : '';
  if (falta) return avisoAcao('erro', `✗ Não registrou: ${falta}.`);
  MB.enviando = true; mbRender();
  avisoAcao('enviando', 'Registrando o acerto…');
  const r = await trRpcSeguro('motoboy_acerto_lancar', { p_dia: MB.dia, p_id_entregador: o.id_entregador, p_motoboy: o.motoboy, p_unidade: o.unidade, p_valor: MB.sentido * v, p_motivo: motivo });
  MB.enviando = false;
  if (!r.ok) { avisoAcao('erro', `✗ Não registrou: ${await trErroDe(r)}.`, mbLancar); mbRender(); return; }
  avisoAcao('ok', `✓ Registrado: ${cgNome(o.motoboy)}, ${MB.sentido < 0 ? 'descontou' : 'pagou a mais'} ${cgR(v)}, dia ${cgData(MB.dia)} — às ${avisoHora()}.`);
  MB.chave = ''; MB.sentido = null; MB.valor = ''; MB.motivo = '';
  await mbLerLista(); mbRender();
}
async function mbCancelar(id) {
  const m = MB.motivoCancela.trim();
  if (m.length < 3) return avisoAcao('erro', '✗ Não cancelou: diga o motivo do cancelamento.');
  avisoAcao('enviando', 'Cancelando o acerto…');
  const r = await trRpcSeguro('motoboy_acerto_cancelar', { p_id: id, p_motivo: m });
  if (!r.ok) return avisoAcao('erro', `✗ Não cancelou: ${await trErroDe(r)}.`, () => mbCancelar(id));
  avisoAcao('ok', `✓ Acerto cancelado — às ${avisoHora()}.`);
  MB.cancelando = null; await mbLerLista(); mbRender();
}

// ---------- SEGURO DE VIDA (RH, 13/11/2026; proposta 2026-11-13-rh-seguro-vida.md) ----------
// Pedido do dono (12/11 13:31): todo mês, quem está na Capemisa × funcionários ativos e motoboys com contrato rodando.
// RLS pode_ver_pessoal().
// v2 (25/11/2026; proposta 2026-11-25-rh-seguro-vida-v2.md; dono 24/11 13:30: "ordenar as colunas, atualizar com as novas
// regras que definimos, podia ter um botão de conferencia pra Hellen aprovar e vc já disparar o email"; livro
// chat-frente-rh/respostas/capemisa-hellen-aprova-robo-envia): colunas ordenáveis, faixa do Jaison, chips do "rodando sem
// contrato" e o botão "Conferido, pode enviar" (rpc rh_seguro_envio_aprovar; quem envia é o robô, seguro_capemisa.py --enviar).
let SEG = null, SEG_F = { apolice: null, acao: 'acao' }, SEG_S = { col: null, dir: 1 };
const SEG_PASTA = 'https://drive.google.com/drive/folders/1ZBQgb48DbVTb7we-vJwpAfDsw1gJEGg5';
const SEG_COR = { 'Certo': 'var(--farol-ok)', 'Incluir no seguro': 'var(--farol-perto)', 'Tirar do seguro': 'var(--farol-fora)',
  'Conferir': 'var(--amber-2)', 'Rodando sem contrato': 'var(--farol-fora)' };
const SEG_ORDEM_ACAO = { 'Incluir no seguro': 1, 'Tirar do seguro': 2, 'Conferir': 3, 'Rodando sem contrato': 4, 'Certo': 5 };
async function entrarPesSeguro() {
  const alvo = document.getElementById('view-pseguro');
  if (!alvo) return;
  alvo.innerHTML = '<div class="contexto">Carregando o seguro de vida...</div>';
  try {
    const [res, lin, env] = await Promise.all([
      consultarTudo('vw_rh_seguro_resumo?select=*&order=apolice_nome'),
      consultarTudo('vw_rh_seguro_conferencia?select=competencia,apolice_nome,nome,tipo,acao_texto,motivo,data_mov,certificado,desde,entregas_30d,falta_dado,gerado_em&order=apolice_nome,nome,certificado'),
      consultarTudo('rh_seguro_envio?select=competencia,aprovado_por,aprovado_em,enviado_em,enviado_por,resultado').catch(() => [])]);
    SEG = { res, lin, env: env || [] };
  } catch (e) {
    alvo.innerHTML = `<div class="contexto" style="border-color:var(--farol-fora);">Não consegui carregar o seguro de vida: ${cgEsc(e.message)}</div>`;
    return;
  }
  segRender();
}
function segFiltrar(campo, v) { SEG_F[campo] = SEG_F[campo] === v ? (campo === 'acao' ? 'todos' : null) : v; segRender(); }
function segOrdenar(col) { SEG_S = SEG_S.col === col ? { col, dir: -SEG_S.dir } : { col, dir: 1 }; segRender(); }
const segDataHora = (t) => t ? new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '—';
// o "rodando sem contrato" diz o que fazer pelo começo do motivo (REATIVAR / AVISAR O ALEJO / AVULSO)
function segMotivoHtml(m) {
  const t = String(m || '');
  const chip = (cor, txt) => `<span style="display:inline-block; border:1px solid ${cor}; color:${cor}; border-radius:10px; padding:0 8px; font-size:11.5px; font-weight:700; margin-right:6px;">${txt}</span>`;
  let mm;
  if ((mm = t.match(/^REATIVAR:\s*/i))) return chip('var(--farol-ok)', 'reativar contrato') + cgEsc(t.slice(mm[0].length));
  if ((mm = t.match(/^AVISAR O ALEJO:\s*/i))) return chip('var(--farol-perto)', 'aviso ao Alejo') + cgEsc(t.slice(mm[0].length));
  if (/^AVULSO/i.test(t)) return chip('var(--tx-4)', 'avulso') + cgEsc(t.replace(/^AVULSO\s*(\([^)]*\))?\s*:?\s*/i, ''));
  return cgEsc(t);
}
// o que vai na planilha: quem tem dado faltando fica para a próxima
const segVaiNaPlanilha = (x) => !x.falta_dado;
function segEnvioHtml(comp) {
  const e = (SEG.env || []).find((x) => String(x.competencia).slice(0, 10) === comp) || {};
  const L = (SEG.lin || []).filter((x) => String(x.competencia).slice(0, 10) === comp);
  const entram = L.filter((x) => x.acao_texto === 'Incluir no seguro' && segVaiNaPlanilha(x)).length;
  const saem = L.filter((x) => x.acao_texto === 'Tirar do seguro' && segVaiNaPlanilha(x)).length;
  if (e.resultado && /^NÃO ENVIADO/i.test(e.resultado))
    return `<div class="contexto" style="text-align:left; border-color:var(--farol-fora); color:var(--farol-fora); font-weight:700;">${cgEsc(e.resultado)}</div>`;
  if (e.enviado_em)
    return `<span style="color:var(--farol-ok); font-weight:700;">✓ Enviado ao Milton em ${segDataHora(e.enviado_em)}</span>${e.resultado ? ` <span style="color:var(--tx-4); font-size:12px;">· ${cgEsc(e.resultado)}</span>` : ''}`;
  if (e.aprovado_em)
    return `<span style="color:var(--farol-ok); font-weight:700;">✓ Aprovado por ${cgEsc(e.aprovado_por || '')} em ${segDataHora(e.aprovado_em)}: o robô envia ao Milton na próxima rodada (07:40)</span>`;
  return `<button id="segAprovar" class="preset-btn" style="background:var(--serie-3); border-color:var(--serie-3); color:var(--tx-creme); font-weight:700;"
      onclick="segAprovar('${comp}', ${entram}, ${saem}, this)">Conferido, pode enviar</button>`;
}
async function segAprovar(comp, entram, saem, bt) {
  const mmaa = comp.slice(5, 7) + '/' + comp.slice(0, 4);
  if (!confirm(`Enviar ao Milton (14 Bis) a movimentação de ${mmaa}: entram ${entram}, saem ${saem}?`)) return;
  const txt = bt.textContent; bt.disabled = true; bt.textContent = 'enviando…';
  const ir = () => fetch(`${SUPABASE_URL}/rest/v1/rpc/rh_seguro_envio_aprovar`, { method: 'POST', headers: rmbHeaders(), body: JSON.stringify({ p_competencia: comp }) });
  let r;
  try { r = await ir(); if (await rmbRenovarSeExpirado(r)) r = await ir(); }
  catch (e) { bt.disabled = false; bt.textContent = txt; avisoAcao('erro', '✗ Não deu: ' + e.message, () => segAprovar(comp, entram, saem, bt)); return; }
  if (!r.ok) {
    const t = await r.text(); let m = t; try { m = JSON.parse(t).message || t; } catch (e) {}
    bt.disabled = false; bt.textContent = txt;
    avisoAcao('erro', '✗ Não deu: ' + String(m).slice(0, 160), () => segAprovar(comp, entram, saem, bt)); return;
  }
  const res = String(await r.json().catch(() => '')).replace(/"/g, '');
  avisoAcao('ok', res === 'JA_ENVIADO' ? `✓ A movimentação de ${mmaa} já tinha sido enviada — às ${avisoHora()}.`
    : `✓ Aprovado às ${avisoHora()}: o robô envia ao Milton na próxima rodada (07:40).`);
  await entrarPesSeguro();
}
// 09/12/2026 (Telas, 12 pontos: os nomes ficavam escritos neste arquivo, que é público no Pages): os motoboys da lista do
// Jaison vêm do banco (vw_rh_seguro_conferencia, trava pode_ver_pessoal) — os que o robô deixou no seguro ou manda incluir
function segMotoboysLista(L, comp) {
  const nomes = (L || []).filter((x) => String(x.competencia).slice(0, 10) === comp && x.tipo === 'MOTOBOY'
      && (x.acao_texto === 'Certo' || x.acao_texto === 'Incluir no seguro'))
    .map((x) => String(x.nome || '').split(/\s+/).slice(0, 2).join(' ')).sort();
  if (!nomes.length) return '';
  const lista = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
  return ` — hoje ${nomes.length}: ${cgEsc(lista)}`;
}
function segRender() {
  const alvo = document.getElementById('view-pseguro');
  if (!alvo || !SEG) return;
  const n = (v) => Number(v) || 0;
  const L = SEG.lin || [];
  const r0 = (SEG.res || [])[0] || (L[0] || {});
  const compIso = r0.competencia ? String(r0.competencia).slice(0, 10) : null;
  const comp = compIso ? `${compIso.slice(5, 7)}/${compIso.slice(0, 4)}` : '—';
  const quando = segDataHora(r0.gerado_em);
  let h = `<h2>Seguro de vida</h2>
    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
      <div class="caption-label" style="text-align:left;">Relação da Capemisa de ${comp}, conferida em ${quando} · <a href="${SEG_PASTA}" target="_blank" rel="noopener">planilha do mês ›</a></div>
      ${L.length && compIso ? segEnvioHtml(compIso) : ''}</div>
    <div class="contexto" style="text-align:left; border-color:var(--info); margin-top:8px;"><b>Motoboy no seguro:</b> só quem está na lista do Jaison (14/11)${segMotoboysLista(L, compIso)}.</div>`;
  if (!L.length) { alvo.innerHTML = h + `<div class="contexto">Nenhuma relação conferida ainda.</div>`; return; }
  // cartões: um por apólice (número = incluir + tirar) e o dos motoboys rodando sem contrato; clicar filtra a lista
  const cartao = (chave, lbl, num, pct) => {
    const sel = SEG_F.apolice === chave;
    return `<div class="card ${num ? 'neg' : 'pos'}" style="cursor:pointer;${sel ? ' outline:2px solid var(--brand); background:var(--surface-2);' : ''}"
      onclick="segFiltrar('apolice', ${cgEsc(JSON.stringify(chave))})" title="${sel ? 'clique para ver todas' : 'clique para filtrar'}">
      <div class="card-lbl">${cgEsc(lbl)}${sel ? ' ✕' : ''}</div><div class="card-val">${num}</div><div class="card-pct">${pct}</div></div>`;
  };
  h += `<div class="cards">` + (SEG.res || []).map((r) => r.apolice
    ? cartao(r.apolice_nome, r.apolice_nome, n(r.incluir) + n(r.tirar) + n(r.conferir), `a mexer · ${n(r.segurados)} segurados · ${n(r.certos)} certos`)
    : cartao(r.apolice_nome, 'Rodando sem contrato', n(r.sem_contrato), 'motoboys fora do seguro')).join('') + `</div>`;
  // filtro por ação (padrão: o que precisa de ação)
  const daApolice = L.filter((x) => !SEG_F.apolice || x.apolice_nome === SEG_F.apolice);
  const conta = (f) => daApolice.filter(f).length;
  const FILTROS = [['acao', 'Precisa de ação', (x) => x.acao_texto !== 'Certo'], ['Incluir no seguro', 'Incluir', (x) => x.acao_texto === 'Incluir no seguro'],
    ['Tirar do seguro', 'Tirar', (x) => x.acao_texto === 'Tirar do seguro'], ['Conferir', 'Conferir', (x) => x.acao_texto === 'Conferir'],
    ['Rodando sem contrato', 'Rodando sem contrato', (x) => x.acao_texto === 'Rodando sem contrato'], ['Certo', 'Certos', (x) => x.acao_texto === 'Certo'],
    ['todos', 'Todos', () => true]];
  h += `<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:10px 0;">`
    + FILTROS.map(([k, rot, f]) => { const q = conta(f); return (q || k === 'acao' || k === 'todos') ? `<button class="preset-btn${SEG_F.acao === k ? ' active' : ''}" onclick="SEG_F.acao='${k}'; segRender();">${rot} · ${q}</button>` : ''; }).join('')
    + (SEG_F.apolice ? `<button class="preset-btn" onclick="segFiltrar('apolice', null)">${cgEsc(SEG_F.apolice)} ✕</button>` : '') + `</div>`;
  const fAt = (FILTROS.find(([k]) => k === SEG_F.acao) || FILTROS[0])[2];
  // ordem: a coluna clicada (de novo inverte); sem clique, Ação (incluir, tirar, conferir, rodando, certo) e Pessoa
  const COLS = [['nome', 'Pessoa'], ['apolice_nome', 'Apólice'], ['acao_texto', 'Ação'], ['motivo', 'Motivo'], ['entregas_30d', 'Entregas 30 dias'], ['falta_dado', 'Falta']];
  const chave = (x, c) => c === 'acao_texto' ? (SEG_ORDEM_ACAO[x.acao_texto] || 9) : c === 'entregas_30d' ? (x.entregas_30d == null ? -1 : n(x.entregas_30d)) : String(x[c] || '');
  const cmp = (a, b, c) => { const va = chave(a, c), vb = chave(b, c); return typeof va === 'number' ? va - vb : va.localeCompare(vb, 'pt-BR'); };
  const vis = daApolice.filter(fAt).sort((a, b) => SEG_S.col ? (cmp(a, b, SEG_S.col) * SEG_S.dir || cmp(a, b, 'nome'))
    : (cmp(a, b, 'acao_texto') || cmp(a, b, 'nome')));
  const seta = (c) => SEG_S.col === c ? (SEG_S.dir > 0 ? ' ▲' : ' ▼') : '';
  h += `<div id="tabelaSeguro"><table><thead><tr>${COLS.map(([c, rot]) => `<th style="cursor:pointer; user-select:none;" onclick="segOrdenar('${c}')" title="clique para ordenar">${rot}${seta(c)}</th>`).join('')}</tr></thead><tbody>`
    + (vis.length ? vis.map((x) => `<tr>
        <td style="font-weight:600;">${cgEsc(x.nome || "")}</td>
        <td>${cgEsc(x.apolice_nome || '')}</td>
        <td style="font-weight:700; color:${SEG_COR[x.acao_texto] || 'var(--tx-3)'};">${cgEsc(String(x.acao_texto || '').toLowerCase())}</td>
        <td style="white-space:normal; font-size:12.5px;">${segMotivoHtml(x.motivo)}</td>
        <td>${x.entregas_30d == null ? '<span style="color:var(--tx-5);">—</span>' : n(x.entregas_30d)}</td>
        <td>${x.falta_dado ? `<span style="display:inline-block; border:1px solid var(--farol-perto); color:var(--farol-perto); border-radius:10px; padding:1px 8px; font-size:12px; white-space:normal;">${cgEsc(x.falta_dado)}</span>` : '<span style="color:var(--tx-5);">—</span>'}</td></tr>`).join('')
      : `<tr><td colspan="6">Ninguém neste filtro.</td></tr>`)
    + `</tbody></table></div>`;
  const faltam = L.filter((x) => x.falta_dado && (x.acao_texto === 'Incluir no seguro' || x.acao_texto === 'Tirar do seguro')).length;
  h += `<div class="caption-label" style="text-align:left; margin-top:6px;">${faltam ? `${faltam} ${faltam === 1 ? 'fica' : 'ficam'} para a próxima: falta dado (CPF, nascimento ou CNPJ). ` : ''}Depois do <b>Conferido, pode enviar</b>, o robô manda a planilha ao Milton com cópia para a Hellen.</div>`;
  alvo.innerHTML = h;
}
