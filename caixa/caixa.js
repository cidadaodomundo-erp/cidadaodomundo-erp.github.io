// Fechamento de Caixas do painel Cidadão do Mundo (cofre de cada loja, contagem, SB → AV, cartão/vale × Rede, PIX ×
// banco e o mergulho do dia). Saiu de docs/dashboard.html em 26/10/2026 (bloco 3 do painel em módulos): MOVIDO, não
// copiado, em dois trechos que aqui ficam em sequência. Carregado pelo dashboard.html e por docs/caixa/index.html, depois
// do nucleo.js (consultarTudo, fmt, pct, rmbSessao, rmbHeaders, trEscH, carregarEmailDono, souODono). MODULO_ATUAL é de
// cada página. Quem mexe aqui: o chat "Telas do painel"; os dados são do chat Financeiro.

// ===================== CONCILIAÇÃO DE CARTÃO (fluxo da Arissa) =============
// Saipos (o que o PDV registrou de cartão e vale) × Rede (o que passou nas
// maquininhas), dia a dia, por loja. Método validado pelo dono em 28/08/2026:
// a régua é o SALDO ACUMULADO — diferença que aparece num dia e desaparece no
// outro é desencontro de horário (madrugada, comanda fechada depois); a que
// aparece e FICA é venda sem par, dinheiro para caçar. O vale-refeição
// (VR/Ticket/Alelo/Pluxee) também passa na maquininha da Rede, então entra.
// entrarConcartao/renderConcartao/renderConcartaoMotoboy sairam em 09/09/2026: a
// tabela diaria virou a linha do dia do Fechamento de Caixas e as pendencias
// (inclusive por motoboy) vivem no mergulho do dia, abrirDiaConcartao.

// Transações de um dia, lado a lado, com pareamento simples por valor + hora
// mais próxima (até 3 h — relógio de maquininha e comanda de salão atrasam).
// O que importa para a Arissa é o que SOBRA sem par: aparece primeiro, em cima.
// Filtro por CAIXA no mergulho (dono, 10/09/2026: "os caixas sao fechados separados;
// a pessoa escolhe o caixa que esta fechando e ve so as pendencias dele"). Linha sem
// caixa (transacao da maquininha sem venda) aparece nos dois.
let CAIXA_DRILL_CX = '';
let CAIXA_DRILL_DADOS = null;
// DINHEIRO = CONTAGEM, por caixa (dono, 10/09/2026 noite: "aparece la em cima o valor
// informado e la embaixo ainda aparece a pendencia"). O que o fechamento do Saipos lancou
// no cofre deixou de ser regua: a Arissa conta a gaveta e digita (enviado + troco); o
// painel compara vendido em dinheiro x enviado, caixa a caixa. Sem contagem = falta contar.
// Nome da forma como o Saipos mostra, para os dois lados baterem linha a linha (10/09/2026
// noite): Rede "crédito Visa" -> "Visa Crédito", "vale Alelo" -> "Alelo"; Saipos com e sem
// acento ("Master Credito") -> "Master Crédito"; "Pago Online" = "Pago iFood Online" (dono).
function formaPadrao(t) {
  const s0 = String(t || '').replace(/\s*\(hora da entrega\)/, '').replace(/\s*·\s*entrega$/, '').trim();
  const low = s0.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const band = b => ({ master: 'Master', visa: 'Visa', elo: 'Elo', amex: 'Amex', alelo: 'Alelo', pluxee: 'Pluxee (Sodexo)', sodexo: 'Pluxee (Sodexo)', vr: 'Vr', ticket: 'Ticket' })[b];
  let m;
  if ((m = low.match(/^(credito|debito)\s+([a-z]+)/))) { const b = band(m[2]); return !b ? s0 : b === 'Amex' ? 'Amex' : b + (m[1] === 'credito' ? ' Crédito' : ' Débito'); }
  if ((m = low.match(/^vale\s+([a-z]+)/))) return band(m[1]) || s0;
  if (/^ben visa vale/.test(low)) return 'Visa';   // 05/11/2026 (Financeiro): "Ben Visa Vale" no Saipos = "vale Visa" na Rede
  if (/^pix qr no banco/.test(low)) return 'Pix QRCode Rede';
  if ((m = low.match(/^(master|visa|elo)\s+(credito|debito)/))) return band(m[1]) + (m[2] === 'credito' ? ' Crédito' : ' Débito');
  if (/^amex/.test(low)) return 'Amex';
  if (/^vr$/.test(low)) return 'Vr';
  if (/^(pluxee|sodexo)/.test(low)) return 'Pluxee (Sodexo)';
  if (/^pago (ifood )?online$/.test(low)) return 'Pago iFood Online';
  if (/^pix qrcode rede/.test(low)) return 'Pix QRCode Rede';
  if (/^pendente|nao cadastrado/.test(low)) return 'Pendente';
  if (/^credito$/.test(low)) return 'Crédito';
  if (/^debito$/.test(low)) return 'Débito';
  if (/^vouchers?$/.test(low)) return 'Vouchers';   // o dono renomeou no plural; "Voucher iFood" (online) é outra forma
  if (/^pix( \(sb\))?$/.test(low)) return 'PIX';   // 02/12: no São Braz a forma nova chama "PIX (SB)"
  return s0;
}
// 02/12/2026 [dono] (12:47, formas novas do Saipos SEM bandeira: Crédito, Débito, PIX, Voucher; antigas e novas convivem): o casamento
// venda × maquininha é pela MODALIDADE quando um dos lados é genérico (mesma régua forma_casa() do banco)
// 02/12/2026 [conserto] (Organizador 12:58): o prazo do vale é UM só em toda a tela — a regra do dono de 26/11 16:17, a mesma da
// vw_caixa_fechamento_diferenca: espera a Rede até 5 dias; no 6º vira pendência
const CAIXA_VALE_DIAS = 5;
function caixaValeVenceu(dia) {
  const hoje = new Date().toLocaleDateString('en-CA');
  return Math.round((new Date(hoje + 'T12:00:00') - new Date(String(dia).slice(0, 10) + 'T12:00:00')) / 864e5) > CAIXA_VALE_DIAS;
}
const CAIXA_GENERICA = { C: 'Crédito', D: 'Débito', V: 'Vouchers' };
function caixaModalidade(f) {
  const p = formaPadrao(f);
  if (/Crédito$/.test(p) || p === 'Amex') return 'C';
  if (/Débito$/.test(p)) return 'D';
  if (/^(Alelo|Pluxee \(Sodexo\)|Ticket|Vr|Visa|Master|Elo|Vouchers)$/.test(p)) return 'V';   // bandeira sozinha só vem de "vale X"
  if (/^(PIX|Pix QRCode Rede|Pix CNPJ)$/.test(p)) return 'P';
  return '';
}
function caixaEhGenerica(f) { const p = formaPadrao(f); return p === 'Crédito' || p === 'Débito' || p === 'Vouchers' || p === 'PIX'; }   // "PIX" (SB) casa com qualquer PIX
// 02/12/2026 [dono] (14:12, AV 01/12 mesa 100: "independente da bandeira, vc deveria ter cruzado"): casa pela MODALIDADE
// (vale com vale, crédito com crédito, débito com débito) — a mesma régua forma_casa() do banco; a mesma bandeira só desempata
function formaCasa(a, b) {
  const x = formaPadrao(a), y = formaPadrao(b);
  if (x === y) return true;
  return !!caixaModalidade(x) && caixaModalidade(x) === caixaModalidade(y);
}
const formaPeso = (a, b) => formaPadrao(a) === formaPadrao(b) ? 0 : formaCasa(a, b) ? 5 : 15;   // desempate: mesma bandeira antes
// TROCO DE ABERTURA (21/10/2026, erro provado com as contagens da Arissa): a gaveta abre com o
// troco que ficou na contagem anterior. Conta certa: enviado = abriu + vendido − ficou, ou seja,
// a venda que chegou = contado (enviado + ficou) − abriu. Sem isso 10, 11 e 12/10 da AV davam
// quebra falsa (+28, +37, −38) e fecham no centavo. Dia sem contagem entre duas contagens é
// "contado junto" com a seguinte (o vendido soma). Contagem anterior a mais de 3 dias não vale
// como abertura (ninguém sabe o que a gaveta tinha): aí a conta continua a antiga.
const CAIXA_ABRIU_MAX_DIAS = 3;
function caixaContagemVizinha(unidade, cx, dia, depois) {
  const lim = new Date(dia + 'T12:00:00'); lim.setDate(lim.getDate() + (depois ? CAIXA_ABRIU_MAX_DIAS : -CAIXA_ABRIU_MAX_DIAS));
  const limIso = lim.toLocaleDateString('en-CA');
  const cand = (CAIXA_CONTAGENS || []).filter(c => c.unidade === unidade && (c.caixa || 'SALÃO') === cx && c.troco !== null &&
    (depois ? c.data > dia && c.data <= limIso : c.data < dia && c.data >= limIso));
  return cand.sort((a, b) => (a.data < b.data ? (depois ? -1 : 1) : (depois ? 1 : -1)))[0] || null;
}
// 07/12/2026 [dono] (Fábio: "no dia 05/12 eles abriram sem os 100,00 depois fizeram um reforço de 100,00"): o troco da gaveta = abertura
// do Saipos + reforço de frente de caixa do dia (vw_caixa_contagem_dia.reforco_do_dia); o aviso dos R$ 100 olha a soma (vem do banco)
const caixaTrocoTxt = (abre, ref) => { const f = v => 'R$ ' + fmt(Math.abs(Number(v || 0))); return Number(ref) > 0 ? `${f(abre)} + reforço ${f(ref)} = ${f(Number(abre || 0) + Number(ref))}` : f(abre); };
const CAIXA_GAVETA_ZERA = '2026-12-04';   // r15 [dono 03/12 15:36]: desde 04/12 a gaveta zera no fechamento; abertura fixa R$ 100 vem de cima
const CAIXA_DINHEIRO_ATE = '2026-10-21';   // depois disso o dinheiro se confere no cofre (gaveta + cofre x Saipos)
function caixaDinheiroDia(unidade, dia) {
  if (dia > CAIXA_DINHEIRO_ATE) return [];
  const rows = (CAIXA_DIAS_CX || []).filter(r => r.unidade === unidade && r.data === dia);
  const conts = (CAIXA_CONTAGENS || []).filter(c => c.unidade === unidade && c.data === dia);
  const caixas = [...new Set([...rows.map(r => r.caixa), ...conts.map(c => c.caixa || 'SALÃO')])].sort();
  return caixas.map(cx => {
    const r = rows.find(x => x.caixa === cx) || {};
    const c = conts.find(x => (x.caixa || 'SALÃO') === cx) || null;
    const vendido = +(r.dinheiro_pdv || 0), saidas = +(r.saidas || 0);
    const enviado = c ? (c.troco === null || c.troco === undefined ? +c.contado : Math.round((+c.contado - +c.troco) * 100) / 100) : null;
    const ant = c && c.troco !== null ? caixaContagemVizinha(unidade, cx, dia, false) : null;
    const abriu = ant ? +ant.troco : null, ficou = c && c.troco !== null ? +c.troco : null;
    const diasJuntos = ant ? (CAIXA_DIAS_CX || []).filter(x => x.unidade === unidade && x.caixa === cx && x.data > ant.data && x.data < dia && +x.dinheiro_pdv >= 0.01) : [];
    const vendidoConta = Math.round((vendido + diasJuntos.reduce((a, x) => a + +x.dinheiro_pdv, 0)) * 100) / 100;
    const chegou = c ? (ant ? Math.round((+c.contado - abriu) * 100) / 100 : enviado) : null;
    const dif = c ? Math.round((chegou - vendidoConta) * 100) / 100 : null;
    const porSaidas = !!c && saidas > 0 && Math.abs(chegou - (vendidoConta - saidas)) < 0.01;
    const bateu = !!c && (Math.abs(dif) < 0.01 || porSaidas);
    const junto = !c && vendido >= 0.01 ? caixaContagemVizinha(unidade, cx, dia, true) : null;
    return { caixa: cx, rot: cx === 'SALÃO' ? 'Salão' : 'Delivery', vendido, vendidoConta, diasJuntos, saidas, contagem: c, enviado, abriu, ficou, chegou, dif, porSaidas,
      bateu: bateu || !!junto, contadoJunto: junto ? junto.data : null,
      faltaContar: !c && !junto && vendido >= 0.01, aberto: !!r.caixa_aberto };
  });
}
function caixaDrillFiltro(cx) {
  CAIXA_DRILL_CX = cx;
  const d = CAIXA_DRILL_DADOS;
  if (d) renderDiaConcartao(d.unidade, d.dia, d.trs, d.pix, d.cobr, d.forma, d.descs, d.onl);
}
// CONFERÊNCIA EM ORDEM (dono 06/11/2026, via Financeiro: "a Hellen não conseguisse avançar pro caixa seguinte [sem] resolver
// o anterior" / "deixar todos os caixas explicados com o check verde"). Dia da vez = o mais antigo, desde o recomeço, com item
// que trava (aguardando no prazo, quebra esperando desconto e envio SB→AV não travam; caixa aberto trava). Os seguintes esperam.
// 25/11/2026 [conserto] (dono aprovou o fluxo novo do caixa, livro fechamento-caixa-novo-fluxo-5-passos; Organizador 17:35: "fazer a
// nova rotina valer de hoje em diante"): de 25/11 em diante cada dia abre sozinho — o "dia da vez" só ordena o passado (até 24/11),
// que espera a decisão do dono; a pendência de um dia novo fica na lista da Hellen e não trava os seguintes.
const CAIXA_NOVO_FLUXO = '2026-11-25';
function caixaDiaDaVez(u) {
  const H = CAIXA_HELLEN;
  if (!H || H.erro || !(H.lojas || []).includes(u) || !H.trs) return null;
  const trava = caixaHellenItens().filter(x => x.u === u && !['aguardando', 'quebra'].includes(x.bloco) && x.acao !== 'naochegou' && x.acao !== 'cofre');
  const dias = [...new Set(trava.map(x => x.dia))].sort(), velhos = dias.filter(d => d < CAIXA_NOVO_FLUXO);
  return { dia: velhos[0] || null, fila: velhos.slice(1), novos: dias.filter(d => d >= CAIXA_NOVO_FLUXO) };
}
// quem = 'regra do dono 25/11' = o dia fechou sozinho (caixa_fechar_dias_regra, pg_cron 10:30 e 15:00)
const caixaFechouSozinho = c => /^regra do dono/i.test(String((c && c.quem) || ''));
const caixaFechouLote = c => /lote/i.test(String((c && c.quem) || ''));   // 'dono 25/11 lote' = passado fechado em lote
const caixaDdm = d => String(d || '').slice(8, 10) + '/' + String(d || '').slice(5, 7);
let CAIXA_FRENTE = null, CAIXA_DIFSAI = null, CAIXA_SOBRAFALTA = {}, CAIXA_VREF = {}, CAIXA_TRANSITO = [], CAIXA_FECHDIF = [], CAIXA_FIADO = [], CAIXA_VALE = [];
// 26/11 16:33 (dono: "listar todos os fiados, até pra Hellen poder conferir se o fiado dela, Fabio e Jane"; "os voucher acho que pode
// aparecer no dia, pra Hellen saber que está em espera por conta do delay deles com a Rede"): bloco próprio por setor
// 30/11/2026 [dono] (16:12: "o fiado se repete no quadro e após o quadro"): a venda do fiado aparece UMA vez — na tabela da forma,
// com a etiqueta; o bloco "Fiado do dia" fica só com os fiados que não estão numa forma a explicar (ex.: refeição de R$ 0)
function caixaFiadoEtiq(idSale) {
  const f = (CAIXA_FIADO || []).find(y => String(y.id_sale) === String(idSale)); if (!f) return '';
  // 02/12 (quadro Fiado): aqui só a marca curta; consumidor, quem lançou e a decisão ficam no quadro Fiado do dia
  if (Number(f.valor || 0) < 0.005) return ' <span style="color:var(--tx-4);">Refeição de R$ 0</span>';
  return caixaFiadoDec(f) === 'NAO_ACEITO' ? ' <b style="color:var(--farol-fora);">Fiado não aceito · A cobrar</b>' : caixaFiadoDec(f) === 'ACEITO' ? ' <span style="color:var(--farol-ok);">Fiado aceito</span>'
    : caixaFiadoMarcado(f) ? ' <b style="color:var(--farol-fora);">Fiado a decidir</b>' : ' <span style="color:var(--tx-3);">Fiado</span>';
}
function caixaIdsNasFormas(u, dia, cx) {
  const fs = new Set((CAIXA_FECHDIF || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && x.caixa === cx && (x.situacao === 'PENDENTE' || x.situacao === 'DECIDIDA')).map(x => x.forma));
  return new Set((CAIXA_FVEND[u + '|' + dia] || []).filter(v => fs.has(v.tipo) && (!CAIXA_VREF[String(v.id_sale)] || !CAIXA_VREF[String(v.id_sale)].caixa || CAIXA_VREF[String(v.id_sale)].caixa === cx)).map(v => String(v.id_sale)));
}
function caixaValeEsperaHtml(u, dia, cx) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const V = caixaValeVenceu(dia) ? [] : (CAIXA_VALE || []).filter(f => f.unidade === u && String(f.dia).slice(0, 10) === dia && (f.caixa || 'DELIVERY') === cx);
  return V.length ? `<div style="font-size:12.5px;color:var(--tx-3);margin-top:6px;">${V.map(x => `Vale · ${R(x.valor)}${x.id && CAIXA_VREF[String(x.id)] ? ' · ' + trEscH(CAIXA_VREF[String(x.id)].ref_venda || '') : ''} · Aguardando a Rede até ${caixaDdm(caixaHellenMais(dia, CAIXA_VALE_DIAS))}`).join('<br>')}</div>` : '';
}
function caixaFiadoValeHtml(u, dia, cx) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const doSet = L => (L || []).filter(f => f.unidade === u && String(f.dia).slice(0, 10) === dia && (f.caixa || 'DELIVERY') === cx);
  const V = caixaValeVenceu(dia) ? [] : doSet(CAIXA_VALE);   // vencido sai da espera e aparece nas pendências
  let h = '';
  if (V.length) h += `<div style="font-size:12.5px;color:var(--tx-3);margin-top:6px;">${V.map(x => `Vale · ${R(x.valor)}${x.id && CAIXA_VREF[String(x.id)] ? ' · ' + trEscH(CAIXA_VREF[String(x.id)].ref_venda || '') : ''} · Aguardando a Rede até ${caixaDdm(caixaHellenMais(dia, CAIXA_VALE_DIAS))}`).join('<br>')}</div>`;
  return h + caixaFiadoQuadroHtml(u, dia, cx);
}
// 02/12/2026 [dono] (15:10, via Organizador: "vamos fechar essa tela do caixa hoje"): QUADRO FIADO — uma linha por venda em Fiado com
// consumidor, mesa ou comanda, quem lançou e valor; a justificativa é "aceito / não aceito" da Hellen. Consumidor fora de Hellen, Fabio,
// Michiro, Jane, Lixeiros e Polícia vem marcado. "Não aceito" fica como valor a cobrar. Banco do Financeiro (caixa_fiado_autorizados_e_aceite_2026_12_02):
// vw_caixa_fiado (situacao ALERTA = marcado; hellen_decisao ACEITO/NAO_ACEITO) e caixa_pendencia_decidir com chave 'fiado:<id_sale>',
// FIADO_ACEITO / FIADO_NAO_ACEITO. O quadro é o lugar único do fiado (regra de 30/11: não repetir).
const CAIXA_FIADO_LISTA = /hell?en|f[aá]bio|michiro|jane|lixeir|pol[ií]cia/i;
const caixaFiadoMarcado = f => Number(f.valor || 0) >= 0.005 && (f.situacao ? f.situacao === 'ALERTA' : !CAIXA_FIADO_LISTA.test(String(f.cliente || '')));
const caixaFiadoDec = f => f.hellen_decisao || null;
// r13 D (dono 03/12 12:48: "o fiado é uma forma errada de pagamento lançada pelo usuario e casa com o valor pago"): fiado que o banco casou
// com um pagamento do mesmo valor (regra 1d, pedido FORMA_TROCADA ao robô) sai do Fiado e aparece em Resolvidas › Forma trocada; o desconto
// da mesma venda segue em Descontos — a venda nunca aparece duas vezes (caso c68)
const caixaFiadoTrocado = f => (CAIXA_TFP || []).some(t => t.motivo === 'FORMA_TROCADA' && !t.cancelado && String(t.id_sale) === String(f.id_sale) && /fiado/i.test(String(t.forma_antes || '')));
const caixaFiadoDoDia = (u, dia, cx) => (CAIXA_FIADO || []).filter(f => f.unidade === u && String(f.dia).slice(0, 10) === dia && (cx ? (f.caixa || 'DELIVERY') === cx : caixaNaFrente(f.caixa || 'DELIVERY')) && !caixaFiadoTrocado(f));
// todo fiado com valor e sem decisão entra no "a fazer" do dia (a marca ⚠ só destaca quem está fora da lista); a linha "Fiado" do
// fechamento do Saipos não conta à parte (a decisão aqui a explica: caixaFiadoExplicaFech)
const caixaFiadoAbertos = (u, dia, cx) => caixaFiadoDoDia(u, dia, cx).filter(f => Number(f.valor || 0) >= 0.005 && !caixaFiadoDec(f));
const caixaFechNaoFiado = x => !/fiado/i.test(x.forma || '');
// 02/12/2026 [dono] (16:06: "3º Descontos (mesmo esquema, detalhes da venda, se a Hellen autoriza ou não) 4º Cancelamentos (mesmo esquema
// com autorização)"; Financeiro: vw_caixa_desconto_quadro / vw_caixa_cancelamento_quadro, decisões DESCONTO_/CANCELAMENTO_AUTORIZADO e
// _NAO_AUTORIZADO; precisa_decisao=false (refeição da equipe, cancelamento de R$ 0, iFood) aparece em Resolvidas, sem travar).
let CAIXA_QDESC = null, CAIXA_QCANC = null, CAIXA_QFALHA = false;
function caixaQuadrosCarregar(des, un) {   // 15/12 (c176): só lê; quem desenha é a lista, uma vez
  return Promise.all([consultarTudo('vw_caixa_desconto_quadro?select=*&dia=gte.' + des + '&' + un + '&order=dia,hora'),
    consultarTudo('vw_caixa_cancelamento_quadro?select=*&dia=gte.' + des + '&' + un + '&order=dia,hora')])
    .then(([d, c]) => { CAIXA_QDESC = d || []; CAIXA_QCANC = c || []; CAIXA_QFALHA = false; })
    .catch(e => { CAIXA_QFALHA = true; console.warn('quadros de desconto/cancelamento:', e); });
}
const caixaQD = {
  desc: { L: () => CAIXA_QDESC, tit: '3 · Descontos', bloco: 'desconto', pre: 'DESCONTO', val: x => x.desconto, nome: 'desconto' },
  canc: { L: () => CAIXA_QCANC, tit: '4 · Cancelamentos', bloco: 'cancelamento', pre: 'CANCELAMENTO', val: x => x.valor_cancelado, nome: 'cancelamento' } };
const caixaQDDia = (t, u, dia) => (caixaQD[t].L() || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.caixa || 'SALÃO'));
// r13 C (dono 03/12 12:48, livro chat-frente-telas/respostas/caixa-desconto-sempre-autoriza-fiado-forma-errada: "os descontos podem
// aparecer para autorização"): TODO desconto com valor aparece para autorizar — nunca se resolve sozinho (caso c69)
const caixaQDPrecisa = (t, x) => t === 'desc' ? Number(x.desconto || 0) >= 0.005 : !!x.precisa_decisao;
// compra de funcionário = 30% com atendente identificado ou motivo FUNCIONÁRIO; fora disso o desconto vem com aviso
const caixaDescFunc = x => Math.abs(Number(x.pct || 0) - 30) < 0.6 && !!(x.atendente || x.para_quem || /FUNCION/i.test(String(x.motivo_classe || '')));
const caixaQDAbertos = (t, u, dia) => caixaQDDia(t, u, dia).filter(x => caixaQDPrecisa(t, x) && !x.hellen_decisao);
// quantos faltam decidir (com a view lida; sem ela, a régua antiga de explicação)
const caixaQDN = (t, u, dia) => caixaQD[t].L() ? caixaQDAbertos(t, u, dia).length : (t === 'desc' ? caixaDescAbertos(u, dia) : caixaCancAbertos(u, dia)).length;
function caixaQDHtml(t, u, dia, modo) {
  const Q = caixaQD[t], R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const kq = (u + dia).replace(/[^A-Z0-9]/g, '') + t;
  if (!Q.L()) return modo === 'resolvidas' ? '' : (CAIXA_QFALHA ? (t === 'desc' ? caixaDescCancDiaHtml(u, dia) : '') : caixaQuadro(Q.tit, 'Carregando…', 0, '<div class="caption-label" style="text-align:left;">Carregando…</div>', kq));
  const T = caixaQDDia(t, u, dia), A = T.filter(x => caixaQDPrecisa(t, x) && !x.hellen_decisao), F = T.filter(x => !(caixaQDPrecisa(t, x) && !x.hellen_decisao));
  const rows = modo === 'resolvidas' ? F : A;
  if (modo === 'resolvidas' && !rows.length) return '';
  if (modo !== 'resolvidas' && !A.length) return caixaQuadro(Q.tit, '', 0, `<div style="color:var(--tx-4);">${T.length ? T.length + ' em Resolvidas' : 'Nenhum ' + Q.nome + ' neste dia.'}</div>`, kq);
  const hh = x => trEscH(String(x.hora || ''));
  const lin = x => { const d = x.hellen_decisao, k = trEscH(String(x.chave)).replace(/'/g, '');
    const v = (CAIXA_VALID || []).filter(y => y.chave === x.chave).slice(-1)[0] || {};
    const quem = String(v.quem || '').split('@')[0], qd = x.hellen_em ? new Date(x.hellen_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
    const por = (quem ? ' por ' + trEscH(quem) : '') + (qd ? ' em ' + qd : '');
    // 02/12 (dono 16:20, #3356): no salão três botões — Autorizo / Não autorizo · desconta do 10% / Não autorizo · quebra de caixa (empresa); delivery fica com dois
    const bt = (rot, a, on) => `<button class="preset-btn${on ? ' active' : ''}" style="padding:3px 10px;margin:1px 0;" onclick="caixaQDDecidir('${t}', '${k}', '${a}', this)">${rot}</button>`;
    const sal = caixaQDSalao(x), dst = x.nao_autorizado_destino;
    const dec = !caixaQDPrecisa(t, x) ? `<span style="color:var(--tx-4);">${x.refeicao_equipe ? 'Refeição da equipe' : Number(Q.val(x) || 0) < 0.005 ? 'Valor de R$ 0' : 'Sem decisão necessária'}</span>`
      : (d ? `<div style="font-size:12px;">${caixaQDDecTxt(x, Q)}${por}</div>` : '')
        + (bt('Autorizo', 'A', d === 'AUTORIZADO') + ' '
          + (sal ? bt('Não autorizo · desconta do 10%', 'D', d === 'NAO_AUTORIZADO' && dst === 'DESCONTA_10') + ' ' + bt('Não autorizo · quebra de caixa (empresa)', 'Q', d === 'NAO_AUTORIZADO' && dst !== 'DESCONTA_10')
            : bt('Não autorizo', 'Q', d === 'NAO_AUTORIZADO')));
    const quemTx = t === 'desc' ? `${trEscH(x.quem_deu || x.atendente || 'não registrado')}${x.atendente && x.quem_deu && x.atendente !== x.quem_deu ? `<div style="font-size:11.5px;color:var(--tx-4);">atendente ${trEscH(x.atendente)}</div>` : ''}`
      : `${trEscH(x.quem_cancelou || 'não registrado')}${x.autorizou_no_saipos ? `<div style="font-size:11.5px;color:var(--tx-4);">autorizou no Saipos ${trEscH(x.autorizou_no_saipos)}</div>` : ''}`;
    const valTx = t === 'desc' ? `<b>${R(x.desconto)}</b><div style="font-size:11.5px;color:var(--tx-4);">de ${R(x.valor_cheio)}${x.pct != null ? ' · ' + fmt(Number(x.pct)) + '%' : ''} · pago ${R(x.valor_pago)}</div>`
      : `<b>${R(x.valor_cancelado)}</b><div style="font-size:11.5px;color:var(--tx-4);">${x.tipo_cancelamento === 'PARCIAL' ? 'parcial de ' + R(x.valor_cheio) : 'total'}</div>`;
    const motTx = t === 'desc' ? `${x.motivo ? trEscH(x.motivo) : '<span style="color:var(--farol-perto);">Sem motivo no Saipos</span>'}${x.para_quem ? `<div style="font-size:11.5px;color:var(--tx-4);">para ${trEscH(x.para_quem)}</div>` : ''}${x.cupom ? `<div style="font-size:11.5px;color:var(--tx-4);">cupom ${trEscH(x.cupom)}</div>` : ''}`
      : `${x.motivo ? trEscH(x.motivo) : '<span style="color:var(--farol-perto);">Sem motivo no Saipos</span>'}${x.itens ? `<div style="font-size:11.5px;color:var(--tx-4);">${trEscH(x.itens)}</div>` : ''}`;
    // rodada 12 (dono 03/12 03:18): Descontos e Cancelamentos na GRADE ÚNICA. Garçom = quem deu/cancelou (atendente embaixo); Registrado =
    // a conta cheia; Passou = o que foi pago; Diferença = o desconto ou o cancelado; O que é = motivo do Saipos. Ação = os botões do livro
    // (fechamento-desconto-cancel-nao-autorizado, dono 02/12 16:20), na linha escondida como nas pendências
    const G = x.id_sale ? caixaGradeVenda(x.id_sale, x.ref_venda) : { mesa: trEscH(x.ref_venda || 'venda'), itens: '' };
    const mesa = (x.mesa || x.comanda ? trEscH([x.mesa ? 'mesa ' + x.mesa : '', x.comanda ? 'comanda ' + x.comanda : ''].filter(Boolean).join(' · ')) : G.mesa)
      + caixaGradeSub((sal ? 'salão' : 'delivery') + (t === 'canc' && x.canal && String(x.canal).toLowerCase() !== (sal ? 'salão' : 'delivery') ? ' · ' + trEscH(String(x.canal).toLowerCase()) : ''));
    const itens = t === 'canc' && (x.itens || x.itens_valores) ? caixaCancItensHtml(x) : G.itens;   // r18: cada item com o valor, o cancelado marcado
    const reg = t === 'desc' ? `<b>${R(x.valor_pago)}</b>${caixaGradeSub(`cheio ${R(x.valor_cheio)} · desc. ${R(x.desconto)}`)}`   // r13 C (b): o que ficou no Saipos, com desconto
      : `<b>${R(x.valor_cheio)}</b>${caixaGradeSub(x.tipo_cancelamento === 'PARCIAL' ? 'cancelamento parcial' : 'cancelamento total')}`;
    const pas = '';
    const func = t === 'desc' && caixaDescFunc(x), quemF = x.atendente || x.para_quem || '';
    // r13e (dono 03/12 13:56, AV 02/12 comanda 155: "esse caso da 30%, porque o aviso?"): 30% sem atendente = desconto de funcionário que não
    // diz QUEM comprou; frase de operador, com o garçom da venda para conferir, e o Autorizo na linha. Segue em destaque (desconto sem dono)
    const f30 = t === 'desc' && !func && Math.abs(Number(x.pct || 0) - 30) < 0.6;
    const gNome = String(x.quem_deu || '').trim() && !/^(atendimento|cardápio digital|eduardo)$/i.test(String(x.quem_deu).trim())
      ? String(x.quem_deu).trim().toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()) : '';
    const oque = func ? `<b>compra de funcionário 30%${quemF ? ' · ' + trEscH(quemF) : ''}</b>${caixaGradeSub('desconto de ' + R(x.desconto) + (x.quem_deu ? ' dado por ' + trEscH(x.quem_deu) : ''))}`
      : f30 ? `<b style="color:var(--farol-perto);">⚠ sem identificação (30% de funcionário)</b>${caixaGradeSub('desconto de ' + R(x.desconto) + (gNome ? ' · confira se quem comprou foi ' + trEscH(gNome) + ' (garçom)' : ' · confira quem comprou'))}`
      : (t === 'desc' ? `${'<b style="color:var(--farol-perto);">⚠ fora do padrão de funcionário (30% com atendente)</b><br>'}Desconto de ${R(x.desconto)}${x.pct != null ? ' (' + fmt(Number(x.pct)) + '%)' : ''} — ` : `Cancelamento de ${R(x.valor_cancelado)} · `) + (t === 'desc' ? motTx : x.motivo ? trEscH(x.motivo) : '<span style="color:var(--farol-perto);">Sem motivo no Saipos</span>');
    // r13 C: compra de funcionário decide num clique — o Autorizo fica na linha, em destaque; os outros botões seguem em "Decidir"
    const acao = (d ? `<div style="font-size:12px;">${caixaQDDecTxt(x, Q)}${por}</div>` : '')
      + ((func || f30) && !d ? `<button class="preset-btn active" style="padding:3px 10px;margin:1px 0;font-weight:700;" onclick="caixaQDDecidir('${t}', '${k}', 'A', this)">Autorizo</button> ` : '')
      + (caixaQDPrecisa(t, x) ? caixaGradeBtDecidir(d ? 'Mudar decisão' : func || f30 ? 'Ver outras opções' : 'Decidir') : dec);
    // r13f (dono 03/12, Organizador 14:00): o "Consumidor" do Saipos embaixo do garçom, como no Fiado (grade de 10 colunas intacta)
    const garcomC = t === 'desc' ? quemTx + caixaGradeSub('consumidor: ' + trEscH(String(x.consumidor || 'não identificado').replace(/^Consumidor não identificado$/, 'não identificado'))) : quemTx;
    return caixaGradeLinha({ id: x.id_sale, dlv: !sal, hora: hh(x), mesa, garcom: garcomC, itens, reg, pas, dif: caixaGradeDif(Q.val(x), false), oque,
      onde: trEscH('venda no Saipos (' + String(x.ref_venda || 'venda').split(' · ')[0] + ')' + (t === 'canc' ? ' · cancelamentos do dia' : ' · descontos do dia')), acao },
      caixaQDPrecisa(t, x) ? caixaGradeExp(`<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${dec.replace(/^<div[^>]*>.*?<\/div>/, '')}</div>`) : ''); };
  const tab = caixaGrade(rows.map(lin).join(''));
  if (modo === 'resolvidas') return `<div style="margin-top:8px;font-size:12.5px;color:var(--tx-3);">${Q.tit.replace(/^\d · /, '')} (${rows.length})</div>` + tab;
  return caixaQuadro(Q.tit, `${A.length} a decidir · ${R(A.reduce((a, x) => a + Number(Q.val(x) || 0), 0))}`, A.length, tab, kq);
}
// salão = o CAIXA onde a venda foi registrada (Financeiro 17:02, caixa_setor()); mesa/comanda/canal só quando o caixa vier vazio
const caixaQDSalao = x => x.caixa ? x.caixa === 'SALÃO' : !!(x.mesa || x.comanda) || /SAL|BALC/i.test(String(x.canal || ''));
const caixaQDDecTxt = (x, Q) => x.hellen_decisao === 'AUTORIZADO' ? 'Autorizado'
  : x.hellen_decisao ? `Não autorizado · ${'R$ ' + fmt(Math.abs(Number(x.valor_nao_autorizado || Q.val(x) || 0)))}${x.nao_autorizado_destino === 'DESCONTA_10' ? ' · Desconto do 10%' : x.nao_autorizado_destino === 'QUEBRA_EMPRESA' ? ' · Quebra de caixa (empresa)' : ''}` : '';
async function caixaQDDecidir(t, chave, a, bt) {
  const Q = caixaQD[t], x = (Q.L() || []).find(y => String(y.chave) === chave); if (!x) return;
  const aut = a === 'A', destino = a === 'D' ? 'DESCONTA_10' : a === 'Q' ? 'QUEBRA_EMPRESA' : null;
  if (x.hellen_decisao === (aut ? 'AUTORIZADO' : 'NAO_AUTORIZADO') && (aut || x.nao_autorizado_destino === destino)) return;
  bt.disabled = true; const t0 = bt.textContent; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: String(x.dia).slice(0, 10), p_chave: x.chave, p_bloco: Q.bloco, p_valor: Number(Q.val(x)) || 0,
    p_explicacao: aut ? Q.nome + ' autorizado' : Q.nome + ' não autorizado' + (a === 'D' ? ': desconta do 10%' : caixaQDSalao(x) ? ': quebra de caixa (empresa)' : ''),
    p_decisao: Q.pre + (aut ? '_AUTORIZADO' : a === 'D' ? '_NAO_AUTORIZADO_DESCONTA' : '_NAO_AUTORIZADO'), p_caixa: x.caixa || null, p_responsavel: null, p_descricao: null });
  if (!r.ok) { bt.disabled = false; bt.textContent = t0; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaQDDecidir(t, chave, a, bt)); }
  x.hellen_decisao = aut ? 'AUTORIZADO' : 'NAO_AUTORIZADO'; x.nao_autorizado_destino = destino; x.hellen_em = new Date().toISOString(); if (!aut) x.valor_nao_autorizado = Q.val(x);
  avisoAcao('ok', `✓ ${aut ? 'Autorizado' : 'Não autorizado' + (a === 'D' ? ' · Desconto do 10% ·' : caixaQDSalao(x) ? ' · Quebra de caixa (empresa) ·' : '')} às ${avisoHora()}.`);
  await caixaRecarregarValidadas();
}
function caixaIrQuadro(id) { const el = document.getElementById(id); if (!el) return; el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function caixaFiadoQuadroHtml(u, dia, cx, modo) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const T = caixaFiadoDoDia(u, dia, cx), F = T.filter(f => Number(f.valor || 0) >= 0.005), ref0 = T.filter(f => Number(f.valor || 0) < 0.005);
  const kq = (u + dia).replace(/[^A-Z0-9]/g, '') + 'fiado';
  if (modo === 'resolvidas' && !F.some(f => caixaFiadoDec(f)) && !ref0.length) return '';
  if (modo !== 'resolvidas' && !F.some(f => !caixaFiadoDec(f))) return caixaQuadro('2 · Fiado', '', 0, `<div style="color:var(--tx-4);">${T.length ? T.length + ' em Resolvidas' : 'Nenhuma venda em fiado neste dia.'}</div>`, kq);
  const partes = f => String(f.ref_venda || '').split(' · ');
  const mesaTx = f => f.mesa || f.comanda ? [f.mesa ? 'mesa ' + f.mesa : '', f.comanda ? 'comanda ' + f.comanda : ''].filter(Boolean).join(' · ') : (partes(f).filter(p => /^(mesa|comanda|pedido)/.test(p)).join(' · ') || 'venda');
  // r12 (livro hellen-nao-autorizo-com-desconto-sai-da-gorjeta; Organizador 03/12 03:45): o garçom vem de vw_caixa_venda_campos, que diz
  // "tablet (Goomer)" na venda do tablet — nunca o Eduardo / Cardápio Digital de fachada
  const usuTx = f => (caixaVendaCampos(f.id_sale) || {}).garcom || (/^(eduardo|cardápio digital)$/i.test(String(f.garcom || '')) ? '' : f.garcom) || f.usuario || partes(f).filter(p => !/^(mesa|comanda|pedido|salão|sem nº)/.test(p)).pop() || 'não registrado';
  const horaTx = f => (/\d\d\/\d\d/.test(String(f.hora || '')) ? String(f.hora) : caixaDdm(dia) + ' ' + String(f.hora || '').slice(0, 5));
  const naoAc = F.filter(f => caixaFiadoDec(f) === 'NAO_ACEITO'), ab = F.filter(f => !caixaFiadoDec(f));
  const lin = f => { const m = caixaFiadoMarcado(f), d = caixaFiadoDec(f), id = trEscH(f.id_sale);
    const v = (CAIXA_VALID || []).filter(y => y.chave === 'fiado:' + f.id_sale).slice(-1)[0] || {};   // 02/12 (Financeiro 15:30): por quem e quando
    const quem = String(v.quem || '').split('@')[0], qd = f.hellen_em || v.validado_em ? new Date(f.hellen_em || v.validado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
    const por = (quem ? ' por ' + trEscH(quem) : '') + (qd ? ' em ' + qd : '');
    // 02/12 (dono 16:20, #3356): no SALÃO três botões no lugar de Aceito / Não aceito; o delivery segue Aceito / Não aceito (a cobrar)
    const sal = caixaFiadoSalao(f), dst = f.nao_autorizado_destino;
    const est = d === 'ACEITO' ? `<span>${sal ? 'Autorizado' : 'Aceito'}${por}</span>`
      : d === 'NAO_ACEITO' ? (sal && dst !== 'COBRAR' ? `<b>Não autorizado${por} · ${dst === 'DESCONTA_10' ? 'Desconto do 10%' : 'Quebra de caixa (empresa)'}</b>` : `<b>Fiado não aceito${por} · A cobrar ${R(f.valor)}</b>`) : '';
    const bt = (rot, v, on) => `<button class="preset-btn${on ? ' active' : ''}" style="padding:3px 10px;margin:1px 0;" onclick="caixaFiadoDecidir('${id}', '${v}', this)">${rot}</button>`;
    const bts = sal ? bt('Autorizo', 'A', d === 'ACEITO') + ' ' + bt('Não autorizo · desconta do 10%', 'D', d === 'NAO_ACEITO' && dst === 'DESCONTA_10') + ' ' + bt('Não autorizo · quebra de caixa (empresa)', 'Q', d === 'NAO_ACEITO' && dst === 'QUEBRA_EMPRESA')
      : bt('Aceito', 'A', d === 'ACEITO') + ' ' + bt('Não aceito', 'C', d === 'NAO_ACEITO');
    // rodada 12 (dono 03/12 03:18): o Fiado na GRADE ÚNICA — consumidor em "O que é"; os botões na linha escondida, como nas pendências
    const setor = sal ? 'salão' : 'delivery';
    // r13f (dono 03/12, Organizador 14:00: "trazer aqui e nos descontos o campo consumidor, e o aviso deveria ser, sem identificação"):
    // consumidor embaixo do garçom; consumidor não identificado = "⚠ sem identificação" (o ⚠ vermelho segue = fora da lista)
    const semIdF = !String(f.cliente || '').trim() || /n[aã]o identificado|^sem nome$/i.test(String(f.cliente));
    // 23/12/2026 [dono] (Fábio, chat da Hellen: "os itens fiado ... assim como em nome de quem foi lançada, para facilitar a análise
    // da Hellen sobre a liberação"): o nome digitado na venda do Saipos (vw_caixa_fiado.garcom = nome_venda, ex. "jane", "NETO") some
    // quando os itens chegam e o garçom passa a ser quem lançou (ex. Yaimar) — fica em linha própria "em nome de", também em "O que é"
    const usu = usuTx(f), emNome = String(f.garcom || '').trim();
    const emNomeOk = emNome && emNome.toLowerCase() !== String(usu).trim().toLowerCase() && !/^(eduardo|cardápio digital)$/i.test(emNome);
    const emNomeSub = emNomeOk ? caixaGradeSub('em nome de: <b>' + trEscH(emNome) + '</b>') : '';
    return caixaGradeLinha({ id: f.id_sale, dlv: !sal, hora: trEscH(horaTx(f)) + caixaHorasSub(f.id_sale), mesa: trEscH(mesaTx(f)) + caixaGradeSub(setor), garcom: trEscH(usu) + caixaGradeSub('consumidor: ' + (semIdF ? 'não identificado' : trEscH(f.cliente))) + emNomeSub, itens: caixaItensCel(f.id_sale),
      reg: `<b>${R(f.valor)}</b>${Number(f.desconto || 0) >= 0.005 ? caixaGradeSub(`Fiado · Valor original ${R(f.valor_cheio)} · Desconto ${R(f.desconto)}`) : caixaGradeSub('Fiado')}`, pas: '',
      dif: caixaGradeDif(f.valor, false),
      oque: semIdF ? `<b style="color:${m ? 'var(--farol-fora)' : 'var(--farol-perto)'};">⚠ sem identificação</b>` + (emNomeOk ? caixaGradeSub('lançado em nome de ' + trEscH(emNome)) : '')
        : m ? `<b style="color:var(--farol-fora);">${trEscH(f.cliente)} fora da lista de fiado</b>` : `Fiado para ${trEscH(f.cliente)}`,
      onde: trEscH(`venda no Saipos (${mesaTx(f)}) · lista do fiado`),
      // corte de clique 2 (04/12, Organizador): fiado a decidir = botões visíveis na linha; decidido segue com "Mudar decisão"
      acao: (est ? '<div style="font-size:12px;margin-bottom:2px;">' + est + '</div>' : '') + (d ? caixaGradeBtDecidir('Mudar decisão') : `<div style="display:flex;flex-direction:column;gap:4px;">${bts}</div>`),
      trAttrs: m && !d ? ' style="background:rgba(229,72,77,.06);"' : '' },
      caixaGradeExp(`<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${bts}</div>`)); };
  const tabF = L => caixaGrade(L.map(lin).join(''));
  const ref0Tx = ref0.length ? `<div style="font-size:12px;color:var(--tx-4);margin-top:4px;">${ref0.length} ${ref0.length === 1 ? 'refeição' : 'refeições'} de R$ 0 · Equipe ou motoboy</div>` : '';
  if (modo === 'resolvidas') { const D = F.filter(f => caixaFiadoDec(f));
    return `<div style="margin-top:8px;font-size:12.5px;color:var(--tx-3);">Fiado (${D.length})${naoAc.length ? ` · a cobrar ${R(naoAc.reduce((a, f) => a + Number(f.valor || 0), 0))}` : ''}</div>` + (D.length ? tabF(D) : '') + ref0Tx; }
  return caixaQuadro('2 · Fiado', `${ab.length} a decidir · ${R(ab.reduce((a, f) => a + Number(f.valor || 0), 0))}`, ab.length,
    `<div class="cx-sub"><span>Fora da lista de fiado: confira quem comprou.</span></div>` + tabF(ab), kq);
}
// a decisão do fiado explica a venda na forma "Fiado" do fechamento do Saipos (chave fechv:, SEM_EFEITO); todas explicadas → a forma fica explicada
async function caixaFiadoExplicaFech(f, aceito, tx0) {
  const dia = String(f.dia).slice(0, 10);
  const x = (CAIXA_FECHDIF || []).find(y => y.unidade === f.unidade && String(y.dia).slice(0, 10) === dia && /fiado/i.test(y.forma || '') && (!y.caixa || !f.caixa || y.caixa === f.caixa) && y.situacao !== 'DECIDIDA');
  if (!x) return;
  const V = caixaFormaVendas(f.unidade, dia, x.forma, x.caixa);
  if (V && !V.some(v => String(v.id_sale) === String(f.id_sale))) return;
  const ref = (CAIXA_VREF[String(f.id_sale)] || {}).ref_venda || ('venda ' + f.id_sale);
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: dia, p_chave: 'fechv:' + x.chave + ':' + f.id_sale, p_bloco: 'fechamento', p_valor: Number(f.valor) || 0,
    p_explicacao: (tx0 || (aceito ? 'Fiado aceito' : 'Fiado não aceito · R$ ' + fmt(Number(f.valor) || 0) + ' a cobrar')) + ' (quadro Fiado)', p_decisao: 'SEM_EFEITO', p_caixa: x.caixa, p_responsavel: null,
    p_descricao: 'fechamento do Saipos · ' + x.forma + ' · ' + ref });
  if (!r.ok || !V) return;
  CAIXA_VALID = await consultarTudo('caixa_pendencia_validada?select=*&dia=gte.' + CAIXA_VALID_DESDE()).catch(() => CAIXA_VALID);
  const feitas = (CAIXA_VALID || []).filter(v => String(v.chave).startsWith('fechv:' + x.chave + ':')).length;
  if (feitas < V.length) return;
  const rf = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: dia, p_chave: x.chave, p_bloco: 'fechamento', p_valor: Number(x.saldo) || 0,
    p_explicacao: `explicada venda a venda (${V.length})`, p_decisao: 'SEM_EFEITO', p_caixa: x.caixa, p_responsavel: null, p_descricao: 'fechamento do Saipos · ' + x.forma });
  if (rf.ok) { const novo = await consultarTudo('vw_caixa_fechamento_diferenca?select=*&dia=eq.' + dia + '&unidade=eq.' + encodeURIComponent(x.unidade)).catch(() => null);
    if (novo) CAIXA_FECHDIF = (CAIXA_FECHDIF || []).filter(y => !(y.unidade === x.unidade && String(y.dia).slice(0, 10) === dia)).concat(novo); }
}
// salão = setor SALÃO ou tem mesa/comanda (Financeiro 16:47: FIADO_NAO_ACEITO_DESCONTA / _SEM_DESCONTO no salão; delivery FIADO_NAO_ACEITO = a cobrar)
const caixaFiadoSalao = f => f.caixa ? f.caixa === 'SALÃO' : !!(f.mesa || f.comanda);
async function caixaFiadoDecidir(idSale, a, bt) {
  const f = (CAIXA_FIADO || []).find(y => String(y.id_sale) === String(idSale)); if (!f) return;
  const aceito = a === 'A', destino = a === 'D' ? 'DESCONTA_10' : a === 'Q' ? 'QUEBRA_EMPRESA' : a === 'C' ? 'COBRAR' : null;
  if (caixaFiadoDec(f) === (aceito ? 'ACEITO' : 'NAO_ACEITO') && (aceito || f.nao_autorizado_destino === destino)) return;   // já é essa
  const dec = aceito ? 'FIADO_ACEITO' : a === 'D' ? 'FIADO_NAO_ACEITO_DESCONTA' : a === 'Q' ? 'FIADO_NAO_ACEITO_SEM_DESCONTO' : 'FIADO_NAO_ACEITO';
  const tx = aceito ? 'Fiado aceito' : a === 'D' ? 'Fiado não autorizado · Desconto do 10%' : a === 'Q' ? 'Fiado não autorizado · Quebra de caixa (empresa)' : 'Fiado não aceito · R$ ' + fmt(Number(f.valor) || 0) + ' a cobrar';
  bt.disabled = true; const t0 = bt.textContent; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: f.unidade, p_dia: String(f.dia).slice(0, 10), p_chave: 'fiado:' + idSale, p_bloco: 'fechamento',
    p_valor: Number(f.valor) || 0, p_explicacao: tx, p_decisao: dec, p_caixa: f.caixa || null, p_responsavel: null, p_descricao: null });
  if (!r.ok) { bt.disabled = false; bt.textContent = t0; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaFiadoDecidir(idSale, a, bt)); }
  f.hellen_decisao = aceito ? 'ACEITO' : 'NAO_ACEITO'; f.nao_autorizado_destino = destino; f.hellen_em = new Date().toISOString();
  await caixaFiadoExplicaFech(f, aceito, tx);
  avisoAcao('ok', `✓ ${tx.charAt(0).toUpperCase() + tx.slice(1)}${a === 'C' ? ' (R$ ' + fmt(Number(f.valor || 0)) + ')' : ''} · ${avisoHora()}.`);
  await caixaRecarregarValidadas();
}
// 26/11/2026 [dono] (Boletim 16:09: "o que são essa diferenças? porque elas não apareceram pra Hellen justificar no painel";
// Financeiro 3627b3c): toda forma do fechamento do Saipos com saldo ≠ 0 (vw_caixa_fechamento_diferenca), por setor
// as vendas de uma forma de pagamento no dia (vw_saipos_pagamentos), lidas sob demanda, com a referência (mesa/comanda, iFood/Saipos nº)
const CAIXA_FVEND = {}, CAIXA_FVEND_FS = {};
// 07/12/2026 [dono] (Fábio: "Os campos são vazios. Não sei de onde são"; AV 06/12 Pix CNPJ R$ 51,23): a lista de vendas era lida uma vez só,
// com as formas pendentes daquela hora; forma que vira pendente depois (ex.: venda trocada para Pix pelo robô) ficava sem vendas e a linha vazia.
const caixaFVendFalta = (k, forma) => Array.isArray(CAIXA_FVEND[k]) && CAIXA_FVEND_FS[k] && !CAIXA_FVEND_FS[k].has(forma);
function caixaFormaVendas(u, dia, forma, cx) {
  const k = u + '|' + dia;
  if (CAIXA_FVEND[k] === undefined || caixaFVendFalta(k, forma)) { caixaFormaVendasHtml(u, dia, forma, cx); return null; }
  if (CAIXA_FVEND[k] === null) return null;
  return (CAIXA_FVEND[k] || []).filter(v => v.tipo === forma && (!cx || !CAIXA_VREF[String(v.id_sale)] || !CAIXA_VREF[String(v.id_sale)].caixa || CAIXA_VREF[String(v.id_sale)].caixa === cx));
}
// 30/11/2026 [dono] (16:02: "a diferença ali de cada dia pode ser listada por blocos em uma tabela melhor formatada, e cada linha tem que ter
// sua explicação"): uma tabela por forma — Hora · Venda · Atendente · Setor · Valor · Explicação · ação — e a explicação por VENDA
// (caixa_pendencia_decidir, chave 'fechv:<chave da forma>:<id_sale>', bloco 'fechamento'). Com todas explicadas, a forma é dada como
// explicada sozinha (SEM_EFEITO na forma: o efeito fica em cada venda). Forma com muitas vendas (ex.: iFood) segue com a explicação da forma.
const CX_TIPO_ROT = { SOBRA: 'Sobra de caixa (vira receita)', PERDA_MOTOBOY: 'Desconto do motoboy em Pagar motoboys', PERDA_SALAO: 'Desconto do 10%', OUTRO: 'Quebra de caixa (empresa)', REGISTRO: 'Sem efeito no caixa' };
// 30/11/2026 [dono] (16:20/16:22; Financeiro 366c0a4): "Pagamento não cadastrado"/"Pendente" que bate com uma passada da maquininha:
// a tela mostra a passada, os pagamentos e UM botão que pede ao robô a troca de todos (caixa_troca_forma_pedido, motivo FECHAMENTO)
function caixaSugFormaDoX(x) {
  const dia = String(x.dia).slice(0, 10);
  return (CAIXA_SUGF || []).filter(y => y.unidade === x.unidade && String(y.dia).slice(0, 10) === dia && y.caixa === x.caixa && y.forma_antes === x.forma);
}
function caixaSugFormaPed(y) { return (CAIXA_TFP || []).filter(t => String(t.id_sale) === String(y.id_sale) && Number(t.seq) === Number(y.seq)).slice(-1)[0]; }
function caixaSugFormaHtml(x, base, modo) {
  const dia = String(x.dia).slice(0, 10), R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const P = caixaSugFormaDoX(x);
  const hh = t => t ? new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
  const st = y => { const t = caixaSugFormaPed(y); if (!t) return '<span style="color:var(--farol-perto);">Falta pedir a troca</span>';
    if (!t.feito_em) return `<span style="color:var(--farol-perto);">Troca solicitada em ${hh(t.pedido_em)}: ${trEscH(t.forma_antes || x.forma || '')} → ${trEscH(t.forma_nova)}.</span> <a href="javascript:void(0)" onclick="caixaTfpCancelar(${Number(t.id)})" style="color:var(--tx-4);">Cancelar pedido</a>`;
    return /TROCADO|JA_ESTAVA/.test(t.resultado || '') ? `<span style="color:var(--farol-ok);">Forma alterada para ${trEscH(t.forma_nova)} em ${hh(t.feito_em)}.</span>` : `<span style="color:var(--farol-fora);">Não foi possível trocar a forma: ${trEscH(t.resultado || '')}.</span>`; };
  const falta = P.filter(y => { const t = caixaSugFormaPed(y); return !t || (t.feito_em && !/TROCADO|JA_ESTAVA/.test(t.resultado || '')); });
  // rodada 12 (dono 03/12 03:18): a troca de forma também na GRADE ÚNICA; a ação (o robô troca a forma) fica na linha escondida
  const [oqF, onF] = caixaFechOqueOnde(x);
  const sug = (P.find(y => y.forma_sugerida) || {}).forma_sugerida || '', k = 'cxSf_' + String(x.chave || '').replace(/[^A-Za-z0-9]/g, '');
  const sel = 'background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;';
  const acao = !falta.length ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;">
    <select id="${k}" style="${sel}">${sug ? '' : '<option value="">Forma de pagamento</option>'}${caixaFormaOpcoes(x.unidade, dia, x.forma, P.map(y => y.id_sale), sug)}</select>
    <button class="preset-btn active" onclick="caixaSugFormaPedir('${trEscH(String(x.chave)).replace(/'/g, '')}', '${k}')">${falta.length > 1 ? 'Pedir troca de todas no Saipos' : 'Pedir troca no Saipos'}</button></div>`;
  const ln = P.map((y, iy) => { const ref = CAIXA_VREF[String(y.id_sale)] || {}, G = caixaGradeVenda(y.id_sale, ref.ref_venda);
    return caixaGradeLinha({ id: y.id_sale, dlv: x.caixa === 'DELIVERY', hora: trEscH(caixaHoraPaga(y.id_sale) || String(ref.hora || '').slice(0, 5)) + caixaHorasSub(y.id_sale), mesa: G.mesa, garcom: G.garcom, itens: G.itens,
      reg: `<b>${R(y.valor)}</b>${caixaGradeSub(trEscH(x.forma))}`, pas: x.explicacao ? caixaGradeSub(trEscH(x.explicacao)) : '', dif: P.length === 1 ? caixaGradeDif(x.saldo, Number(x.saldo) > 0) : '',
      oque: 'Forma incorreta no Saipos: ' + trEscH(oqF), onde: trEscH(onF), acao: `<div style="font-size:12px;">${st(y)}</div>${modo === 'decidir' && iy === 0 && acao ? caixaGradeBtDecidir('Escolher a forma') : ''}` },
      modo === 'decidir' && iy === 0 && acao ? caixaGradeExp(acao) : ''); }).join('');
  // 14/12 (mesma regra do r15c, caso c78): no quadro 1 só as LINHAS — o bloco com título dentro da tabela era jogado para fora da grade
  if (modo === 'decidir') return ln || caixaGradeLinha({ dlv: x.caixa === 'DELIVERY', hora: '', mesa: '', garcom: '', itens: '', reg: `<b>${R(x.saldo)}</b>${caixaGradeSub(trEscH(x.forma))}`, pas: '',
    dif: caixaGradeDif(x.saldo, Number(x.saldo) > 0), oque: 'Forma incorreta no Saipos: ' + trEscH(oqF), onde: trEscH(onF), acao: x.explicacao ? caixaGradeSub(trEscH(x.explicacao)) : '' });
  return `<div class="cx-fd" style="padding:6px 0;border-top:1px dashed var(--line);">
    <div><span>${base}</span> <span style="font-size:12.5px;color:var(--farol-perto);">Forma registrada incorretamente</span></div>
    ${P.length ? `<div style="margin-top:4px;">${caixaGrade(ln)}</div>` : `<div style="font-size:12.5px;color:var(--tx-3);margin-top:2px;">${trEscH(x.explicacao || '')}</div>`}${acao}</div>`;
}
async function caixaSugFormaPedir(chave, k) {
  const x = (CAIXA_FECHDIF || []).find(y => String(y.chave) === chave); if (!x) return;
  const f = (document.getElementById(k) || {}).value || '';
  if (!f) return avisoAcao('atencao', '! Escolha a forma de pagamento.');
  const dia = String(x.dia).slice(0, 10), s = rmbSessao() || {};
  const P = caixaSugFormaDoX(x).filter(y => { const t = caixaSugFormaPed(y); return !t || (t.feito_em && !/TROCADO|JA_ESTAVA/.test(t.resultado || '')); });
  if (!P.length) return;
  avisoAcao('enviando', 'Enviando pedido…');
  try { await rmbGarantirTokenValido(); } catch (e) {}
  const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_troca_forma_pedido`, { method: 'POST', headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify(P.map(y => ({ unidade: x.unidade, dia, caixa: x.caixa || null, id_sale: Number(y.id_sale), seq: y.seq == null ? null : Number(y.seq), valor: Number(y.valor) || 0,
      forma_antes: x.forma, forma_nova: f, motivo: 'FECHAMENTO', quem: s.email }))) });
  if (!r.ok) { const e = await trErroDe(r); return avisoAcao('erro', /duplicate|unique/i.test(e) ? '✗ Já existe um pedido para esta venda.' : `✗ Não foi possível pedir a troca: ${e}.`); }
  avisoAcao('ok', `✓ Troca para ${f} solicitada às ${avisoHora()} para ${P.length} pagamento${P.length > 1 ? 's' : ''}.`);
  await caixaTfpReler();
}
function caixaFormaTabelaHtml(x, V0, modo) {
  // 02/12 (Organizador: "nada em verde entre as pendências"): no quadro 1 só as vendas que faltam; as explicadas vão para Resolvidas
  const val0 = new Map((CAIXA_VALID || []).map(v => [v.chave, v]));
  const V = modo === 'decidir' ? V0.filter(v => !val0.has('fechv:' + x.chave + ':' + v.id_sale)) : V0;
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const val = new Map((CAIXA_VALID || []).map(v => [v.chave, v]));
  const ck = (v) => 'fechv:' + x.chave + ':' + v.id_sale;
  const feitas = V.filter(v => val.has(ck(v))).length;
  const fiadoF = /fiado/i.test(x.forma || '');   // 02/12 (quadro Fiado): a venda em Fiado se decide no quadro Fiado, que explica a linha daqui
  const sel = 'background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:5px;';
  // rodada 12 (dono 03/12 03:18, AV 27/11 pedido 284 R$ 36,99): a forma do fechamento usa a GRADE ÚNICA (caixaGrade), venda a venda
  const [oqF, onF] = caixaFechOqueOnde(x), falta = Number(x.saldo) < 0;
  const ln = V.map(v => { const ref = CAIXA_VREF[String(v.id_sale)] || {}, G = caixaGradeVenda(v.id_sale, ref.ref_venda);
    const e = val.get(ck(v)), id = 'cxFv_' + String(v.id_sale) + '_' + String(x.chave).replace(/[^A-Za-z0-9]/g, '');
    const hora = trEscH(caixaHoraPaga(v.id_sale) || caixaHoraSaipos(v.id_sale) || String(v.hora_ref || '').slice(11, 16) || String(ref.hora || '').slice(0, 5)) + caixaHorasSub(v.id_sale);
    const est = e ? `<div style="font-size:12px;color:var(--farol-ok);">${trEscH(CX_TIPO_ROT[e.tipo] || '')}${e.motivo ? ' · ' + trEscH(e.motivo) : ''}</div>` : '';
    const acao = e || x.situacao === 'DECIDIDA' ? est : fiadoF ? '<span style="font-size:12px;color:var(--tx-3);">Ir para Fiado ↓</span>' : caixaGradeBtDecidir();
    const oq = V.length === 1 ? oqF : `${x.forma} · ${V.length} vendas · ${falta ? 'Faltou' : 'Sobrou'} ${R(x.saldo)}`;
    return caixaGradeLinha({ id: v.id_sale, dlv: x.caixa === 'DELIVERY', hora, mesa: G.mesa + caixaFiadoEtiq(v.id_sale), garcom: G.garcom, itens: G.itens,
      reg: `<b>${R(v.valor)}</b>${caixaGradeSub(trEscH(x.forma))}`, pas: '', dif: V.length === 1 ? caixaGradeDif(x.saldo, !falta) : '',
      oque: trEscH(oq), onde: trEscH(onF), acao },
      e || x.situacao === 'DECIDIDA' || fiadoF ? '' : caixaGradeExp(`<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        ${caixaFechBts(x, v, V.length)}
        <span class="cx-fv-outro" style="display:none;flex:1 1 100%;gap:6px;flex-wrap:wrap;align-items:center;">
        <select class="cx-fv-d" style="${sel}">${CX_DEC_TODAS.slice().reverse().map(([d, t]) => `<option value="${d}">${t}</option>`).join('')}</select>
        <input class="cx-fv-t" placeholder="Motivo (obrigatório)" style="flex:1 1 200px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;">
        <button class="preset-btn active" onclick="caixaFechVendaJustificar(this, '${trEscH(String(x.chave)).replace(/'/g, '')}', ${Number(v.id_sale)}, ${Number(v.valor) || 0}, ${V.length})">Gravar</button></span></div>`, id)); }).join('');
  // r15c (dono 03/12 16:31: "ficou fora do padrão combinado, era pra ser faltou e sobrou", AV 27/11 pedido 284 Pendente R$ 36,99):
  // no quadro 1 a forma do fechamento é LINHA da grade de Sobrou/Faltou, sem bloco nem título próprio (caso c78)
  if (modo === 'decidir') return ln;
  return `<div class="cx-fd" style="padding:6px 0;border-top:1px dashed var(--line);">
    <div style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;"><span><b>${trEscH(x.forma)}</b> · ${Number(x.saldo) < 0 ? '− ' : ''}${R(x.saldo)}</span>
      ${modo === 'decidir' ? `<span style="font-size:12.5px;color:var(--farol-perto);">${V.length} a decidir</span>` : `<span style="font-size:12.5px;color:${x.situacao === 'DECIDIDA' || feitas === V.length ? 'var(--farol-ok)' : 'var(--farol-perto)'};">${x.situacao === 'DECIDIDA' ? (x.explicacao ? trEscH(x.explicacao) : 'Explicada') : `${feitas} de ${V.length} vendas explicadas`}</span>`}</div>
    <div style="margin-top:4px;">${caixaGrade(ln)}</div></div>`;
}
// rodada 12 (dono 03/12 03:12): na forma do fechamento, os mesmos botões das pendências — o que aconteceu e, se não foi pago, o destino;
// "Outro motivo" é o único com texto
function caixaFechBts(x, v, total) {
  const ch = trEscH(String(x.chave)).replace(/'/g, ''), a = `'${ch}', ${Number(v.id_sale)}, ${Number(v.valor) || 0}, ${total}`;
  const b = (rot, dec, cls) => `<button class="preset-btn${cls || ''}" style="margin:1px 0;" onclick="caixaFechVendaJustificar(this, ${a}, '${dec}', '${rot.replace(/'/g, '')}')">${trEscH(rot)}</button>`;
  const mbF = x.caixa === 'DELIVERY' ? caixaMotoboyDe(v.id_sale) : '';
  const naoPago = x.caixa === 'DELIVERY' ? (mbF ? b('Autorizo o desconto · Pagar motoboys', 'FALTA_DELIVERY') : '') + b('A empresa assume', 'FALTA_DELIVERY_EMPRESA')   // r16: só os dois
    : b('Não foi pago · Desconto do 10%', 'FALTA_SALAO_DESCONTA') + b('Não foi pago · Quebra de caixa (empresa)', 'FALTA_SALAO_NAO_DESCONTA');
  // 03/12 12:32 (dono; livro caixa-sobrou-sem-autorizo): forma que SOBROU usa os motivos da sobra, sem "Não foi pago" nem desconto
  if (Number(x.saldo) > 0) return '<span style="font-size:12.5px;color:var(--tx-3);">O que aconteceu?</span>' + CX_OPC.maq.filter(([, d]) => d !== '*').map(([rot, d]) => b(rot, d)).join('')
    + `<button class="preset-btn" style="margin:1px 0;" onclick="const o=this.parentElement.querySelector('.cx-fv-outro'); o.style.display = o.style.display === 'none' ? 'flex' : 'none';">Outro motivo (escrever)</button>`;
  // r16 (dono 03/12 16:43): no delivery o que faltou é o motoboy que não cobrou — só os dois botões
  if (mbF) return `<span style="font-size:12.5px;color:var(--tx-3);">Não achamos a cobrança na maquininha nem em Pagar motoboys › Maquininha do dia. Motoboy ${trEscH(mbF)}.</span>` + naoPago;
  return '<span style="font-size:12.5px;color:var(--tx-3);">O que aconteceu?</span>'
    + b('Outra forma de pagamento', 'SEM_EFEITO') + b('Venda registrada duas vezes', 'SEM_EFEITO') + b('Cortesia', 'FALTA_SALAO_NAO_DESCONTA') + naoPago
    + `<button class="preset-btn" style="margin:1px 0;" onclick="const o=this.parentElement.querySelector('.cx-fv-outro'); o.style.display = o.style.display === 'none' ? 'flex' : 'none';">Outro motivo (escrever)</button>`;
}
async function caixaFechVendaJustificar(bt, chave, idSale, valor, total, dec0, tx0) {
  const x = (CAIXA_FECHDIF || []).find(y => String(y.chave) === chave); if (!x) return;
  const tr = bt.closest('tr'), dec = dec0 || tr.querySelector('.cx-fv-d').value, tx = (tx0 || tr.querySelector('.cx-fv-t').value || '').trim();
  if (tx.length < 3) return avisoAcao('atencao', '! Informe o motivo.');
  bt.disabled = true; bt.textContent = 'Gravando…';
  const dia = String(x.dia).slice(0, 10), ref = (CAIXA_VREF[String(idSale)] || {}).ref_venda || ('venda ' + idSale);
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: dia, p_chave: 'fechv:' + x.chave + ':' + idSale, p_bloco: 'fechamento',
    p_valor: valor, p_explicacao: tx, p_decisao: dec, p_caixa: x.caixa, p_responsavel: null, p_descricao: 'fechamento do Saipos · ' + x.forma + ' · ' + ref });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Gravar'; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaFechVendaJustificar(bt, chave, idSale, valor, total, dec0, tx0)); }
  await caixaRecarregarValidadas();
  // todas as vendas explicadas → a forma fica explicada (sem efeito na forma: o efeito já está em cada venda)
  const feitas = (CAIXA_VALID || []).filter(v => String(v.chave).startsWith('fechv:' + x.chave + ':')).length;
  if (feitas >= total) {
    const rf = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: dia, p_chave: x.chave, p_bloco: 'fechamento', p_valor: Number(x.saldo) || 0,
      p_explicacao: `explicada venda a venda (${total})`, p_decisao: 'SEM_EFEITO', p_caixa: x.caixa, p_responsavel: null, p_descricao: 'fechamento do Saipos · ' + x.forma });
    if (rf.ok) { const novo = await consultarTudo('vw_caixa_fechamento_diferenca?select=*&dia=eq.' + dia + '&unidade=eq.' + encodeURIComponent(x.unidade)).catch(() => null);
      if (novo) CAIXA_FECHDIF = (CAIXA_FECHDIF || []).filter(y => !(y.unidade === x.unidade && String(y.dia).slice(0, 10) === dia)).concat(novo); }
  }
  avisoAcao('ok', `✓ Gravado às ${avisoHora()} · ${feitas >= total ? 'Todas as vendas explicadas' : `${feitas} de ${total} vendas explicadas`}.`);
  renderModuloCaixa();
}
// lê as vendas das formas pendentes do dia; devolve a promessa (true = leu) e não desenha. A abertura chama antes do desenho único (c176)
function caixaFVendLer(u, dia, forma) {
  const k = u + '|' + dia;
  CAIXA_FVEND[k] = null;
  const fs = [...new Set([...(CAIXA_FVEND_FS[k] || []), forma].concat((CAIXA_FECHDIF || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && (x.situacao === 'PENDENTE' || x.situacao === 'DECIDIDA')).map(x => x.forma)))];
  CAIXA_FVEND_FS[k] = new Set(fs);
  return consultarTudo(`vw_saipos_pagamentos?select=id_sale,tipo,valor,hora_ref,canal&unidade=eq.${encodeURIComponent(u)}&shift_date=eq.${dia}&cancelada=is.false&tipo=in.(${fs.map(f => '"' + encodeURIComponent(f) + '"').join(',')})`)
    .then(L => { CAIXA_FVEND[k] = L || []; return true; }).catch(() => { CAIXA_FVEND[k] = []; return false; });
}
function caixaFormaVendasHtml(u, dia, forma, cx) {
  const k = u + '|' + dia;
  if (CAIXA_FVEND[k] === undefined || caixaFVendFalta(k, forma)) {
    caixaFVendLer(u, dia, forma).then(leu => { if (leu) renderModuloCaixa(); });
    return '';
  }
  const L = (CAIXA_FVEND[k] || []).filter(v => v.tipo === forma && (!cx || !CAIXA_VREF[String(v.id_sale)] || !CAIXA_VREF[String(v.id_sale)].caixa || CAIXA_VREF[String(v.id_sale)].caixa === cx));
  if (!L.length) return '';
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const lin = L.map(v => { const ref = CAIXA_VREF[String(v.id_sale)] || {};
    return `<div style="font-size:12px;color:var(--tx-3);padding-left:10px;">${trEscH(ref.ref_venda || ('venda ' + v.id_sale))} · ${trEscH(caixaHoraPaga(v.id_sale) || caixaHoraSaipos(v.id_sale) || String(v.hora_ref || ref.hora || '').slice(11, 16) || String(ref.hora || '').slice(0, 5))}${v.canal ? ' · ' + trEscH(String(v.canal).toLowerCase()) : ''} · ${R(v.valor)}${caixaFiadoEtiq(v.id_sale)}</div>`; }).join('');
  // forma com muitas vendas (ex.: iFood online): a diferença não é de uma venda só — a lista fica recolhida
  return L.length <= 8 ? lin : `<details style="padding-left:10px;"><summary style="cursor:pointer;font-size:12px;color:var(--tx-3);">${L.length} vendas · ${R(L.reduce((a, v) => a + Number(v.valor || 0), 0))} · Ver vendas</summary>${lin}</details>`;
}
// 02/12/2026 [dono] (16:06, nova ordem do detalhe): modo 'decidir' = só as formas a justificar (quadro 1); modo 'resolvidas' = o resto e a
// conta do fechamento, dentro de Resolvidas. A forma Fiado sai daqui (vive no quadro Fiado; Financeiro 26f93d0).
// 02/12/2026 [dono] (rodada 4, 23:48): não há bloco próprio "formas a justificar" — cada forma vai para Sobrou (saldo > 0) ou Faltou (saldo < 0)
const caixaCentavoDelivery = x => x.caixa === 'DELIVERY' && /^dinheiro$/i.test(String(x.forma || '')) && Math.abs(Number(x.saldo || 0)) < 0.015;
function caixaFechSaiposHtml(u, dia, cx, modo, sinal, pula) {
  // r15b (dono 03/12 16:23; livro chat-frente-financeiro/respostas/abertura-um-centavo-e-zero, 26/11): a abertura de R$ 0,01 do delivery é
  // zero — o Saipos não abre zerado; o "Dinheiro − R$ 0,01" que ela deixa no fechamento não aparece em conta nem tela (caso c77)
  const L0 = (CAIXA_FECHDIF || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && x.caixa === cx && !caixaCentavoDelivery(x));
  const aDecidir = x => (x.situacao === 'PENDENTE' || x.situacao === 'SUGESTAO_FORMA') && caixaFechNaoFiado(x);
  const L = modo === 'decidir' ? L0.filter(x => aDecidir(x) && !(pula && pula(x)) && (!sinal || (sinal === 'S' ? Number(x.saldo) > 0 : Number(x.saldo) <= 0))) : modo === 'resolvidas' ? L0.filter(x => !aDecidir(x) && caixaFechNaoFiado(x)) : L0;
  if (!L.length) return '';
  const R = v => (Number(v) < 0 ? '− ' : '') + 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const soma = f => L.filter(f).reduce((a, x) => a + Number(x.saldo || 0), 0);
  const tot = L0.reduce((a, x) => a + Number(x.saldo || 0), 0), maq = soma(x => x.situacao === 'MAQUININHA'), din = soma(x => x.situacao === 'DINHEIRO'),
    agu = soma(x => x.situacao === 'AGUARDANDO'), jus = L0.filter(x => x.situacao === 'PENDENTE' || x.situacao === 'DECIDIDA' || x.situacao === 'SUGESTAO_FORMA').reduce((a, x) => a + Number(x.saldo || 0), 0), bco = soma(x => x.situacao === 'BANCO'), cas = soma(x => x.situacao === 'CASADO_AUTO');
  const cab = modo === 'decidir' ? '' : `<div style="font-size:12.5px;color:var(--tx-3);margin-top:6px;">Fechamento no Saipos · Total <b>${R(tot)}</b> · Maquininha ${R(maq)} + dinheiro ${R(din)} + aguardando ${R(agu)}${bco ? ' + recebido no banco ' + R(bco) : ''}${cas ? ' + conferido com a maquininha ' + R(cas) : ''} + a decidir ${R(jus)}.</div>`;
  const lin = x => {
    const k = 'fd' + String(x.chave || '').replace(/[^A-Za-z0-9]/g, '');
    // 26/11 16:17 (dono: "não estamos mais aceitando fiado, com exceção de compras do Fabio, Hellen e Jane"): as vendas do Fiado abertas
    const fiado = [];   // 26/11 16:33: o fiado tem bloco próprio (caixaFiadoValeHtml), com todos, inclusive os de R$ 0
    // 30/11 15:30 (dono: "os detalhes pararam de aparecer nas justificativas"): cada forma a justificar mostra as vendas dela
    const vendasTx = x.situacao === 'PENDENTE' || x.situacao === 'DECIDIDA' ? caixaFormaVendasHtml(u, dia, x.forma, x.caixa) : '';
    const fiadoTx = vendasTx + fiado.map(f => `<div style="font-size:12px;color:${f.situacao === 'ALERTA' ? 'var(--farol-fora)' : 'var(--tx-4)'};padding-left:10px;">${trEscH(f.ref_venda || 'venda')} · ${/\d\d\/\d\d/.test(String(f.hora || '')) ? trEscH(String(f.hora)) : caixaDdm(String(f.dia).slice(0, 10)) + ' ' + trEscH(String(f.hora || '').slice(0, 5))} · ${trEscH(f.cliente || 'sem cliente')} · ${R(f.valor)}${f.situacao === 'ALERTA' ? ' · ⚠ fiado não autorizado' : f.situacao === 'AUTORIZADO' ? ' · autorizado' : f.situacao === 'SEM VALOR' ? ' · refeição sem valor' : ''}</div>`).join('');
    const base = `<b>${trEscH(x.forma)}</b> · ${R(x.saldo)}`;
    // 30/11 (Financeiro 366c0a4): Pix que entrou no extrato = resolvido; forma errada com passada da maquininha = o robô troca
    if (x.situacao === 'BANCO' || x.situacao === 'CASADO_AUTO') return `<div style="padding:4px 0;border-top:1px dashed var(--line);color:var(--farol-ok);">${base} <span style="font-size:12px;">${trEscH(x.explicacao || 'Recebido no banco')}</span></div>`;
    if (x.situacao === 'SUGESTAO_FORMA') return caixaSugFormaHtml(x, base, modo);
    const V = x.situacao === 'PENDENTE' || x.situacao === 'DECIDIDA' ? caixaFormaVendas(u, dia, x.forma, x.caixa) : null;
    if (V && V.length && V.length <= 8) return caixaFormaTabelaHtml(x, V, modo);
    // rodada 12 (dono 03/12 03:18): a forma sem venda a venda (mais de 8 vendas, ex.: iFood online, ou lendo) é UMA linha da grade única;
    // as vendas vão na coluna Itens e a explicação da forma inteira na linha escondida
    if (x.situacao === 'PENDENTE') { const [oq, on] = caixaFechOqueOnde(x);
      const so = modo === 'decidir';   // r15c: no quadro 1 só a linha (a grade é a de Sobrou/Faltou)
      return (so ? '' : `<div class="cx-fd" style="padding:6px 0;border-top:1px dashed var(--line);">`) + (so ? (t => t) : caixaGrade)(caixaGradeLinha({ dlv: x.caixa === 'DELIVERY', hora: '', mesa: '', garcom: V === null ? '<span style="color:var(--tx-4);">carregando as vendas…</span>' : x.caixa === 'DELIVERY' ? '<span style="color:var(--tx-4);">várias vendas</span>' : '',
        itens: vendasTx ? `<div style="font-size:12px;">${vendasTx}</div>` : '', reg: `<b>${R(Math.abs(Number(x.saldo || 0)))}</b>${caixaGradeSub(trEscH(x.forma))}`.replace('<b>− ', '<b>'), pas: '',
        dif: caixaGradeDif(x.saldo, Number(x.saldo) > 0), oque: trEscH(oq), onde: trEscH(on), acao: caixaGradeBtDecidir() },
        caixaGradeExp(`<div class="cx-fd-f" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;"><span style="font-size:12.5px;color:var(--tx-3);">Decidir para todas as vendas em ${trEscH(x.forma)} · Destino da diferença</span>
        <select class="cx-fd-d" style="background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;">${CX_DEC_TODAS.slice().reverse().map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
        <input class="cx-fd-t" placeholder="Motivo (obrigatório)" style="flex:1 1 200px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;">
        <button class="preset-btn active" onclick="caixaFechJustificar(this, '${trEscH(String(x.chave)).replace(/'/g, '')}')">Gravar</button></div>`), ' data-fd="1"')) + (so ? '' : '</div>'); }
    if (x.situacao === 'DECIDIDA') return `<div style="padding:4px 0;border-top:1px dashed var(--line);color:var(--farol-ok);">${base} <span style="font-size:12px;color:var(--tx-3);">· Motivo: ${trEscH(x.explicacao || '')}${x.decidida_por ? ' (' + trEscH(String(x.decidida_por).split('@')[0]) + ')' : ''}</span>${fiadoTx}</div>`;
    // 26/11 16:17 (dono): o vale espera a Rede até 5 dias; no 6º vira pendência
    const cinza = x.situacao === 'MAQUININHA' ? 'Conferido na maquininha' : x.situacao === 'DINHEIRO' ? 'Conferido no envelope' : x.situacao === 'AGUARDANDO' ? (/pix/i.test(String(x.forma || '')) && !/rede/i.test(String(x.forma || ''))
      // 18/12/2026 [dono] (barreira): Pix espera o extrato do Itaú até D+5 dias úteis, não a Rede (c191)
      ? 'Esperando o extrato do Itaú até ' + caixaDdm(caixaDiaUtilMais(String(x.dia).slice(0, 10), 5))
      : 'Aguardando a Rede até ' + caixaDdm(caixaHellenMais(String(x.dia).slice(0, 10), CAIXA_VALE_DIAS))) : trEscH(x.situacao || '');
    return `<div style="padding:4px 0;border-top:1px dashed var(--line);color:var(--tx-4);">${base} · ${cinza}</div>`;
  };
  const ordem = { PENDENTE: 0, DECIDIDA: 1, AGUARDANDO: 2, MAQUININHA: 3, DINHEIRO: 4 };
  // rodada 12: "O que é" e "Onde conferir" são colunas da grade única (caixaFechOqueOnde em cada linha), não uma frase em cima
  if (modo === 'decidir') return L.slice().sort((a, b) => (a.situacao in ordem ? ordem[a.situacao] : 9) - (b.situacao in ordem ? ordem[b.situacao] : 9)).map(lin).join('');
  return cab + L.slice().sort((a, b) => (a.situacao in ordem ? ordem[a.situacao] : 9) - (b.situacao in ordem ? ordem[b.situacao] : 9)).map(lin).join('');
}
async function caixaFechJustificar(bt, chave) {
  const x = (CAIXA_FECHDIF || []).find(y => String(y.chave) === chave); if (!x) return;
  const box = bt.closest('.cx-fd') || bt.closest('tbody'), dec = box.querySelector('.cx-fd-d').value, tx = (box.querySelector('.cx-fd-t').value || '').trim();
  if (tx.length < 3) return avisoAcao('atencao', '! Escreva o que aconteceu.');
  bt.disabled = true; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: String(x.dia).slice(0, 10), p_chave: x.chave, p_bloco: 'fechamento',
    p_valor: Number(x.saldo) || 0, p_explicacao: tx, p_decisao: dec, p_caixa: x.caixa, p_responsavel: null, p_descricao: 'fechamento do Saipos · ' + x.forma });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Gravar'; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaFechJustificar(bt, chave)); }
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}.`);
  const un = 'unidade=eq.' + encodeURIComponent(x.unidade);
  const novo = await consultarTudo('vw_caixa_fechamento_diferenca?select=*&dia=eq.' + String(x.dia).slice(0, 10) + '&' + un).catch(() => null);
  if (novo) CAIXA_FECHDIF = (CAIXA_FECHDIF || []).filter(y => !(y.unidade === x.unidade && String(y.dia).slice(0, 10) === String(x.dia).slice(0, 10))).concat(novo);
  renderModuloCaixa();
}
// 26/11/2026 [dono] (Financeiro 15:43, vw_caixa_envelope_transito): o dinheiro que a filial manda à Água Verde, até a Hellen marcar que chegou
function caixaTransitoHtml() {
  const L = (CAIXA_TRANSITO || []).filter(x => x.situacao === 'EM TRÂNSITO' || x.alerta);
  if (!L.length) return '';
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const dd = d => String(d || '').slice(8, 10) + '/' + String(d || '').slice(5, 7);
  const nomeL = u => (typeof lojaNome === 'function' ? lojaNome(u) : u);
  return `<div class="section-label" style="text-align:left;margin-top:16px;">Dinheiro enviado à Água Verde · ${L.length}</div>
    <div class="contexto" style="text-align:left;">${L.map(x => `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line);">
      <span>${trEscH(nomeL(x.unidade_origem))} · ${x.origem === 'PAINEL' ? 'informado' : 'enviado'} ${dd(x.lancado_no_saipos_em)} · <b>${R(x.valor_enviado)}</b> ·
        <span style="color:${x.alerta ? 'var(--farol-fora)' : 'var(--tx-3)'};">${trEscH(x.situacao)}${x.situacao === 'EM TRÂNSITO' ? ' há ' + x.dias_em_transito + ' dia(s)' : ''}${x.diferenca && Math.abs(+x.diferenca) >= 0.005 ? ' · diferença ' + R(x.diferenca) : ''}</span></span>
      ${x.situacao === 'EM TRÂNSITO' ? `<span style="white-space:nowrap;"><button class="preset-btn active" onclick="caixaTransitoReceber(${Number(x.saida_id_titulo)}, ${Number(x.valor_enviado) || 0}, this)">Chegou</button>
        <a href="javascript:void(0)" style="font-size:12px;color:var(--tx-4);margin-left:6px;" onclick="caixaTransitoReceber(${Number(x.saida_id_titulo)}, ${Number(x.valor_enviado) || 0}, this, true)">outro valor</a></span>` : ''}</div>`).join('')}</div>`;
}
// 04/12/2026 [dono] (checklist da entrega, menos cliques; "Tem que finalizar no chegou, sem mais cliques"): "Chegou" grava o valor enviado
// com 1 clique; só "outro valor" pergunta quanto chegou (caso c106)
async function caixaTransitoReceber(id, valor, bt, outro) {
  const v = outro ? prompt('Enviado: R$ ' + fmt(valor) + '. Quanto chegou à Água Verde?', String(valor).replace('.', ',')) : String(valor).replace('.', ',');
  if (v === null) return;
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  if (!(n >= 0)) return avisoAcao('atencao', '! Digite o valor recebido. Se nada chegou, digite 0.');
  const obs = Math.abs(n - valor) >= 0.005 ? (prompt('Chegou um valor diferente. Qual foi o motivo?') || '') : '';
  bt.disabled = true; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_envelope_receber', { p_saida_id_titulo: id, p_valor: n, p_observacao: obs || null });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Chegou'; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r))); }
  const frase = await r.json().catch(() => '');
  avisoAcao('ok', '✓ ' + (typeof frase === 'string' && frase ? frase : 'Gravado às ' + avisoHora() + '.'));
  CAIXA_TRANSITO = await consultarTudo('vw_caixa_envelope_transito?select=*&order=lancado_no_saipos_em').catch(() => CAIXA_TRANSITO);
  if (typeof cofreCarregar === 'function') await cofreCarregar().catch(() => null);   // o "Chegou" pode ter zerado o envelope da filial (c104)
  renderModuloCaixa();
}
// id_sale da chave da pendência (dif:/pdv:/pix:/quase:/troca:/divid: o 1º) e a linha de detalhe da venda
const caixaIdDaChave = (c) => (String(c || '').match(/^(?:dif|taxa|pdv|pix|quase|troca|divid):(\d+)/) || [])[1] || null;
// 30/11 (Financeiro, mesa 70 AV 27/11): a hora daqui é a de ABERTURA da venda; a do começo da linha é a do pagamento
// 30/11/2026 [dono] (Financeiro 19:05): a venda do salão chega ao Saipos 6 h atrasada (o painel soma 6 h) — a tela mostra as duas horas
// da abertura e a do pagamento, para a Hellen achar a venda no Saipos: "aberta 20:46 (no Saipos 14:46) · paga 23:30"
// 02/12/2026 [dono] (15:35/15:37: "pra procurar a venda o ideal é o horário que ela aparece no Saipos"; Financeiro, livro
// fechamento-hora-do-saipos): em TODA linha a hora mostrada é a do Saipos (hora_aberta_saipos); a real (+6 h Goomer) entre parênteses e o
// pagamento no sub-texto. O casamento com a maquininha segue pela hora do pagamento: só a exibição muda.
const caixaHoraSaipos = id => { const v = id && CAIXA_VREF[String(id)]; return v && v.hora_aberta_saipos ? String(v.hora_aberta_saipos).slice(0, 5) : ''; };
// 03/12/2026 [conserto] (auditoria r9, Organizador 01:05): a coluna HORA mostra a hora do PAGAMENTO no Saipos (AV 29/11 comanda 37: paga
// 19:48, aberta 19:39; Pix CNPJ 955508071: paga 14:46, aberta 08:45 no Saipos) — é a hora que o casamento usa; a abertura vai no sub-texto
const caixaHoraPaga = id => { const v = id && CAIXA_VREF[String(id)]; return v && v.hora_paga ? String(v.hora_paga).slice(0, 5) : ''; };
// 03/12/2026 [dono] (rodada 8: "cada venda traz informações diferentes nos campos"): os campos de TODA linha do quadro 1 vêm de um lugar
// só — vw_caixa_venda_campos (mesa, comanda impressa, garçom, itens), por id_sale, lidos sob demanda para as linhas na tela
const CAIXA_VCAMPOS = {};
let CAIXA_VCAMPOS_FILA = null;
function caixaVendaCampos(id) {
  if (!id) return null;
  const k = String(id);
  if (CAIXA_VCAMPOS[k] !== undefined) return CAIXA_VCAMPOS[k];
  CAIXA_VCAMPOS[k] = null;
  if (!CAIXA_VCAMPOS_FILA) {
    CAIXA_VCAMPOS_FILA = [];
    setTimeout(() => { const ids = CAIXA_VCAMPOS_FILA; CAIXA_VCAMPOS_FILA = null;
      consultarTudo('vw_caixa_venda_campos?select=id_sale,mesa,comanda,pedido,garcom,itens,setor,motoboy&id_sale=in.(' + ids.join(',') + ')')
        .then(L => { (L || []).forEach(x => { CAIXA_VCAMPOS[String(x.id_sale)] = x; }); ids.forEach(i => { if (!CAIXA_VCAMPOS[i]) CAIXA_VCAMPOS[i] = {}; }); renderModuloCaixa(); })
        .catch(() => { ids.forEach(i => { if (!CAIXA_VCAMPOS[i]) CAIXA_VCAMPOS[i] = {}; }); }); }, 0);
  }
  CAIXA_VCAMPOS_FILA.push(k);
  return null;
}
// a linha do quadro 1 com os mesmos campos e o mesmo significado: hora do PAGAMENTO no Saipos (r9; sem venda, a hora da passada),
// "mesa M · comanda C" (comanda = número impresso), garçom e itens da venda
function caixaLinhaCampos(p, X) {
  X = X || {};
  const id = caixaIdDaChave(p.chave), C = caixaVendaCampos(id) || {}, ref = (id && CAIXA_VREF[String(id)]) || {};
  const mesa = C.mesa || X.mesa, comanda = C.comanda || X.comanda || ref.comanda_numero;
  // r16: no delivery a referência é sempre "pedido nº N (iFood X)"; no salão "mesa N · comanda N"
  const dlvRef = ref.caixa === 'DELIVERY' && /^pedido nº/.test(String(ref.ref_venda || '')) ? String(ref.ref_venda) : '';
  const tot = caixaTotemDe(id);
  const mc = (tot ? [tot, dlvRef].filter(Boolean).join(' · ') : dlvRef) || [mesa ? 'mesa ' + mesa : '', comanda ? 'comanda ' + comanda : ''].filter(Boolean).join(' · ')
    || (id ? String(ref.ref_venda || p.venda || '').replace(/ sem nº no Saipos \(achar pela hora e valor\)/, '') || 'venda' : '');
  const hs = id ? caixaHoraPaga(id) || caixaHoraSaipos(id) : '';
  // r15c (dono 03/12 16:31: "no delivery o principal problema é motoboys que não cobram na entrega"): no delivery a coluna mostra o motoboy da entrega
  // r17 (dono 03/12 17:33): no delivery a coluna é MOTOBOY e toda linha traz o motoboy da entrega (caixaGradeLinha com dlv)
  const moto = caixaMotoboyDe(id);
  const dlv = (ref.caixa || p.caixa || X.terminal_setor) === 'DELIVERY' || C.setor === 'DELIVERY';
  return { id, venda: !!id, hora: hs || String(p.hora || '').slice(0, 5), horaDaPassada: !hs, mesaComanda: mc, garcom: C.garcom || X.garcom || '', itens: C.itens || X.itens || '', motoboy: moto, dlv };
}
// r17 (dono 03/12 17:33: "No delivery muda o garçom pra motoboy no título, e garante que toda a linha traga a informação"): o motoboy da
// entrega vem de vw_caixa_venda_campos.motoboy (Foody/TrackEat); logística do iFood = "entregador do iFood"; venda do delivery sem entrega
// = "retirada no balcão"; passada sem venda = "sem venda no Saipos" (não há entrega a quem ligar) — caso c93
function caixaMotoboyCel(id) {
  if (!id) return '<span style="color:var(--tx-4);">Sem venda no Saipos</span>';
  const C = caixaVendaCampos(id);
  if (C === null) return '<span style="color:var(--tx-4);">…</span>';
  const m = String((C && C.motoboy) || caixaMotoboyDe(id) || '').trim();
  if (!m) return '<span style="color:var(--tx-4);">Retirada no balcão</span>';
  return /^(retirada no balcão|entregador do iFood|motoboy não registrado)$/.test(m) ? `<span style="color:var(--tx-3);">${trEscH(m.charAt(0).toUpperCase() + m.slice(1))}</span>` : trEscH(m);
}
function caixaMotoboyDe(id) { if (!id) return ''; const H = CAIXA_HELLEN, c = H && (H.cobr || []).find(x => String(x.id_sale) === String(id)); return c && c.entregador ? String(c.entregador).trim() : ''; }
// 03/12 12:34 (dono: "na falta é importante sabermos o horário certo da venda, pra procurarmos o valor perto desse horário"): a 1ª coluna
// é a hora REAL do pagamento (saipos_pagamentos.criado_em, a que bate com a maquininha); embaixo, sempre identificadas, "aberta" (real,
// hora_venda) e "no Saipos" (hora_origem, a da tela do Saipos; na Goomer 6 h antes). semPaga = a coluna já mostra o pagamento.
function caixaHorasTxt(id, semPaga) {
  const v = id && CAIXA_VREF[String(id)]; if (!v) return '';
  const h = t => String(t || '').slice(0, 5), a = h(v.hora_aberta || v.hora), sp = h(v.hora_aberta_saipos), pg = h(v.hora_paga);
  return [a ? 'aberta ' + a : '', sp && sp !== a ? 'no Saipos ' + sp : '', !semPaga && pg ? 'paga ' + pg : ''].filter(Boolean).join(' · ');
}
function caixaHorasSub(id, semPaga) { const t = caixaHorasTxt(id, semPaga); return t ? `<div style="font-size:11.5px;color:var(--tx-4);white-space:normal;">${trEscH(t)}</div>` : ''; }
function caixaRefTxt(id) { const v = id && CAIXA_VREF[String(id)]; if (!v) return ''; return [v.ref_venda, caixaHorasTxt(id), v.caixa ? 'setor ' + (v.caixa === 'SALÃO' ? 'salão' : 'delivery') : ''].filter(Boolean).join(' · '); }
const cgNum = v => Number(v) || 0;
function caixaFrenteNome(u, cx) {   // 'Caixa 14808' → 'CaixaSalao' (caixa_frente_nome); desconhecido fica "caixa <id>"
  const id = String(cx || '').replace(/\D/g, '');
  const f = (CAIXA_FRENTE || []).find(x => x.unidade === u && String(x.caixa_usuario) === id);
  return f ? f.nome : (id ? 'caixa ' + id : String(cx || 'caixa'));
}
// faixa "Frentes do dia" no alto do detalhe: nome · Saipos aberta/fechada · diferença do Saipos · painel
function caixaFrentesFaixa(unidade, dia) {
  const cont = document.getElementById('concartao-dia');
  if (!cont) return;
  const old = document.getElementById('cxFrentes'); if (old) old.remove();
  const T = (CAIXA_TURNOS || []).filter(t => t.unidade === unidade && t.dia === dia);
  if (!T.length) return;
  const hm = ts => ts ? String(ts).slice(8, 10) + '/' + String(ts).slice(5, 7) + ' ' + String(ts).slice(11, 16) : '';
  const D = (CAIXA_DIFSAI || []).filter(l => l.unidade === unidade && l.data === dia);
  const itens = CAIXA_HELLEN && !CAIXA_HELLEN.erro && CAIXA_HELLEN.trs ? caixaHellenItens().filter(x => x.u === unidade && x.dia === dia && !['aguardando', 'quebra'].includes(x.bloco)) : null;
  const tipos = { aberto: 'Fechar no Saipos', difsaipos: 'Decidir a diferença', contagem: 'Contar o envelope', cofre: 'Dinheiro', semcobr: 'Maquininha', pix: 'Pix', online: 'Pagamento online' };
  const linhas = T.map(t => {
    const nome = caixaFrenteNome(unidade, t.caixa), d = D.find(l => String(l.descricao || '').replace(/^.*?-\s*/, '').toLowerCase() === nome.toLowerCase());
    const v = d ? Math.round((cgNum(d.credito) - cgNum(d.debito)) * 100) / 100 : null;
    const sai = t.fechado === false ? `<b style="color:var(--farol-fora);">aberta desde ${hm(t.aberto_em)}</b>` : `<span style="color:var(--farol-ok);">fechada${t.fechado_em ? ' às ' + hm(t.fechado_em) : ''}</span>`;
    const rotT = { RECEITA: 'Sobra de caixa (vira receita)', QUEBRA_SALAO: 'Quebra de caixa (empresa) · Salão', QUEBRA_DELIVERY: 'Quebra de caixa (empresa) · Delivery', CONTAGEM_BATEU: 'Contagem bateu · Ajuste automático no Saipos', NA_CONTAGEM: 'Já na contagem do dia', COFRE: 'Foi para o cofre da loja', ABERTURA_0_01: 'Abertura de R$ 0,01 do delivery (conta como zero)' };   // 02/12 (Financeiro 19:3x): 2 códigos novos   // regra do dono de 11/11
    const dif = t.fechado === false ? '—' : v == null || Math.abs(v) <= 1.0001 ? 'sem diferença'
      : d && d.tratamento ? `R$ ${fmt(v)} <span style="color:var(--tx-4);">· ${rotT[d.tratamento] || trEscH(d.tratamento)}</span>` : `<b style="color:var(--farol-perto);">R$ ${fmt(v)}</b>`;
    return `<tr><td><b>${trEscH(nome)}</b></td><td>${sai}</td><td>${dif}</td></tr>`;
  }).join('');
  const acoes = itens == null ? [] : [...new Set(itens.filter(x => x.bloco !== 'troca').map(x => tipos[x.bloco] || 'Conferir'))], autos = itens == null ? 0 : itens.filter(x => x.bloco === 'troca').length;
  const pain = itens == null ? '' : acoes.length || autos ? (acoes.length ? `<b style="color:var(--farol-perto);">${acoes.join(' · ')}</b>` : '') + (autos ? `<span style="color:var(--tx-4);">${acoes.length ? ' · ' : ''}${autos} ${autos === 1 ? 'ajuste automático' : 'ajustes automáticos'}</span>` : '') : '<b style="color:var(--farol-ok);">Caixa fechado</b>';
  cont.insertAdjacentHTML('afterbegin', `<div id="cxFrentes" class="contexto" style="text-align:left;margin-bottom:8px;">
    <div style="display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;"><b>Situação do dia</b><span style="font-size:12px;">${pain}</span></div>
    <div style="overflow-x:auto;"><table style="font-size:12.5px;margin-top:4px;"><thead><tr><th>Frente</th><th>Saipos</th><th>Diferença no fechamento</th></tr></thead><tbody>${linhas}</tbody></table></div></div>`);
}
function caixaTravarDia(unidade, dia) {
  const cont = document.getElementById('concartao-dia');
  if (!cont) return;
  if (!document.getElementById('cxTravaCss')) { const st = document.createElement('style'); st.id = 'cxTravaCss';
    st.textContent = '.cx-travado button:not(.cx-livre), .cx-travado input:not(.cx-livre), .cx-travado select, .cx-travado textarea { pointer-events:none; opacity:.4; }'; document.head.appendChild(st); }   // 11/11: a contagem de hoje fica fora da trava (cx-livre)
  const dv = caixaDiaDaVez(unidade), trava = dv && dv.dia && dia > dv.dia && dia < CAIXA_NOVO_FLUXO;
  cont.classList.toggle('cx-travado', !!trava);
  const old = document.getElementById('cxTravaAviso'); if (old) old.remove();
  if (trava) cont.insertAdjacentHTML('afterbegin', `<div id="cxTravaAviso" class="contexto" style="text-align:left;border-color:var(--farol-perto);"><b style="color:var(--farol-perto);">🔒 Aguardando o fechamento de ${caixaDdm(dv.dia)}.</b> Este dia está disponível para consulta. <button class="preset-btn cx-livre" onclick="abrirDiaConcartao('${String(unidade).replace(/'/g, "\\'")}', '${dv.dia}')">Abrir ${caixaDdm(dv.dia)}</button></div>`);
}
async function abrirDiaConcartao(unidade, dia) {
  const cont = document.getElementById('concartao-dia');
  if (!cont) return;
  CAIXA_DRILL_CX = (CAIXA_FILTRO && CAIXA_FILTRO.caixa) || '';   // o filtro do alto manda no clique do dia
  cont.innerHTML = '<div class="contexto">Carregando vendas do dia…</div>';
  // vespera e dia seguinte entram como CANDIDATOS ao par (cartao passado 23:50 e
  // comanda fechada 00:29 nao pode aparecer sem par nos dois dias — dono, 09/09/2026);
  // so as linhas do proprio dia sao mostradas.
  const diaMais = k => { const x = new Date(dia + 'T12:00:00'); x.setDate(x.getDate() + k); return x.toLocaleDateString('en-CA'); };
  const [trs, pix, cobr, forma, descs, onl, robo] = await Promise.all([
    consultarTudo('vw_cartao_transacoes?select=*&dia=in.(' + [diaMais(-1), dia, diaMais(1)].join(',') + ')' +
      '&unidade=eq.' + encodeURIComponent(unidade) + '&order=dia,hora'),
    // PIX do dia (09/09/2026): QR da maquininha e chave, com o credito do banco que casou
    consultarTudo('vw_pix_conciliacao?select=dia,dia_turno,id_sale,numero,numero_pedido,mesa,data_venda,caixa,tipo,valor,entrega,entregador,subgrupo,recebido,aguardando,memo_banco,data_banco,conta_banco,fitid_banco&dia=in.(' + dia + ',' + diaMais(1) + ')' +
      '&unidade=eq.' + encodeURIComponent(unidade) + '&order=entrega'),
    // quem entregou cada venda de cartao/vale (para dizer "confirmar com o motoboy X")
    consultarTudo('vw_cartao_entrega_cobranca?select=id_sale,entregador&dia=eq.' + dia +
      '&unidade=eq.' + encodeURIComponent(unidade)),
    // forma registrada no PDV diferente da que passou (absorvida pela base; aqui so informa)
    consultarTudo('vw_cartao_bandeira_divergente?select=hora,registrado,passou,valor,nivel,numero,mesa,caixa,id_sale,referencia&dia=eq.' + dia +
      '&unidade=eq.' + encodeURIComponent(unidade) + '&order=hora'),
    // descontos MANUAIS do turno (salao e balcao) — a API diz valor e motivo, nao quem liberou (10/09/2026)
    consultarTudo('vw_descontos_dia?select=*&dia=eq.' + dia + '&unidade=eq.' + encodeURIComponent(unidade) + '&order=hora'),
    // online por caixa (10/09/2026 noite): a conferencia e "forma bate com o canal do pedido"
    consultarTudo('vw_caixa_online_dia?select=*&dia=eq.' + dia + '&unidade=eq.' + encodeURIComponent(unidade) + '&order=hora'),
    // troca de bandeira provada que o robô faz no Saipos (dono, 03/11/2026: "que vá pra diferença do caixa apenas diferenças de valores")
    consultarTudo('vw_caixa_troca_bandeira_robo?select=id_sale,valor,caixa,hora_venda,numero,mesa,forma_no_saipos,forma_nova,acao,feito_em&dia=eq.' + dia +
      '&unidade=eq.' + encodeURIComponent(unidade) + '&acao=in.(TROCAR,FEITO_AGUARDA_CARGA,DIVERGENTE)').catch(() => []),   // 05/11: DIVERGENTE = o robô já trocou
  ]);
  // 25/11: o PIX vem do dia e do seguinte; fica o do TURNO deste dia (dia_turno)
  const pixT = (pix || []).filter((x) => (x.dia_turno || x.dia) === dia); pix.length = 0; pixT.forEach((x) => pix.push(x));
  CAIXA_DRILL_DADOS = { unidade, dia, trs, pix, cobr, forma, descs, onl, robo };
  renderDiaConcartao(unidade, dia, trs, pix, cobr, forma, descs, onl);
  caixaFrentesFaixa(unidade, dia);
  caixaTravarDia(unidade, dia);
  caixaDiaEnxuto(unidade, dia);
}
// 25/11/2026 [dono] (Organizador 18:19: "abrindo cada aba ali, fica mais confuso ainda"): o dia abre enxuto — o título, as frentes
// (3 colunas) e a contagem do dinheiro; o venda a venda fica atrás de UM botão
function caixaDiaEnxuto(unidade, dia) {
  const cont = document.getElementById('concartao-dia');
  if (!cont || document.getElementById('cxDiaResto')) return;
  const fica = new Set(['cxFrentes', 'cxTravaAviso']);
  const box = cont.querySelector('[id^="cfBox_"]');
  const resto = document.createElement('div'); resto.id = 'cxDiaResto'; resto.style.display = 'none';
  [...cont.children].forEach((el) => { if (!fica.has(el.id)) resto.appendChild(el); });
  const nomeLoja = typeof lojaNome === 'function' ? lojaNome(unidade) : unidade;
  const topo = document.createElement('div');
  topo.innerHTML = `<div class="section-label" style="text-align:left;">${trEscH(nomeLoja)} · ${caixaDdm(dia)}</div>`;
  cont.insertBefore(topo, cont.firstChild);
  if (box) cont.appendChild(box);   // a contagem fica à vista
  const bt = document.createElement('div');
  bt.innerHTML = `<button class="preset-btn" style="margin-top:8px;" onclick="const r=document.getElementById('cxDiaResto'); const on=r.style.display==='none'; r.style.display=on?'':'none'; this.textContent=on?'esconder venda a venda':'ver venda a venda';">ver venda a venda</button>`;
  cont.appendChild(bt); cont.appendChild(resto);
}
// calc = { robo } (03/11/2026, lista da Hellen): faz o mesmo cruzamento sem desenhar e devolve as pendências do dia
// 05/12/2026 [dono] (02:04, meta de 3 s; caso c140): a conta dividida montava TODAS as combinações de 2 a 4 vendas antes de testar
// (~0,9 s por abertura). Agora percorre na MESMA ordem e para na primeira que serve; corta o ramo que já não pode servir: horários já
// mais espalhados que o limite (só aumenta) ou soma já acima do valor (valores todos ≥ 0). O par escolhido é o mesmo de antes.
function caixaPrimeiroCombo(pool, n, spreadMax, somaMax, ok) {
  const somaOk = pool.every((t) => +t.valor >= 0), atual = [];
  const gera = (ini, soma, lo, hi) => {
    if (atual.length === n) return ok(atual) ? [...atual] : null;
    for (let i = ini; i <= pool.length - (n - atual.length); i++) {
      const t = pool[i], s2 = soma + +t.valor, lo2 = Math.min(lo, t.t), hi2 = Math.max(hi, t.t);
      if (hi2 - lo2 > spreadMax) continue;
      if (somaOk && s2 > somaMax) continue;
      atual.push(t); const r = gera(i + 1, s2, lo2, hi2); atual.pop();
      if (r) return r;
    }
    return null;
  };
  return gera(0, 0, Infinity, -Infinity);
}
function renderDiaConcartao(unidade, dia, trs, pix, cobr, forma, descs, onl, calc) {
  const cont = calc ? null : document.getElementById('concartao-dia');
  if (!cont && !calc) return;
  const reaisCc = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const min = h => { const p = (h || '0:0:0').split(':'); return (+p[0]) * 60 + (+p[1]); };
  // minutos contados a partir da meia-noite do dia aberto (vespera negativa, seguinte > 1440)
  // hora antes das 10h pertence ao FIM do turno (dia = turno; corte 06:00 de 10/09/2026, 10:00 desde 03/11/2026 — dono: "o dia vai das 10:00 até o fechamento do caixa")
  const CORTE_TURNO = 600;
  // 30/11/2026 [dono] (Financeiro 45e7ab6): o que o banco casou sozinho (caixa_casado_auto) sai das pendências — a passada (nsu) e os
  // pagamentos sem forma (id_sale) — e vira uma linha de "Absorvido"
  const casAuto = (CAIXA_CASAUTO || []).filter(c => c.unidade === unidade);
  if (casAuto.length) {
    const nsus = new Set(casAuto.map(c => String(c.nsu))), ids = new Set();
    casAuto.forEach(c => (Array.isArray(c.pagamentos) ? c.pagamentos : []).forEach(pg => ids.add(String(pg.id_sale))));
    trs = trs.filter(x => !(x.origem === 'REDE' && nsus.has(String(x.referencia))) && !(x.origem === 'SAIPOS' && ids.has(String(x.referencia)) && /não cadastrado|pendente/i.test(String(x.detalhe || ''))));
  }
  trs.forEach(x => { const m0 = min(x.hora); x.t = m0 + (m0 < CORTE_TURNO ? 1440 : 0) + Math.round((new Date(x.dia + 'T12:00:00') - new Date(dia + 'T12:00:00')) / 864e5) * 1440; });
  // 25/11/2026 [conserto] (Organizador 19:47; Financeiro 20:00): a venda é do dia do TURNO (dia_turno), não do relógio — a de 00:03
  // num caixa aberto em 24/11 fica no 24
  const doDia = x => (x.dia_turno || x.dia) === dia;

  const saipos = trs.filter(t => t.origem === 'SAIPOS').map(t => ({ ...t, par: null }));
  const rede = trs.filter(t => t.origem === 'REDE').map(t => ({ ...t, usado: false }));
  // 05/11/2026 (Financeiro, auditoria da AV: 19 trocas falsas): o par era guloso, venda a venda, e cruzava duas vendas do
  // mesmo valor e do mesmo horário. Agora monta todos os pares possíveis e casa do melhor para o pior: menor tempo, com o
  // MESMO cartão (bandeira + crédito/débito/vale) como desempate — forma diferente pesa como 15 min a mais. No delivery,
  // a cobrança tem de ser depois de o pedido existir (pago_em = criação do pagamento no pedido): a cobrança das 20:00
  // não é do pedido criado às 22:08 (21/10, 38,38: a troca é real). No salão a maquininha cobra antes de a comanda
  // fechar, então ali não há essa trava.
  const minDe = (ts) => { if (!ts) return null; const d = String(ts).slice(0, 10), h = String(ts).slice(11, 16); if (!h) return null;
    return min(h) + Math.round((new Date(d + 'T12:00:00') - new Date(dia + 'T12:00:00')) / 864e5) * 1440; };
  saipos.forEach(s => { s.tPago = minDe(s.pago_em); s.entrega = /hora da entrega/.test(s.detalhe || ''); });
  const pares = [];
  saipos.forEach(s => rede.forEach(r => {
    if (Math.abs(+r.valor - +s.valor) > 0.005) return;
    const dt = Math.abs(r.t - s.t);
    if (dt > 180) return;                              // tolerância: 3 h
    if (s.entrega && s.tPago !== null && s.tPago <= s.t && r.t < s.tPago - 5) return;   // cobrou antes de o pedido existir
    // mesmo valor em dois caixas: prefere a maquininha do caixa da venda (SD = salao — dono, 10/09/2026)
    pares.push({ s, r, d: dt + (r.caixa && s.caixa && r.caixa !== s.caixa ? 60 : 0), ordem: dt + formaPeso(r.detalhe, s.detalhe) + (r.caixa && s.caixa && r.caixa !== s.caixa ? 60 : 0) });
  }));
  pares.sort((a, b) => a.ordem - b.ordem);
  pares.forEach(({ s, r, d }) => { if (s.par || r.usado) return; r.usado = true; r.parDe = s; s.par = r; s.dist = d; });
  // pagamento lançado no Saipos depois da cobrança (pago_em em outro dia, ex. 19,79 cobrado 31/10 e lançado 03/11) ou
  // cobrado na entrega bem depois (pedido 7901): segunda rodada, só MESMO valor e MESMA forma, até 2 dias de distância
  saipos.filter(s => !s.par).forEach(s => {
    const c = rede.filter(r => !r.usado && Math.abs(+r.valor - +s.valor) < 0.005 && formaCasa(r.detalhe, s.detalhe)
      && (Math.abs(r.t - s.t) <= 2880 || (s.tPago !== null && Math.abs(r.t - s.tPago) <= 2880)))
      .sort((a, b) => Math.min(Math.abs(a.t - s.t), s.tPago !== null ? Math.abs(a.t - s.tPago) : 1e9) - Math.min(Math.abs(b.t - s.t), s.tPago !== null ? Math.abs(b.t - s.tPago) : 1e9))[0];
    if (c) { c.usado = true; c.parDe = s; s.par = c; s.dist = Math.abs(c.t - s.t); }
  });
  let semParS = saipos.filter(s => !s.par);
  let semParR = rede.filter(r => !r.usado);
  let casados = saipos.filter(s => s.par);

  // Conta dividida (regra do dono, 28/08/2026): uma transação de um lado
  // composta pela soma de 2–3 do outro, componentes até 45 min entre si.
  // Medido em 01–07/08 AV: o caso real foi a maquininha cheia = soma de
  // partes do PDV (mesa dividida no PDV, um cartão pagou tudo); o inverso
  // não apareceu mas custa o mesmo — os dois sentidos rodam.
  const combina = (alvo, pool) => {
    for (const n of [2, 3]) {
      const itens = caixaPrimeiroCombo(pool, n, 45, +alvo.valor + 0.01, (itens) => {
        const soma = itens.reduce((a, t) => a + +t.valor, 0);
        const ms = itens.map(t => t.t);
        return Math.abs(soma - +alvo.valor) < 0.005 && Math.max(...ms) - Math.min(...ms) <= 45
            && ms.some(m => Math.abs(m - alvo.t) <= 180); });
      if (itens) return itens;
    }
    return null;
  };
  const compostos = [];
  [{alvos: semParS, pool: () => semParR, rotulo: 'PDV cheio = soma na maquininha'},
   {alvos: semParR, pool: () => semParS, rotulo: 'maquininha cheia = soma no PDV'}].forEach(p => {
    [...p.alvos].forEach(alvo => {
      if (alvo._composto) return;
      const itens = combina(alvo, p.pool().filter(t => !t._composto));
      if (itens) {
        itens.forEach(t => t._composto = true);
        alvo._composto = true;
        compostos.push({ alvo, itens, rotulo: p.rotulo });
      }
    });
  });
  // 25/11/2026 [conserto] (Financeiro 21:40, ensaio de 14 dias; de 25/11 em diante): CONTA JUNTA ou DIVIDIDA com centavos — 1 de um lado
  // = 2 ou 3 do outro, mesma loja e caixa, mesma bandeira e modalidade, soma com |diferença| ≤ R$ 0,05; as 2–3 a até 20 min entre si
  // e o par a até 30 min (ex.: cartão 178,14 = vendas 149,56 + 28,58)
  if (dia >= CAIXA_NOVO_FLUXO) {
    const livre = (t) => !t._composto;
    const combina5 = (alvo, pool) => {
      const P = pool.filter((t) => livre(t) && formaCasa(t.detalhe, alvo.detalhe) && (!alvo.caixa || !t.caixa || t.caixa === alvo.caixa));
      for (const n of [2, 3, 4]) {   // 30/11 (Financeiro): o banco junta até 4 partes; a tela também
        const itens = caixaPrimeiroCombo(P, n, 20, +alvo.valor + 0.06, (itens) => {
          const soma = itens.reduce((a, t) => a + +t.valor, 0), ms = itens.map((t) => t.t);
          return Math.abs(soma - +alvo.valor) <= 0.05 + 1e-9 && Math.max(...ms) - Math.min(...ms) <= 20 && ms.some((m) => Math.abs(m - alvo.t) <= 30); });
        if (itens) return itens;
      }
      return null;
    };
    [{ alvos: semParS, pool: () => semParR, rotulo: 'PDV cheio = soma na maquininha' }, { alvos: semParR, pool: () => semParS, rotulo: 'maquininha cheia = soma no PDV' }].forEach((q) => {
      [...q.alvos].forEach((alvo) => {
        if (alvo._composto) return;
        const itens = combina5(alvo, q.pool());
        if (itens) { itens.forEach((t) => { t._composto = true; }); alvo._composto = true; compostos.push({ alvo, itens, rotulo: q.rotulo + ' (centavos)' }); }
      });
    });
  }
  semParS = semParS.filter(t => !t._composto);
  semParR = semParR.filter(t => !t._composto);

  // Quase-par: mesmo horário (30 min), valor até R$ 2,00 diferente.
  // 28/08/2026: até R$ 0,10 era "arredondamento" e ia para "absorvido".
  // REVOGADO pelo dono em 14/09/2026: "trazer toda diferença a partir de 0,01 entre
  // venda registrada e valor passado na maquininha; está dando como conciliado valores
  // com diferença de centavos". Agora TODO quase-par vai para "2º conferir" — o array
  // arredond fica vazio de propósito (outras partes da tela ainda o leem).
  const arredond = [], conferir = [];
  // 25/11/2026 [conserto] (Financeiro 21:20, pedido do dono; vale de 25/11 em diante, o passado em lote não muda): par ÚNICO no dia,
  // mesma bandeira e modalidade, |diferença| ≤ R$ 0,05 — no SALÃO o cartão pode vir até 180 min ANTES da venda (a mesa fecha depois)
  // e até 15 min depois; no DELIVERY, ±15 min. Casa como "centavos" (resolvido, o centavo fica na sobra ou falta do dia).
  if (dia >= CAIXA_NOVO_FLUXO) {
    const cabe = (s, r) => { const dv = Math.abs(+r.valor - +s.valor), d = s.t - r.t;   // d > 0: o cartão passou antes da venda
      if (dv > 0.05 || !formaCasa(r.detalhe, s.detalhe)) return false;
      return s.caixa === 'SALÃO' ? (d <= 180 && d >= -15) : Math.abs(d) <= 15; };   // 25/11 21:40 (Financeiro): mesa que fecha até 168 min depois de pagar
    const S0 = semParS.filter(s => !s._composto), R0 = semParR.filter(r => !r._composto);
    S0.forEach(s => {
      const cand = R0.filter(r => !r._quase && cabe(s, r));
      if (cand.length !== 1) return;
      const r = cand[0];
      if (S0.filter(x => !x._quase && cabe(x, r)).length !== 1) return;   // único dos dois lados
      r._quase = s._quase = true;
      arredond.push({ s, r, dv: +r.valor - +s.valor, centavos: true });
    });
  }
  [...semParS].forEach(s => {
    let melhor = null, nota = Infinity;
    semParR.filter(r => !r._quase).forEach(r => {
      const dv = Math.abs(+r.valor - +s.valor), dt = Math.abs(r.t - s.t);
      if (dv > 0 && dv <= 2.00 && dt <= 30 && dv * 1000 + dt < nota) { nota = dv * 1000 + dt; melhor = r; }
    });
    if (melhor) {
      melhor._quase = s._quase = true;
      const dv = +melhor.valor - +s.valor;
      conferir.push({ s, r: melhor, dv });   // a partir de R$ 0,01 (dono, 14/09/2026)
    }
  });
  semParS = semParS.filter(t => !t._quase);
  semParR = semParR.filter(t => !t._quase);
  // o total soma as mesmas transações que o par usou (dono, 03/11/2026, via Financeiro): a maquininha casada conta
  // no caixa da venda — o TOTEM do delivery passa em terminal SD, que a base chama de Salão (AV 31/10: R$ 105,97 de "sobra")
  const caixaDoPar = (r, s) => { if (s && s.caixa) r.caixa = s.caixa; };
  rede.forEach(r => caixaDoPar(r, r.parDe));
  compostos.forEach(c => { if (c.alvo.origem === 'REDE') caixaDoPar(c.alvo, c.itens[0]); else c.itens.forEach(it => caixaDoPar(it, c.alvo)); });
  conferir.forEach(q => caixaDoPar(q.r, q.s));
  // troca de bandeira que o robô faz no Saipos: a venda já conta na forma em que passou e sai da diferença
  const roboDe = {};
  ((calc ? calc.robo : (CAIXA_DRILL_DADOS || {}).robo) || []).forEach(x => { roboDe[String(x.id_sale) + '|' + (+x.valor).toFixed(2)] = x; });
  const roboT = x => roboDe[String(x.referencia || x.id_sale) + '|' + (+x.valor).toFixed(2)];
  const formaDe = x => roboT(x) ? formaPadrao(roboT(x).forma_nova) : formaPadrao(x.detalhe);
  // vespera/dia seguinte serviram so de candidatos: daqui em diante, so o dia aberto
  semParS = semParS.filter(doDia); semParR = semParR.filter(doDia); casados = casados.filter(doDia);
  compostos.splice(0, compostos.length, ...compostos.filter(c => c.alvo.dia === dia));
  arredond.splice(0, arredond.length, ...arredond.filter(q => q.s.dia === dia));
  conferir.splice(0, conferir.length, ...conferir.filter(q => q.s.dia === dia));

  // ---- Mergulho do dia, versao transparente (dono, 09/09/2026: "a tela mais
  // transparente e funcional possivel"). UMA lista do que falta conferir, em
  // palavras de operador — hora, o que o Saipos diz, o que a maquininha/banco diz,
  // o que parece e o que fazer. O que o painel resolveu sozinho (conta dividida,
  // centavos) e o que bateu ficam recolhidos. Nada de "NSU"/"sem par" sem explicar.
  const hhmm = h => (h || '').slice(0, 5);
  const limpa = d => String(d || '').replace(' (hora da entrega)', ' · entrega');
  // numero como a equipe ve no Saipos: "8517 (3391)" = venda + pedido no parceiro;
  // o id interno so aparece nos dias que a reimportacao ainda nao cobriu.
  // sem numero e sem mesa (o Saipos nao gravou a referencia da mesa): 'salao' — o id interno nao ajuda ninguem
  // 30/11/2026 [dono] (13:51: "o detalhe da venda do salão pode trazer o número da comanda também? no detalhe do delivery o número do
  // pedido no iFood e no Saipos"; Financeiro): salão = mesa + comanda (numero_pedido); delivery = iFood nº + Saipos nº
  // 03/12 [dono] (rodada 8: "comanda 151904" × "comanda 5714"): a comanda é SEMPRE o número impresso que a loja vê no Saipos
  // (caixa_comanda_numero, via vw_caixa_venda_ref.comanda_numero) — nunca o numero_pedido nem o id do cartão
  const cmdN = x => { const v = CAIXA_VREF[String(x.id_sale || x.referencia)] || {}; return v.comanda_numero ? ' · comanda ' + v.comanda_numero : ''; };
  const numVenda = x => x.mesa ? 'mesa ' + x.mesa + cmdN(x)
    : x.numero ? (x.numero_pedido ? (/IFOOD/i.test(x.canal || '') ? 'iFood' : x.canal ? String(x.canal).toLowerCase() : 'pedido') + ' nº ' + x.numero_pedido + ' · ' : '') + 'Saipos nº ' + x.numero
    : (x.caixa === 'SALÃO' || /SAL|BALC/.test(x.canal || '')) ? 'salão' + cmdN(x) : 'sem nº';
  // venda de outro dia (ex.: pagamento residual lancado dias depois): mostra "de DD/MM"
  const deOutroDia = x => x.data_venda && x.data_venda !== dia ? ' · de ' + String(x.data_venda).slice(8, 10) + '/' + String(x.data_venda).slice(5, 7) : '';
  const rotVenda = x => numVenda(x) + deOutroDia(x);
  const moto = {};
  (cobr || []).forEach(c => { if (c.entregador) moto[String(c.id_sale)] = c.entregador; });
  const quem = t => moto[t.referencia] ? ' · motoboy ' + moto[t.referencia] : '';
  // 06/11/2026 (dono, via Financeiro: "diferença de até R$ 1 deixa de virar pendência"): o quase-par de até R$ 1 vai para
  // "Absorvido"; a exceção é delivery cobrado a menos com motoboy, que segue quebra do motoboy (regra de 11/09)
  [...conferir].forEach(q => { if (Math.abs(q.dv) <= 1.0001 && !(q.dv < 0 && moto[q.s.referencia])) { conferir.splice(conferir.indexOf(q), 1); arredond.push(q); } });
  const eVale = t => /^vr\b|ticket|alelo|pluxee|sodexo|^vale|\bben\b|voucher/i.test(t.detalhe || '');
  // 25/11/2026 [regra] (Financeiro 21:30, agenda #2406 do dono): vale sem passada na Rede, de 25/11 em diante, espera a confirmação do
  // equipamento (cinza, não vira pendência da Hellen) — até o dono dizer se o vale passa em máquina própria
  const valeEspera = t => eVale(t) && dia >= CAIXA_NOVO_FLUXO && !caixaValeVenceu(dia);
  const turnos = (CAIXA_TURNOS || []).filter(t => t.unidade === unidade && t.dia === dia).sort((a, b) => +b.total - +a.total);
  const hhmmTs = ts => ts ? String(ts).slice(11, 16) + (String(ts).slice(0, 10) !== dia ? ' (' + String(ts).slice(8, 10) + '/' + String(ts).slice(5, 7) + ')' : '') : '';
  const rotuloCaixa = t => t.caixa === 'SALÃO' ? 'Caixa Salão' : t.caixa === 'DELIVERY' ? 'Caixa Delivery' : t.caixa + (t.canal_dominante ? ' (' + (['SALÃO', 'BALCÃO'].includes(t.canal_dominante) ? 'salão' : 'delivery') + ')' : '');
  // Cada pendencia leva uma CHAVE estavel (memoria de validacao, 09/09/2026), o
  // BLOCO da linha do dia que ela afeta e o EFEITO assinado na diferenca do bloco.
  const pend = [];
  const restoR = [...semParR];
  semParS.forEach(s => {
    const i = restoR.findIndex(r => Math.abs(+r.valor - +s.valor) < 0.005);
    if (i < 0) return;
    const r = restoR.splice(i, 1)[0];
    s._explicado = true;
    pend.push({ parMaq: [s, r], forma: formaPadrao(s.detalhe), caixa: s.caixa || null, chave: 'par:' + s.referencia + ':' + r.referencia, bloco: 'maquininha', efeito: 0,
      p: 3, cor: '#9aa4af', hora: hhmm(s.hora), saipos: limpa(s.detalhe) + ' · ' + rotVenda(s) + quem(s), real: limpa(r.detalhe) + ' às ' + hhmm(r.hora), valor: +s.valor,
      leitura: 'mesmo valor no Saipos e na maquininha, com mais de 3 h de distância',   // 04/12 (GPT 248): a tela não sugere par
      acao: 'nada a fazer' });
  });
  // CONTA DIVIDIDA COM DIFERENÇA (05/11/2026, regra 5 do Financeiro): depois de todo o pareamento, o que sobrou do mesmo
  // caixa e do mesmo turno, encadeado por tempo (15 min; mesma mesa no salão: até 60 min, a comanda fecha depois da
  // cobrança), com pelo menos uma linha de cada lado, no máximo 6 linhas e |Saipos − maquininha| ≤ R$ 2,00, vira UM item
  // (ou nenhum, se bateu na soma e por forma). Grupo acima de R$ 2,00 fica solto: aí é erro de verdade.
  const divididas = [];
  {
    const semFormaD = t => /pendente|n[aã]o cadastrado/i.test(t.detalhe || '');
    const sobra = [...semParS.filter(x => !x._explicado && !semFormaD(x)).map(x => ({ x, lado: 'S' })), ...restoR.map(x => ({ x, lado: 'R' }))]
      .sort((a, b) => a.x.t - b.x.t);
    const pai = sobra.map((_, i) => i), raiz = i => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
    const mesaDe = o => (o.lado === 'S' && o.x.mesa ? String(o.x.mesa) : null);
    for (let i = 0; i < sobra.length; i++) for (let j = i + 1; j < sobra.length; j++) {
      const a = sobra[i], b = sobra[j], dt = Math.abs(a.x.t - b.x.t);
      if (dt > 60) break;
      if ((a.x.caixa || '') !== (b.x.caixa || '')) continue;
      const ma = mesaDe(a), mb = mesaDe(b);
      const liga = dt <= 15 || (dt <= 60 && ((ma && mb && ma === mb) || (ma && b.lado === 'R') || (mb && a.lado === 'R')));
      if (liga) pai[raiz(j)] = raiz(i);
    }
    const grupos = {};
    sobra.forEach((o, i) => { (grupos[raiz(i)] = grupos[raiz(i)] || []).push(o); });
    Object.values(grupos).forEach(g => {
      const S = g.filter(o => o.lado === 'S').map(o => o.x), R = g.filter(o => o.lado === 'R').map(o => o.x);
      if (!S.length || !R.length || g.length > 6 || g.length < 3) return;   // 1 × 1 é par, quase-par ou diferença: segue como hoje
      const somaS = S.reduce((a, t) => a + +t.valor, 0), somaR = R.reduce((a, t) => a + +t.valor, 0), dif = Math.round((somaS - somaR) * 100) / 100;
      if (Math.abs(dif) > 2.0001) return;
      const genG = new Set(S.concat(R).filter(t => caixaEhGenerica(t.detalhe)).map(t => caixaModalidade(t.detalhe)).filter(md => CAIXA_GENERICA[md]));
      const porForma = (L) => { const m = {}; L.forEach(t => { const md = caixaModalidade(t.detalhe), f = genG.has(md) ? CAIXA_GENERICA[md] : formaPadrao(t.detalhe); m[f] = Math.round(((m[f] || 0) + +t.valor) * 100) / 100; }); return m; };
      const fS = porForma(S), fR = porForma(R), formas = [...new Set([...Object.keys(fS), ...Object.keys(fR)])];
      const mesmaForma = formas.every(f => Math.abs((fS[f] || 0) - (fR[f] || 0)) < 0.005);
      S.forEach(t => { t._explicado = true; });
      R.forEach(t => { const k = restoR.indexOf(t); if (k >= 0) restoR.splice(k, 1); });
      const ref = S.map(t => t.referencia).concat(R.map(t => t.referencia)).join('+');
      const txtS = S.map(t => `${limpa(t.detalhe)} ${reaisCc(t.valor)}`).join(' + ') + ' · ' + [...new Set(S.map(rotVenda))].join(', ');
      const txtR = R.map(t => `${limpa(t.detalhe)} ${reaisCc(t.valor)} às ${hhmm(t.hora)}`).join(' + ');
      if (Math.abs(dif) < 0.005 && mesmaForma) { divididas.push({ hora: hhmm(S[0].hora), texto: `${txtS} = ${txtR}` }); return; }
      if (Math.abs(dif) >= 0.005 && Math.abs(dif) <= 1.0001 && !(dif > 0 && S.some(t => moto[t.referencia]))) { divididas.push({ hora: hhmm(S[0].hora), texto: `${txtS} = ${txtR} (diferença de ${reaisCc(Math.abs(dif))}, até R$ 1)` }); return; }
      const fPrinc = formaPadrao(S.slice().sort((a, b) => +b.valor - +a.valor)[0].detalhe);
      const trocaTxt = formas.filter(f => (fS[f] || 0) > (fR[f] || 0) + 0.005).join(', ') + ' → ' + formas.filter(f => (fR[f] || 0) > (fS[f] || 0) + 0.005).join(', ');
      pend.push({ forma: fPrinc, caixa: S[0].caixa || R[0].caixa || null, chave: 'divid:' + ref, bloco: 'maquininha', efeito: dif, p: Math.abs(dif) < 0.005 ? 2 : 1,
        cor: Math.abs(dif) < 0.005 ? 'var(--farol-perto)' : 'var(--farol-fora)', hora: hhmm(S[0].hora), valor: dif,
        saipos: `${txtS} (${S.length} ${S.length === 1 ? 'linha' : 'linhas'}, ${reaisCc(somaS)})`, real: `${txtR} (${R.length} ${R.length === 1 ? 'linha' : 'linhas'}, ${reaisCc(somaR)})`,
        leitura: Math.abs(dif) < 0.005 ? `Ajuste automático no Saipos: ${trocaTxt}.` : `Conta dividida · Saipos ${reaisCc(somaS)} · Maquininha ${reaisCc(somaR)} · ${dif > 0 ? 'Faltou' : 'Sobrou'} ${reaisCc(Math.abs(dif))}.`,
        acao: Math.abs(dif) < 0.005 ? `Ajuste automático no Saipos: ${trocaTxt}.` : 'Confira o valor de cada cartão.' });
    });
  }
  // "Pendente" / "Pagamento nao cadastrado": o Saipos nao disse a forma (dono, 09/09/2026:
  // eram 22 com mais de 14 dias fora de tudo). Quando a maquininha tem, a base ja
  // reclassifica; o que sobra aqui e venda sem forma E sem transacao.
  const semForma = t => /pendente|n[aã]o cadastrado/i.test(t.detalhe || '');
  // Rede ainda nao entregou a madrugada deste turno? (a linha do dia sabe: rede_completa)
  const redeIncompleta = (CAIXA_CARTAO || []).some(r => r.unidade === unidade && r.dia === dia && r.rede_completa === false);
  // 05/11/2026 (Financeiro): a Rede incompleta segura o dia inteiro, não só a madrugada (04/11 SB 51,24 + 43,18; AV 31,98 vale)
  const madrugadaSemRede = s => redeIncompleta;
  // Mesma forma, mesmo caixa, poucos minutos de distancia, valores DIFERENTES: e a mesma
  // venda com valor diferente (dono, 10/09/2026 noite: "tratar a diferenca por bandeira na
  // linha da venda"). Vira UMA linha com a diferenca, em vez de duas soltas que nao se explicam.
  const distMin = (a, b) => Math.abs(min(a.hora) - min(b.hora));
  // 02/12/2026 [dono] (14:12, AV 01/12 mesa 100: Ticket 42,90 no Saipos × Pluxee 39,00 na maquininha): TAXA DE SERVIÇO — venda =
  // passada + 10% (±R$ 0,02), mesma modalidade, janela do salão (até 3 h antes / 15 min depois) ou 30 min, ÚNICA dos dois lados:
  // vira UM item com a diferença (mesma chave do banco, tipo taxa_servico). Vem antes do "mesma forma, valor diferente".
  {
    const taxaOk = (s, r) => formaCasa(r.detalhe, s.detalhe) && Math.abs(+s.valor - Math.round(+r.valor * 110) / 100) <= 0.0201 &&
      (s.caixa === 'SALÃO' ? (r.t >= s.t - 180 && r.t <= s.t + 15) : Math.abs(r.t - s.t) <= 30);
    const sLivres = semParS.filter(s => !s._explicado && !semForma(s));
    sLivres.forEach(s => {
      const cs = restoR.filter(r => taxaOk(s, r));
      if (cs.length !== 1) return;
      const r = cs[0];
      if (sLivres.filter(s2 => !s2._explicado && taxaOk(s2, r)).length !== 1) return;
      restoR.splice(restoR.indexOf(r), 1);
      s._explicado = true;
      const dv = Math.round((+s.valor - +r.valor) * 100) / 100;
      pend.push({ parMaq: [s, r], forma: formaPadrao(s.detalhe), caixa: s.caixa || r.caixa || null, chave: 'taxa:' + s.referencia + ':' + r.referencia, bloco: 'maquininha', efeito: dv, p: 1, cor: 'var(--farol-fora)', hora: hhmm(s.hora),
        saipos: limpa(s.detalhe) + ' ' + reaisCc(s.valor) + ' · ' + rotVenda(s) + quem(s), real: limpa(r.detalhe) + ' ' + reaisCc(r.valor) + ' às ' + hhmm(r.hora), valor: dv,
        leitura: 'Faltou ' + reaisCc(dv) + ' de taxa de serviço.',
        acao: 'Confira se os 10% foram cobrados ou pagos de outro jeito.' });
    });
  }
  semParS.filter(s => !s._explicado && !semForma(s)).forEach(s => {
    const fs = formaPadrao(s.detalhe);
    const cands = restoR.map((r, i) => ({ r, i })).filter(({ r }) => formaCasa(r.detalhe, s.detalhe) && (!s.caixa || !r.caixa || s.caixa === r.caixa) && distMin(s, r) <= 15)
      .sort((a, b) => distMin(s, a.r) + formaPeso(a.r.detalhe, s.detalhe) - distMin(s, b.r) - formaPeso(b.r.detalhe, s.detalhe));
    if (!cands.length) return;
    const r = restoR.splice(cands[0].i, 1)[0];
    s._explicado = true;
    const dv = Math.round((+s.valor - +r.valor) * 100) / 100;
    pend.push({ parMaq: [s, r], forma: fs, caixa: s.caixa || r.caixa || null, chave: 'dif:' + s.referencia + ':' + r.referencia, bloco: 'maquininha', efeito: dv, p: 1, cor: 'var(--farol-fora)', hora: hhmm(s.hora),
      saipos: limpa(s.detalhe) + ' ' + reaisCc(s.valor) + ' · ' + rotVenda(s) + quem(s), real: limpa(r.detalhe) + ' ' + reaisCc(r.valor) + ' às ' + hhmm(r.hora), valor: dv,
      leitura: 'mesma forma e mesmo caixa, ' + distMin(s, r) + ' min de distância',   // 04/12 (GPT 251): sem "provavelmente"
      acao: dv > 0 ? 'Falta ' + reaisCc(dv) + '. Confira o valor registrado e se o resto foi pago em outra forma.' : 'Sobra ' + reaisCc(-dv) + ' na maquininha. Confira o valor digitado.' });
  });
  // 30/11 (dono, motivos): passada da mesma forma até 30 min com diferença menor que R$ 1 = sugere "Valor digitado diferente"
  const digitado = (s) => restoR.some((r) => formaCasa(r.detalhe, s.detalhe) && Math.abs((r.t || 0) - (s.t || 0)) <= 30 && Math.abs(+r.valor - +s.valor) < 1);
  semParS.filter(s => !s._explicado).forEach(s => pend.push({ ladoS: s, digitado: digitado(s), forma: formaPadrao(s.detalhe), caixa: s.caixa || null, chave: 'pdv:' + s.referencia + ':' + (+s.valor).toFixed(2), bloco: semForma(s) ? 'dinheiro' : 'maquininha', efeito: semForma(s) ? 0 : +s.valor,
    p: madrugadaSemRede(s) || valeEspera(s) ? 3 : eVale(s) ? 2 : 1, cor: madrugadaSemRede(s) || valeEspera(s) ? '#9aa4af' : eVale(s) ? 'var(--farol-perto)' : 'var(--farol-fora)', hora: hhmm(s.hora),
    saipos: limpa(s.detalhe) + ' · ' + rotVenda(s) + quem(s), real: madrugadaSemRede(s) ? 'Aguardando os pagamentos deste dia na Rede.' : semForma(s) ? 'nada desse valor na maquininha nem no banco' : 'nada desse valor na maquininha', valor: +s.valor,
    leitura: madrugadaSemRede(s) ? 'Aguardando os pagamentos deste dia na Rede.' : semForma(s) ? 'Pagamento registrado como Pendente no Saipos. Confira como foi pago. Se houve pagamento, escolha a forma; se não houve, marque "Não foi pago".' : valeEspera(s) ? 'aguardando Rede até ' + caixaDdm(caixaHellenMais(dia, CAIXA_VALE_DIAS)) : eVale(s) ? (caixaValeVenceu(dia) ? 'o vale passou de ' + CAIXA_VALE_DIAS + ' dias sem aparecer na Rede' : 'vale pode levar até ' + CAIXA_VALE_DIAS + ' dias para aparecer na Rede') : 'Não achamos esse valor na maquininha, nem sozinho nem somado a outras vendas.',   // 30/11 (Financeiro, mesa 12 AV 26/11: o texto antigo assustava quando não faltava nada) · 25/11/2026 [conserto] (dono #108 12:53: "itens não recebidos devem ser enviados para a Hellen autorizar o desconto")
    pendente: semForma(s) && !madrugadaSemRede(s),
    acao: madrugadaSemRede(s) ? 'esperar' : semForma(s) ? 'escolha como foi paga → o robô fecha no Saipos, ou marque "não foi paga"' : moto[s.referencia] ? 'confirmar com o motoboy se cobrou; se não cobrou, falta a Hellen decidir o desconto' : 'confira se foi pago em outra forma ou junto com outra mesa; se não foi pago, falta a Hellen decidir o desconto' }));
  // 26/11/2026 (Financeiro 12:20, caixa_terminal_rede): a maquininha sem venda leva a frente do terminal; terminal MISTA fica sem frente (aparece nos dois filtros)
  restoR.forEach(r => pend.push({ ladoR: r, forma: formaPadrao(r.detalhe), caixa: r.caixa || (['SALÃO', 'DELIVERY'].includes(r.frente_terminal) ? r.frente_terminal : null), chave: 'rede:' + r.referencia, bloco: 'maquininha', efeito: -(+r.valor),
    p: 2, cor: 'var(--farol-perto)', hora: hhmm(r.hora), saipos: 'nada desse valor no Saipos', real: limpa(r.detalhe), valor: +r.valor,
    leitura: 'Pagamento na maquininha sem venda no Saipos.', acao: 'Confira os registros do Saipos.' }));
  conferir.forEach(q => pend.push({ forma: formaPadrao(q.s.detalhe), caixa: q.s.caixa || null, chave: 'quase:' + q.s.referencia + ':' + q.r.referencia, bloco: 'maquininha', efeito: +q.s.valor - +q.r.valor,
    p: 2, cor: 'var(--farol-perto)', hora: hhmm(q.s.hora), saipos: limpa(q.s.detalhe) + ' ' + reaisCc(q.s.valor) + ' · ' + rotVenda(q.s) + quem(q.s), real: limpa(q.r.detalhe) + ' ' + reaisCc(q.r.valor) + ' às ' + hhmm(q.r.hora),
    valor: q.dv, leitura: (Math.abs(q.dv) <= 0.10 ? 'diferença de centavos' : 'quase o mesmo valor') + ' no mesmo horário: registrado ' + reaisCc(Math.abs(q.dv)) + (q.dv < 0 ? ' a mais' : ' a menos') + ' que a maquininha',
    acao: Math.abs(q.dv) <= 0.10 ? 'Valor digitado na maquininha diferente do registrado. Confira qual está certo.' : 'Confira o valor registrado e o da maquininha.' }));
  pix.filter(x => !x.recebido).forEach(x => pend.push({ forma: formaPadrao(x.tipo), caixa: x.caixa || null, chave: 'pix:' + x.id_sale + ':' + (+x.valor).toFixed(2), bloco: x.subgrupo === 'CHAVE' ? 'pix_chave' : 'maquininha', efeito: +x.valor,
    p: x.aguardando ? 3 : 1, cor: x.aguardando ? '#9aa4af' : 'var(--farol-fora)', hora: hhmm(String(x.entrega || '').slice(11)),
    saipos: x.tipo + (x.subgrupo === 'CHAVE' ? ' (chave CNPJ)' : ' (QR da maquininha)') + ' · ' + rotVenda(x) + (x.entregador ? ' · motoboy ' + x.entregador : ''),
    real: x.aguardando ? 'Aguardando o banco' : 'Nenhum Pix desse valor no banco em 5 dias', valor: +x.valor,
    leitura: x.aguardando ? 'Fim de semana e feriado atrasam o Pix em até 5 dias.' : 'Registrado como Pix, o dinheiro não entrou.',
    acao: x.aguardando ? 'esperar' : (x.entregador ? 'confirmar com o motoboy se o cliente pagou' : 'confirmar no caixa') }));
  // DINHEIRO = CONTAGEM, por caixa (10/09/2026 noite). Bateu: nada. Sem contagem: "falta
  // contar". Faltou/sobrou: pendencia explicavel. O cofre do Saipos nao entra mais aqui.
  const hojeIso = new Date().toLocaleDateString('en-CA');
  if (dia <= hojeIso) caixaDinheiroDia(unidade, dia).forEach(d => {
    if (d.bateu || (dia === hojeIso && d.aberto)) return;   // 11/12 (c148): hoje, só caixa já fechado no Saipos pede a contagem
    if (d.faltaContar) pend.push({ forma: 'Dinheiro', caixa: d.caixa, chave: 'dinheiro:' + dia + ':' + d.caixa, bloco: 'dinheiro', efeito: d.vendido, p: 1, cor: 'var(--farol-perto)', hora: 'turno',
      saipos: d.rot + ' vendeu em dinheiro ' + reaisCc(d.vendido), real: d.aberto ? 'caixa ainda aberto no Saipos · gaveta não contada' : 'gaveta ainda não contada', valor: d.vendido,
      leitura: 'sem a contagem não dá para saber se o dinheiro chegou',
      acao: 'registrar a contagem aqui embaixo (dinheiro enviado e troco que ficou)' });
    else if (d.contagem) pend.push({ forma: 'Dinheiro', caixa: d.caixa, chave: 'dinheiro:' + dia + ':' + d.caixa, bloco: 'dinheiro', efeito: d.dif, p: 1, cor: d.dif < 0 ? 'var(--farol-fora)' : 'var(--farol-perto)', hora: 'turno',
      saipos: d.rot + ' vendeu em dinheiro ' + reaisCc(d.vendidoConta), real: 'contado (enviado) ' + reaisCc(d.enviado) + (d.abriu !== null ? ' + ficou ' + reaisCc(d.ficou) + ' − abriu ' + reaisCc(d.abriu) + ' = ' + reaisCc(d.chegou) : '') + (d.saidas > 0 ? ' · saídas do dia ' + reaisCc(d.saidas) : ''), valor: d.dif,
      leitura: (d.dif < 0 ? 'faltou ' : 'sobrou ') + reaisCc(Math.abs(d.dif)) + ' na contagem' + (d.contagem.observacao ? ' — obs: ' + d.contagem.observacao : ''),
      acao: d.dif < 0 ? 'perguntar ao turno: saída paga pela gaveta sem lançar no Saipos? troco digitado errado?' : 'conferir o troco digitado e se alguma venda em dinheiro ficou fora do Saipos' });
  });
  // o casamento do PIX nao e 1 para 1: dois PIX do mesmo valor podem apontar para o
  // MESMO credito do banco. Quando isso acontece, avisa em vez de esconder.
  // 05/11/2026 (Financeiro): a vw_pix_conciliacao virou um-para-um e traz o fitid do crédito; a chave antiga só vale sem ele (PIX QR do portal da Rede)
  const usoBanco = {};
  const chaveBanco = x => x.fitid_banco ? 'fitid:' + x.fitid_banco : String(x.data_banco) + '|' + String(x.memo_banco) + '|' + (+x.valor).toFixed(2);
  pix.filter(x => x.recebido).forEach(x => { const k = chaveBanco(x); usoBanco[k] = (usoBanco[k] || 0) + 1; });
  // 02/12 (Financeiro fbce6e1): um Pix que paga várias comandas vem com memo "pago junto: Pix R$ X (N comandas)" — não é repetido
  const pagoJunto = x => /^pago junto/i.test(String(x.memo_banco || ''));
  const pixRepetidos = pix.filter(x => x.recebido && !pagoJunto(x) && usoBanco[chaveBanco(x)] > 1);
  pixRepetidos.forEach(x => pend.push({ forma: formaPadrao(x.tipo), caixa: x.caixa || null, chave: 'pixdup:' + x.id_sale + ':' + (+x.valor).toFixed(2), bloco: x.subgrupo === 'CHAVE' ? 'pix_chave' : 'maquininha', efeito: 0,
    p: 2, cor: 'var(--farol-perto)', hora: hhmm(String(x.entrega || '').slice(11)), saipos: x.tipo + ' · ' + rotVenda(x) + (x.entregador ? ' · motoboy ' + x.entregador : ''),
    real: 'crédito de ' + reaisCc(x.valor) + ' em ' + String(x.data_banco || '').split('-').reverse().slice(0, 2).join('/') + ' usado por mais de um PIX',
    valor: +x.valor, leitura: 'Há vários Pix desse valor.', acao: 'Confira no extrato quantos créditos entraram.' }));
  // 02/12/2026 [dono] (18:15: "se vc fosse um usuário, quais informações vc precisaria ter nessa tela de pendências pra poder
  // verificar o ocorrido"): cada pendência leva os DOIS LADOS (Saipos × maquininha) para a conta, e o que ficou solto do outro
  // lado a ±30 min no mesmo setor — sozinho ou somado de 2 em 2 (ex. 29/11: 182,57 = 91,28 + 91,29) — para a Hellen trocar o par
  {
    const soltasS = semParS.filter(s => !s._explicado);
    const lado = o => o && { hora: hhmm(o.hora), forma: limpa(o.detalhe), valor: +o.valor, ref: String(o.referencia || ''), venda: o.origem === 'SAIPOS' ? (rotVenda(o) + quem(o)).replace(/^ · /, '') : '' };
    const cand = (alvo, pool) => {
      const L = pool.filter(o => o !== alvo && Math.abs((o.t || 0) - (alvo.t || 0)) <= 30 && (!alvo.caixa || !o.caixa || alvo.caixa === o.caixa))
        .sort((a, b) => Math.abs(a.t - alvo.t) - Math.abs(b.t - alvo.t)).slice(0, 6);
      const somas = [];
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (Math.abs(+L[i].valor + +L[j].valor - +alvo.valor) <= 0.02) somas.push([lado(L[i]), lado(L[j])]);
      return { L: L.map(lado), somas: somas.slice(0, 2) };
    };
    pend.forEach(x => {
      const S = x.ladoS || (x.parMaq && x.parMaq[0]), R = x.ladoR || (x.parMaq && x.parMaq[1]);
      if (S || R) x.lados = { S: lado(S), R: lado(R) };
      if (x.ladoS) x.cands = cand(x.ladoS, restoR); else if (x.ladoR) x.cands = cand(x.ladoR, soltasS);
      delete x.ladoS; delete x.ladoR;
    });
  }
  pend.sort((a, b) => a.p - b.p || (a.hora < b.hora ? -1 : 1));
  pend.forEach((x, i) => { x.i = i; });
  // memoria de validacao: o que ja foi explicado sai da lista e vai para "Explicadas"
  const valDe = {};
  (CAIXA_VALID || []).filter(v => v.unidade === unidade && v.dia === dia).forEach(v => { valDe[v.chave] = v; });
  const noCaixa = x => calc || !CAIXA_DRILL_CX || !x.caixa || x.caixa === CAIXA_DRILL_CX;
  const abertas = pend.filter(x => !valDe[x.chave] && noCaixa(x));
  const explicadas = pend.filter(x => valDe[x.chave] && noCaixa(x)).map(x => ({ ...x, v: valDe[x.chave] }));
  if (!calc) CAIXA_DRILL = { unidade, dia, rows: pend };
  const eu = ((rmbSessao() || {}).email || '').toLowerCase();
  const podeExplicar = (CAIXA_RESP || []).some(r => r.unidade === unidade && String(r.email).toLowerCase() === eu)
    || (typeof souODono === 'function' && souODono());
  const resolvidos = [
    ...divididas.map(d => ({ hora: d.hora, tipo: 'Conta dividida', texto: d.texto })),
    ...compostos.map(c => ({ hora: hhmm(c.alvo.hora), tipo: 'Conta dividida', texto: c.alvo.origem === 'REDE' ? `Valores somados no Saipos: ${c.itens.map(t => reaisCc(t.valor)).join(' + ')} · Na maquininha: ${reaisCc(c.alvo.valor)} (${limpa(c.alvo.detalhe)})` : `No Saipos: ${reaisCc(c.alvo.valor)} (${limpa(c.alvo.detalhe)}) · Na maquininha: ${c.itens.map(t => reaisCc(t.valor) + ' às ' + hhmm(t.hora)).join(' + ')}` })),
    ...casAuto.filter(c => String(c.dia).slice(0, 10) === dia).map(c => { const n = Array.isArray(c.pagamentos) ? c.pagamentos.length : 0;
      return { hora: String(c.hora || '').slice(0, 5), tipo: 'Conferido pelo banco', texto: `Conferido pelo banco: ${n} ${n === 1 ? 'venda' : 'vendas'} de ${trEscH(c.forma_saipos || 'Pagamento não cadastrado')} · ${reaisCc(c.valor_maquininha)} (${trEscH(c.forma_maquininha || '')}) às ${String(c.hora || '').slice(0, 5)}` }; }),
    // regra 1d (dono 03/12 01:59): forma trocada achada pelo banco — UMA linha e o pedido de troca ao robô
    ...(CAIXA_TFP || []).filter(t => t.motivo === 'FORMA_TROCADA' && t.unidade === unidade && String(t.dia).slice(0, 10) === dia).map(t => ({ hora: '', tipo: 'Forma trocada',
      texto: `Forma registrada ${trEscH(t.forma_antes || '')} → recebida ${trEscH(t.forma_nova || '')} · ${reaisCc(t.valor)} · ${t.feito_em ? 'Forma alterada' : 'Ajuste automático'}` })),
    ...arredond.map(q => ({ hora: hhmm(q.s.hora), tipo: 'Diferença de centavos', texto: `No Saipos: ${reaisCc(q.s.valor)} (${limpa(q.s.detalhe)}) · Na maquininha: ${reaisCc(q.r.valor)}${Math.abs(q.dv || 0) >= 0.005 ? ` · Diferença de ${reaisCc(Math.abs(q.dv))}` : ''}` })),
    // forma diferente da registrada: o Saipos diz X, passou Y — a base ja usa o Y
    // (decisao do dono, 09/09/2026: nada se corrige no Saipos). Fica so o registro.
    ...(forma || []).map(f => ({ hora: hhmm(String(f.hora || '').slice(11)), tipo: 'Pago em outra forma', texto: `Forma registrada ${f.registrado} → recebida ${f.passou} · ${reaisCc(f.valor)} · o painel usa a forma recebida` })),
  ];
  // totais do cabecalho respeitam o filtro de caixa (10/09/2026 noite): linha sem caixa entra nos dois
  const noCxT = t => !CAIXA_DRILL_CX || !t.caixa || t.caixa === CAIXA_DRILL_CX;
  const somaS = saipos.filter(doDia).filter(noCxT).reduce((a, t) => a + +t.valor, 0), somaR = rede.filter(doDia).filter(noCxT).reduce((a, t) => a + +t.valor, 0);
  const pixPdv = pix.filter(noCxT).reduce((a, x) => a + +x.valor, 0), pixNoBanco = pix.filter(noCxT).filter(x => x.recebido).reduce((a, x) => a + +x.valor, 0);
  const bateram = casados.length + compostos.reduce((a, c) => a + c.itens.length + 1, 0) + arredond.length * 2 + pix.filter(x => x.recebido).length;
  const num = (v, cor) => `<b style="color:${cor || 'var(--tx-creme)'};">${reaisCc(v)}</b>`;
  const difMaq = somaS - somaR;
  // o que casou atravessando a meia-noite explica parte da diferenca crua do dia
  const viradaSaipos = casados.filter(x => x.par && !doDia(x.par)).reduce((a, x) => a + +x.valor, 0);
  const viradaRede = rede.filter(r => doDia(r) && r.parDe && !doDia(r.parDe)).reduce((a, r) => a + +r.valor, 0);

  // O que cada CAIXA do Saipos fechou no turno (dono, 09/09/2026): Salao e
  // Delivery, forma a forma — para bater com a tela de fechamento de cada
  // turno. Turno = shift_date; a lista abaixo e por hora da maquina, entao a
  // madrugada pode cair no dia seguinte.
  // 09/09/2026 (dono): o caixa do Saipos (cashier da venda) diz se o turno fechou.
  // Uma caixinha por caixa, com abertura/fechamento; dia sem esse dado cai na
  // aproximacao antiga por canal (SALAO / DELIVERY).
  // Caixas do Saipos como TABELA com linhas verticais (dono, 10/09/2026: "separar cada
  // info por blocos; o bloco dos caixas como tabela").
  const tdC = 'padding:4px 10px; text-align:right; white-space:nowrap; border-right:1px solid rgba(154,164,175,.25);';
  const thC = 'padding:3px 10px; font-weight:normal; color:var(--tx-3); font-size:11px; text-transform:uppercase; text-align:right; border-right:1px solid rgba(154,164,175,.25); border-bottom:1px solid rgba(154,164,175,.25);';
  const celC = v => +v > 0 ? reaisCc(v) : '<span style="color:#5a5850;">—</span>';
  const turnoHtml = !turnos.length ? '' : `<div style="font-size:11px; color:var(--tx-3); text-transform:uppercase; margin:8px 0 2px;">Caixas do Saipos — turno de ${dia.split('-').reverse().slice(0, 2).join('/')}</div>
    <div style="overflow-x:auto;"><table style="border-collapse:collapse; font-size:12px; border:1px solid rgba(154,164,175,.25);">
      <tr><th style="${thC} text-align:left;">caixa</th><th style="${thC} text-align:left;">estado</th><th style="${thC}">dinheiro</th><th style="${thC}">cartão</th><th style="${thC}">vale</th><th style="${thC}">PIX</th><th style="${thC}">online</th><th style="${thC}">outros</th><th style="${thC} border-right:0;">total</th></tr>
      ${turnos.map(t => {
        const estado = t.fechado === false ? '<b style="color:var(--farol-fora);">ABERTO</b> desde ' + hhmmTs(t.aberto_em)
          : t.fechado === true ? '<span style="color:#3f9c5a;">fechado ' + hhmmTs(t.fechado_em) + '</span>' : '<span style="color:#9aa4af;">—</span>';
        return `<tr style="border-top:1px solid rgba(154,164,175,.12);">
          <td style="${tdC} text-align:left;"><b>${rotuloCaixa(t)}</b></td><td style="${tdC} text-align:left;">${estado}</td>
          <td style="${tdC}">${celC(t.dinheiro)}</td><td style="${tdC}">${celC(t.cartao)}</td><td style="${tdC}">${celC(t.voucher)}</td>
          <td style="${tdC}">${celC(t.pix)}</td><td style="${tdC}">${celC(t.online)}</td><td style="${tdC}">${celC(t.outros)}</td>
          <td style="${tdC} border-right:0;"><b>${reaisCc(t.total)}</b></td></tr>`;
      }).join('')}</table></div>`;

  // Blocos por ACAO (dono, 10/09/2026: "a pessoa nao consegue identificar cada coluna;
  // separar melhor o PARA CONFERIR do restante"): duas caixas com moldura — "Para
  // conferir" (pede acao) e "Ja tratado ou aguardando" (explicadas, resolve sozinho,
  // absorvido, bateram) — e TODAS as tabelas com linhas verticais entre as colunas.
  const GRUPOS_PEND = [
    { id: 'saipos', cor: 'var(--farol-fora)', titulo: 'O Saipos registrou, mas a maquininha ou o banco não tem', sub: 'dinheiro que pode não ter entrado, ou vale ainda por aparecer' },
    { id: 'maquina', cor: 'var(--farol-perto)', titulo: 'A maquininha tem, mas o Saipos não registrou', sub: 'venda sem registro no Saipos, ou lançada em outra forma' },
    { id: 'quase', cor: 'var(--farol-perto)', titulo: 'Quase bate — conferir', sub: 'valor quase igual no mesmo horário, ou o mesmo crédito do banco servindo a mais de um PIX' },
    { id: 'auto', cor: '#9aa4af', titulo: 'Deve se resolver sozinho', sub: 'madrugada que a maquininha entrega amanhã, PIX de fim de semana, mesmo valor dos dois lados em horários distantes' },
  ];
  const grupoDe = x => x.cor === '#9aa4af' ? 'auto' : x.chave.startsWith('rede:') ? 'maquina' : (x.chave.startsWith('quase:') || x.chave.startsWith('pixdup:')) ? 'quase' : 'saipos';
  // o texto "o Saipos diz" carrega venda/mesa e motoboy; aqui vira coluna
  const partes = p => {
    const pecas = String(p.saipos || '').split(' · ').map(x => x.trim()).filter(Boolean);
    const ehVenda = x => /^(venda|mesa) /.test(x) || x === 'salão' || x === 'sem nº';
    const venda = pecas.find(ehVenda) || '';
    const deDia = pecas.find(x => /^de \d\d\/\d\d$/.test(x)) || '';
    const motoN = (pecas.find(x => /^motoboy /.test(x)) || '').replace(/^motoboy /, '');
    const entrega = pecas.includes('entrega') || !!motoN;
    const forma = pecas.filter(x => !ehVenda(x) && !/^(motoboy|de) /.test(x) && x !== 'entrega').join(' · ');
    return { venda, moto: motoN, forma, entrega, deDia };
  };
  const btnExp = x => podeExplicar ? `<button onclick="caixaExplicar(${x.i})" style="font:inherit; font-size:11px; padding:2px 8px; cursor:pointer;">explicar</button>` : '';
  // celulas com linha vertical a direita (a ultima sem)
  const thL = 'padding:4px 8px; font-weight:normal; color:var(--tx-3); font-size:11px; text-transform:uppercase; text-align:left; border-right:1px solid rgba(154,164,175,.25); border-bottom:1px solid rgba(154,164,175,.25); white-space:nowrap;';
  const tdL = 'padding:6px 8px; text-align:left; vertical-align:top; border-right:1px solid rgba(154,164,175,.25);';
  const tabelaCss = 'border-collapse:collapse; font-size:12px; width:100%; text-align:left; border:1px solid rgba(154,164,175,.25);';
  const caixa = (titulo, cor, corpo, destaque, extra) => `<div style="border:1px solid rgba(154,164,175,.25); border-radius:6px; padding:8px 10px; margin-top:12px;">
    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px 14px; margin-bottom:6px;">
      <div style="font-size:13px; text-transform:uppercase; font-weight:700; ${destaque ? 'background:#f2efe6; color:#111110; padding:4px 12px; border-radius:4px;' : 'color:' + cor + ';'}">${titulo}</div>${extra || ''}</div>${corpo}</div>`;
  const btnCx = (ativo, cx, rot) => `<button class="navbtn ${ativo ? 'active' : ''}" onclick="caixaDrillFiltro('${cx}')">${rot}</button>`;
  const filtroCx = `<span style="font-size:12px; color:var(--tx-3);">Ver:</span>${btnCx(!CAIXA_DRILL_CX, '', 'Todos')}${btnCx(CAIXA_DRILL_CX === 'SALÃO', 'SALÃO', 'Salão')}${btnCx(CAIXA_DRILL_CX === 'DELIVERY', 'DELIVERY', 'Delivery')}`;
  const vendaCel = q => `${q.venda || '—'}${q.deDia ? `<div style="font-size:11px; color:var(--farol-perto);" >Venda de ${q.deDia}</div>` : ''}${q.moto ? `<div style="font-size:11px;">${q.moto}</div>` : (q.entrega ? '<div style="font-size:11px;">Entrega</div>' : '')}`;
  const linhaP = (p, g) => { const q = partes(p); return `<tr style="border-top:1px solid rgba(154,164,175,.12);">
    <td style="${tdL} white-space:nowrap; border-left:3px solid ${g.cor};">${p.hora}</td>
    <td style="${tdL} white-space:nowrap; color:var(--tx-3);">${vendaCel(q)}</td>
    <td style="${tdL}">${q.forma}</td>
    <td style="${tdL}">${p.real}</td>
    <td style="${tdL} text-align:right; white-space:nowrap; font-weight:600;">${reaisCc(p.valor)}</td>
    <td style="${tdL}">${p.acao}<div style="font-size:11px; color:#8a897e;">${p.leitura}</div></td>
    <td style="${tdL} border-right:0; white-space:nowrap;">${btnExp(p)}</td></tr>`; };
  const secao = (g, n) => `<tr><td colspan="7" style="padding:10px 8px 4px; text-align:left; font-weight:600; color:${g.cor}; background:rgba(154,164,175,.06);">${g.titulo} (${n}) <span style="font-weight:normal; color:#8a897e; font-size:11px;">— ${g.sub}</span></td></tr>`;
  const cabP = `<tr><th style="${thL}">Hora</th><th style="${thL}">Venda</th><th style="${thL}">No Saipos</th><th style="${thL}">Na maquininha ou no banco</th><th style="${thL} text-align:right;">Valor</th><th style="${thL}">O que fazer</th><th style="${thL} border-right:0;"></th></tr>`;
  const tabela = lst => `<div style="overflow-x:auto;"><table style="${tabelaCss} min-width:820px;">${cabP}
        ${GRUPOS_PEND.map(g => { const l = lst.filter(x => grupoDe(x) === g.id); return !l.length ? '' : secao(g, l.length) + l.map(x => linhaP(x, g)).join(''); }).join('')}</table></div>`;
  const acionaveis = abertas.filter(x => grupoDe(x) !== 'auto'), autos = abertas.filter(x => grupoDe(x) === 'auto');
  // Carimbo "conferido" por caixa (dono, 10/09/2026): so com o caixa fechado no Saipos e
  // sem pendencia acionavel (explicada conta como resolvida). Quem carimba: responsavel
  // da loja ou dono. A linha do dia mostra "Salao ✔ · Delivery ✔".
  const abertasTodas = pend.filter(x => !valDe[x.chave] && grupoDe(x) !== 'auto');
  const pendCx = cx => abertasTodas.filter(x => !x.caixa || x.caixa === cx).length;
  const caixasDia = (turnos.length ? [...new Set(turnos.map(t => t.caixa === 'SALÃO' || t.caixa === 'DELIVERY' ? t.caixa : (['SALÃO', 'BALCÃO'].includes(t.canal_dominante) ? 'SALÃO' : 'DELIVERY')))] : ['SALÃO', 'DELIVERY']).sort();
  const abertoCx = cx => turnos.some(t => t.fechado === false && ((t.caixa === cx) || (['SALÃO', 'BALCÃO'].includes(t.canal_dominante) ? 'SALÃO' : 'DELIVERY') === cx));
  const confs = (CAIXA_CONF || []).filter(c => c.unidade === unidade && c.dia === dia);
  const hojeStr = new Date().toLocaleDateString('en-CA');
  const carimboCx = cx => { const rot = cx === 'SALÃO' ? 'Salão' : 'Delivery'; const c = confs.find(x => x.caixa === cx); const n = pendCx(cx);
      if (c && caixaFechouLote(c)) return `<span><b style="color:#3f9c5a;">${rot} ✔ Fechado em lote pelo dono</b></span>`;
      if (c && caixaFechouSozinho(c)) return `<span><b style="color:#3f9c5a;">${rot} ✔ Fechado automaticamente</b> <span style="color:var(--tx-3);">em ${String(c.conferido_em || '').slice(0, 16).replace('T', ' ')}</span></span>`;
      if (c) return `<span><b style="color:#3f9c5a;">${rot} ✔ Conferido</b> <span style="color:var(--tx-3);">por ${String(c.quem || '').split('@')[0]} em ${String(c.conferido_em || '').slice(0, 16).replace('T', ' ')}</span>${podeExplicar ? ` <button onclick="caixaDesconferir('${cx}')" style="font:inherit; font-size:11px; padding:1px 7px; cursor:pointer;">Desfazer</button>` : ''}</span>`;
      if (dia >= hojeStr) return `<span style="color:#9aa4af;">${rot} · Turno em aberto</span>`;
      if (abertoCx(cx)) return `<span style="color:var(--farol-fora);">${rot} · Falta fechar no Saipos</span>`;
      if (n > 0) return `<span style="color:var(--farol-perto);">${rot} · ${n} ${n === 1 ? 'pendência' : 'pendências'}</span>`;
      return podeExplicar ? `<button onclick="caixaConferir('${cx}')" style="font:inherit; font-size:12px; padding:3px 10px; cursor:pointer; font-weight:600;">Marcar ${rot} como conferido</button>` : `<span style="color:#7bc47f;">${rot} · Sem pendências</span>`; };
  const linhaE = p => { const q = partes(p); return `<tr style="border-top:1px solid rgba(154,164,175,.12); color:var(--tx-3);">
    <td style="${tdL} white-space:nowrap;">${p.hora}</td>
    <td style="${tdL} white-space:nowrap;">${vendaCel(q)}</td>
    <td style="${tdL}">${q.forma}</td>
    <td style="${tdL}">${p.real}</td>
    <td style="${tdL} text-align:right; white-space:nowrap;">${reaisCc(p.valor)}</td>
    <td style="${tdL} color:var(--tx-creme);">${p.v.tipo ? '<b>' + caixaRotTipo(p.v.tipo) + '</b>' + (p.v.quebra > 0 ? ' · quebra R$ ' + fmt(+p.v.quebra) + (p.v.responsavel ? ' (' + p.v.responsavel + ')' : '') : '') + (caixaEstadoFalta(p.v) ? ' · ' + caixaEstadoFalta(p.v) : '') + ' · ' : ''}${p.v.motivo}${caixaFaltaAConfirmar(p.v) && caixaPodeConfirmar() ? ' ' + caixaBotaoConfirmar(p.v.chave) : ''}</td>
    <td style="${tdL} white-space:nowrap;">${String(p.v.quem || '').split('@')[0]} · ${String(p.v.validado_em || '').slice(0, 10).split('-').reverse().slice(0, 2).join('/')}</td>
    <td style="${tdL} border-right:0; white-space:nowrap;">${podeExplicar ? `<button onclick="caixaDesfazer(${p.i})" style="font:inherit; font-size:11px; padding:2px 8px; cursor:pointer;">Desfazer</button>` : ''}</td></tr>`; };
  const cabE = `<tr><th style="${thL}">Hora</th><th style="${thL}">Venda</th><th style="${thL}">No Saipos</th><th style="${thL}">Na maquininha ou no banco</th><th style="${thL} text-align:right;">Valor</th><th style="${thL}">Motivo</th><th style="${thL}">Pessoa</th><th style="${thL} border-right:0;"></th></tr>`;
  const resumoDet = (n, rotulo) => `<summary style="cursor:pointer; font-size:12px; color:var(--tx-3); padding:4px 0;">${rotulo} <b style="color:var(--tx-creme);">(${n})</b></summary>`;
  const blocoResto = [
    explicadas.length ? `<details open style="margin-top:4px;">${resumoDet(explicadas.length, 'Explicadas')}
      <div style="overflow-x:auto;"><table style="${tabelaCss} min-width:820px;">${cabE}${explicadas.map(linhaE).join('')}</table></div></details>` : '',
    resolvidos.length ? `<details style="margin-top:4px;">${resumoDet(resolvidos.length, 'Resolvidas automaticamente')}
      <div style="overflow-x:auto;"><table style="${tabelaCss}"><tr><th style="${thL}">Hora</th><th style="${thL}">Situação</th><th style="${thL} border-right:0;">Detalhe</th></tr>
        ${resolvidos.map(r => `<tr style="border-top:1px solid rgba(154,164,175,.12); color:var(--tx-3);"><td style="${tdL} white-space:nowrap;">${r.hora}</td><td style="${tdL} white-space:nowrap;">${r.tipo}</td><td style="${tdL} border-right:0;">${r.texto}</td></tr>`).join('')}</table></div></details>` : '',
    casados.length ? `<details style="margin-top:4px;">${resumoDet(casados.length, 'Cartão e vale conferidos')}
      <div style="overflow-x:auto;"><table style="${tabelaCss}"><tr><th style="${thL}">Hora</th><th style="${thL}">Venda</th><th style="${thL}">No Saipos</th><th style="${thL}">Na maquininha</th><th style="${thL} border-right:0; text-align:right;">Valor</th></tr>
        ${casados.map(s => `<tr style="border-top:1px solid rgba(154,164,175,.12); color:#8a897e;"><td style="${tdL} white-space:nowrap;">${hhmm(s.hora)}</td><td style="${tdL} white-space:nowrap;">${rotVenda(s)}</td><td style="${tdL}">${limpa(s.detalhe)}</td><td style="${tdL}">${limpa(s.par.detalhe)} às ${hhmm(s.par.hora)}</td><td style="${tdL} border-right:0; text-align:right; white-space:nowrap;">${reaisCc(s.valor)}</td></tr>`).join('')}</table></div></details>` : '',
  ].filter(Boolean).join('');
  // Trocas de bandeira vindas do PROPRIO cruzamento (par exato, conta dividida, centavos)
  // — nao dependem da varredura materializada; a varredura entra so no que faltar (PIX etc.)
  const trocas = [];
  const ehPendenteTxt = t => /pendente|n[aã]o cadastrado/i.test(t || '');
  const usaForma = g => saipos.some(x => formaPadrao(x.detalhe) === g) || (CAIXA_FORMAS[unidade] || []).some(f => formaPadrao(f) === g);
  const alvoTroca = (de, passou) => { const md = caixaModalidade(passou), g = CAIXA_GENERICA[md];
    return g && md !== caixaModalidade(de) && (caixaEhGenerica(de) || usaForma(g)) ? g : passou; };
  const addTroca = (sRow, rRow, valor, venda) => { const de = formaPadrao(sRow.detalhe), passou = formaPadrao(rRow.detalhe); if (formaCasa(de, passou) || roboT(sRow)) return;
    const para = alvoTroca(de, passou);
    trocas.push({ hora: hhmm(sRow.hora), venda, valor: +valor, de, para, passou, pd: ehPendenteTxt(sRow.detalhe), caixa: sRow.caixa || rRow.caixa || null, ref: String(sRow.referencia) }); };
  casados.forEach(sRow => { if (sRow.par) addTroca(sRow, sRow.par, sRow.valor, rotVenda(sRow)); });
  arredond.forEach(q => addTroca(q.s, q.r, q.s.valor, rotVenda(q.s)));
  compostos.forEach(c => { if (c.alvo.origem === 'REDE') c.itens.forEach(it => addTroca(it, c.alvo, it.valor, rotVenda(it))); else c.itens.forEach(it => addTroca(c.alvo, it, it.valor, rotVenda(c.alvo))); });
  const trocasRefs = new Set(trocas.map(t => t.ref));
  // 05/11/2026 (Financeiro, regra 3): cobrança já casada não serve de novo — venda que o próprio cruzamento já casou
  // (par, conta dividida ou quase-par) não entra pela varredura (a varredura reaproveitava a NSU de outra venda)
  const pareadosRefs = new Set([...casados.map(x => String(x.referencia)), ...compostos.flatMap(c => [c.alvo, ...c.itens]).filter(x => x.origem === 'SAIPOS').map(x => String(x.referencia)),
    ...conferir.map(q => String(q.s.referencia)), ...arredond.map(q => String(q.s.referencia))]);
  // 05/11/2026 (Financeiro): a varredura diz qual cobrança usou (referencia = 'NSU …' da Rede; no PIX QR do banco, 'extrato <data>'
  // + passou + valor). Uma cobrança, uma venda: a que o cruzamento já casou não serve, e a segunda venda que a reaproveita sai.
  const redeUsada = new Set([...rede.filter(r => r.usado).map(r => String(r.referencia)), ...compostos.flatMap(c => [c.alvo, ...c.itens]).filter(x => x.origem === 'REDE').map(x => String(x.referencia)),
    ...conferir.map(q => String(q.r.referencia)), ...arredond.map(q => String(q.r.referencia))]);
  const varrUsada = new Set();
  const chaveVarr = f => !f.referencia ? null : /^NSU/i.test(String(f.referencia)) ? String(f.referencia) : String(f.referencia) + '|' + String(f.passou) + '|' + (+f.valor).toFixed(2);
  (forma || []).forEach(f => { if (trocasRefs.has(String(f.id_sale)) || pareadosRefs.has(String(f.id_sale)) || roboT(f)) return;
    const kv = chaveVarr(f);
    if (kv && (redeUsada.has(String(f.referencia)) || varrUsada.has(kv))) return;
    if (kv) varrUsada.add(kv); const de = formaPadrao(f.registrado), passou = formaPadrao(f.passou);
    if (formaCasa(de, passou)) return;
    const para = alvoTroca(de, passou);
    trocas.push({ hora: hhmm(String(f.hora || '').slice(11)), venda: f.numero ? 'venda ' + f.numero : f.mesa ? 'mesa ' + f.mesa : 'salão', valor: +f.valor, de, para, passou, pd: ehPendenteTxt(f.registrado), caixa: f.caixa || null, ref: String(f.id_sale) }); });
  // 06/11/2026 (dono, via Financeiro: "bandeira trocada que já passou fica como registro"): troca com baixa em
  // caixa_pendencia_validada (chave 'troca:<id_sale>') não é mais pendência — fica só o registro na forma
  const trocaBaixa = t => !!valDe['troca:' + t.ref];
  const vr = (id) => (id && CAIXA_VREF[String(id)]) || {};
  const setorTx = (c) => c === 'SALÃO' ? 'salão' : c === 'DELIVERY' ? 'delivery' : '';
  const bateuItens = (A, P) => A.map(x => { const r = vr(x.id_sale || x.referencia); return { hora: String(r.hora_aberta_saipos || '').slice(0, 5) || hhmm(x.hora) || String(r.hora || '').slice(0, 5), venda: r.ref_venda || rotVenda(x), setor: setorTx(r.caixa || x.caixa), saipos: limpa(x.detalhe), outro: x.par ? limpa(x.par.detalhe) + ' às ' + hhmm(x.par.hora) : '', valor: +x.valor || 0 }; })
    .concat(P.map(x => { const r = vr(x.id_sale); return { hora: String(r.hora || x.entrega || '').slice(0, 5) || hhmm(x.hora), venda: r.ref_venda || 'PIX', setor: setorTx(r.caixa || x.caixa), saipos: String(x.tipo || 'PIX'), outro: /^pago junto/i.test(String(x.memo_banco || '')) ? String(x.memo_banco).split(' · ')[0] : 'PIX entrou no banco', valor: +x.valor || 0 }; }))
    .sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  if (calc) return { abertas: abertas.filter(x => grupoDe(x) !== 'auto'), trocas: trocas.filter(t => !trocaBaixa(t)), turnos,
    // 25/11/2026: o "Bateu (N · R$)" da conferência do cartão da loja
    bateu: { n: bateram, v: casados.reduce((a, x) => a + (+x.valor || 0), 0) + pix.filter(x => x.recebido).reduce((a, x) => a + (+x.valor || 0), 0),
      // 26/11/2026 [dono] (Financeiro 13:01: o dono quer ver o detalhe do verde): os pares que casaram, lado Saipos × maquininha/banco
      itens: bateuItens(casados, pix.filter(x => x.recebido)),
      porCx: cx => { const A = casados.filter(x => !x.caixa || x.caixa === cx), P = pix.filter(x => x.recebido && (!x.caixa || x.caixa === cx));
        return { n: A.length + P.length, v: A.reduce((a, x) => a + (+x.valor || 0), 0) + P.reduce((a, x) => a + (+x.valor || 0), 0), itens: bateuItens(A, P) }; } } };
  // virada do dia: casou com a maquininha de outro dia (entra na diferenca da forma, com valor)
  const viradas = [];
  casados.forEach(sRow => { if (sRow.par && !doDia(sRow.par)) viradas.push({ forma: formaPadrao(sRow.detalhe), caixa: sRow.caixa || null, contrib: +sRow.valor, texto: `${rotVenda(sRow)} ${reaisCc(sRow.valor)}: a maquininha registrou em ${String(sRow.par.dia).split('-').reverse().slice(0, 2).join('/')} às ${hhmm(sRow.par.hora)} (virada do dia)` }); });
  rede.filter(r => doDia(r) && r.parDe && !doDia(r.parDe)).forEach(r => viradas.push({ forma: formaPadrao(r.detalhe), maq: true, caixa: r.caixa || null, contrib: -(+r.valor), texto: `${reaisCc(r.valor)} às ${hhmm(r.hora)}: a venda no Saipos é de ${String(r.parDe.dia).split('-').reverse().slice(0, 2).join('/')} (virada do dia)` }));
  // ===== FORMATO DO FECHAMENTO DO SAIPOS (dono, 10/09/2026 noite: "compara com a tela do
  // Saipos, ainda acho que da pra simplificar") — uma tabela por caixa, uma linha por forma:
  // registrado no Saipos | passou de verdade (maquininha / banco / contagem) | diferenca |
  // o que fazer. As acoes ficam embaixo da forma a que pertencem: 1º ajustar no Saipos
  // (varredura de bandeira), 2º conferir (pendencia aberta), aguardando (resolve sozinho).
  const cxDeT = t => (t.caixa === 'SALÃO' || t.caixa === 'DELIVERY') ? t.caixa : (['SALÃO', 'BALCÃO'].includes(t.canal_dominante) ? 'SALÃO' : 'DELIVERY');
  const caixasMostrar = caixasDia.filter(cx => !CAIXA_DRILL_CX || cx === CAIXA_DRILL_CX).sort((a, b) => a === 'SALÃO' ? -1 : b === 'SALÃO' ? 1 : 0);   // Salao primeiro, como no Saipos
  const noCxItem = (x, cx) => !x.caixa || x.caixa === cx;
  const rotVx = x => x.numero ? 'venda ' + x.numero : x.mesa ? 'mesa ' + x.mesa : 'salão';
  const ehPendente = t => /pendente|n[aã]o cadastrado/i.test(t || '');
  const tdF = 'padding:5px 10px; text-align:right; white-space:nowrap; border-right:1px solid rgba(154,164,175,.25); vertical-align:top;';
  const tdS = 'padding:3px 10px 5px 22px; font-size:12px; border-right:1px solid rgba(154,164,175,.25); vertical-align:top;';
  // cabecalho em fundo claro e letra preta (dono, 11/09/2026: "se confunde com o restante")
  const thW = 'padding:5px 10px; font-weight:700; background:#f2efe6; color:#111110; font-size:11px; text-transform:uppercase; text-align:right; border-right:1px solid rgba(0,0,0,.15); white-space:nowrap;';
  // pendencia por venda (para o detalhe venda a venda): forma|referencia -> pendencia
  const pendPorRef = {};
  pend.forEach(x => { const pz = String(x.chave).split(':'); if (pz[0] !== 'rede') pendPorRef[(x.forma || '') + '|' + pz[1]] = x; });
  const contribDe = x => String(x.chave).startsWith('dinheiro:') ? -x.efeito : (String(x.chave).startsWith('par:') || String(x.chave).startsWith('pixdup:')) ? 0 : x.efeito;
  let totAjustar = 0, totConferir = 0, totEsperar = 0;
  const blocoCaixa = cx => {
    const rot = cx === 'SALÃO' ? 'Caixa Salão' : 'Caixa Delivery';
    const t = turnos.find(x => cxDeT(x) === cx);
    const estado = !t ? '' : t.fechado === false ? `<b style="color:var(--farol-fora);">Aberto no Saipos</b> desde ${hhmmTs(t.aberto_em)}` : t.fechado === true ? `<span style="color:#3f9c5a;">Fechado no Saipos às ${hhmmTs(t.fechado_em)}</span>` : '';
    const linhas = {};
    const L = f => linhas[f] || (linhas[f] = { forma: f, saipos: 0, real: 0, nS: 0, nR: 0, ordem: 1, ajustar: [], conferir: [], esperar: [], notas: [], explicadas: 0 });
    // DINHEIRO x contagem
    caixaDinheiroDia(unidade, dia).filter(d => d.caixa === cx && (d.vendido >= 0.01 || d.contagem)).forEach(d => {
      const l = L('Dinheiro'); l.ordem = 0; l.saipos = d.vendido; l.nS = 1;
      if (d.contagem) {
        l.saipos = d.vendidoConta; l.real = d.chegou; l.nR = 1; l.bateu = d.bateu;
        if (d.abriu !== null) l.notas.push({ texto: `enviado ${reaisCc(d.enviado)} + ficou na gaveta ${reaisCc(d.ficou)} − abriu com ${reaisCc(d.abriu)} = ${reaisCc(d.chegou)} da venda` +
          (d.diasJuntos.length ? ` · o vendido inclui ${d.diasJuntos.map(x => x.data.slice(8, 10) + '/' + x.data.slice(5, 7) + ' (' + reaisCc(+x.dinheiro_pdv) + ')').join(', ')}, contado junto` : ''), contrib: 0 });
        if (d.porSaidas) l.notas.push({ texto: `bateu descontando ${reaisCc(d.saidas)} de saídas pagas pela gaveta`, contrib: 0 });
      } else if (d.contadoJunto) { l.real = d.vendido; l.nR = 1; l.bateu = true; l.notas.push({ texto: `contado junto com ${d.contadoJunto.slice(8, 10)}/${d.contadoJunto.slice(5, 7)}`, contrib: 0 }); }
      else { l.realTxt = dia >= hojeStr ? 'Turno em aberto' : '<span style="color:var(--farol-perto);">Falta contar</span>'; l.semReal = true; }
    });
    // CARTAO / VALE / PENDENTE: registrado no Saipos x passou na Rede (so o proprio dia)
    saipos.filter(doDia).filter(x => noCxItem(x, cx)).forEach(x => { const l = L(formaDe(x)); l.saipos += +x.valor; l.nS++; if (ehPendente(x.detalhe)) l.ordem = 4; });
    const formasS = new Set(saipos.filter(doDia).filter(x => noCxItem(x, cx)).map(formaDe));
    const linhaMaq = f => { const pr = formaPadrao(f), g = CAIXA_GENERICA[caixaModalidade(pr)]; return !formasS.has(pr) && g && formasS.has(g) ? g : pr; };
    // o que casou com uma venda soma na linha dessa venda (antiga com bandeira ou genérica); o que ficou sem venda vai para a linha
    // antiga da bandeira quando ela existe no setor e, senão, para a genérica — assim a troca de formas não cria diferenças opostas
    const paresCx = casados.filter(s => s.par).map(s => [s, s.par, +s.par.valor]).concat(arredond.map(q => [q.s, q.r, +q.r.valor]), conferir.map(q => [q.s, q.r, +q.r.valor]),
      pend.filter(x => x.parMaq).map(x => [x.parMaq[0], x.parMaq[1], +x.parMaq[1].valor]),
      ...compostos.map(c => c.itens.map(it => c.alvo.origem === 'REDE' ? [it, c.alvo, +it.valor] : [c.alvo, it, +it.valor])));
    rede.filter(doDia).filter(x => noCxItem(x, cx)).forEach(x => {
      let resto = +x.valor, ultima = null;
      paresCx.filter(([s, m]) => m === x && doDia(s) && noCxItem(s, cx) && !roboT(s) && formaCasa(s.detalhe, m.detalhe)).forEach(([s, , v]) => {
        const q = Math.min(v, resto); if (q <= 0) return; ultima = L(formaDe(s)); ultima.real += q; ultima.nR++; resto = Math.round((resto - q) * 100) / 100; });
      if (resto >= 0.005) { const l = ultima && resto <= 0.05 ? ultima : L(linhaMaq(x.detalhe)); l.real += resto; if (!ultima) l.nR++; }
    });
    // PIX x banco
    pix.filter(x => noCxItem(x, cx)).forEach(x => { const l = L(formaPadrao(x.tipo)); l.ordem = 2; l.pix = true; l.saipos += +x.valor; l.nS++; if (x.recebido) { l.real += +x.valor; l.nR++; } });
    // ONLINE: forma x canal do pedido
    (onl || []).filter(x => noCxItem(x, cx)).forEach(x => { const l = L(formaPadrao(x.tipo)); l.ordem = 3; l.online = true; l.saipos += +x.valor; l.nS++;
      if (/site/i.test(x.tipo || '')) l.tuna = true;   // rodada 11 (dono 03/12 02:09): o site online entra na Tuna; até a extração dela, nunca ✓
      if (x.canal_ok === true) { l.real += +x.valor; l.nR++; }
      else l.conferir.push({ contrib: +x.valor, hora: hhmm(String(x.hora || '').slice(11)), venda: x.numero ? 'venda ' + x.numero + (x.numero_pedido ? ' (' + x.numero_pedido + ')' : '') : 'venda', diz: `${x.tipo} · pedido do canal ${x.canal}`, real: '—', valor: +x.valor,
        acao: x.canal_ok === false ? `A responsável financeira confere a forma do pagamento online (${x.canal}).` : 'A responsável financeira confere a forma do pagamento online.' }); });
    // 1º AJUSTAR NO SAIPOS: registrado numa forma, passou em outra (do cruzamento + varredura)
    trocas.filter(x => noCxItem(x, cx)).forEach(x => {
      // 25/11/2026 [conserto] (dono #107): a troca provada pela maquininha é do robô — vai para "aguardando", não para "1º ajustar"
      L(x.de).esperar.push({ contrib: x.valor, hora: x.hora, venda: x.venda, valor: x.valor, texto: trocaBaixa(x) ? `Forma alterada: ${x.de} → ${x.para} · Fora da diferença.` : `Ajuste automático no Saipos: ${x.de} → <b>${x.para}</b> · Fora da diferença.`, porque: 'foi assim que passou na maquininha' });
      if (!x.pd) L(linhaMaq(x.passou)).notas.push({ texto: `inclui ${reaisCc(x.valor)} de ${x.venda}, registrada no Saipos como ${x.de} (some quando o robô trocar a forma)`, contrib: -x.valor }); });
    viradas.filter(x => noCxItem(x, cx)).forEach(x => L(x.maq ? linhaMaq(x.forma) : x.forma).notas.push({ texto: x.texto, contrib: x.contrib }));
    // 2º CONFERIR / AGUARDANDO: pendencias abertas deste caixa, por forma
    // com que sinal cada pendencia entra na diferenca da forma (registrado − passou)
    const linhaPend = x => String(x.chave).startsWith('rede:') ? linhaMaq(x.forma) : (x.forma || 'Outros');
    abertas.filter(x => noCxItem(x, cx)).forEach(x => { const l = L(linhaPend(x)); x.contrib = contribDe(x); (grupoDe(x) === 'auto' ? l.esperar : l.conferir).push(x); });
    explicadas.filter(x => noCxItem(x, cx)).forEach(x => { L(linhaPend(x)).explicadas++; });
    const lista = Object.values(linhas).sort((a, b) => a.ordem - b.ordem || a.forma.localeCompare(b.forma, 'pt'));
    let nA = 0, nC = 0, nE = 0;
    lista.forEach(l => { nA += l.ajustar.length; nC += l.conferir.length; nE += l.esperar.length; });
    if (t && t.fechado === false) nA++;
    totAjustar += nA; totConferir += nC; totEsperar += nE;
    const uid = (cx === 'SALÃO' ? 'S' : 'D') + '_' + dia.replace(/-/g, '');
    const linhaForma = (l, idx) => {
      const dif = l.semReal ? null : Math.round((l.saipos - l.real) * 100) / 100;
      const ok = dif !== null && Math.abs(dif) < 0.01 || l.bateu;
      const temAcao = l.ajustar.length || l.conferir.length || l.esperar.length;
      const corDif = ok ? '#7bc47f' : dif > 0 ? 'var(--farol-fora)' : 'var(--farol-perto)';
      const difTxt = l.semReal ? '<span style="color:#9aa4af;">—</span>' : ok ? '<span style="color:#7bc47f;">✔</span>' : `<b style="color:${corDif};">${reaisCc(dif)}</b>`;
      const realTxt = l.realTxt ? l.realTxt : l.tuna ? '<span style="color:var(--tx-3);">Aguardando pagamento online</span>' : l.online ? (ok ? '<span style="color:#7bc47f;">Canal correto</span>' : reaisCc(l.real) + ' <span style="color:#9aa4af;">no canal correto</span>') : reaisCc(l.real);
      const resumo = [l.ajustar.length ? `<span style="color:var(--farol-perto);">${l.ajustar.length} ajustes automáticos</span>` : '', l.conferir.length ? `<span style="color:var(--farol-fora);">${l.conferir.length} a conferir</span>` : '',
        l.esperar.length ? `<span style="color:#9aa4af;">${l.esperar.length} aguardando</span>` : '', l.explicadas ? `<span style="color:#9aa4af;">${l.explicadas} ${l.explicadas === 1 ? 'resolvida' : 'resolvidas'}</span>` : ''].filter(Boolean).join(' · ');
      const leitura = l.forma === 'Dinheiro' ? (ok ? '' : l.semReal ? 'Conte o envelope abaixo' : dif > 0 ? 'Faltou na gaveta' : 'Sobrou na gaveta')
        : l.online ? '' : (!ok && !temAcao && dif !== null ? (dif > 0 ? 'A mais no Saipos' : 'A mais na maquininha') : '');
      const fid = uid + '_' + idx, cls = 'det-' + fid;
      const abertoDet = !!(temAcao || l.notas.length || (dif !== null && !ok));
      const hid = abertoDet ? '' : 'display:none;';
      const tr = bg => `<tr class="${cls}" style="${hid}${bg || ''}">`;
      const sinal = v => Math.abs(v) < 0.005 ? '<span style="color:#6f6e64;">0</span>' : `<span style="color:${v > 0 ? 'var(--farol-fora)' : 'var(--farol-perto)'};">${v > 0 ? '+' : '−'} ${reaisCc(Math.abs(v))}</span>`;
      const dinheiroLinha = l.forma === 'Dinheiro';
      const ddmm = d => String(d || '').split('-').reverse().slice(0, 2).join('/');
      const sub = [];
      // Registro da contagem DENTRO da tabela (dono, 10/09/2026 noite)
      const formContagem = x => {
        const idF = 'cxdia' + (cx === 'SALÃO' ? 'S' : 'D');
        if (!podeExplicar || dia >= hojeStr) return `${tr('background:rgba(255,107,107,.05);')}<td style="${tdS} white-space:nowrap;"><span style="color:var(--farol-fora); font-weight:700;">2º</span> contar a gaveta</td><td style="${tdS}" colspan="4">${x.real} — ${x.acao.replace('aqui embaixo', 'pelo responsável da loja')}</td></tr>`;
        const ultTroco = cx === 'DELIVERY' ? '0.01' : ((CAIXA_CONTAGENS || []).filter(c => c.unidade === unidade && (c.caixa || 'SALÃO') === cx && c.data < dia && c.troco !== null).sort((a, b) => (a.data < b.data ? 1 : -1))[0] || {}).troco;
        return `${tr('background:rgba(255,107,107,.05);')}<td style="${tdS} white-space:nowrap;"><span style="color:var(--farol-fora); font-weight:700;">2º</span> registrar a contagem</td>
          <td style="${tdS} border-right:0;" colspan="4"><div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
            <input type="number" step="0.01" min="0" id="${idF}Valor" placeholder="dinheiro enviado (R$)" title="o dinheiro que este caixa mandou para você, contado" style="padding:4px; width:160px; font:inherit;">
            <input type="number" step="0.01" min="0" id="${idF}Troco" value="${ultTroco === undefined || ultTroco === null ? '' : ultTroco}" placeholder="troco que ficou (R$)" title="o troco que ficou na gaveta deste caixa" style="padding:4px; width:150px; font:inherit;">
            <input type="text" id="${idF}Obs" placeholder="observação (se deu diferença, o que achou)" style="padding:4px; flex:1; min-width:180px; font:inherit;">
            <button id="${idF}Btn" onclick="caixaRegistrarNoDia('${unidade.replace(/'/g, "\\'")}', '${dia}', '${cx}', '${idF}')" style="font:inherit; font-size:12px; padding:4px 10px; cursor:pointer; font-weight:600;">Registrar</button>
          </div><div style="font-size:11px; color:#8a897e; margin-top:2px;">enviado = o que você contou; troco = o que ficou na gaveta${cx === 'DELIVERY' ? ' (o delivery abre com R$ 0,01)' : ''}. O painel compara com o vendido em dinheiro deste caixa e trava o dia.</div></td></tr>`;
      };
      const statusPend = px => { const ex = valDe[px.chave];
        if (ex) return { status: `<span style="color:#9aa4af;">explicada${ex.tipo ? ' · <b>' + caixaRotTipo(ex.tipo) + '</b>' : ''}${ex.quebra > 0 ? ' · quebra R$ ' + fmt(+ex.quebra) + (ex.responsavel ? ' (' + ex.responsavel + ')' : '') : ''}${caixaEstadoFalta(ex) ? ' · ' + caixaEstadoFalta(ex) : ''}: ${ex.motivo}</span>${caixaFaltaAConfirmar(ex) && caixaPodeConfirmar() ? ' ' + caixaBotaoConfirmar(ex.chave) : ''}${podeExplicar ? ` <button onclick="caixaDesfazer(${px.i})" style="font:inherit; font-size:11px; padding:1px 7px; cursor:pointer;">desfazer</button>` : ''}`, cor: '#8a897e', bg: '' };
        if (grupoDe(px) === 'auto') return { status: `<span style="color:#9aa4af;">⏳ ${px.acao} <span style="font-size:11px;">— ${px.leitura}</span></span>`, cor: '#8a897e', bg: '' };
        return { status: `<span style="color:var(--farol-fora); font-weight:700;">2º</span> ${px.acao}<div style="font-size:11px; color:#8a897e;">${px.leitura}</div>${btnExp(px)}`, cor: 'var(--tx-creme)', bg: 'background:rgba(255,107,107,.05);' }; };
      if (dinheiroLinha) {
        l.conferir.forEach(x => { if (x.chave && x.chave.startsWith('dinheiro:') && l.semReal) { sub.push(formContagem(x)); return; }
          sub.push(`${tr('background:rgba(255,107,107,.05);')}<td style="${tdS} white-space:nowrap;"><span style="color:var(--farol-fora); font-weight:700;">2º</span> ${x.hora}</td><td style="${tdS}">${x.saipos}</td><td style="${tdS}">${x.real}</td><td style="${tdS} text-align:right; white-space:nowrap; font-weight:600;">${sinal(x.contrib)}</td><td style="${tdS} border-right:0;">${x.acao}<div style="font-size:11px; color:#8a897e;">${x.leitura}</div> ${btnExp(x)}</td></tr>`); });
        l.notas.forEach(n => sub.push(`${tr()}<td style="${tdS} color:#8a897e; font-size:11px;" colspan="3">↳ ${n.texto}</td><td style="${tdS} text-align:right; white-space:nowrap;">${sinal(n.contrib)}</td><td style="${tdS} border-right:0;"></td></tr>`));
      } else {
        // DETALHE VENDA A VENDA (dono, 11/09/2026: "agrupado por forma; quando clicar, abrir no
        // detalhe por venda, comparando com o que esta no banco") — TODAS as vendas da forma,
        // cada uma com o par na maquininha / banco / canal, o sinal na diferenca e a acao.
        const det = [];
        saipos.filter(doDia).filter(x => noCxItem(x, cx) && formaDe(x) === l.forma).forEach(x => {
          const px = pendPorRef[l.forma + '|' + String(x.referencia)];
          let passou = '—', contrib = 0, status = '<span style="color:#9aa4af;">—</span>', cor = '#8a897e', bg = '';
          if (px) { passou = px.real; contrib = contribDe(px); ({ status, cor, bg } = statusPend(px)); }
          else {
            let r = x.par, extra = '';
            if (!r) { const c = compostos.find(c => c.alvo === x || c.itens.includes(x)); if (c) { if (c.alvo === x) { r = c.itens[0]; extra = ` = ${c.itens.map(t => reaisCc(t.valor) + ' às ' + hhmm(t.hora)).join(' + ')} (conta dividida)`; } else { r = c.alvo; extra = ' (parte de ' + reaisCc(c.alvo.valor) + ', conta dividida)'; } } }
            if (!r) { const q = arredond.find(q => q.s === x); if (q) { r = q.r; extra = ' (centavos)'; } }
            if (r) {
              const fr = formaPadrao(r.detalhe);
              passou = `${limpa(r.detalhe)} ${reaisCc(r.valor)} às ${hhmm(r.hora)}${!doDia(r) ? ` <span style="color:var(--farol-perto);">(${ddmm(r.dia)})</span>` : ''}${extra}`;
              if (!formaCasa(l.forma, fr)) { contrib = +x.valor; cor = 'var(--tx-creme)'; bg = 'background:rgba(245,166,35,.05);';
                // 25/11/2026 [conserto] (dono #107): com a prova da maquininha, a troca é do robô — em cinza, nada a fazer
                status = `<span style="color:#9aa4af;">Ajuste automático no Saipos: ${l.forma} → ${alvoTroca(l.forma, fr)}</span>`; }
              else if (!doDia(r)) { contrib = +x.valor; status = '<span style="color:#9aa4af;">Bateu · Pagamento registrado pela maquininha em outro dia</span>'; }
              else status = '<span style="color:#7bc47f;">Bateu</span>';
            }
            const rb = roboT(x);
            if (rb) { contrib = 0; cor = '#8a897e'; bg = ''; status = `<span style="color:#9aa4af;">${rb.acao === 'TROCAR' ? 'Ajuste automático no Saipos' : 'Forma alterada'}: ${formaPadrao(rb.forma_no_saipos)} → ${formaPadrao(rb.forma_nova)} · Fora da diferença.</span>`; }
          }
          det.push({ ord: min(x.hora), hora: hhmm(x.hora), venda: rotVenda(x) + (moto[x.referencia] ? ' · ' + moto[x.referencia] : ''), reg: `${limpa(x.detalhe)} ${reaisCc(x.valor)}`, passou, contrib, status, cor, bg });
        });
        pend.filter(px => String(px.chave).startsWith('rede:') && linhaMaq(px.forma) === l.forma && noCxItem(px, cx)).forEach(px => { const st = statusPend(px);
          det.push({ ord: min(px.hora + ':00'), hora: px.hora, venda: '—', reg: '<span style="color:#9aa4af;">Sem registro no Saipos</span>', passou: px.real, contrib: contribDe(px), status: st.status, cor: st.cor, bg: st.bg }); });
        pix.filter(x => noCxItem(x, cx) && formaPadrao(x.tipo) === l.forma).forEach(x => {
          const px = pendPorRef[l.forma + '|' + String(x.id_sale)];
          const st = px ? statusPend(px) : { status: '<span style="color:#7bc47f;">Bateu</span>', cor: '#8a897e', bg: '' };
          det.push({ ord: min(String(x.entrega || '').slice(11)), hora: hhmm(String(x.entrega || '').slice(11)), venda: rotVenda(x) + (x.entregador ? ' · ' + x.entregador : ''), reg: `${x.tipo} ${reaisCc(x.valor)}`,
            passou: px ? px.real : `Banco: ${reaisCc(x.valor)} em ${ddmm(x.data_banco)}${x.memo_banco ? ' · ' + String(x.memo_banco).slice(0, 40) : ''}`, contrib: px ? contribDe(px) : 0, status: st.status, cor: st.cor, bg: st.bg });
        });
        (onl || []).filter(x => noCxItem(x, cx) && formaPadrao(x.tipo) === l.forma).forEach(x => { const okC = x.canal_ok === true;
          det.push({ ord: min(String(x.hora || '').slice(11)), hora: hhmm(String(x.hora || '').slice(11)), venda: x.numero ? 'venda ' + x.numero + (x.numero_pedido ? ' (' + x.numero_pedido + ')' : '') : 'venda', reg: `${x.tipo} ${reaisCc(x.valor)}`,
            passou: `Pedido em ${x.canal}`, contrib: okC ? 0 : +x.valor, cor: okC ? '#8a897e' : 'var(--tx-creme)', bg: okC ? '' : 'background:rgba(255,107,107,.05);',
            status: okC && /site/i.test(x.tipo || '') ? '<span style="color:var(--tx-3);">Aguardando conferência do pagamento online</span>' : okC ? '<span style="color:#7bc47f;">Canal correto</span>' : `<span style="color:var(--farol-fora); font-weight:700;">2º</span> ${x.canal_ok === false ? `A responsável financeira confere a forma do pagamento online (${trEscH(x.canal || '')}).` : 'A responsável financeira confere a forma do pagamento online.'}` }); });
        l.notas.forEach(n => det.push({ ord: 9e9, hora: '', venda: '', reg: `<span style="color:#8a897e;">↳ ${n.texto}</span>`, passou: '', contrib: n.contrib, status: '', cor: '#8a897e', bg: '' }));
        det.sort((a, b) => a.ord - b.ord);
        det.forEach(d => sub.push(`${tr(d.bg)}<td style="${tdS} white-space:nowrap; color:${d.cor};">${d.hora}${d.venda ? ' · ' + d.venda : ''}</td><td style="${tdS} color:${d.cor};">${d.reg}</td><td style="${tdS} color:${d.cor};">${d.passou}</td><td style="${tdS} text-align:right; white-space:nowrap;">${sinal(d.contrib)}</td><td style="${tdS} border-right:0; color:${d.cor};">${d.status}</td></tr>`));
      }
      // a conta fecha na tela: soma das linhas = diferenca da forma (dono, 10/09/2026 noite)
      const contribs = [...l.ajustar, ...l.conferir, ...l.esperar, ...l.notas].map(x => +x.contrib || 0).filter(v => Math.abs(v) >= 0.005);
      const somaC = Math.round(contribs.reduce((a, v) => a + v, 0) * 100) / 100, restoC = Math.round((dif - somaC) * 100) / 100;
      if (!l.semReal && !ok && (contribs.length >= 2 || Math.abs(restoC) >= 0.01)) {
        sub.push(`${tr('background:rgba(154,164,175,.05);')}<td style="${tdS} font-size:11px; color:var(--tx-3);" colspan="3">${contribs.length ? `↳ Soma das linhas: ${contribs.map(v => (v > 0 ? 'faltou ' : 'sobrou ') + reaisCc(Math.abs(v))).join(', ')}.` : 'Nenhuma linha explica esta diferença.'}${Math.abs(restoC) >= 0.01 ? ` · <span style="color:var(--farol-perto);">Diferença sem linha: ${reaisCc(restoC)}</span> · Veja “Já tratado” embaixo` : ''}</td><td style="${tdS} text-align:right; white-space:nowrap;"><b style="color:${corDif};">= ${reaisCc(dif)}</b>${Math.abs(restoC) < 0.01 ? ' <span style="color:#7bc47f;">✔</span>' : ''}</td><td style="${tdS} border-right:0;"></td></tr>`);
      }
      const nDet = sub.length;
      return `<tr style="border-top:1px solid rgba(154,164,175,.18); ${nDet ? 'cursor:pointer;' : ''}" ${nDet ? `onclick="caixaToggleForma('${fid}')" title="${abertoDet ? 'Recolher' : 'Ver vendas'}"` : ''}>
        <td style="${tdF} text-align:left;"><span id="seta-${fid}" style="display:inline-block; width:12px; color:#9aa4af;">${nDet ? (abertoDet ? '▾' : '▸') : ''}</span><b>${l.forma}</b>${l.nS && l.forma !== 'Dinheiro' ? ` <span style="color:#6f6e64; font-size:11px;">· ${l.nS} ${l.nS === 1 ? 'pagamento' : 'pagamentos'}</span>` : ''}</td>
        <td style="${tdF}">${l.saipos >= 0.005 || l.nS ? reaisCc(l.saipos) : '<span style="color:#5a5850;">—</span>'}</td>
        <td style="${tdF}">${realTxt}</td>
        <td style="${tdF}">${difTxt}</td>
        <td style="${tdF} text-align:left; border-right:0; white-space:normal;">${resumo || (ok ? '' : leitura ? `<span style="color:${corDif};">${leitura}</span>` : '')}${resumo && leitura ? ` <span style="color:#8a897e;">· ${leitura}</span>` : ''}</td></tr>${sub.join('')}`;
    };
    const somaS = lista.reduce((a, l) => a + l.saipos, 0), somaR = lista.reduce((a, l) => a + (l.semReal ? 0 : l.real), 0);
    const roboCx = ((CAIXA_DRILL_DADOS || {}).robo || []).filter(x => saipos.some(s => doDia(s) && noCxItem(s, cx) && roboT(s) === x));
    const roboHtml = !roboCx.length ? '' : `<div style="margin-top:4px; font-size:12px; color:#9aa4af;">Ajuste automático no Saipos (fora da diferença): ${roboCx.map(x => `${x.numero ? 'nº ' + x.numero : x.mesa ? 'mesa ' + x.mesa : 'salão'} ${reaisCc(x.valor)} ${formaPadrao(x.forma_no_saipos)} → ${formaPadrao(x.forma_nova)}${x.acao !== 'TROCAR' ? ' (feito)' : ''}`).join(' · ')}</div>`;
    const descsCx = (descs || []).filter(x => !x.caixa || x.caixa === cx);
    const semMotivo = descsCx.filter(x => !x.motivo && !x.cupom).length;
    const descHtml = !descsCx.length ? '' : `<details style="margin-top:4px; font-size:12px;"><summary style="cursor:pointer; color:var(--tx-3);">Descontos manuais · ${descsCx.length} · ${reaisCc(descsCx.reduce((a, x) => a + +x.desconto, 0))}${semMotivo ? ` · <span style="color:var(--farol-perto);">${semMotivo} sem motivo</span>` : ''} <span style="color:#6f6e64;">· Fora da conferência</span></summary>
      <div style="overflow-x:auto;"><table style="border-collapse:collapse; font-size:12px; border:1px solid rgba(154,164,175,.25); margin-top:4px;">
        <tr><th style="${thC} text-align:left;">Hora</th><th style="${thC} text-align:left;">Venda</th><th style="${thC}">Conta</th><th style="${thC}">Desconto</th><th style="${thC}">%</th><th style="${thC} text-align:left; border-right:0;">Motivo</th></tr>
        ${descsCx.map(x => `<tr style="border-top:1px solid rgba(154,164,175,.12);"><td style="${tdC} text-align:left;">${String(x.hora || '').slice(11, 16)}</td><td style="${tdC} text-align:left;">${x.numero ? 'venda ' + x.numero : x.mesa ? 'mesa ' + x.mesa : 'salão'}</td><td style="${tdC}">${reaisCc(+x.total + +x.desconto)}</td><td style="${tdC}"><b>${reaisCc(x.desconto)}</b></td><td style="${tdC}">${x.pct === null ? '—' : String(x.pct).replace('.', ',') + '%'}</td><td style="${tdC} text-align:left; border-right:0; ${x.motivo || x.cupom ? '' : 'color:var(--farol-perto);'}">${x.motivo || (x.cupom ? 'cupom ' + x.cupom : 'Sem motivo: pergunte ao turno quem autorizou.')}</td></tr>`).join('')}</table></div></details>`;
    const abertoLinha = t && t.fechado === false ? `<tr style="background:rgba(245,166,35,.05);"><td style="${tdS}" colspan="5"><span style="color:var(--farol-perto); font-weight:700;">1º</span> <b>fechar este caixa no Saipos</b> — aberto desde ${hhmmTs(t.aberto_em)}; enquanto estiver aberto, vendas novas ainda entram aqui</td></tr>` : '';
    return `<div style="border:1px solid rgba(154,164,175,.25); border-radius:6px; padding:8px 10px; margin-top:12px;">
      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; margin-bottom:6px; font-size:12px;">
        <div style="font-size:13px; text-transform:uppercase; font-weight:700; background:#f2efe6; color:#111110; padding:4px 12px; border-radius:4px;">${rot}</div>
        ${estado ? `<span>${estado}</span>` : ''}
        ${cx === 'DELIVERY' && !Object.keys(moto).length && saipos.some(x => doDia(x) && x.caixa === 'DELIVERY')
          ? '<span style="color:#9aa4af;" title="Os dados da entrega são atualizados pela manhã.">🛵 Motoboy ainda não disponível · Os dados da entrega são atualizados pela manhã.</span>' : ''}
        <span>${nA ? `<b style="color:var(--farol-perto);">Ajustes automáticos: ${nA}</b>` : '<span style="color:#7bc47f;">Ajustes automáticos: 0</span>'} · ${nC ? `<b style="color:var(--farol-fora);">A conferir: ${nC}</b>` : '<span style="color:#7bc47f;">A conferir: 0</span>'}${nE ? ` · <span style="color:#9aa4af;">Aguardando dados: ${nE}</span>` : ''}</span>
        <span style="margin-left:auto;">${carimboCx(cx)}</span>
      </div>
      <div style="overflow-x:auto;"><table style="border-collapse:collapse; font-size:12px; width:100%; border:1px solid rgba(154,164,175,.25);">
        <tr><th style="${thW} text-align:left;">Forma</th><th style="${thW}">No Saipos</th><th style="${thW}" title="Maquininha para cartão · Banco para Pix · Contagem para dinheiro · Canal do pedido para online.">Recebido ou contado</th><th style="${thW}">Diferença</th><th style="${thW} text-align:left; border-right:0;">O que fazer</th></tr>
        ${abertoLinha}
        ${lista.map((l, i) => linhaForma(l, i)).join('')}
        <tr style="border-top:2px solid rgba(154,164,175,.35);"><td style="${tdF} text-align:left;"><b>Total</b></td><td style="${tdF}"><b>${reaisCc(somaS)}</b></td><td style="${tdF}"><b>${reaisCc(somaR)}</b></td><td style="${tdF}"><b style="color:${Math.abs(somaS - somaR) < 0.01 ? '#7bc47f' : 'var(--farol-perto)'};">${reaisCc(somaS - somaR)}</b></td><td style="${tdF} border-right:0;"></td></tr>
      </table></div>
      ${roboHtml}
      ${descHtml}
    </div>`;
  };
  const blocosCaixa = caixasMostrar.map(blocoCaixa).join('');
  cont.innerHTML = `<div class="card" style="margin:14px 0; text-align:left;">
    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px; margin-bottom:4px;">
      <div style="font-size:15px; font-weight:700;">${unidade} — ${dia.split('-').reverse().join('/')}</div>
      ${filtroCx}
      ${''/* rodada 10 (dono 03/12 01:51): sem botão de reler; o robô confere o Saipos sozinho */}
    </div>
    <div style="font-size:12px; color:var(--tx-3);"><b style="color:var(--tx-creme);">No Saipos</b> é o que o turno lançou; <b style="color:var(--tx-creme);">Recebido ou contado</b> é a maquininha, o banco e a contagem. Os ajustes no Saipos são automáticos e a tela atualiza sozinha. ${bateram} ${bateram === 1 ? 'pagamento bateu' : 'pagamentos bateram'} sozinhos${viradaSaipos || viradaRede ? ` · na virada do dia: ${viradaSaipos ? reaisCc(viradaSaipos) + ' do Saipos veio da véspera' : ''}${viradaSaipos && viradaRede ? ', ' : ''}${viradaRede ? reaisCc(viradaRede) + ' da maquininha caiu na madrugada seguinte' : ''}` : ''}.</div>
    ${dia > CAIXA_DINHEIRO_ATE ? cofreLinhaDia(unidade, dia) : ''}
    ${blocosCaixa || '<div style="margin-top:10px; color:#9aa4af;">Nenhum caixa neste dia.</div>'}
    ${blocoResto ? caixa('Já tratado', '#9aa4af', blocoResto) : ''}
  </div>`;
  cont.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Memoria de validacao (dono, 09/09/2026). "explicar" grava motivo + quem na
// caixa_pendencia_validada (policy: responsavel da loja ou dono); a linha sai
// do "para conferir" e o dia vira "fechou · N explicadas". "desfazer" apaga.
let CAIXA_DRILL = null;
const CAIXA_VALID_DESDE = () => new Date(Date.now() - 60 * 864e5).toLocaleDateString('en-CA');
async function caixaRecarregarValidadas() {
  CAIXA_VALID = await consultarTudo('caixa_pendencia_validada?select=*&dia=gte.' + CAIXA_VALID_DESDE());
  renderModuloCaixa();
  caixaFilaCarregar();   // 18/12 [dono] (c193): depois de cada ação, a fila do robô se relê (o pedido nasce no banco)
  if (CAIXA_DRILL) await abrirDiaConcartao(CAIXA_DRILL.unidade, CAIXA_DRILL.dia);
}
// Tipos de explicacao (dono, 11/09/2026): "vao existir vendas nao cobradas e vendas com
// diferenca; qual a melhor forma de acertarmos e tratarmos essas quebras?" Regras dele:
// delivery nao cobrado = desconto do motoboy (o atendente confere o comprovante na
// maquininha); quebra do salao acumula e e descontada, todo mes, do rateio dos 10%.
// 12/11/2026 (dono, 11/11 20:07 e 12/11 00:35): tabela simplificada — Erro de registro, Sobra (sempre, com o porquê),
// Perda (o responsável vem sozinho: salão = quem fechou a frente no Saipos; delivery = o motoboy; nasce "a confirmar"),
// Reposição e Cliente paga depois; "Outro" saiu. A Perda grava os ids de sempre (PERDA_SALAO / PERDA_MOTOBOY).
const CAIXA_TIPOS_EXPL = [
  { id: 'REGISTRO', rot: 'Forma registrada errada', desc: 'Forma de pagamento registrada incorretamente · Sem perda', quebra: false },
  { id: 'SOBRA', rot: 'Sobra', desc: 'Entrou mais do que o registrado', quebra: false },
  { id: 'PERDA', rot: 'Perda', desc: 'Falta · responsável do turno ou da entrega. No delivery, sem cobrança achada: Autorizo o desconto (vai para Pagar motoboys) ou A empresa assume. Se o motoboy provar que cobrou, o valor volta no próximo pagamento.', quebra: true },
  { id: 'REPOSICAO', rot: 'Reposição', desc: 'Reposição de uma falta anterior', quebra: false },
  { id: 'FIADO', rot: 'Fiado', desc: 'Cliente paga depois', quebra: false },
];
const CAIXA_SOBRA_PORQUE = ['venda sem registro', 'item sem baixa no estoque', 'outro'];
// rótulo dos ids gravados (os antigos continuam aparecendo)
const CAIXA_TIPOS_ROT = { REGISTRO: 'Forma registrada errada', SOBRA: 'Sobra', PERDA_SALAO: 'Falta do Salão', PERDA_MOTOBOY: 'Falta do Delivery',
  REPOSICAO: 'Reposição', FIADO: 'Fiado', OUTRO: 'Outro motivo' };
const caixaRotTipo = t => CAIXA_TIPOS_ROT[t] || (CAIXA_TIPOS_EXPL.find(x => x.id === t) || {}).rot || '';
// ---- confirmar a falta (dono, 12/11 00:35, agenda #96: "Eu e a Hellen"): a perda só desconta confirmada ----
const caixaEhFalta = v => !!v && (v.tipo === 'PERDA_SALAO' || v.tipo === 'PERDA_MOTOBOY') && +v.quebra > 0 && !!v.chave;
const caixaFaltaAConfirmar = v => caixaEhFalta(v) && !v.confirmada_em;
function caixaEstadoFalta(v) {
  if (!caixaEhFalta(v)) return '';
  // 25/11/2026 (Financeiro 22:20): desfazer deixa rastro — "desfeita em dd/mm por X: motivo"
  if (!v.confirmada_em) return '<span style="color:var(--farol-perto);">' + (v.tipo === 'PERDA_MOTOBOY' ? (v.desfeita_em ? 'estornada ao motoboy' : 'falta autorizar o desconto') : 'a confirmar') + '</span>' + (v.desfeita_em ? ` <span style="color:var(--tx-4);font-size:11.5px;">(desfeita em ${String(v.desfeita_em).slice(0, 10).split('-').reverse().slice(0, 2).join('/')}${v.desfeita_por ? ' por ' + trEscH(String(v.desfeita_por).split('@')[0]) : ''}${v.desfeita_motivo ? ': ' + trEscH(v.desfeita_motivo) : ''})</span>` : '');
  const quem = String(v.confirmada_por || '').split('@')[0], dd = String(v.confirmada_em).slice(0, 10).split('-').reverse().slice(0, 2).join('/');
  return `<span style="color:var(--farol-ok);">confirmada${quem ? ' por ' + trEscH(quem) : ''} em ${dd}</span>`
    + (caixaPodeConfirmar() ? ' ' + caixaBotaoConfirmar(v.chave, true) : '');
}
function caixaPodeConfirmar() {
  const eu = String((rmbSessao() || {}).email || '').toLowerCase();
  return (typeof souODono === 'function' && souODono()) || eu === 'hellen@cidadaodomundo.com.br';
}
// a chave vai por índice (pode ter aspas e dois-pontos); o banco decide de novo quem pode
const CAIXA_CONF_CHAVES = [];
function caixaBotaoConfirmar(chave, desfazer, rot) {
  let i = CAIXA_CONF_CHAVES.indexOf(chave); if (i < 0) { CAIXA_CONF_CHAVES.push(chave); i = CAIXA_CONF_CHAVES.length - 1; }
  return desfazer
    ? `<a href="javascript:void(0)" onclick="event.stopPropagation(); caixaConfirmarFalta(${i}, true)" style="font-size:11px; color:var(--tx-4);">desfazer</a>`
    : `<button class="preset-btn" style="font-size:11px; padding:1px 8px; border-color:var(--farol-perto);" onclick="event.stopPropagation(); caixaConfirmarFalta(${i}, false)">${rot || 'confirmar a falta'}</button>`;
}
// r14 (dono 03/12 14:39; livro caixa-descontos-dia-falta-delivery-pelo-pagar-motoboys): o destino da falta decidida. Delivery = Pagar motoboys,
// mas só depois que o DELIVERY (líder ou Atendimento) confirma que não recebeu — nunca direto ao motoboy; a Hellen (ou o Neto) registra a
// confirmação no botão, e o desconto cai sozinho no Pagar motoboys, no 1º dia em que o motoboy da entrega rodar (caixa_falta_evento)
function caixaDestinoFalta(q) {
  const dd = t => String(t).slice(0, 10).split('-').reverse().slice(0, 2).join('/');
  if (q.tipo === 'OUTRO') return 'Quebra de caixa (empresa)';
  if (q.tipo !== 'PERDA_MOTOBOY') return 'Desconto do 10%';
  // r16 (dono 03/12 16:43): o estorno ("o motoboy comprovou que cobrou") é feito no Pagar motoboys, com rastro
  if (q.desfeita_em) return `Desconto estornado em ${dd(q.desfeita_em)}${q.desfeita_por ? ' por ' + trEscH(String(q.desfeita_por).split('@')[0]) : ''}${q.desfeita_motivo ? ': ' + trEscH(q.desfeita_motivo) : ''} · Volta no próximo pagamento.`;
  // só as decididas antes de 03/12 16:43 podem estar sem confirmação (regra antiga): um clique autoriza o desconto
  if (!q.confirmada_em) return '<span style="color:var(--farol-perto);">Falta autorizar o desconto</span>'
    + (caixaPodeConfirmar() && q.chave ? ' ' + caixaBotaoConfirmar(q.chave, false, 'Autorizo o desconto') : '');
  return `Desconto autorizado em ${dd(q.confirmada_em)} → desconto no Pagar motoboys (estorno também por lá)`;
}
async function caixaConfirmarFalta(i, desfazer) {
  const chave = CAIXA_CONF_CHAVES[i];
  if (!chave) return;
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  // 25/11/2026 (Financeiro 22:20): para DESFAZER o motivo é obrigatório (≥ 3 letras) e fica no rastro (caixa_falta_evento)
  let motivo = null;
  if (desfazer) {
    motivo = prompt('Por que desfazer o desconto?' + String.fromCharCode(10, 10) + 'Ex.: a equipe confirmou a cobrança.');
    if (motivo === null) return;
    motivo = motivo.trim();
    if (motivo.length < 3) { avisoAcao('atencao', '! Informe o motivo para desfazer.'); return; }
  }
  avisoAcao('enviando', desfazer ? 'Desfazendo…' : 'Autorizando desconto…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/caixa_confirmar_falta`, {
      method: 'POST', headers: rmbHeaders(), body: JSON.stringify(desfazer ? { p_chave: chave, p_desfazer: true, p_motivo: motivo } : { p_chave: chave, p_desfazer: false }) });
    const txt = await r.text();
    if (!r.ok) { let m = txt; try { m = JSON.parse(txt).message || txt; } catch (e) { /* texto cru */ } throw new Error(String(m).slice(0, 200)); }
    avisoAcao('ok', (desfazer ? '✓ Autorização desfeita' : '✓ Desconto autorizado') + ` às ${avisoHora()}${desfazer ? '' : ' · Pagar motoboys ou Desconto do 10%, conforme o caso'}.`);
  } catch (e) { avisoAcao('erro', (desfazer ? '✗ Não foi possível desfazer: ' : '✗ Não foi possível autorizar: ') + e.message); return; }
  await caixaRecarregarValidadas();
  if (CAIXA_HELLEN !== null) { CAIXA_HELLEN = null; caixaHellenCarregar(); }
}
// quebras ainda sem reposicao, da loja (para o campo "repõe qual?")
function caixaQuebrasAbertas(unidade) {
  const vals = (CAIXA_VALID || []).filter(v => v.unidade === unidade);
  const repostas = new Set(vals.filter(v => v.tipo === 'REPOSICAO' && v.reposicao_de).map(v => v.reposicao_de));
  return vals.filter(v => (v.tipo === 'PERDA_SALAO' || v.tipo === 'PERDA_MOTOBOY') && +v.quebra > 0 && !repostas.has(v.chave))
    .sort((a, b) => (a.dia < b.dia ? 1 : -1));
}
function caixaModalExplicar(x, d) {
  return new Promise(resolve => {
    const moto = (String(x.saipos || '').match(/motoboy ([^·]+)/) || [])[1];
    const contrib = String(x.chave).startsWith('dinheiro:') ? -x.efeito : x.efeito;
    const tipo0 = moto ? 'PERDA' : String(x.chave).startsWith('rede:') ? 'REGISTRO' : contrib < 0 ? 'SOBRA' : 'PERDA';
    // responsável automático: delivery = o motoboy; salão = quem fechou a frente no Saipos (quando a pendência traz a frente)
    const ehEntrega = !!moto || x.caixa === 'DELIVERY';
    const resp0 = moto ? moto.trim() : x.frente ? String(x.frente) : (x.caixa === 'DELIVERY' ? 'Delivery' : 'Salão') + ' · turno';
    const abertas = caixaQuebrasAbertas(d.unidade);
    const ddmm = v => String(v || '').split('-').reverse().slice(0, 2).join('/');
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,.6); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px;';
    ov.innerHTML = `<div style="background:#1a1a19; color:var(--tx-creme); border:1px solid rgba(154,164,175,.35); border-radius:8px; max-width:640px; width:100%; padding:16px 18px; font-size:13px; max-height:92vh; overflow:auto;">
      <div style="font-size:14px; font-weight:700; margin-bottom:4px;">Decidir a diferença</div>
      <div style="color:var(--tx-3); font-size:12px; margin-bottom:10px;">${x.hora} · ${String(x.saipos || '').replace(/<[^>]+>/g, '')} × ${x.real} — <b style="color:var(--tx-creme);">R$ ${fmt(Math.abs(x.valor))}</b></div>
      <div style="display:grid; gap:4px; margin-bottom:10px;">
        ${CAIXA_TIPOS_EXPL.map(t => `<label style="display:flex; gap:8px; align-items:flex-start; padding:5px 8px; border:1px solid rgba(154,164,175,.2); border-radius:5px; cursor:pointer;"><input type="radio" name="cxTipo" value="${t.id}" ${t.id === tipo0 ? 'checked' : ''} style="margin-top:3px;"><span><b>${t.rot}</b><br><span style="color:var(--tx-3); font-size:11px;">${t.desc}</span></span></label>`).join('')}
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
        <label style="flex:1; min-width:140px;">Diferença (R$)<br><input type="number" step="0.01" min="0" id="cxValor" value="${Math.abs(x.valor).toFixed(2)}" style="width:100%; padding:4px; font:inherit;"></label>
        <label style="flex:2; min-width:200px;">Responsável pelo turno ou pela entrega<br><input type="text" id="cxResp" value="${resp0.replace(/"/g, '&quot;')}" style="width:100%; padding:4px; font:inherit;"></label>
      </div>
      <div id="cxSobraBox" style="display:none; margin-bottom:8px;">Motivo da sobra<div style="display:flex; flex-wrap:wrap; gap:6px 14px; margin-top:3px;">${CAIXA_SOBRA_PORQUE.map((p, k) => `<label style="cursor:pointer;"><input type="radio" name="cxPorque" value="${p}" ${k === 0 ? 'checked' : ''}> ${p}</label>`).join('')}</div></div>
      <div id="cxRepBox" style="display:none; margin-bottom:8px;"><label>Qual falta este valor repõe?<br><select id="cxRep" style="width:100%; padding:4px; font:inherit;">${abertas.length ? abertas.map(v => `<option value="${v.chave}">${ddmm(v.dia)} · R$ ${fmt(+v.quebra)} · ${v.responsavel || ''} · ${String(v.motivo || '').slice(0, 50)}</option>`).join('') : '<option value="">Nenhuma falta em aberto nesta loja.</option>'}</select></label></div>
      <label>Motivo (obrigatório)<br><textarea id="cxMotivo" rows="2" style="width:100%; padding:4px; font:inherit;"></textarea></label>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;">
        <button id="cxCancelar" style="font:inherit; padding:5px 12px; cursor:pointer;">Cancelar</button>
        <button id="cxSalvar" style="font:inherit; padding:5px 14px; cursor:pointer; font-weight:700;">Gravar</button>
      </div></div>`;
    document.body.appendChild(ov);
    const repBox = ov.querySelector('#cxRepBox');
    const sobraBox = ov.querySelector('#cxSobraBox');
    const syncRep = () => { const t = ov.querySelector('input[name=cxTipo]:checked').value; repBox.style.display = t === 'REPOSICAO' ? 'block' : 'none'; sobraBox.style.display = t === 'SOBRA' ? 'block' : 'none'; };
    ov.querySelectorAll('input[name=cxTipo]').forEach(r => r.addEventListener('change', syncRep)); syncRep();
    const fechar = v => { ov.remove(); resolve(v); };
    ov.querySelector('#cxCancelar').onclick = () => fechar(null);
    ov.addEventListener('click', e => { if (e.target === ov) fechar(null); });
    ov.querySelector('#cxSalvar').onclick = () => {
      const escolha = ov.querySelector('input[name=cxTipo]:checked').value;
      // a Perda grava o id de sempre: entrega = PERDA_MOTOBOY, salão = PERDA_SALAO
      const tipo = escolha === 'PERDA' ? (ehEntrega ? 'PERDA_MOTOBOY' : 'PERDA_SALAO') : escolha;
      const valor = Number(ov.querySelector('#cxValor').value);
      const texto = ov.querySelector('#cxMotivo').value.trim();
      const porque = escolha === 'SOBRA' ? ((ov.querySelector('input[name=cxPorque]:checked') || {}).value || '') : '';
      // na Sobra o porquê vai no começo do motivo (o mesmo campo de sempre); "outro" pede o texto
      const motivo = porque && porque !== 'outro' ? porque + (texto ? ' — ' + texto : '') : texto;
      const responsavel = ov.querySelector('#cxResp').value.trim();
      const rep = tipo === 'REPOSICAO' ? ov.querySelector('#cxRep').value : null;
      if (!motivo) { avisoAcao('atencao', '! Informe o motivo.'); return; }
      if (!(valor >= 0)) { avisoAcao('atencao', '! Confira o valor.'); return; }
      if (tipo === 'REPOSICAO' && !rep) { avisoAcao('atencao', '! Escolha qual falta o dinheiro repõe.'); return; }
      const def = CAIXA_TIPOS_EXPL.find(t => t.id === escolha);
      fechar({ tipo, motivo, responsavel: responsavel || null, quebra: def.quebra ? Math.round(valor * 100) / 100 : null, reposicao_de: rep });
    };
    setTimeout(() => { const m = ov.querySelector('#cxMotivo'); if (m) m.focus(); }, 50);
  });
}
async function caixaExplicar(i) {
  const d = CAIXA_DRILL, x = d && d.rows[i];
  if (!x) return;
  await caixaExplicarItem(d, x);
}
// o miolo do explicar serve ao detalhe do dia e à lista "Para você resolver" (03/11/2026)
async function caixaExplicarItem(d, x) {
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  const r0 = await caixaModalExplicar(x, d);
  if (!r0) return;
  avisoAcao('enviando', 'Gravando decisão…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_pendencia_validada?on_conflict=unidade,dia,chave`, {
      method: 'POST', headers: rmbHeaders({ Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ unidade: d.unidade, dia: d.dia, chave: x.chave, bloco: x.bloco, caixa: x.caixa || null,
        descricao: (x.hora + ' · ' + x.saipos.replace(/<[^>]+>/g, '') + ' × ' + x.real).slice(0, 240),
        valor: Math.round(x.valor * 100) / 100, efeito: Math.round(x.efeito * 100) / 100,
        tipo: r0.tipo, responsavel: r0.responsavel, quebra: r0.quebra, reposicao_de: r0.reposicao_de,
        motivo: r0.motivo, quem: s.email, validado_em: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Decisão gravada às ${avisoHora()}.`);
    await caixaRecarregarValidadas();
  } catch (e) { avisoAcao('erro', '✗ Não foi possível gravar. Tente de novo. (' + e.message + ')'); }
}
// Botao "Ja corrigi no Saipos — atualizar este dia" (dono, 10/09/2026 noite): o painel
// so le o banco; o pedido vai para caixa_atualizacao_pedido e o atendente
// (script/atender_caixa.py, tarefa "Painel - Atender caixa") rele o dia no Saipos e
// recalcula as mvs da conciliacao. Mesmo desenho do botao da Hellen na conciliacao.
// 26/11/2026 [conserto] (dono 15:01: "o atualizar este dia é a flechinha lá em cima?"): o botão também mora na conferência do
// caixa de cada loja e dia, com unidade e dia próprios; a flechinha do topo só recarrega a tela
const CAIXA_ATU_HORA = {};   // 04/12: loja|dia → hora da última releitura pedida pelo botão da linha "aberto no Saipos"
function caixaAtualizarAberto(bt, unidade, dia) { return caixaAtualizarDia(bt, unidade, dia); }
async function caixaAtualizarDia(bt, unidade, dia) {
  const d = unidade && dia ? { unidade, dia } : CAIXA_DRILL_DADOS;
  // 26/11 18:47 (Financeiro: o clique do dono no Ahú 25/11 não gravou pedido): nunca sair calado
  if (!d || !d.unidade || !d.dia) { console.warn('caixaAtualizarDia sem loja/dia', unidade, dia, CAIXA_DRILL_DADOS); avisoAcao('erro', '✗ Não consegui saber a loja e o dia deste botão. Recarregue a tela (F5) e clique de novo.'); return; }
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  const texto = bt.textContent;
  bt.disabled = true; bt.textContent = 'pedindo...';
  avisoAcao('enviando', 'Pedindo para reler o dia no Saipos (leva 1 a 2 min)…');
  try {
    await rmbGarantirTokenValido();
    const pede = () => fetch(`${SUPABASE_URL}/rest/v1/caixa_atualizacao_pedido`, {
      method: 'POST', headers: rmbHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify({ unidade: d.unidade, dia: d.dia, quem: s.email }),
    });
    let r = await pede();
    if (r.status === 401) { await rmbRenovarSeExpirado(r); r = await pede(); }
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    const pedido = (await r.json())[0];
    if (unidade && pedido) CAIXA_ATUAL = (CAIXA_ATUAL || []).concat([pedido]);
    const t0 = Date.now(), limite = t0 + 300000;
    let estado = 'PENDENTE', resumo = '';
    while (Date.now() < limite && (estado === 'PENDENTE' || estado === 'RODANDO')) {
      await new Promise(x => setTimeout(x, 3000));
      const q = await fetch(`${SUPABASE_URL}/rest/v1/caixa_atualizacao_pedido?id=eq.${pedido.id}&select=status,resumo`, { headers: rmbHeaders() });
      if (!q.ok) break;
      const l = (await q.json())[0];
      if (l) { estado = l.status; resumo = l.resumo || ''; }
      const seg = Math.round((Date.now() - t0) / 1000);
      bt.textContent = estado === 'RODANDO' ? `relendo o Saipos... ${seg}s (leva 1 a 2 min)` : `na fila... ${seg}s`;
      if (estado === 'PENDENTE' && seg >= 90) estado = 'NINGUEM';
    }
    if (estado === 'OK') {
      avisoAcao('ok', `✓ Dia ${d.dia.split('-').reverse().join('/')} relido do Saipos — às ${avisoHora()}.`);
      CAIXA_ATU_HORA[d.unidade + '|' + d.dia] = avisoHora();   // 04/12: o botão da linha aberta mostra "✓ atualizado às HH:MM"
      bt.textContent = 'refazendo a conferência...';
      CAIXA_DIAS = null;              // recarrega tudo do banco
      if (unidade) { CAIXA_HELLEN = null; await entrarCaixa(); return; }   // relê também o estado do botão (caixaHellenCarregar)
      await entrarCaixa();
      if (!unidade) await abrirDiaConcartao(d.unidade, d.dia); else renderModuloCaixa();
      return;
    }
    if (estado === 'ERRO') avisoAcao('erro', '✗ ' + caixaErroAmigavel({ resumo, terminado_em: new Date().toISOString() }, () => 'às ' + avisoHora()) + '.');   // 03/12: sem erro técnico na tela
    else avisoAcao('erro', '✗ ' + 'O pedido entrou na fila mas ninguém atendeu em 90 segundos. O computador que relê o Saipos pode estar desligado — a importação das 08h de amanhã pega isso de qualquer jeito.');
  } catch (e) { avisoAcao('erro', '✗ Não consegui pedir a atualização: ' + e.message + '. Tente de novo.'); }
  bt.textContent = texto; bt.disabled = false;
}
async function caixaRecarregarConf() {
  CAIXA_CONF = await consultarTudo('caixa_conferencia?select=*&dia=gte.' + CAIXA_VALID_DESDE());
  renderModuloCaixa();
  const d = CAIXA_DRILL_DADOS;
  if (d) renderDiaConcartao(d.unidade, d.dia, d.trs, d.pix, d.cobr, d.forma, d.descs, d.onl);
}
async function caixaConferir(cx) {
  const d = CAIXA_DRILL_DADOS;
  if (!d) return;
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  avisoAcao('enviando', 'Registrando conferência…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_conferencia?on_conflict=unidade,dia,caixa`, {
      method: 'POST', headers: rmbHeaders({ Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ unidade: d.unidade, dia: d.dia, caixa: cx, quem: s.email, conferido_em: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ ${cx} de ${d.dia.split('-').reverse().join('/')} conferido às ${avisoHora()}.`);
    await caixaRecarregarConf();
  } catch (e) { avisoAcao('erro', '✗ Não foi possível registrar. Tente de novo. (' + e.message + ')'); }
}
async function caixaDesconferir(cx) {
  const d = CAIXA_DRILL_DADOS;
  if (!d || !confirm('Desfazer a conferência deste caixa?')) return;
  avisoAcao('enviando', 'Desfazendo conferência…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_conferencia?unidade=eq.${encodeURIComponent(d.unidade)}&dia=eq.${d.dia}&caixa=eq.${encodeURIComponent(cx)}`,
      { method: 'DELETE', headers: rmbHeaders({ Prefer: 'return=representation' }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Conferência de ${cx} desfeita às ${avisoHora()}.`);
    if (!(await r.json()).length) throw new Error('o banco não desfez nada (talvez você não tenha permissão para desfazer o que outra pessoa gravou)');
    await caixaRecarregarConf();
  } catch (e) { avisoAcao('erro', '✗ Não consegui desfazer: ' + e.message + '. Tente de novo.'); }
}
async function caixaDesfazer(i) {
  const d = CAIXA_DRILL, x = d && d.rows[i];
  if (!x || !confirm('Reabrir esta pendência? A explicação gravada será apagada.')) return;
  avisoAcao('enviando', 'Reabrindo pendência…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_pendencia_validada?unidade=eq.${encodeURIComponent(d.unidade)}&dia=eq.${d.dia}&chave=eq.${encodeURIComponent(x.chave)}`,
      { method: 'DELETE', headers: rmbHeaders({ Prefer: 'return=representation' }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Pendência reaberta às ${avisoHora()} · Motivo anterior apagado.`);
    if (!(await r.json()).length) throw new Error('o banco não desfez nada (talvez você não tenha permissão para desfazer o que outra pessoa gravou)');
    await caixaRecarregarValidadas();
  } catch (e) { avisoAcao('erro', '✗ Não consegui desfazer: ' + e.message + '. Tente de novo.'); }
}


// ------------------------------------------------------------------
// Modulo Fechamento de caixa (28/08/2026) — o cofre e' um caixa operacional
// paralelo: dinheiro de venda entra ali e paga despesa direto, sem passar
// pelo banco. Diagnostico de julho (medido): 17 dias sem lancamento de frente
// de caixa, R$ 3.810 sem registro, e ninguem percebeu por semanas — um dia
// esquecido era indistinguivel de um dia sem venda em dinheiro. Este modulo
// e' o passo 1 do plano (so leitura): compara o dinheiro VENDIDO no PDV
// (vendas_saipos.dinheiro, capturado do payments[] da API desde 28/08) com o
// que foi LANCADO no cofre (fin_lancamentos, RECEITAS DINHEIRO), dia a dia.
// Passos 2 e 3 (digitar o valor contado e lancar a diferenca via robo do mini
// PC) vem depois. Serie comeca em 01/08/2026 (antes nao ha coluna dinheiro).
// ------------------------------------------------------------------
let CAIXA_DIAS = null, CAIXA_CONTAGENS = null, CAIXA_RESP = null;
// 02/12/2026 [dono] (Organizador 19:22): link direto para um dia — caixa/?loja=AGUA%20VERDE&dia=AAAA-MM-DD ou sistema.html#caixa/AGUA VERDE:AAAA-MM-DD
const CAIXA_LINK = (() => { const q = new URLSearchParams(location.search), a = (q.get('aba') || '').split(':');
  const u = q.get('loja') || (a.length === 2 ? a[0] : ''), d = q.get('dia') || (a.length === 2 ? a[1] : '');
  return u && /^\d{4}-\d{2}-\d{2}$/.test(d) ? (u.toUpperCase() + d).replace(/[^A-Z0-9]/g, '') : null; })();
// 02/12/2026 [dono] (22:05, velocidade: "se colocar nos fechados apenas os ultimos 7 dias, e um filtro para consultar outras datas"):
// a tela pede ao banco só o período mostrado — os abertos (até 30 dias) e os fechados dos últimos 7; outras datas pelo filtro
function caixaHojeMenos(k) { const x = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toLocaleDateString('en-CA'); }
let CAIXA_PER = (() => { const d = new URLSearchParams(location.search).get('dia');
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d < caixaHojeMenos(7) ? { de: d, ate: d } : null; })();   // link para dia antigo: o filtro já vem nele
function caixaPerDe() { return CAIXA_PER ? CAIXA_PER.de : caixaHojeMenos(31); }
function caixaPeriodo(limpar) {
  const de = (document.getElementById('cxFiltroDe') || {}).value, ate = (document.getElementById('cxFiltroAte') || {}).value;
  if (!limpar && !(de && ate && de <= ate)) { avisoAcao('atencao', '! Informe as duas datas da consulta.'); return; }
  // 05/12 (dono: "a tela traz todos os caixas fechados se colocar datas futuras"): o "até" para em hoje (caso c133)
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  if (!limpar && de > hojeSP) { avisoAcao('atencao', '! A data inicial é depois de hoje: ainda não há caixa.'); return; }
  CAIXA_PER = limpar ? null : { de, ate: ate > hojeSP ? hojeSP : ate }; CAIXA_VER_FECH = !limpar;
  CAIXA_DIAS = null; CAIXA_HELLEN = null; entrarCaixa();
}
let CAIXA_HIST_N = 7, CAIXA_HIST_ABERTO = CAIXA_LINK, CAIXA_VER_FECH = !!CAIXA_LINK;   // 02/12 (dono 17:49): os fechados ficam atrás de "Ver os fechados"   // dias à vista no histórico ("ver mais" mostra 30)
let CAIXA_CARTAO = null, CAIXA_PIX = null, CAIXA_TURNOS = null, CAIXA_VALID = null, CAIXA_DIAS_CX = null, CAIXA_CONF = null, CAIXA_CARTAO_CX = null, CAIXA_PIX_CX = null, CAIXA_AVISOS = null;

// FECHAMENTO DE CAIXAS (09/09/2026) — modulo unico, decisao do dono: absorveu
// "Cartao & maquininha" (taxas/aluguel, secao no fim da tela) e "Conciliacao de
// cartao" (colunas de cartao/vale/PIX na linha do dia, mergulho do dia e
// cobrancas sem par por motoboy). O Saipos deixa de ser ferramenta de
// conciliacao: cada turno so fecha o caixa la (sem digitar bandeira); a
// conferencia inteira — dinheiro x gaveta, cartao/vale x Rede, PIX x banco —
// e feita aqui, pela Arissa (AV e Ahu) e pelo Diego (SB), sobre o dia anterior.
// 28/10/2026 (seletor de loja único): as lojas vêm de nucleo/loja.js — a do topo da casca, ou as do login fora dela.
// Rede = as três lado a lado. Sem o loja.js ou sem resposta do banco: as lojas que aparecem nos dados (a segurança é das views).
let CAIXA_OUVE_LOJA = false;
function caixaLojaVisao() { return typeof lojaAtual === 'function' && typeof LOJA_INFO !== 'undefined' && LOJA_INFO ? lojaAtual() : undefined; }
function caixaLojas() {
  const v = caixaLojaVisao();
  const nome = (u) => (typeof lojaNome === 'function' ? lojaNome(u) : u);
  if (v === null) return [];                                                     // login sem loja cadastrada
  if (v && v !== LOJA_REDE) return [[v, nome(v)]];
  const todas = v ? LOJA_INFO.lojas.filter((u) => u !== LOJA_REDE)
    : [...new Set((CAIXA_DIAS || []).map((r) => r.unidade))].sort();
  return todas.map((u) => [u, nome(u)]);
}
function caixaTrocarLoja(u) { if (typeof lojaEscolher === 'function' && lojaEscolher(u)) renderModuloCaixa(); }
// Checklist v2, ponto 4 (Organizador 04/12: "hora da última leitura"): quando o robô leu/lançou no Saipos e quando a maquininha (Rede) foi lida
async function caixaLeituraCarregar() {
  const el = document.getElementById('cxLeitura'); if (!el) return;
  try {
    const L = await consultarTudo('rotinas_execucao?select=rotina,fim&status=eq.OK&rotina=in.(robo-financeiro,rede-portal-vendas-dia)&order=fim.desc&limit=40');
    const ult = r => (L || []).find(x => x.rotina === r && x.fim);
    const hoje = new Date().toLocaleDateString('en-CA');
    const quando = x => { if (!x) return 'sem leitura'; const d = new Date(x.fim), dd = d.toLocaleDateString('en-CA'), hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      return dd === hoje ? 'hoje ' + hm : dd.slice(8, 10) + '/' + dd.slice(5, 7) + ' ' + hm; };
    // 17/12/2026 [dono] (c182; print SB 16/12 "Robô no Saipos: 16/12 17:08"): essa hora é a do robô de lançamentos, não a da leitura dos
    // caixas — a leitura dos caixas (fila caixa_atualizacao_pedido, de 10 em 10 min) ganha a sua própria hora
    const cx = await consultarTudo('caixa_atualizacao_pedido?select=terminado_em&status=eq.OK&order=terminado_em.desc&limit=1').catch(() => []);
    el.textContent = 'Caixas lidos do Saipos: ' + quando(cx && cx[0] ? { fim: cx[0].terminado_em } : null) + ' · Robô no Saipos: ' + quando(ult('robo-financeiro')) + ' · Maquininha (Rede): ' + quando(ult('rede-portal-vendas-dia'));
  } catch (e) { el.textContent = ''; }
}
async function entrarCaixa() {
  const alvo = document.getElementById('view-caixa');
  if (typeof lojaCarregar === 'function') {
    await lojaCarregar();
    if (!CAIXA_OUVE_LOJA) { CAIXA_OUVE_LOJA = true; aoMudarLoja(() => { if (CAIXA_DIAS) renderModuloCaixa(); }); }
  }
  // 05/12 [dono] (02:04, meta de 3 s; caso c140): o cofre, o e-mail do dono e quem confere cada loja saem juntos (antes um depois do outro)
  const listaJa = CAIXA_DIAS === null && CAIXA_HELLEN === null;
  await Promise.all([cofreCarregar(),   // 22/10/2026: o cofre de cada loja, no topo
    listaJa ? carregarEmailDono() : null,
    listaJa ? consultarTudo('caixa_responsaveis?select=email,unidade').then((L) => { CAIXA_RESP = L; }).catch(() => {}) : null]);
  // 17/12/2026 [dono] (13:38; caso c182): o login do SB (Diego) vê só os 3 passos do Salão — a tela completa fica com o dono, a Hellen e as outras filiais
  if (caixaModoDiego()) { await caixaDiegoCarregar(); return; }
  // 04/12/2026 [dono] ("depois desse caso do 126,00... acho melhor que o Diego tenha acesso a contagem do delivery também"; livro
  // caixa-sb-diego-ve-o-delivery, SUPERA a parte "só o Salão" de caixa-sb-abertura-100-contagem-com-abertura; caso c124): ninguém fica só no Salão
  CAIXA_SO_SALAO = false;
  caixaLeituraCarregar();   // checklist v2 ponto 4 (04/12): a hora da última leitura do robô, no topo
  const listaHellen = CAIXA_HELLEN === null;
  // 05/12 [dono] (02:04, "a tela leva uns 15 s"): a leitura da lista dos caixas sai junto com a base, não depois dela; só o desenho
  // espera a base (caixaHellenCarregar.espera) — caso c136
  let liberar = null;
  if (CAIXA_DIAS === null && listaHellen) {
    // as lojas da lista dependem de quem confere (caixa_responsaveis) e de ser o dono: lidas antes (~0,2 s)
    if (!listaJa) { await carregarEmailDono(); CAIXA_RESP = await consultarTudo('caixa_responsaveis?select=email,unidade').catch(() => CAIXA_RESP); }
    caixaHellenCarregar.espera = new Promise(r => { liberar = r; }); caixaHellenCarregar();
  }
  if (CAIXA_DIAS === null) try {
    alvo.innerHTML = '<div class="contexto">Carregando os caixas…</div>';
    await carregarEmailDono();   // o dono tambem pode explicar pendencias
    [CAIXA_DIAS, CAIXA_CONTAGENS, CAIXA_RESP, CAIXA_CARTAO, CAIXA_PIX, CAIXA_TURNOS, CAIXA_VALID, CAIXA_DIAS_CX, CAIXA_CONF, CAIXA_CARTAO_CX, CAIXA_PIX_CX, CAIXA_AVISOS] = await Promise.all([
      consultarTudo('vw_caixa_fechamento_dia?select=*&data=gte.' + caixaPerDe() + '&order=data.desc'),
      consultarTudo('caixa_contagem?select=*&order=data.desc'),
      consultarTudo('caixa_responsaveis?select=email,unidade'),
      // o saldo acumulado da view vem desde 19/02 mesmo filtrando o dia (a janela
      // e por loja+grupo, o filtro nao entra nela) — e o que se quer: a deriva inteira
      // 05/12 [dono] (02:04, "a tela leva uns 15 s"; caso c136): a tela de hoje só usa daqui o "a Rede ainda não entregou o dia"
      // (rede_completa, no detalhe do dia). As réguas de cartão e PIX por dia e por caixa (vw_pix_conciliacao_dia,
      // vw_cartao_conciliacao_caixa_dia, vw_pix_conciliacao_caixa_dia, vw_caixa_fechamento_caixa_dia: ~3 s de banco) alimentavam só a
      // lista antiga, que não aparece mais na tela desde a lista nova dos caixas — saíram da leitura.
      // 05/12 (meta de 3 s; caso c140): as mesmas linhas, de uma view que só olha depois da última entrega da Rede (0,45 s → 0,13 s)
      consultarTudo('vw_cartao_rede_incompleta?select=unidade,dia,grupo,rede_completa&dia=gte.' + caixaPerDe() + '&order=dia'),
      Promise.resolve([]),
      consultarTudo('vw_fechamento_caixa_turno?select=*&dia=gte.' + caixaPerDe() + '&order=dia'),
      // memoria de validacao (09/09/2026): pendencias explicadas por quem confere
      consultarTudo('caixa_pendencia_validada?select=*&dia=gte.' + CAIXA_VALID_DESDE()),
      // dinheiro por CAIXA do Saipos (Salao / Delivery) e dia: alimenta o esperado de cada gaveta (10/09/2026)
      Promise.resolve([]),
      // carimbo "conferido" por caixa e turno (10/09/2026): quem olhou e quando
      consultarTudo('caixa_conferencia?select=*&dia=gte.' + CAIXA_VALID_DESDE()),
      // filtro por CAIXA no modulo inteiro (dono, 10/09/2026 noite): as mesmas reguas de
      // cartao e PIX, quebradas por caixa (Saipos pelo cashier, Rede pela maquininha SD)
      Promise.resolve([]), Promise.resolve([]),
      // recados da equipe para o dono (15/09/2026): o botao "Avisar o Neto"
      consultarTudo('painel_aviso?select=*&order=criado_em.desc&limit=40'),
    ]);
    CAIXA_DIAS_CX.forEach(r => { ['dinheiro_pdv', 'lancado_cofre', 'movimento_book', 'diferenca'].forEach(k => { r[k] = Number(r[k]); }); });
    CAIXA_DIAS.forEach(r => {
      r.dinheiro_pdv = Number(r.dinheiro_pdv); r.lancado_cofre = Number(r.lancado_cofre);
      r.diferenca = Number(r.diferenca); r.quebra_registrada = Number(r.quebra_registrada);
      r.saidas_cofre = Number(r.saidas_cofre); r.movimento_book = Number(r.movimento_book);
    });
    CAIXA_CONTAGENS.forEach(c => { c.contado = Number(c.contado); c.troco = (c.troco === null || c.troco === undefined) ? null : Number(c.troco); c.caixa = c.caixa || 'SALÃO'; });
    CAIXA_CARTAO_CX.forEach(r => { ['saipos', 'rede', 'diferenca', 'saipos_madrugada'].forEach(k => { r[k] = Number(r[k]); }); });
    CAIXA_PIX_CX.forEach(r => { Object.keys(r).forEach(k => { if (!['unidade', 'dia', 'caixa'].includes(k)) r[k] = Number(r[k]); }); });
    CAIXA_CARTAO.forEach(r => { ['saipos', 'rede', 'diferenca', 'saldo_acumulado', 'saipos_madrugada'].forEach(k => { r[k] = Number(r[k]); }); });
    CAIXA_PIX.forEach(r => { ['pdv', 'recebido', 'sem_par', 'aguardando', 'pdv_qr', 'recebido_qr', 'sem_par_qr', 'aguardando_qr',
                              'pdv_chave', 'recebido_chave', 'sem_par_chave', 'aguardando_chave'].forEach(k => { r[k] = Number(r[k]); }); });
  } finally { if (liberar) liberar(); }
  // 15/12/2026 (Organizador; caso c176): na abertura quem desenha é a lista, uma vez, com tudo lido (eram 5 a 6 desenhos de ~1 s)
  if (!liberar || CAIXA_HELLEN !== null) renderModuloCaixa();
  if (listaHellen && !liberar) caixaHellenCarregar();
}

// Salva (ou corrige) a contagem do dia. Upsert por (unidade, data): contagem
// errada se corrige por cima, nunca se apaga. A policy do banco confere o
// e-mail do JWT contra caixa_responsaveis — o painel só esconde o formulário,
// quem manda é o banco.
// 10/09/2026 (dono: "os caixas sobem separados"): uma contagem por CAIXA do Saipos —
// SALÃO e DELIVERY — cada uma com seu enviado + troco. O delivery abre com R$ 0,01
// (o Saipos nao deixa abrir zerado), por isso o troco dele vem preenchido com 0,01.
// "Avisar o Neto" (dono, 15/09/2026: "tem como colocar um botão no painel da Arissa, pra
// ela conseguir te avisar direto?"). Nasceu depois de 15/09, quando a Arissa abriu o
// módulo de manhã e o dia anterior estava pela metade (a importação do Saipos só terminou
// às 11:12) — o aviso foi parar no WhatsApp e não no sistema. O recado leva a loja e o dia
// que a pessoa está vendo, fica em `painel_aviso` e aparece: como faixa no painel do dono,
// e no resumo da importação diária da manhã seguinte.
const CAIXA_AVISO_ASSUNTOS = [
  'Os dados de ontem não apareceram',
  'Um valor não bate com o Saipos',
  'Não consigo registrar a contagem',
  'A tela travou ou deu erro',
  'Outro',
];
async function caixaRecarregarAvisos() {
  CAIXA_AVISOS = await consultarTudo('painel_aviso?select=*&order=criado_em.desc&limit=40');
  if (MODULO_ATUAL === 'caixa') renderModuloCaixa();
}

// 24/10/2026 (dono): aviso à equipe só pelo WhatsApp do robô — a faixa de recados saiu das telas. Os recados seguem
// gravados em painel_aviso (é de lá que o robô monta a mensagem) e o "Avisar o Neto" continua gravando.
function caixaAvisar() {
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  const F = CAIXA_FILTRO;
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,.6); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px;';
  ov.innerHTML = `<div style="background:var(--surface); color:var(--tx-creme); border:1px solid rgba(154,164,175,.35); border-radius:8px; max-width:560px; width:100%; padding:16px 18px; font-size:13px;">
    <div style="font-size:14px; font-weight:700;">Avisar o Neto</div>
    <div style="color:var(--tx-3); font-size:12px; margin:2px 0 10px;">Ele recebe isto pelo resumo do robô. Não é urgência: se a loja estiver parada, ligue.</div>
    <label>o que houve<br><select id="avAssunto" style="width:100%; padding:4px; font:inherit;">${CAIXA_AVISO_ASSUNTOS.map(a => `<option>${a}</option>`).join('')}</select></label>
    <div style="display:flex; gap:8px; margin-top:8px;">
      <label style="flex:1;">loja<br><select id="avLoja" style="width:100%; padding:4px; font:inherit;"><option value="">todas</option>${['AGUA VERDE', 'AHU', 'SÃO BRAZ'].map(u => `<option ${F.loja === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label style="flex:1;">dia (se for de um dia)<br><input type="date" id="avDia" style="width:100%; padding:4px; font:inherit;"></label>
    </div>
    <label style="display:block; margin-top:8px;">conte o que você está vendo<br><textarea id="avTexto" rows="3" style="width:100%; padding:4px; font:inherit;" placeholder="ex.: abri agora e o dia de ontem da Água Verde está quase vazio"></textarea></label>
    <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;">
      <button id="avCancelar" style="font:inherit; padding:5px 12px; cursor:pointer;">cancelar</button>
      <button id="avEnviar" style="font:inherit; padding:5px 14px; cursor:pointer; font-weight:700;">Enviar</button>
    </div></div>`;
  document.body.appendChild(ov);
  const fechar = () => ov.remove();
  ov.querySelector('#avCancelar').onclick = fechar;
  ov.addEventListener('click', e => { if (e.target === ov) fechar(); });
  ov.querySelector('#avEnviar').onclick = async () => {
    const texto = ov.querySelector('#avTexto').value.trim();
    if (!texto) { avisoAcao('atencao', '! Escreva o que está acontecendo — é o que o Neto vai ler.'); return; }
    const corpo = { quem: s.email, modulo: 'caixa', assunto: ov.querySelector('#avAssunto').value,
      unidade: ov.querySelector('#avLoja').value || null, dia: ov.querySelector('#avDia').value || null, texto };
    const bt = ov.querySelector('#avEnviar'); bt.disabled = true; bt.textContent = 'enviando...';
    avisoAcao('enviando', 'Enviando o recado…');
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/painel_aviso`, { method: 'POST', headers: rmbHeaders(), body: JSON.stringify(corpo) });
      if (!r.ok) throw new Error((await r.text()).slice(0, 160));
      fechar();
      await caixaRecarregarAvisos();
      avisoAcao('ok', `✓ Recado enviado ao Neto — às ${avisoHora()}. Ele lê pelo resumo do robô.`);
    } catch (e) { avisoAcao('erro', '✗ Não consegui enviar: ' + e.message + '. Tente de novo.'); bt.disabled = false; bt.textContent = 'Enviar'; }
  };
  setTimeout(() => { const t = ov.querySelector('#avTexto'); if (t) t.focus(); }, 50);
}

// Abre/recolhe o detalhe venda a venda de uma forma no fechamento (11/09/2026)
function caixaToggleForma(fid) {
  const rows = document.querySelectorAll('.det-' + fid);
  if (!rows.length) return;
  const mostrar = rows[0].style.display === 'none';
  rows.forEach(tr => { tr.style.display = mostrar ? '' : 'none'; });
  const seta = document.getElementById('seta-' + fid);
  if (seta) seta.textContent = mostrar ? '▾' : '▸';
}
// Registro da contagem de dentro do dia (10/09/2026 noite): grava, recarrega tudo e reabre o dia.
async function caixaRegistrarNoDia(unidade, dia, caixa, idF) {
  const valor = document.getElementById(idF + 'Valor').value;
  const troco = document.getElementById(idF + 'Troco').value;
  const obs = document.getElementById(idF + 'Obs').value.trim();
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  if (valor === '' || Number(valor) < 0) { avisoAcao('atencao', '! Digite o dinheiro enviado (0 vale, se não veio dinheiro).'); return; }
  if (troco === '' || Number(troco) < 0) { avisoAcao('atencao', '! Digite o troco que ficou na gaveta (0 vale, se ficou sem troco).'); return; }
  const bt = document.getElementById(idF + 'Btn');
  bt.disabled = true; bt.textContent = 'salvando...';
  avisoAcao('enviando', `Gravando a contagem do ${caixa}…`);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_contagem?on_conflict=unidade,data,caixa`, {
      method: 'POST', headers: rmbHeaders({ Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ unidade, data: dia, caixa, contado: Math.round((Number(valor) + Number(troco)) * 100) / 100, troco: Number(troco),
                             observacao: obs || null, quem: s.email, atualizado_em: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Contagem do ${caixa} de ${dia.split('-').reverse().join('/')} gravada — às ${avisoHora()}.`);
    CAIXA_DIAS = null;
    await entrarCaixa();
    await abrirDiaConcartao(unidade, dia);
  } catch (e) {
    avisoAcao('erro', '✗ Não consegui salvar a contagem: ' + e.message + '. Tente de novo.');
    bt.disabled = false; bt.textContent = 'Registrar';
  }
}
// Filtros do modulo (dono, 09/09/2026: "mais enxuto, com mais filtros"): loja,
// janela de dias e "so pendencias". Ficam no navegador da pessoa.
// 11/11/2026 (dono: "as telas do dono e da Arissa mostram coisas diferentes"): o filtro de CAIXA (Salão/Delivery) não fica mais
// guardado — o "Salão" esquecido no navegador do dono escondia o Delivery. Vale só enquanto a página está aberta.
let CAIXA_FILTRO = (() => {
  const padrao = { loja: '', dias: 15, soPend: false, naoConf: false, caixa: '' };
  try { const salvo = JSON.parse(localStorage.getItem('caixaFiltro') || '{}'); delete salvo.caixa; return Object.assign(padrao, salvo); } catch (e) { return padrao; }
})();
function caixaFiltrar(campo, valor) {
  CAIXA_FILTRO[campo] = valor;
  try { localStorage.setItem('caixaFiltro', JSON.stringify(Object.assign({}, CAIXA_FILTRO, { caixa: '' }))); } catch (e) {}
  renderModuloCaixa();
}

// Tres blocos por dia (dono, 09/09/2026): DINHEIRO (PDV x gaveta contada, por caixa —
// desde 10/09 a noite o cofre do Saipos nao e mais regua), MAQUININHA (tudo que passa na maquina da Rede: cartao + vale +
// PIX QR — o QR nao vem na API da Rede, mas cai no banco linha a linha) e PIX
// CHAVE (avulso na chave CNPJ x transferencia no banco).
// ------------------------------------------------------------------
// O COFRE DE CADA LOJA (22/10/2026). Saldo = o da tela do Saipos (cofre + gaveta), partindo do corte travado de cada
// loja (SB 159,54 em 20/10; Ahú 430,75 e AV 11.585,71 em 21/10). O contado só vira diferença quando a contagem cobrir
// cofre + gaveta (contagem_cobre_cofre); hoje caixa_contagem é a da gaveta do salão, então mostra e não acusa.
// ------------------------------------------------------------------
let COFRE_DIA = null, COFRE_ENVIOS = null, COFRE_GAVETA_SB = null, COFRE_MAQDIN = [];
// 14/12/2026 [regra] (c169, AV 11/12): alguém digitou o total da maquininha no campo Dinheiro do Saipos e a tela dizia "faltou R$ 6.714,60".
// Quem acha o erro é o banco (vw_caixa_maquininha_no_dinheiro); some sozinho quando o Saipos for corrigido. ate = conta o próprio dia d
function cofreMaqNoDinheiro(u, d, ate) {
  const L = (COFRE_MAQDIN || []).filter(x => x.unidade === u && (ate ? String(x.dia) <= d : String(x.dia) < d));
  if (!L.length) return null;
  const v = L.reduce((a, x) => a + Number(x.a_mais || 0), 0);
  return { v, txt: dif => { const c = Math.round((dif + v) * 100) / 100;
    return L.map(x => `Em ${caixaDdm(x.dia)}, o total da maquininha foi digitado no Dinheiro do ${x.caixa === 'SALÃO' ? 'Salão' : 'Delivery'} (R$ ${fmt(Number(x.a_mais))} a mais).`).join(' ')
      + ` Sem esse erro: ${Math.abs(c) < 0.005 ? 'bateu' : (c < 0 ? 'faltou' : 'sobrou') + ' R$ ' + fmt(Math.abs(c))}.`; } };
}
async function cofreCarregar() {
  try {
    // 05/12 [dono] (02:04, "a tela leva uns 15 s"): as 5 leituras do cofre numa leva só (antes 3 + 1 + 1 em fila) — caso c136
    const [d, e, g, cdia, tdata, maqdin] = await Promise.all([
      consultarTudo('vw_caixa_cofre_dia?select=*&order=unidade,dia'),
      consultarTudo('vw_caixa_cofre_sb_envios?select=*&order=data_envio.desc,saida_id_titulo'),
      // 11/11/2026 (regra do dono: o dinheiro do SB tem gaveta própria na AV e fica fora da contagem da AV): o saldo dessa gaveta
      consultarTudo('vw_caixa_gaveta_sb_dia?select=unidade,dia,entrou,saiu,saldo_fim_dia&order=dia').catch((x) => { console.warn('gaveta SB:', x.message); return []; }),
      // 25/11/2026 [dono] (Financeiro ab947ab): a contagem do DIA (o dinheiro do fechamento, um valor só) × o dinheiro do Saipos
      // 21/12/2026 [dono] (c198; print 11:44 com "—" em AV 16-18 já contados): leitura que falha NÃO vira "—" — a tela diz que não carregou
      consultarTudo('vw_caixa_contagem_dia?select=*').catch(() => null),
      // 02/12 (dono 19:01): lançamento que o robô ainda vai mudar de dia (ex. retirada "taxa gabriel" 27/11 → 26/11)
      consultarTudo('vw_caixa_troca_data_aguardando?select=*').catch(() => []),
      consultarTudo('vw_caixa_maquininha_no_dinheiro?select=unidade,dia,caixa,a_mais').catch(() => []),
    ]);
    COFRE_MAQDIN = maqdin; COFRE_DIA = d; COFRE_ENVIOS = e; COFRE_GAVETA_SB = g; COFRE_TDATA = tdata;
    if (cdia) { COFRE_CDIA = cdia; COFRE_CDIA_ERRO = false; COFRE_CDIA_TENT = 0; } else cofreCdiaFalhou();
  } catch (err) { COFRE_DIA = []; COFRE_ENVIOS = []; COFRE_GAVETA_SB = []; cofreCdiaFalhou(); console.warn('cofre:', err.message); }
}
// 21/12 (c198): a contagem não carregou → marca o erro (a linha diz "não carregou") e tenta de novo sozinha (20 s, até 3 vezes)
function cofreCdiaFalhou() {
  if ((COFRE_CDIA || []).length) return;   // já tinha a contagem lida: segue mostrando
  COFRE_CDIA_ERRO = true;
  if (COFRE_CDIA_TENT++ < 3) setTimeout(() => cofreCarregar().then(() => { if (typeof renderModuloCaixa === 'function') renderModuloCaixa(); }), 20000);
}
function cofreCdiaReler(bt) {
  if (bt) { bt.disabled = true; bt.textContent = 'Carregando…'; }
  COFRE_CDIA_TENT = 0; cofreCarregar().then(() => renderModuloCaixa());
}
function cofreHtml() {
  if (!COFRE_DIA) return '';
  const dm = (s) => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '—';
  const LOJAS = caixaLojas();
  // CONTAGEM ÀS CEGAS (dono, 22/10/2026: "Pode seguir com os campos em branco: a Arissa digita o contado e a tela mostra
  // o esperado e a diferença depois de gravar"). Quem confere a loja vê gaveta e cofre em branco; o saldo do Saipos só
  // aparece depois de gravar a contagem do dia. O dono vê o saldo direto. Os campos só aparecem quando o banco tiver a
  // coluna caixa_contagem.cofre (vw_caixa_cofre_dia.cofre_contado).
  const email = String((rmbSessao() || {}).email || '').toLowerCase();
  const dono = typeof souODono === 'function' && souODono();
  const confere = (u) => (CAIXA_RESP || []).some((r) => String(r.email).toLowerCase() === email && r.unidade === u);
  const temCampoCofre = COFRE_DIA.some((r) => 'cofre_contado' in r);
  const cards = LOJAS.map(([u, rot]) => {
    const L = COFRE_DIA.filter((r) => r.unidade === u);
    if (!L.length) return '';
    const hoje = L[L.length - 1];
    const contouHoje = hoje.cofre_contado != null;
    if (temCampoCofre && !dono && confere(u) && !contouHoje) {
      const sel = 'width:130px; text-align:right; background:var(--surface-2); border:1px solid var(--line); border-radius:8px; color:var(--tx-1); padding:8px;';
      const k = u.replace(/[^A-Z]/g, '');
      return `<div class="card neutral" style="text-align:left;">
        <div class="card-lbl">${rot} · contagem de ${dm(hoje.dia)}</div>
        <div class="card-pct">Conte o dinheiro e digite. O saldo do sistema aparece depois de gravar.</div>
        <label style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">gaveta R$ <input type="number" step="0.01" min="0" inputmode="decimal" id="cfG_${k}" style="${sel}"></label>
        <label style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">cofre R$ <input type="number" step="0.01" min="0" inputmode="decimal" id="cfC_${k}" style="${sel}"></label>
        <button class="preset-btn" style="margin-top:8px;" onclick="cofreGravarContagem('${u}', '${hoje.dia}', '${k}')">Gravar a contagem</button></div>`;
    }
    const corte = L.find((r) => r.tem_corte);
    const cobre = hoje.contagem_cobre_cofre === true;
    const dif = cobre && hoje.diferenca != null ? Number(hoje.diferenca) : null;
    const difTxt = dif == null ? '' : Math.abs(dif) < 0.005
      ? `<div style="color:var(--farol-ok); font-weight:700;">bateu</div>`
      : `<div style="color:var(--farol-fora); font-weight:700;">diferença R$ ${fmt(dif)}</div>`;
    const contadoTxt = hoje.contado == null ? '<span style="color:var(--tx-5);">sem contagem hoje</span>'
      : cobre ? `contado R$ ${fmt(Number(hoje.contado))}${hoje.gaveta_contada != null ? ` <span class="caption-label">(gaveta ${fmt(Number(hoje.gaveta_contada))} + cofre ${fmt(Number(hoje.cofre_contado))})</span>` : ''}`
      : `gaveta contada R$ ${fmt(Number(hoje.contado))} <span class="caption-label">(só a gaveta: não compara com o cofre)</span>`;
    return `<div class="card neutral" style="text-align:left;">
      <div class="card-lbl">${rot} · cofre ${dm(hoje.dia)}</div>
      <div class="card-val">R$ ${fmt(Number(hoje.saldo_fim_dia))}</div>
      <div class="card-pct">de ontem para hoje: entrou R$ ${fmt(Number(hoje.entrou || 0))} · saiu R$ ${fmt(Number(hoje.saiu || 0))}</div>
      <div class="card-pct">${contadoTxt}</div>${difTxt}
      <div class="caption-label">${corte ? `parte do corte de ${dm(corte.dia)}` : 'sem corte travado'}</div></div>`;
  }).join('');
  // dinheiro do SB para a AV: o robô lança a entrada na AV sozinho; a Arissa só marca o que NÃO chegou
  // 28/10/2026: o envio SB → AV só é assunto dessas duas lojas (e da Rede); no Ahú o quadro não aparece
  const vSB = caixaLojaVisao();
  const sbAqui = !vSB || vSB === LOJA_REDE || vSB === 'SÃO BRAZ' || vSB === 'AGUA VERDE';
  const E = sbAqui ? (COFRE_ENVIOS || []) : [];
  const entrou = E.filter((x) => x.situacao === 'ENTROU NA AV');
  const robo = E.filter((x) => x.situacao === 'ROBO VAI LANCAR');
  const naoChegou = E.filter((x) => String(x.situacao).startsWith('MARCADO'));
  const soma = (A) => A.reduce((s, x) => s + Number(x.valor || 0), 0);
  // 03/11/2026 (dono, "pode aplicar"): o banco só aceita o "Não chegou" da Hellen e do dono; para os outros, o botão nem aparece
  // 22/11/2026 (Fábio): os donos (Neto e Fábio) e a Hellen marcam "não chegou"; o banco confere de novo (policy cofre_nao_recebido)
  const marcaNaoChegou = (typeof souODono === 'function' && souODono()) || ((rmbSessao() || {}).email || '').toLowerCase() === 'hellen@cidadaodomundo.com.br';
  const linha = (x) => {
    const id = Number(x.saida_id_titulo);
    const acao = !marcaNaoChegou ? '' : x.situacao === 'ROBO VAI LANCAR' ? `<button class="preset-btn" onclick="cofreNaoChegou(${id})">Não chegou</button>`
      : String(x.situacao).startsWith('MARCADO') ? `<button class="preset-btn" onclick="cofreDesfazerNaoChegou(${id})">desfazer</button>` : '';
    return `<tr><td>${dm(x.data_envio)}</td><td style="text-align:right;">R$ ${fmt(Number(x.valor))}</td>
      <td>${x.situacao === 'ENTROU NA AV' ? '<span style="color:var(--farol-ok);">entrou na AV</span>'
          : x.situacao === 'ROBO VAI LANCAR' ? 'o robô vai lançar a entrada na AV'
          : `<span style="color:var(--farol-fora);">não chegou</span>${x.nao_recebido_obs ? ' — ' + trEscH(x.nao_recebido_obs) : ''}`}</td><td>${acao}</td></tr>`;
  };
  const pendentes = [...robo, ...naoChegou];
  // 11/11/2026 (proposta "caixa mais simples", 2 e 3.6): só os envios pendentes e a gaveta do SB à vista; o resumo e os que já entraram no "ver"
  const hojeSB = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const gSB = sbAqui ? (COFRE_GAVETA_SB || []).filter((r) => String(r.dia).slice(0, 10) <= hojeSB).slice(-1)[0] : null;
  const gavetaSB = gSB ? `<div style="margin:4px 0;">Gaveta do SB (fica na AV, não entra na contagem da AV): <b>R$ ${fmt(Number(gSB.saldo_fim_dia))}</b> <span class="caption-label">em ${dm(gSB.dia)}</span></div>` : '';
  const blocoSB = E.length || gSB ? `<div class="section-label">Dinheiro do São Braz para a Água Verde</div>
    <div class="contexto" style="text-align:left;">${gavetaSB}
      ${pendentes.length ? `<div class="caption-label" style="text-align:left;">O robô lança a entrada na AV sozinho. Se o dinheiro de um envio não chegou, ${marcaNaoChegou ? 'marque "Não chegou"' : 'a Hellen marca "Não chegou"'} e o robô não lança.</div>` : `<div style="color:var(--farol-ok);">nenhum envio pendente</div>`}</div>
    ${pendentes.length ? `<div id="tabelaCofreSbPend"><table><thead><tr><th>Saiu do SB</th><th style="text-align:right;">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${pendentes.map(linha).join('')}</tbody></table></div>` : ''}
    ${E.length ? `<details><summary style="cursor:pointer;">ver os ${entrou.length} que já entraram</summary>
      <div class="caption-label" style="text-align:left;">${E.length} envios desde ${dm(E[E.length - 1].data_envio)}, R$ ${fmt(soma(E))}: ${entrou.length} já entraram na AV (R$ ${fmt(soma(entrou))})${robo.length ? ` · ${robo.length} o robô vai lançar (R$ ${fmt(soma(robo))})` : ''}${naoChegou.length ? ` · ${naoChegou.length} marcados como não chegou` : ''}.</div>
      <div id="tabelaCofreSbOk"><table><thead><tr><th>Saiu do SB</th><th style="text-align:right;">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${entrou.map(linha).join('')}</tbody></table></div></details>` : ''}` : '';
  // 05/11/2026 (dono: "podemos eliminar esse quadro, a contagem já é feita na linha de cada caixa"): a contagem foi para a
  // linha "Dinheiro da loja" de cada dia (cofreLinhaDia); aqui fica só o envio do SB para a AV
  void cards;
  return blocoSB;
}
// 25/11/2026 [dono] (Financeiro 19:35: o que a planilha "Conferencia Caixa" tinha e a tela não): o TROCO à parte (só mostra; a regra de
// 10/09 diz que o troco de abertura entra na contagem, o total não muda) e "conferido em dd/mm hh:mm por <nome>" depois de gravar
const cofreContagemDe = (unidade, dia) => (CAIXA_CONTAGENS || []).find((x) => x.unidade === unidade && String(x.data).slice(0, 10) === dia && x.caixa === 'SALÃO');
function cofreConferidoTxt(c) {
  if (!c || !c.atualizado_em) return '';
  const qd = new Date(c.atualizado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  const nome = String(c.quem || '').split('@')[0].split(/[._-]/)[0];
  return `<div class="caption-label" style="text-align:left;">Conferido${nome ? ' por ' + trEscH(nome.charAt(0).toUpperCase() + nome.slice(1)) : ''} em ${qd}${c.troco != null ? ` · Troco incluído: R$ ${fmt(Number(c.troco))}` : ''}</div>`;
}
const cofreTrocoCampo = (k, livre, val) => `<label>Troco da gaveta (já incluído no total) · R$ <input type="number" step="0.01" min="0" inputmode="decimal" id="cfTr_${k}" class="${livre}" value="${val == null ? '' : val}" style="width:110px; text-align:right; background:var(--surface-2); border:1px solid var(--line); border-radius:8px; color:var(--tx-1); padding:6px;"></label>`;
// DINHEIRO DA LOJA NO DIA (05/11/2026, proposta do Financeiro): UM campo às cegas por loja e por dia, "gaveta + cofre contado".
// Antes de gravar não se mostra o saldo do Saipos; depois, contado × saldo e "bateu" ou a diferença.
// 25/11/2026 [dono] (dono, print 18:57: "aqui são duas contagens diferentes, o dinheiro que vem com o fechamento do caixa de cada dia,
// e a contagem do total de dinheiro do cofre (caixa do dia + o que a Hellen guarda na gaveta dela)"): DOIS cartões —
// 1) "Dinheiro do fechamento de hoje" (o envelope do dia × o Saipos) e 2) "Contagem do cofre" (envelope + gaveta da Hellen ×
// o saldo esperado). Uma grade por cédula só com Quantidade e o R$ da linha; um botão por cartão; "digitar só o total" pequeno.
// 11/12 [dono] (11:52: "a Hellen vai cuidar da contagem geral das 3 lojas"): a contagem do cofre é de quem confere as 3 lojas (Hellen e
// os donos); a filial (Diego no SB) conta só o envelope do caixa do dia — caso c148
const cofreContaGeral = () => (typeof souODono === 'function' && souODono())
  || caixaLojas().every(([u]) => (CAIXA_RESP || []).some(r => r.unidade === u && String(r.email).toLowerCase() === String((rmbSessao() || {}).email || '').toLowerCase()));
function cofreLinhaDia(unidade, dia) {
  if (!cofreContaGeral()) return '';
  const r = (COFRE_DIA || []).find((x) => x.unidade === unidade && String(x.dia).slice(0, 10) === dia);
  const k = (unidade + dia).replace(/[^A-Z0-9]/g, '');
  const email = String((rmbSessao() || {}).email || '').toLowerCase();
  const pode = (typeof souODono === 'function' && souODono()) || (CAIXA_RESP || []).some((x) => String(x.email).toLowerCase() === email && x.unidade === unidade);
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const livre = dia === hojeSP ? 'cx-livre' : '';
  const R = (v) => 'R$ ' + fmt(Number(v || 0));
  const cartao = (tit, sub, corpo, destaque) => `<div style="margin-top:10px; padding:10px 12px; border:${destaque ? '2px solid var(--marca-amarelo)' : '1px solid var(--line)'}; border-radius:10px;">
    <div style="font-size:15px;"><b>${tit}</b></div><div style="font-size:12px; color:var(--tx-4); margin-bottom:6px;">${sub}</div>${corpo}</div>`;
  // 1) DINHEIRO DO FECHAMENTO DO DIA (dono 18:59: "somente o campo do valor", sem cédulas; sem o troco) × o dinheiro do Saipos
  const cd = (COFRE_CDIA || []).find((x) => x.unidade === unidade && String(x.dia).slice(0, 10) === dia);
  const tit1 = 'Dinheiro do fechamento de ' + (dia === hojeSP ? 'hoje' : caixaDdm(dia)), sub1 = 'o dinheiro que vem com o fechamento do caixa do dia, sem o troco';
  let c1;
  if (dia < CAIXA_NOVO_FLUXO) c1 = '';
  else if (cd && cd.contado != null && !CDIA_CORRIGINDO[k]) {
    const df = Number(cd.diferenca || 0), quem = String(cd.quem || '').split('@')[0].split(/[._-]/)[0];
    const qd = cd.atualizado_em ? new Date(cd.atualizado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
    c1 = cartao(tit1, sub1, `<div>Saipos <b>${R(cd.dinheiro_saipos)}</b> · contado <b>${R(cd.contado)}</b> · ${Math.abs(df) < 0.005 ? '<b style="color:var(--farol-ok);">bateu</b>' : /^enviado à AV/.test(String(cd.destino || '')) ? `<b style="color:var(--tx-3);">${trEscH(cd.destino)}</b><div style="font-size:12px;color:var(--tx-4);">R$ ${fmt(Math.abs(df))} saíram para a Água Verde; quando ela marcar "Chegou", esta linha fecha sozinha</div>` : `<b style="color:${df < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${df < 0 ? 'faltou' : 'sobrou'} ${R(Math.abs(df))}</b>`}
      ${pode ? ` <button class="preset-btn ${livre}" onclick="CDIA_CORRIGINDO['${k}']=true; cofreRedesenhar('${unidade}', '${dia}')">corrigir</button>` : ''}</div>
      <div class="caption-label" style="text-align:left;">conferido em ${qd}${quem ? ' por ' + trEscH(quem.charAt(0).toUpperCase() + quem.slice(1)) : ''}</div>`);
  } else if (!pode) c1 = cartao(tit1, sub1, '<div style="color:var(--farol-perto);">ainda não contado</div>');
  else c1 = cartao(tit1, sub1, `<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
      <label>contado R$ <input type="number" step="0.01" min="0" inputmode="decimal" id="cdV_${k}" class="${livre}" value="${cd && cd.contado != null ? cd.contado : ''}" style="width:140px; text-align:right; background:var(--surface-2); border:1px solid var(--farol-perto); border-radius:8px; color:var(--tx-1); padding:8px;"></label>
      <button class="preset-btn active ${livre}" style="padding:10px 14px;" onclick="cofreGravarDia('${unidade}', '${dia}', '${k}')">Gravar</button>
      <span class="caption-label">O dinheiro do Saipos aparece depois de gravar.</span></div>`);
  // 2) CONTAGEM DO COFRE — por DATA ESCOLHIDA e MOMENTO (Organizador 20:14; Financeiro 20:20): de manhã compara com o saldo do
  // INÍCIO do dia no Saipos (o fim do anterior); à noite, com o do FIM do dia (rpc caixa_cofre_saldo_saipos)
  const dSel = COFRE_DATA[k] || dia, mom = COFRE_MOM[k] || 'manha';
  const sub2 = unidade === 'AGUA VERDE' ? 'o envelope mais a gaveta da Hellen — sem a gaveta do SB' : 'o envelope mais a gaveta da Hellen';
  const esc = (t) => String(t).replace(/'/g, "\\'");
  // 14/12/2026 [dono] (11/12: pendência fora da grade não pode existir): a diferença da contagem do cofre ficava solta em cima do dia, sem botão,
  // e deixava o dia fechado como "por fechar". A última contagem fica aqui, no cartão da contagem do cofre (c167)
  const uc = (COFRE_DIA || []).filter((x) => x.unidade === unidade && x.contagem_cobre_cofre === true && x.diferenca != null).slice(-1)[0], ud = uc ? Number(uc.diferenca) : 0;
  const ucErr = uc ? cofreMaqNoDinheiro(unidade, String(uc.dia).slice(0, 10), true) : null;
  const ultTxt = !uc ? '' : `<div class="cx-ult-cofre" style="margin-bottom:8px;">Última contagem, ${caixaDdm(String(uc.dia).slice(0, 10))}: ${ucErr ? ucErr.txt(ud) : Math.abs(ud) < 0.005 ? '<span style="color:var(--farol-ok);">bateu</span>'
    : ud > 0 ? `sobrou ${R(ud)} (vira receita)` : `<b style="color:var(--farol-fora);">faltou ${R(-ud)}</b> · a responsável financeira confere e decide`}</div>`;
  const ctrl = ultTxt + `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px;">
      <label>Data da contagem <input type="date" value="${dSel}" max="${hojeSP}" onchange="COFRE_DATA['${k}']=this.value; cofreRedesenhar('${esc(unidade)}', '${dia}')" style="background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;"></label>
      <select onchange="COFRE_MOM['${k}']=this.value; cofreRedesenhar('${esc(unidade)}', '${dia}')" style="background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;">
        <option value="manha"${mom === 'manha' ? ' selected' : ''}>Antes de abrir</option><option value="noite"${mom === 'noite' ? ' selected' : ''}>Depois de fechar</option></select></div>`;
  const cSel = cofreContagemDe(unidade, dSel);
  const corte = dSel === hojeSP && !(cSel && cSel.cofre != null);
  let c2;
  if (cSel && cSel.cofre != null && !COFRE_CORRIGINDO[k]) {
    const tot = Number(cSel.contado || 0) + Number(cSel.cofre || 0);
    setTimeout(() => cofreResultado(unidade, dSel, k, mom, tot), 0);
    c2 = cartao('Contagem do cofre', sub2, ctrl + `<div id="cfRes_${k}">Contado <b>${R(tot)}</b> · Comparando com o Saipos…</div>
      ${pode ? `<button class="preset-btn ${livre}" style="margin-top:6px;" onclick="COFRE_CORRIGINDO['${k}']=true; cofreRedesenhar('${esc(unidade)}', '${dia}')">Corrigir</button>` : ''}${cofreConferidoTxt(cSel)}`);
  } else if (!pode) c2 = cartao('Contagem do cofre', sub2, ctrl + '<div style="color:var(--farol-perto);">ainda não contado</div>');
  else {
    setTimeout(() => cofreSaldoCarregar(unidade, dSel, k, mom), 0);   // dono 20:13: "o sistema acha o saldo do Saipos desse dia e carrega pra ela"
    c2 = cartao('Contagem do cofre', sub2, ctrl
      + `<div id="cfSaldo_${k}" style="margin-bottom:6px;">Saldo do cofre no Saipos · Carregando…</div>` + cofreGradeHtml(unidade, dSel, k, livre)
      + `<div id="cfDif_${k}" style="margin-top:6px;font-weight:700;"></div>`, corte);
  }
  return `<div id="cfBox_${k}">${c2}</div>`;   // 25/11: o envelope do dia foi para o cartão da loja (conferência do caixa de ontem)
}
// valorFixo: o botão "É o lucro enviado à AV" grava 0 sem abrir o campo (04/12)
// 23/12/2026 [dono] (11:26: "onde foi parar o campo do valor que o Diego envia para o AV?"; caso c202): o que o São Braz mandou no dia e se a
// Hellen já recebeu. O envio do painel tem campo próprio: o mesmo valor na gaveta é contagem de verdade e não se barra (só o do Saipos)
function caixaEnviadoAvTxt(u, d) {
  return (CAIXA_TRANSITO || []).filter(x => x.unidade_origem === u && String(x.lancado_no_saipos_em).slice(0, 10) === d).map(x => {
    const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), dif = Math.abs(Number(x.diferenca || 0)) >= 0.005;
    const st = x.recebido_em ? `<span style="color:${dif ? 'var(--farol-fora)' : 'var(--farol-ok)'};">recebido em ${caixaDdm(String(x.recebido_em).slice(0, 10))}${dif ? ' · chegaram ' + R(x.valor_recebido) : ''}</span>`
      : `<span style="color:var(--farol-perto);">${x.situacao === 'EM TRÂNSITO' ? 'aguardando a Hellen' : 'não chegou'}</span>`;
    return `<div>Enviado à AV ${R(x.valor_enviado)} · ${st}</div>`; }).join('');
}
const caixaEnvioIgual = (u, dia, v) => (CAIXA_TRANSITO || []).find(x => x.origem !== 'PAINEL' && x.unidade_origem === u && String(x.lancado_no_saipos_em).slice(0, 10) === dia && Math.abs(Number(x.valor_enviado) - v) < 0.005);
const pode0 = u => (typeof souODono === 'function' && souODono()) || (CAIXA_RESP || []).some(x => String(x.email).toLowerCase() === String((rmbSessao() || {}).email || '').toLowerCase());
async function cofreGravarDia(unidade, dia, k, caixa, valorFixo) {
  if (caixa !== 'DELIVERY' && caixa !== 'SALÃO') { avisoAcao('atencao', '! Grave o envelope no bloco do Delivery ou do Salão.'); return; }
  const el = document.getElementById('cdV_' + k), v = valorFixo != null ? String(valorFixo) : el ? el.value : '';
  if (v === '') { avisoAcao('atencao', '! Digite o valor contado. Se não havia dinheiro, digite 0.'); return; }
  // 04/12/2026 [dono] ("O 126 que veio do SB é dinheiro do lucro enviado pro AV, a Hellen lançou no lugar errado"; SB 28/11): o lucro
  // enviado à Água Verde já entra pelo Saipos, no quadro "Dinheiro enviado à Água Verde" — não vai na contagem do caixa. Mesmo valor,
  // mesma loja e mesmo dia de um envio → a tela barra (caso c102 de script/testes/caixa_casos.py)
  const vN = Math.round(Number(v) * 100) / 100;
  const envio = vN > 0 && caixaEnvioIgual(unidade, dia, vN);
  if (envio) { avisoAcao('atencao', `! R$ ${fmt(vN)} é o dinheiro do lucro enviado à Água Verde neste dia — ele já está no quadro "Dinheiro enviado à Água Verde". Na contagem do caixa, digite só o dinheiro das vendas (0 se não teve).`); return; }
  const s = rmbSessao();
  avisoAcao('enviando', 'Gravando envelope…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_contagem_dia?on_conflict=unidade,dia,caixa`, { method: 'POST',
      headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ unidade, dia, caixa, contado: Math.round(Number(v) * 100) / 100, quem: s && s.email, atualizado_em: new Date().toISOString() }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    CDIA_CORRIGINDO[k] = false;
    await cofreCarregar();
    const x = (COFRE_CDIA || []).find((y) => y.unidade === unidade && String(y.dia).slice(0, 10) === dia && (y.caixa || 'LOJA') === (caixa || 'LOJA'));
    const df = x && x.diferenca_envelope != null ? Number(x.diferenca_envelope) : x && x.diferenca != null ? Number(x.diferenca) : null;
    avisoAcao(df != null && Math.abs(df) >= 0.005 ? 'atencao' : 'ok', df == null ? `✓ Gravado às ${avisoHora()}.` : Math.abs(df) < 0.005 ? `✓ Gravado às ${avisoHora()} · Bateu.` : `! Gravado às ${avisoHora()} · ${df < 0 ? 'Faltou' : 'Sobrou'} R$ ${fmt(Math.abs(df))}.`);
    if (document.getElementById('cfBox_' + k)) cofreRedesenhar(unidade, dia); else renderModuloCaixa();
  } catch (e) { avisoAcao('erro', '✗ Não foi possível gravar. Tente de novo. (' + e.message + ')', () => cofreGravarDia(unidade, dia, k, caixa)); }
}
let COFRE_CDIA_ERRO = false, COFRE_CDIA_TENT = 0;   // 21/12 (c198): a leitura da contagem falhou
let COFRE_CORRIGINDO = {}, COFRE_CDIA = [], COFRE_TDATA = [], CDIA_CORRIGINDO = {}, COFRE_DATA = {}, COFRE_MOM = {};
let COFRE_SALDO = {}, COFRE_SALDO_ERR = {};
async function cofreSaldoCarregar(unidade, data, k, mom) {
  const r = await trRpcSeguro('caixa_cofre_saldo_saipos', { p_unidade: unidade, p_data: data });
  const j = r.ok ? await r.json().catch(() => null) : null, row = Array.isArray(j) ? j[0] : j;
  const el = document.getElementById('cfSaldo_' + k); if (!el) return;
  if (!row) { COFRE_SALDO[k] = null; el.innerHTML = `<span style="color:var(--tx-4);">Saldo de ${caixaDdm(data)} ainda indisponível</span>`; cedSomar(k); return; }
  COFRE_SALDO[k] = Number(mom === 'noite' ? row.saldo_fim_dia : row.saldo_inicio_dia); COFRE_SALDO_ERR[k] = cofreMaqNoDinheiro(unidade, data, mom === 'noite');
  el.innerHTML = `Saldo do cofre no Saipos · Em ${caixaDdm(data)}, ${mom === 'noite' ? 'depois de fechar' : 'antes de abrir'}: <b>R$ ${fmt(COFRE_SALDO[k])}</b>`;
  cedSomar(k);
}
// o resultado da contagem do cofre: contado × saldo do Saipos no início (manhã) ou no fim (noite) da data escolhida
async function cofreResultado(unidade, data, k, mom, tot) {
  const el = document.getElementById('cfRes_' + k); if (!el) return;
  const r = await trRpcSeguro('caixa_cofre_saldo_saipos', { p_unidade: unidade, p_data: data });
  const j = r.ok ? await r.json().catch(() => null) : null, row = Array.isArray(j) ? j[0] : j;
  const el2 = document.getElementById('cfRes_' + k); if (!el2) return;
  if (!row) { el2.innerHTML = `Contado <b>R$ ${fmt(tot)}</b> · Aguardando saldo do Saipos de ${caixaDdm(data)}`; return; }
  const sal = Number(mom === 'noite' ? row.saldo_fim_dia : row.saldo_inicio_dia), dif = Math.round((tot - sal) * 100) / 100;
  const err = cofreMaqNoDinheiro(unidade, data, mom === 'noite');
  el2.innerHTML = `Contado <b>R$ ${fmt(tot)}</b> · Saldo do cofre em ${caixaDdm(data)}, ${mom === 'noite' ? 'depois de fechar' : 'antes de abrir'}: <b>R$ ${fmt(sal)}</b> · `
    + (err ? err.txt(dif) : Math.abs(dif) < 0.005 ? '<b style="color:var(--farol-ok);">Bateu</b>' : `<b style="color:${dif < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${dif < 0 ? 'Faltou' : 'Sobrou'} R$ ${fmt(Math.abs(dif))}</b>`);
}
function cofreRedesenhar(unidade, dia) {
  const k = (unidade + dia).replace(/[^A-Z0-9]/g, ''), box = document.getElementById('cfBox_' + k);
  if (box) box.outerHTML = cofreLinhaDia(unidade, dia);
  cedSomar(k);
}
// a grade simples: Cédula · Quantidade · R$ (calculado); total embaixo; troco; um botão
function cofreGradeHtml(unidade, dia, k, livre) {
  if (!CED[k]) {
    const c = cofreContagemDe(unidade, dia), g = c && c.cedulas && typeof c.cedulas === 'object' ? c.cedulas : {};
    const q = {}; ['COFRE', 'CAIXA', 'DEPOSITO'].forEach((gr) => Object.entries(g[gr] || {}).forEach(([v, n]) => { q[v] = (q[v] || 0) + Number(n || 0); }));
    CED[k] = { COFRE: q };
  }
  const q = CED[k].COFRE, rot = (v) => 'R$ ' + (Number(v) < 1 ? fmt(Number(v)) : String(v));
  const tr = (cofreContagemDe(unidade, dia) || {}).troco;
  setTimeout(() => cedSomar(k), 0);   // preenche o R$ de cada linha e o total depois de desenhar
  return `<div id="tabelaCed_${k}" style="overflow-x:auto;"><table style="max-width:420px;"><thead><tr><th>Nota ou moeda</th><th>Quantidade</th><th>Valor</th></tr></thead>
    <tbody>${CED_VALORES.map((v) => `<tr><td>${rot(v)}</td><td><input type="number" min="0" step="1" inputmode="numeric" class="${livre}" value="${q[v] || ''}" oninput="cedDigitou('${k}', 'COFRE', '${v}', this.value)" style="width:80px; background:var(--surface-2); border:1px solid var(--line); border-radius:8px; color:var(--tx-1); padding:6px;"></td><td id="ced_${k}_COFRE_${v.replace('.', '_')}"></td></tr>`).join('')}</tbody>
    <tfoot><tr class="liq"><td>Total</td><td></td><td id="ced_${k}_COFRE"></td></tr></tfoot></table></div>
    <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:8px;">
      ${cofreTrocoCampo(k, livre, tr)}
      <button class="preset-btn active ${livre}" style="padding:10px 14px;" onclick="cedUsar('${unidade}', '${dia}', '${k}')">Gravar contagem</button></div>
    <details style="margin-top:6px;"><summary style="cursor:pointer; font-size:12px; color:var(--tx-4);">Digitar só o total</summary>
      <div style="display:flex; gap:8px; align-items:center; margin-top:4px;"><input type="number" step="0.01" min="0" inputmode="decimal" id="cfT_${k}" class="${livre}" style="width:140px; text-align:right; background:var(--surface-2); border:1px solid var(--line); border-radius:8px; color:var(--tx-1); padding:6px;">
      <button class="preset-btn ${livre}" onclick="cofreGravarTotal('${unidade}', '${dia}', '${k}')">Gravar total</button></div></details>
    `;
}
// abre o campo de novo, já preenchido, no lugar do "contado × Saipos" (grava por cima: o upsert é o mesmo)
function cofreCorrigir(unidade, dia, k, atual) {
  const box = document.getElementById('cfBox_' + k);
  if (!box) return;
  const livre = dia === new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) ? 'cx-livre' : '';
  box.innerHTML = `<b>Dinheiro da loja</b> <span style="color:var(--tx-4); font-size:12px;">corrigir a contagem de ${dia.split('-').reverse().join('/')}${unidade === 'AGUA VERDE' ? ' — gaveta e cofre da AV, <b>sem</b> a gaveta do SB' : ''}</span>
    <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:6px;">
      <label>gaveta + cofre contado R$ <input type="number" step="0.01" min="0" inputmode="decimal" id="cfT_${k}" class="${livre}" value="${Number(atual) || ''}" style="width:140px; text-align:right; background:var(--surface-2); border:1px solid var(--farol-perto); border-radius:8px; color:var(--tx-1); padding:8px;"></label>
      ${cofreTrocoCampo(k, livre, (cofreContagemDe(unidade, dia) || {}).troco)}
      <button class="preset-btn ${livre}" onclick="cofreGravarTotal('${unidade}', '${dia}', '${k}')">Gravar a correção</button>
      <button class="preset-btn ${livre}" onclick="cedAbrir('${unidade}', '${dia}', '${k}')">contar por cédula</button></div><div id="cfCed_${k}"></div>`;
  const el = document.getElementById('cfT_' + k); if (el) el.focus();
}
let COFRE_ZERO = null;   // o 0 só passa no segundo clique (11/11: em 04/11 um 0 gravado por engano travou a fila)
async function cofreGravarTotal(unidade, dia, k, ced) {
  const el = document.getElementById('cfT_' + k), v = ced ? String(ced.caixa + ced.deposito) : (el ? el.value : '');
  if (v === '') { avisoAcao('atencao', '! Digite o total da gaveta e do cofre. Se estavam vazios, digite 0.'); return; }
  if (Number(v) === 0 && COFRE_ZERO !== k) { COFRE_ZERO = k; avisoAcao('atencao', '! Confirma R$ 0,00 na gaveta e no cofre? Se sim, toque em Gravar de novo.'); return; }
  COFRE_ZERO = null;
  const elTr = document.getElementById('cfTr_' + k), trocoTxt = elTr ? elTr.value : '';
  const troco = trocoTxt === '' ? null : Math.round(Number(trocoTxt) * 100) / 100;
  if (troco != null && !(troco >= 0)) { avisoAcao('atencao', '! Digite um troco de R$ 0,00 ou mais.'); return; }
  const s = rmbSessao();
  avisoAcao('enviando', 'Gravando contagem…');
  try {
    // chave da loja no dia; a contagem por caixa está desligada desde 22/10 (CAIXA_DINHEIRO_ATE), então não há mistura
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_contagem?on_conflict=unidade,data,caixa`, { method: 'POST',
      headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      // 12/11/2026 (contar por cédula, banco do Financeiro): CAIXA = gaveta (contado), DEPOSITO = envelope/cofre (cofre)
      body: JSON.stringify(Object.assign({ unidade, data: dia, caixa: 'SALÃO', contado: 0, troco, cofre: Math.round(Number(v) * 100) / 100, quem: s && s.email, atualizado_em: new Date().toISOString() },
        ced ? { contado: ced.caixa, cofre: ced.deposito, cedulas: ced.cedulas } : {})) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    await cofreCarregar();
    // a linha gravada (quem, hora, troco) para o "conferido em … por …"
    const nova = await consultarTudo(`caixa_contagem?select=*&unidade=eq.${encodeURIComponent(unidade)}&data=eq.${dia}&caixa=eq.${encodeURIComponent('SALÃO')}`).catch(() => []);
    if (nova && nova[0]) { CAIXA_CONTAGENS = (CAIXA_CONTAGENS || []).filter((c) => !(c.unidade === unidade && String(c.data).slice(0, 10) === dia && c.caixa === 'SALÃO')); CAIXA_CONTAGENS.unshift(nova[0]); }
    const x = (COFRE_DIA || []).find((y) => y.unidade === unidade && String(y.dia).slice(0, 10) === dia);
    const dif = x && x.diferenca != null ? Number(x.diferenca) : null, err = dif != null ? cofreMaqNoDinheiro(unidade, dia, true) : null;
    if (err) avisoAcao('atencao', `! Contagem gravada às ${avisoHora()}. ${err.txt(dif)}`);
    else avisoAcao(dif != null && Math.abs(dif) >= 0.005 ? 'atencao' : 'ok', dif == null ? `✓ Contagem de ${dia.split('-').reverse().join('/')} gravada às ${avisoHora()}.`
      : Math.abs(dif) < 0.005 ? `✓ Contagem de ${dia.split('-').reverse().join('/')} gravada às ${avisoHora()} · Bateu.` : `! Contagem de ${dia.split('-').reverse().join('/')} gravada às ${avisoHora()} · ${dif < 0 ? 'Faltou' : 'Sobrou'} R$ ${fmt(Math.abs(dif))}.`);
    CAIXA_HELLEN_CALC = null;
    if (CAIXA_DRILL_DADOS && CAIXA_DRILL_DADOS.unidade === unidade && CAIXA_DRILL_DADOS.dia === dia) { const d = CAIXA_DRILL_DADOS; renderDiaConcartao(d.unidade, d.dia, d.trs, d.pix, d.cobr, d.forma, d.descs, d.onl); }
    renderModuloCaixa();
  } catch (e) { avisoAcao('erro', '✗ Não foi possível gravar. Tente de novo. (' + e.message + ')', () => cofreGravarTotal(unidade, dia, k, ced)); }
}
// CONTAR POR CÉDULA (dono 12/11/2026 19:58: "ela conta a quantidade de cédulas por valor e ele dá o total"; substitui a planilha
// Conferencia Caixa da Hellen; proposta contexto/propostas-telas/2026-11-12-contagem-por-cedulas.md). Duas colunas, como na
// planilha: Caixa (gaveta) e Depósito (envelope/cofre). "Usar este total" grava contado = Caixa, cofre = Depósito e as
// quantidades em caixa_contagem.cedulas. Continua às cegas: o saldo do Saipos só aparece depois de gravar.
const CED_VALORES = ['100', '50', '20', '10', '5', '2', '1', '0.50', '0.25', '0.10', '0.05'];
const CED = {};
function cedAbrir(unidade, dia, k) {
  const box = document.getElementById('cfCed_' + k);
  if (!box) return;
  if (box.innerHTML) { box.innerHTML = ''; return; }
  if (!CED[k]) {
    const c = (CAIXA_CONTAGENS || []).find((x) => x.unidade === unidade && String(x.data).slice(0, 10) === dia && x.caixa === 'SALÃO');
    const g = c && c.cedulas && typeof c.cedulas === 'object' ? c.cedulas : {};
    CED[k] = { CAIXA: Object.assign({}, g.CAIXA || {}), DEPOSITO: Object.assign({}, g.DEPOSITO || {}) };
  }
  const q = CED[k], rot = (v) => 'R$ ' + (Number(v) < 1 ? fmt(Number(v)) : String(v));
  const inp = (gr, v) => `<input type="number" min="0" step="1" inputmode="numeric" value="${q[gr][v] || ''}" oninput="cedDigitou('${k}', '${gr}', '${v}', this.value)" style="width:70px; background:var(--surface-2); border:1px solid var(--line); border-radius:8px; color:var(--tx-1); padding:6px;">`;
  box.innerHTML = `<div id="tabelaCed_${k}" style="margin-top:8px; overflow-x:auto;"><table>
    <thead><tr><th>Valor</th><th>Caixa (qtd)</th><th>Caixa R$</th><th>Depósito (qtd)</th><th>Depósito R$</th></tr></thead>
    <tbody>${CED_VALORES.map((v) => `<tr><td>${rot(v)}</td><td>${inp('CAIXA', v)}</td><td id="ced_${k}_CAIXA_${v.replace('.', '_')}"></td><td>${inp('DEPOSITO', v)}</td><td id="ced_${k}_DEPOSITO_${v.replace('.', '_')}"></td></tr>`).join('')}</tbody>
    <tfoot><tr class="liq"><td>Total</td><td></td><td id="ced_${k}_CAIXA"></td><td></td><td id="ced_${k}_DEPOSITO"></td></tr></tfoot></table></div>
    <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:8px;">
      <b id="ced_${k}_TOTAL"></b>
      <button class="preset-btn active" onclick="cedUsar('${unidade}', '${dia}', '${k}')">Usar este total e gravar</button></div>`;
  cedSomar(k);
}
function cedDigitou(k, gr, v, val) {
  const n = Math.max(0, Math.floor(Number(val) || 0));
  if (n) CED[k][gr][v] = n; else delete CED[k][gr][v];
  cedSomar(k);
}
function cedSomar(k) {
  const q = CED[k], tot = {};
  if (!q) return { CAIXA: 0, DEPOSITO: 0, COFRE: 0 };
  ['CAIXA', 'DEPOSITO', 'COFRE'].forEach((gr) => { if (!q[gr]) return;
    tot[gr] = 0;
    CED_VALORES.forEach((v) => {
      const val = Math.round((q[gr][v] || 0) * Number(v) * 100) / 100; tot[gr] += val;
      const el = document.getElementById(`ced_${k}_${gr}_${v.replace('.', '_')}`); if (el) el.textContent = val ? 'R$ ' + fmt(val) : '';
    });
    tot[gr] = Math.round(tot[gr] * 100) / 100;
    const el = document.getElementById(`ced_${k}_${gr}`); if (el) el.textContent = 'R$ ' + fmt(tot[gr]);
  });
  const dEl = document.getElementById('cfDif_' + k);
  if (dEl && tot.COFRE != null && COFRE_SALDO[k] != null) { const df = Math.round((tot.COFRE - COFRE_SALDO[k]) * 100) / 100;
    dEl.innerHTML = `Total R$ ${fmt(tot.COFRE)} · ` + (COFRE_SALDO_ERR[k] ? COFRE_SALDO_ERR[k].txt(df) : Math.abs(df) < 0.005 ? '<span style="color:var(--farol-ok);">Bateu</span>' : `<span style="color:var(--farol-fora);">${df < 0 ? 'Faltou' : 'Sobrou'} R$ ${fmt(Math.abs(df))}</span>`); }
  const t = document.getElementById(`ced_${k}_TOTAL`);
  if (t) t.textContent = `gaveta + cofre: R$ ${fmt(Math.round(((tot.CAIXA || 0) + (tot.DEPOSITO || 0)) * 100) / 100)}`;
  return tot;
}
function cedUsar(unidade, dia, k) {
  if (CED[k] && CED[k].COFRE) {   // 25/11: a grade simples do cofre — um total só (contado = 0, cofre = total), cédulas em {COFRE}
    const tot = cedSomar(k), o = {}; Object.keys(CED[k].COFRE).forEach((v) => { if (CED[k].COFRE[v] > 0) o[v] = CED[k].COFRE[v]; });
    COFRE_CORRIGINDO[k] = false;
    return cofreGravarTotal(unidade, dia, k, { caixa: 0, deposito: Math.round((tot.COFRE || 0) * 100) / 100, cedulas: Object.keys(o).length ? { COFRE: o } : {} });
  }
  const tot = cedSomar(k), q = CED[k], cedulas = {};
  ['CAIXA', 'DEPOSITO'].forEach((gr) => { const o = {}; Object.keys(q[gr]).forEach((v) => { if (q[gr][v] > 0) o[v] = q[gr][v]; }); if (Object.keys(o).length) cedulas[gr] = o; });
  const el = document.getElementById('cfT_' + k); if (el) el.value = Math.round((tot.CAIXA + tot.DEPOSITO) * 100) / 100;
  cofreGravarTotal(unidade, dia, k, { caixa: tot.CAIXA, deposito: tot.DEPOSITO, cedulas });
}
async function cofreGravarContagem(unidade, dia, k) {
  const g = document.getElementById('cfG_' + k).value, c = document.getElementById('cfC_' + k).value;
  if (g === '' || c === '') { avisoAcao('atencao', '! Digite a gaveta e o cofre (0 vale, se estiver vazio).'); return; }
  const s = rmbSessao();
  avisoAcao('enviando', 'Gravando a contagem do cofre…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_contagem?on_conflict=unidade,data,caixa`, { method: 'POST',
      headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ unidade, data: dia, caixa: 'SALÃO', contado: Math.round(Number(g) * 100) / 100, troco: null,
        cofre: Math.round(Number(c) * 100) / 100, quem: s && s.email, atualizado_em: new Date().toISOString() }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Contagem do cofre de ${dia.split('-').reverse().join('/')} gravada — às ${avisoHora()}.`);
    await cofreCarregar(); renderModuloCaixa();
  } catch (e) { avisoAcao('erro', '✗ Não foi possível gravar. Tente de novo. (' + e.message + ')'); }
}
async function cofreNaoChegou(id) {
  const obs = prompt('Dinheiro não recebido na Água Verde · Observação (opcional).');
  if (obs === null) return;
  const s = rmbSessao();
  avisoAcao('enviando', 'Marcando “não chegou”…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_cofre_nao_recebido`, { method: 'POST', headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({ saida_id_titulo: id, observacao: obs || null, quem: s && s.email }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Não recebido · A entrada ficará sem lançamento · ${avisoHora()}.`);
    await cofreCarregar(); renderModuloCaixa();
  } catch (e) { avisoAcao('erro', '✗ Não foi possível registrar. Tente de novo. (' + e.message + ')'); }
}
async function cofreDesfazerNaoChegou(id) {
  if (!confirm('Desfazer o "não chegou" deste envio? O robô volta a lançar a entrada na AV.')) return;
  avisoAcao('enviando', 'Desfazendo o “não chegou”…');
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_cofre_nao_recebido?saida_id_titulo=eq.${id}&cancelado=is.false`, { method: 'PATCH',
      headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }), body: JSON.stringify({ cancelado: true }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ Desfeito — o robô volta a lançar a entrada na AV. Às ${avisoHora()}.`);
    if (!(await r.json()).length) throw new Error('o banco não desfez nada (talvez você não tenha permissão para desfazer o que outra pessoa gravou)');
    await cofreCarregar(); renderModuloCaixa();
  } catch (e) { avisoAcao('erro', '✗ Não consegui desfazer: ' + e.message + '. Tente de novo.'); }
}

// ===== PARA VOCÊ RESOLVER (03/11/2026; dono 29/10 10:48: "mostrar pra ela no caixa somente as pendências que ela
// precisa tomar alguma ação"; proposta contexto/propostas-telas/2026-10-29-fechamento-caixa-hellen.md). Uma lista das
// lojas de quem confere, desde o recomeço de cada loja, mais antiga primeiro. O cruzamento é o mesmo do clique no dia
// (renderDiaConcartao com calc); a troca que o robô faz e o que só espera (madrugada, PIX de fim de semana) não entram.
let CAIXA_HELLEN = null, CAIXA_HELLEN_CALC = null, CAIXA_CTX = {}, CAIXA_PABERTA = null, CAIXA_ESPERA = {}, CAIXA_BASES = [];
// 25/11/2026 [conserto] (dono: "o filtro por loja não está funcionando no fechamento de caixa"): cada bloco segue o "Vendo:" do topo
// na hora de desenhar (os dados podem ter sido lidos com outra escolha)
function caixaLojasVis() {
  const H = CAIXA_HELLEN, agora = caixaLojas().map((x) => x[0]);
  return H && H.lojas && H.lojas.length ? H.lojas.filter((u) => agora.includes(u)) : agora;
}
function caixaHellenLojas() {
  const eu = String((rmbSessao() || {}).email || '').toLowerCase();
  const dono = typeof souODono === 'function' && souODono();
  return caixaLojas().map(([u]) => u).filter(u => dono || (CAIXA_RESP || []).some(r => r.unidade === u && String(r.email).toLowerCase() === eu));
}
// recomeço limpo de cada loja (21/10/2026): o corte travado do cofre
// 25/11/2026 [conserto] (dono aprovou fechar o passado em lote, livro caixa-passivo-fecha-em-lote-contagem-de-corte): até 24/11 tudo
// fechou em lote (caixa_conferencia quem = 'dono 25/11 lote'); a lista da Hellen começa em 25/11 (ou na contagem de corte, se depois)
const caixaHellenCorte = u => { const c = ((COFRE_DIA || []).find(r => r.unidade === u && r.tem_corte) || {}).dia || '2026-10-20'; return c > CAIXA_NOVO_FLUXO ? c : CAIXA_NOVO_FLUXO; };
const caixaHellenMais = (d, k) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + k); return x.toLocaleDateString('en-CA'); };
async function caixaHellenCarregar() {
  const lojas = caixaHellenLojas();
  if (!lojas.length) { CAIXA_HELLEN = { lojas: [] }; caixaGuia(); return; }
  const mais = caixaHellenMais;
  const hoje = new Date().toLocaleDateString('en-CA');
  const ate = mais(hoje, -1), des = [lojas.map(caixaHellenCorte).sort()[0], CAIXA_PER ? CAIXA_PER.de : ''].sort()[1];   // 02/12 (dono 22:05): só o período mostrado
  const un = 'unidade=in.(' + lojas.map(u => '"' + encodeURIComponent(u) + '"').join(',') + ')';
  const faixa = (a, b) => '&dia=gte.' + a + '&dia=lte.' + b + '&' + un;
  let pronta, complemento = null, completo = false;   // a lista só aparece (CAIXA_HELLEN) quando está pronta para o desenho único
  try {
    // 06/11/2026 (dono: "caixa aberto no Saipos e caixa com diferença são coisas diferentes"): nomes das frentes e a diferença
    // que o turno deixou no fechamento do Saipos (lançamento "Diferença de Frente de Caixa - <nome>", subtipo DIFERENÇA DE CAIXA)
    // 11/11/2026 (dono: "as telas do dono e da Arissa mostram coisas diferentes"): lida pela vw_caixa_diferenca_saipos, que já
    // filtra por quem confere a loja — a fin_lancamentos fica fechada para quem não está em tr_usuarios e voltava vazia
    // 26/11/2026 [conserto] (dono 18:32: "a tela dos caixas de Ahu e SB estão demorando"): tudo numa leva só — antes eram
    // 8 leituras uma depois da outra depois desta leva (~4 s a mais)
    // 05/12 [dono] (02:04, meta de 3 s; caso c140): a segunda leva (troca de forma, formas da loja, sugestão, casados) não depende desta
    // e sai junto com ela — antes esperava esta terminar
    const leva2 = Promise.all([
      consultarTudo('caixa_troca_forma_pedido?select=*&cancelado=is.false&dia=gte.' + des + '&' + un + '&order=pedido_em').catch(() => []),
      consultarTudo('vw_saipos_formas_loja?select=unidade,forma&' + un).catch(() => []),
      consultarTudo('vw_caixa_sugestao_forma?select=*&dia=gte.' + des + '&' + un).catch(() => []),
      consultarTudo('caixa_casado_auto?select=unidade,dia,caixa,nsu,hora,valor_maquininha,forma_maquininha,pagamentos,soma,forma_saipos&dia=gte.' + caixaHellenMais(des, -1) + '&' + un).catch(() => []),
      consultarTudo('caixa_casado_regra?select=unidade,dia,caixa,regra,chave,id_sale,valor,hora,texto&dia=gte.' + caixaHellenMais(des, -1) + '&' + un).catch(() => []),
      consultarTudo(CX_RECDIN_URL + '&dia=gte.' + des + '&' + un).catch(() => [])]);
    const [frentes, difsai, trs, pix, cobr, forma, onl, robo, quebras, transito, fechdif, fiado, valeD, valeS, vref, desc, motos, aberto, atual, roboCx, canc, descDet] = await Promise.all([
      // 02/12 22:1x (dono: velocidade): frentes e diferença do Saipos entram na mesma leva
      consultarTudo('caixa_frente_nome?select=unidade,caixa_usuario,nome&order=unidade,caixa_usuario').catch(() => []),
      consultarTudo('vw_caixa_diferenca_saipos?select=id,data,unidade,descricao,credito,debito,frente,tipo,tratamento,caixa,id_titulo,hora_fechamento,operador&data=gte.' + des + '&' + un + '&order=data,id').catch(() => []),
      // 05/12 (meta de 3 s; caso c140): ~1.700 linhas vinham em 2 páginas, uma depois da outra; agora em faixas de 4 dias, juntas
      // (as faixas seguem a ordem dos dias, então a lista sai na mesma ordem dia, hora)
      (() => { const fx = []; for (let a = mais(des, -1); a <= hoje; a = mais(a, 4)) { const b = mais(a, 3) < hoje ? mais(a, 3) : hoje; fx.push(consultarTudo('vw_cartao_transacoes?select=*' + faixa(a, b) + '&order=dia,hora')); }
        return Promise.all(fx).then((L) => [].concat(...L)); })(),
      consultarTudo('vw_pix_conciliacao?select=dia,dia_turno,unidade,id_sale,numero,numero_pedido,mesa,data_venda,caixa,tipo,valor,entrega,entregador,subgrupo,recebido,aguardando,memo_banco,data_banco,conta_banco,fitid_banco' + faixa(des, ate) + '&order=entrega'),
      consultarTudo('vw_cartao_entrega_cobranca?select=dia,unidade,id_sale,entregador' + faixa(des, ate)),
      consultarTudo('vw_cartao_bandeira_divergente?select=dia,unidade,hora,registrado,passou,valor,nivel,numero,mesa,caixa,id_sale,referencia' + faixa(des, ate) + '&order=hora'),
      consultarTudo('vw_caixa_online_dia?select=*&canal_ok=not.is.true' + faixa(des, ate) + '&order=hora'),
      consultarTudo('vw_caixa_troca_bandeira_robo?select=dia,unidade,id_sale,valor,caixa,numero,mesa,forma_no_saipos,forma_nova,acao,feito_em' + faixa(des, hoje) + '&acao=in.(TROCAR,FEITO_AGUARDA_CARGA,DIVERGENTE)').catch(() => []),
      consultarTudo('vw_caixa_quebras?select=*&reposta_em=is.null&' + un).catch(() => []),
      // 26/11/2026 [dono] (Financeiro c770577): por id_sale, a referência pronta (venda nº / mesa / comanda), hora e setor
      consultarTudo('vw_caixa_envelope_transito?select=*&order=lancado_no_saipos_em').catch(() => []),
      consultarTudo('vw_caixa_fechamento_diferenca?select=*&dia=gte.' + des + '&' + un + '&order=dia,caixa,forma').catch(() => []),
      consultarTudo('vw_caixa_fiado?select=*&dia=gte.' + des + '&' + un + '&order=dia,hora').catch(() => []),
      // 26/11 16:33 (dono): o vale aparece no próprio dia, em espera pela Rede (delivery: cobrança VOUCHER aguardando; salão: vale_aguardando)
      consultarTudo('vw_cartao_entrega_cobranca?select=dia,unidade,id_sale,valor,frente&grupo=eq.VOUCHER&aguardando=is.true&dia=gte.' + des + '&' + un).catch(() => []),
      consultarTudo('vw_caixa_pendencias_dia?select=dia,unidade,caixa,valor,referencia&tipo=eq.vale_aguardando&dia=gte.' + des + '&' + un).catch(() => []),
      // 05/12 [dono] (02:04, "a tela leva uns 15 s"): a referência das vendas (~5 mil linhas) vinha em 6 páginas em fila (~14 s); agora
      // numa chamada só (rpc caixa_venda_ref_periodo, script/sql/caixa_velocidade_2026_12_05.sql). Caso c136.
      trRpc('caixa_venda_ref_periodo', { p_de: mais(des, -1), p_ate: hoje, p_unidades: lojas }).then(r => r.ok ? r.json() : []).catch(() => []),
      // 25/11/2026: os descontos do salão e do balcão sem motivo ou sem autorização viram item da conferência (Financeiro 20:05)
      consultarTudo('vw_descontos_venda?select=unidade,dia,id_sale,numero,mesa,hora,desconto,motivo,lancado_por,quem,canal,frente,alerta_sem_motivo,alerta_sem_autorizacao&refeicao_equipe=is.false&desconto=gt.0&dia=gte.' + CAIXA_DESC_DESDE + '&' + un).catch(() => []),
      // FALTA_DELIVERY exige o nome do cadastro (Financeiro 20:15): a lista vem de vw_motoboy_nomes
      consultarTudo('vw_motoboy_nomes?select=nome').then((L) => (L || []).map((x) => x.nome)).catch(() => []),
      // 25/11/2026 (Organizador 20:52; §C3): Ahú e SB folgam às terças — dia de loja fechada aparece "loja fechada", sem pendência
      consultarTudo('vw_loja_dia_aberto?select=unidade,dia,aberto&dia=gte.' + caixaHellenMais(hoje, -40)).catch(() => []),
      // 26/11 18:35 (dono: "tem como a tela informar que já foi atualizado?"): o pedido de reler e o que o robô lançou depois
      consultarTudo('caixa_atualizacao_pedido?select=id,unidade,dia,quem,pedido_em,status,terminado_em,resumo&dia=gte.' + des + '&' + un + '&order=id').catch(() => []),
      consultarTudo('fin_robo_em_caixa?select=unidade,dia,caixa,forma_saipos,pedido_em,feito_em,resultado,cancelado&dia=gte.' + des + '&' + un).catch(() => []),
      // 27/11/2026 [dono] (13:10: "um quadro igual abaixo dos descontos, com os cancelamentos do dia"; Financeiro 226844d)
      consultarTudo('vw_caixa_cancelamentos_dia?select=*&dia=gte.' + CAIXA_DESC_DESDE + '&' + un + '&order=data_hora').catch(() => []),
      // 27/11 (dono: os descontos com mais detalhes da venda, igual ao primeiro quadro; Financeiro 226844d)
      consultarTudo('vw_descontos_venda_detalhe?select=id_sale,data_hora,ref_venda,canal,bruto,total,itens,forma_pagamento,lancado_por_nome,para_quem&dia=gte.' + CAIXA_DESC_DESDE + '&' + un).catch(() => []),
    ]);
    // 02/12/2026 [dono] (Financeiro 19:5x): o contexto de cada pendência — garçom, itens, terminal, entregas do Trackeat, extrato do PIX.
    // 21:5x (dono: "demorando pra carregar"): fora da leva principal, para não somar à carga do banco; 15/12 (c176): sai junto com os quadros 3 e 4
    const contexto = Promise.all([consultarTudo('vw_caixa_pendencia_contexto?select=*&dia=gte.' + des + '&' + un).catch(() => []),
      // 02/12 22:17 [dono] (livro caixa-cartao-sobrou-faltou): o quadro de cartão lê o que o banco deixou aberto, sem par feito pela tela
      // 14/12/2026 [dono] (14:30, "as pendências ... que já havíamos definido na sexta, quando vai corrigir a tela?"): lia a tabela crua, sem a
      // trava do dia completo, e refazia a conta do Pix aqui; dia fechado voltava como "por fechar". Agora tudo, Pix incluído, vem da view (c167)
      consultarTudo('vw_caixa_pendencias_dia?select=*&tipo=in.(venda_sem_maquininha,maquininha_sem_venda,taxa_servico,pix_sem_banco)&dia=gte.' + des + '&' + un).catch(() => null),
      consultarTudo('vw_caixa_dia_espera?select=dia,unidade,espera&dia=gte.' + des + '&' + un).catch(() => []),
      // 18/12/2026 [dono] 01:06 ("garantir que as bases de recebimentos estejam frescas"): a hora da última leitura de cada base (c190)
      consultarTudo('vw_caixa_bases_frescas?select=base,unidade,ultima_leitura,cobre_ate,fresca').catch(() => [])])
      .then(([L, PA, ES, BF]) => { CAIXA_BASES = BF || []; CAIXA_PABERTA = PA; CAIXA_ESPERA = {}; (ES || []).forEach(x => { CAIXA_ESPERA[x.unidade + '|' + String(x.dia).slice(0, 10)] = x.espera; }); CAIXA_CTX = {}; (L || []).forEach(x => { CAIXA_CTX[x.unidade + '|' + String(x.dia).slice(0, 10) + '|' + x.chave] = x; }); });
    CAIXA_FRENTE = frentes || []; CAIXA_DIFSAI = difsai || [];
    CAIXA_DESCDET = {}; (descDet || []).forEach(x => { CAIXA_DESCDET[String(x.id_sale)] = x; });
    CAIXA_ATUAL = atual || []; CAIXA_ROBO = roboCx || [];
    caixaFilaCarregar(); caixaFilaVigiar();   // 18/12 [dono] 02:43 (c193): a fila do robô (Em caixa + cofre), relida a cada 60 s
    // 30/11/2026 [dono] (15:32, §C28; Financeiro 577fc06): a Hellen escolhe a forma certa e o robô troca no Saipos
    // 05/12 [dono] (02:04, velocidade; caso c136): as 5 leituras que vinham uma depois da outra agora numa leva só
    // 30/11 (Financeiro 16:50): as formas mudam por loja (ex.: SB "PIX", Ahú "Pago iFood Online"): as da própria loja nos últimos 60 dias
    // 30/11/2026 [dono] (16:20/16:22; Financeiro 366c0a4): a passada da maquininha que explica o "Pagamento não cadastrado"/"Pendente"
    // 30/11/2026 [dono] (16:27/16:37; Financeiro 45e7ab6): passada da maquininha casada pelo banco com venda(s) sem forma
    // r17 (03/12): pedido cancelado e cobrado na entrega; pedido da logística do iFood cobrado pelo iFood — resolvidos pelo banco
    // 02/12 (dono 16:06): quadros 3 e 4, sem segurar o resto da tela; 05/12 (c140): só depois da leva principal, para não disputar o banco
    complemento = Promise.all([caixaQuadrosCarregar(des, un), contexto]);
    const [tfp, formasL, sugf, casauto, casregra, recdin] = await leva2;
    CAIXA_TFP = tfp; CAIXA_RECDIN = recdin; CAIXA_SUGF = sugf; CAIXA_CASAUTO = casauto; CAIXA_CASREGRA = casregra;
    CAIXA_FORMAS = {}; formasL.forEach(x => { (CAIXA_FORMAS[x.unidade] = CAIXA_FORMAS[x.unidade] || []).push(x.forma); });
    CAIXA_TRANSITO = transito; CAIXA_FECHDIF = fechdif; CAIXA_FIADO = fiado;
    // 15/12 (c176): as vendas das formas pendentes também chegam antes do desenho (a contagem "a decidir" do dia depende delas)
    const formasPend = new Map(fechdif.filter(x => (x.situacao === 'PENDENTE' || x.situacao === 'SUGESTAO_FORMA') && (CAIXA_FVEND[x.unidade + '|' + String(x.dia).slice(0, 10)] === undefined
      || caixaFVendFalta(x.unidade + '|' + String(x.dia).slice(0, 10), x.forma))).map(x => [x.unidade + '|' + x.dia, x]));
    complemento = Promise.all([complemento, ...[...formasPend.values()].map(x => caixaFVendLer(x.unidade, String(x.dia).slice(0, 10), x.forma))]).then(() => { completo = true; });
    CAIXA_VALE = (valeD || []).map(x => ({ dia: x.dia, unidade: x.unidade, caixa: x.frente || 'DELIVERY', valor: x.valor, id: x.id_sale }))
      .concat((valeS || []).map(x => ({ dia: x.dia, unidade: x.unidade, caixa: x.caixa, valor: x.valor, id: x.referencia })));
    CAIXA_VREF = {};
    (vref || []).forEach(x => { CAIXA_VREF[String(x.id_sale)] = x; });
    CAIXA_ABERTO = {};
    (aberto || []).forEach((x) => {
      const kk = x.unidade + '|' + String(x.dia).slice(0, 10); CAIXA_ABERTO[kk] = !!(CAIXA_ABERTO[kk] || x.aberto); });
    pronta = { lojas, des, ate, hoje, trs, pix, cobr, forma, onl, robo, quebras, desc, motos, canc: canc || [] };
  } catch (e) { pronta = { lojas, erro: e.message }; }
  if (caixaHellenCarregar.espera) { const w = caixaHellenCarregar.espera; caixaHellenCarregar.espera = null; await w; }
  // 15/12/2026 (caso c176): a tela se desenha UMA vez ao abrir, com descontos, cancelamentos e pendências já lidos. Se esse complemento
  // passar de 8 s, a lista aparece sem ele e se completa quando chegar
  if (complemento && !pronta.erro) await Promise.race([complemento, new Promise(r => setTimeout(r, 8000))]);
  if (complemento && !completo && !pronta.erro) complemento.then(() => renderModuloCaixa());
  CAIXA_HELLEN = pronta; CAIXA_HELLEN_CALC = null;
  renderModuloCaixa();
  if (CAIXA_LINK && !caixaHellenCarregar.foi) { caixaHellenCarregar.foi = 1; setTimeout(() => { const t = document.getElementById('cxDiaAberto'); if (t) t.scrollIntoView({ block: 'start' }); }, 50); }
}
function caixaHellenItens() {
  const H = CAIXA_HELLEN;
  if (!H || H.erro || !H.lojas.length || !H.trs) return [];
  if (CAIXA_HELLEN_CALC && CAIXA_HELLEN_CALC.valid === CAIXA_VALID && CAIXA_HELLEN_CALC.envios === COFRE_ENVIOS && CAIXA_HELLEN_CALC.pab === CAIXA_PABERTA) return CAIXA_HELLEN_CALC.itens;
  const reais = v => 'R$ ' + fmt(Math.abs(+v));
  const mais = caixaHellenMais;
  const dm = d => String(d || '').slice(8, 10) + '/' + String(d || '').slice(5, 7);
  const itens = [];
  const add = o => itens.push({ caixa: '', valor: null, ...o });
  H.lojas.forEach(u => {
    const deLoja = H.trs.filter(x => x.unidade === u), corte = caixaHellenCorte(u), abertos = new Set();
    for (let dia = corte; dia <= H.ate; dia = mais(dia, 1)) {
      const viz = [mais(dia, -1), dia, mais(dia, 1)];
      const doDia = A => (A || []).filter(x => x.unidade === u && (x.dia_turno || x.dia) === dia);   // 25/11: pelo dia do turno
      let r;
      try { r = renderDiaConcartao(u, dia, deLoja.filter(x => viz.includes(String(x.dia))), doDia(H.pix), doDia(H.cobr), doDia(H.forma), [], [], { robo: doDia(H.robo) }); if (r && r.bateu) CAIXA_BATEU[u + '|' + dia] = r.bateu; }
      catch (e) { add({ u, dia, ordem: 9, oque: 'Este dia precisa de conferência.', acao: 'abrir', bloco: 'erro' }); continue; }
      if (!r) continue;
      // caixa esquecido aberto aparece em todo turno seguinte: uma linha só, no dia em que abriu
      r.turnos.filter(t => t.fechado === false && !abertos.has(t.caixa + '|' + t.aberto_em) && abertos.add(t.caixa + '|' + t.aberto_em)).forEach(t => add({ u, dia, caixa: t.caixa === 'SALÃO' || t.caixa === 'DELIVERY' ? t.caixa : '', ordem: 0,
        oque: 'falta fechar no Saipos: ' + caixaFrenteNome(u, t.caixa) + ', aberta desde ' + dm(t.aberto_em) + ' ' + String(t.aberto_em || '').slice(11, 16), acao: 'abrir', botao: 'fechar no Saipos',
        bloco: 'aberto', venda: caixaFrenteNome(u, t.caixa) + ' · aberta desde ' + dm(t.aberto_em), hora: String(t.aberto_em || '').slice(11, 16), frente: caixaFrenteNome(u, t.caixa), desde: dm(t.aberto_em) }));
      // 25/11/2026 [conserto] (dono #107 10:05: "quem lança a troca de bandeira é o robô"; proposta 2026-11-25-caixa-troca-e-do-robo):
      // a troca provada pela maquininha não é tarefa de ninguém — vai em cinza, com o "aguardando", e o robô troca no Saipos
      r.trocas.forEach(t => add({ u, dia, caixa: t.caixa || '', ordem: 1, valor: t.valor, oque: `${t.venda} às ${t.hora}: registrada como ${t.de}, passou como ${t.para} — o robô troca`, acao: 'abrir',
        bloco: 'aguardando', robo: true, hora: t.hora, venda: t.venda, forma: t.de + ' → ' + t.para, de: t.de, para: t.para }));
      // dinheiro depois do recomeço se confere no cofre (gaveta + cofre), não na gaveta do turno
      r.abertas.filter(x => !String(x.chave).startsWith('dinheiro:')).forEach(x => add({ u, dia, caixa: x.caixa || '', ordem: 2, valor: x.valor,
        oque: `${x.hora} · ${String(x.saipos || '').replace(/<[^>]+>/g, '')} × ${x.real} — ${x.leitura}`, acao: 'explicar', pend: x, ...caixaHellenCampos(x) }));
    }
    // online pago com a forma errada (canal do pedido ≠ forma registrada)
    (H.onl || []).filter(x => x.unidade === u && x.dia >= corte).forEach(x => add({ u, dia: x.dia, caixa: x.caixa || '', ordem: 2, valor: +x.valor,
      oque: `venda ${x.numero || ''} registrada como ${x.tipo}, mas o pedido é do canal ${x.canal}`, acao: 'abrir', botao: x.canal_ok === false ? 'corrigir a forma' : 'conferir',
      bloco: 'online', hora: String(x.hora || '').slice(11, 16), venda: x.numero ? 'nº ' + x.numero : '', forma: x.tipo + ' · canal ' + x.canal,
      id_sale: x.id_sale, seq: x.seq, tipo: x.tipo, canal_ok: x.canal_ok, dia_pronto: x.dia_pronto }));
    // cofre: contado diferente do Saipos, e hoje sem contagem
    const cof = (COFRE_DIA || []).filter(r => r.unidade === u && r.dia >= corte);
    // 04/12/2026 [dono] ("as sobras de caixa em dinheiro devem ir pra receita e não entram em pendencias"; livro
    // caixa-sobra-dinheiro-vira-receita-sem-pendencia; caso c121): só a falta vira item; a sobra é receita sozinha
    cof.filter(r => r.contagem_cobre_cofre === true && r.diferenca != null && +r.diferenca <= -0.01).forEach(r => add({ u, dia: r.dia, ordem: 3, valor: +r.diferenca, contCofre: true,
      // 17/11/2026 (Ajuda #64; livro caixa-sobra-receita-falta-quebra): sobra vira receita e falta é quebra — nenhuma das duas trava o dia
      oque: +r.diferenca > 0 ? `Sobrou R$ ${fmt(+r.diferenca)} na gaveta e no cofre · Sobra de caixa (vira receita).` : `Faltou R$ ${fmt(-r.diferenca)} na gaveta e no cofre · Dono ou responsável financeira: decidir a quebra de caixa.`, acao: 'cofre', botao: 'ver o cofre', bloco: 'cofre', venda: `contado ${+r.diferenca < 0 ? 'abaixo' : 'acima'} do Saipos`, forma: 'Dinheiro' }));
    const ult = cof[cof.length - 1];
    if (ult && ult.contado == null) {
      const ultC = [...cof].reverse().find(r => r.contado != null);
      add({ u, dia: ult.dia, ordem: 4, oque: 'dinheiro de hoje ainda não contado' + (ultC ? ' (última contagem ' + dm(ultC.dia) + ')' : ' (nenhuma contagem desde o recomeço de ' + dm(corte) + ')'), acao: 'contar', botao: 'contar', bloco: 'contagem', venda: ultC ? 'última contagem ' + dm(ultC.dia) : 'nenhuma contagem desde ' + dm(corte), forma: 'Dinheiro' });
    }
    // diferença no fechamento do Saipos (até R$ 1 é absorvida; acima vira item que a Hellen explica como quebra ou sobra)
    const valDS = {}; (CAIXA_VALID || []).filter(v => v.unidade === u).forEach(v => { valDS[v.dia + '|' + v.chave] = v; });
    CAIXA_SOBRAFALTA[u] = [];
    (CAIXA_DIFSAI || []).filter(l => l.unidade === u && l.data >= corte).forEach(l => {
      const v = Math.round((cgNum(l.credito) - cgNum(l.debito)) * 100) / 100, nome = String(l.descricao || '').replace(/^.*?-\s*/, '');
      if (Math.abs(v) <= 1.0001) return;
      // 11/11/2026 (dono 19:29: "sobra considera receita / falta considera quebra de caixa"): o banco já classifica
      // (tratamento RECEITA | QUEBRA_SALAO | QUEBRA_DELIVERY); não vira tarefa nem trava o dia — só informação no cartão
      // 04/12/2026 [dono] (livro caixa-sobra-dinheiro-vira-receita-sem-pendencia, c121): sobra em dinheiro é receita, nunca item da Hellen
      if (l.tratamento || v > 0) { (CAIXA_SOBRAFALTA[u] = CAIXA_SOBRAFALTA[u] || []).push({ dia: l.data, valor: v, frente: l.frente || nome, tratamento: l.tratamento || 'RECEITA' }); return; }
      const chave = 'difsai:' + l.id;
      if (valDS[l.data + '|' + chave]) return;
      // 26/11: a frente do Saipos diz o caixa (Salão/Balcão = SALÃO; Delivery/Atendimento = DELIVERY); outra frente fica nos dois filtros
      const cxF = l.caixa || (/SAL|BALC/i.test(nome) ? 'SALÃO' : /DELIV|ATEND/i.test(nome) ? 'DELIVERY' : null);
      // 04/12/2026 [dono] (livro caixa-dinheiro-delivery-vai-para-o-cofre, c122): falta do delivery fechado com zero = o dinheiro foi para o cofre da loja
      if (cxF === 'DELIVERY' && v < 0 && (COFRE_CDIA || []).some(x => x.unidade === u && String(x.dia).slice(0, 10) === l.data && x.caixa === 'DELIVERY' && x.destino === 'foi para o cofre')) { (CAIXA_SOBRAFALTA[u] = CAIXA_SOBRAFALTA[u] || []).push({ dia: l.data, valor: v, frente: l.frente || nome, tratamento: 'COFRE' }); return; }
      // 26/11/2026 [dono] ("todos os lançamentos devem trazer os detalhes do fechamento"): lançamento, hora do fechamento e operador
      // 26/11 14:57 (dono: "o numero do lançamento do Saipos não nos ajuda"): só caixa e hora do fechamento; id_titulo e operador ficam fora
      const detF = [cxF ? 'caixa ' + (cxF === 'SALÃO' ? 'Salão' : 'Delivery') : '', l.hora_fechamento ? 'fechado ' + l.hora_fechamento : ''].filter(Boolean).join(' · ');
      const pend = { chave, bloco: 'dinheiro', efeito: -v, caixa: cxF, valor: Math.abs(v), hora: String(l.hora_fechamento || '').slice(-5), forma: 'Dinheiro', frente: nome, detalheFech: detF,
        saipos: 'fechamento da frente ' + nome + ' no Saipos', real:   // formato lido no banco (descricao → robô Em caixa); não mudar
        (v < 0 ? 'Faltou ' : 'Sobrou ') + reais(v) + ' na gaveta',
        leitura: nome + ' · ' + (v < 0 ? 'Faltou ' : 'Sobrou ') + reais(v) + ' na gaveta', acao: 'Decidir' };
      add({ u, dia: l.data, caixa: cxF || '', ordem: 3, valor: v, oque: pend.leitura, acao: 'explicar', pend, bloco: 'difsaipos', venda: nome + (v < 0 ? ' · faltou' : ' · sobrou'), forma: 'Dinheiro', frente: nome });
    });
    // quebra explicada que ninguém repôs nem descontou
    (H.quebras || []).filter(q => q.unidade === u && q.dia >= corte).forEach(q => add({ u, dia: q.dia, caixa: q.caixa || '', ordem: 5, valor: +q.quebra,
      oque: `quebra (${q.responsavel || 'sem responsável'}): descontar ou repor`, acao: 'abrir', bloco: 'quebra', quem: q.responsavel || 'sem responsável',
      chave: q.chave, tipo: q.tipo, quebra: q.quebra, confirmada_em: q.confirmada_em, confirmada_por: q.confirmada_por, validado_em: q.validado_em, motivo: q.motivo, desfeita_em: q.desfeita_em }));
  });
  // dinheiro do SB para a AV parado há mais de 2 dias, ou marcado como não chegou
  const doisDias = mais(H.hoje, -2);
  if (H.lojas.includes('AGUA VERDE') || H.lojas.includes('SÃO BRAZ')) (COFRE_ENVIOS || []).forEach(x => {
    if (x.situacao === 'ROBO VAI LANCAR' && x.data_envio <= doisDias && !(CAIXA_TRANSITO || []).some(t => Number(t.titulo_saipos) === Number(x.saida_id_titulo))) add({ u: 'SÃO BRAZ', dia: x.data_envio, ordem: 3, valor: +x.valor, oque: 'envio do São Braz para a Água Verde: o dinheiro chegou?', acao: 'naochegou', id: +x.saida_id_titulo, bloco: 'cofre', venda: 'envio SB → AV', forma: 'Dinheiro' });
    else if (String(x.situacao).startsWith('MARCADO')) add({ u: 'SÃO BRAZ', dia: x.data_envio, ordem: 3, valor: +x.valor, oque: 'Dinheiro não recebido em Água Verde' + (x.nao_recebido_obs ? ' (' + x.nao_recebido_obs + ')' : '') + ' · Registre o motivo em São Braz.', acao: 'cofre', botao: 'ver o cofre', bloco: 'cofre', venda: 'envio SB → AV não chegou', forma: 'Dinheiro' });
  });
  // 02/12 22:5x [dono] (regra-mãe 22:21): pendência de cartão é a do BANCO em todo lugar (contagem dos dias, lista da Hellen, quadro 1):
  // sai todo par feito aqui na tela; entra o que caixa_pendencia_aberta deixou aberto (o que espera a Rede ou o vale fica como está)
  const CART = /^(rede|pdv|dif|quase|taxa|pix):/;
  itens.splice(0, itens.length, ...itens.filter(x => !(x.pend && x.bloco !== 'aguardando' && CART.test(String(x.pend.chave || '')))));
  if (Array.isArray(CAIXA_PABERTA)) {
    const val = new Set((CAIXA_VALID || []).map(v => v.unidade + '|' + String(v.dia).slice(0, 10) + '|' + v.chave));
    CAIXA_PABERTA.forEach(r => {
      const dia = String(r.dia).slice(0, 10), kk = r.unidade + '|' + dia + '|' + r.chave, sob = r.tipo === 'maquininha_sem_venda';
      if (!H.lojas.includes(r.unidade) || dia < caixaHellenCorte(r.unidade) || val.has(kk) || ((CAIXA_CTX[kk] || {}).situacao || 'aberta') !== 'aberta') return;
      const hora = String(r.hora || '').slice(0, 5), leitura = sob ? 'sobrou na maquininha' : 'faltou na maquininha';
      add({ u: r.unidade, dia, caixa: r.caixa || '', ordem: 2, valor: +r.valor, oque: leitura + ' ' + reais(r.valor), acao: 'explicar', bloco: 'semcobr', hora, venda: '', quem: '',
        forma: caixaDetLimpo(r.detalhe).split(' · terminal')[0], maq: sob, tipo: r.tipo, det: caixaDetLimpo(r.detalhe), candidatas: r.candidatas || '',
        pend: { chave: r.chave, bloco: 'semcobr', leitura, efeito: sob ? -(+r.valor) : +r.valor, valor: +r.valor, hora, caixa: r.caixa } });
    });
  }
  itens.sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0) || a.u.localeCompare(b.u) || a.ordem - b.ordem);
  itens.forEach((x, i) => { x.i = i; });
  CAIXA_HELLEN_CALC = { valid: CAIXA_VALID, envios: COFRE_ENVIOS, pab: CAIXA_PABERTA, itens };
  return itens;
}
// 06/11/2026 (dono, via Financeiro: "arrumar a tabulação desse bloco, está com a leitura ruim"): cada pendência em campos fixos
function caixaHellenCampos(x) {
  const sp = String(x.saipos || '').replace(/<[^>]+>/g, '');
  // 30/11 (Financeiro): o resumo leva o mesmo rótulo do detalhe — "mesa M · comanda C" e "iFood nº X · Saipos nº Y"
  const venda = (sp.match(/mesa \S+(?: · comanda \d+)?|salão · comanda \d+|(?:[\wçãéí ]+ nº \d+ · )?Saipos nº \d+|venda [\d]+(?: \([\d]+\))?/i) || [''])[0].replace(/^venda /i, 'nº ').trim();
  const quem = (sp.match(/motoboy ([^·]+)/i) || [])[1];
  const pix = String(x.chave).startsWith('pix:');
  const espera = x.p === 3 || /aguardando|pode levar até/i.test(x.leitura || '');
  // 02/12 (dono): a hora é a do Saipos
  return { bloco: espera ? 'aguardando' : pix ? 'pix' : 'semcobr', hora: caixaHoraPaga(caixaIdDaChave(x.chave)) || x.hora, venda, quem: quem ? quem.trim() : '', forma: x.forma || '', maq: String(x.chave || '').startsWith('rede:') };
}
const CAIXA_BLOCOS = [
  ['aberto', 'Falta fechar no Saipos', 'a frente de caixa não foi fechada: quem fecha aquele caixa fecha no Saipos (AV: salão · SB: Diego · Ahú: Edgar)'],
  ['contagem', 'Dinheiro sem contagem', 'gaveta + cofre ainda não contados hoje'],
  ['difsaipos', 'Diferença no fechamento do Saipos', 'o caixa foi fechado, mas a gaveta não bateu: explicar como quebra ou sobra (até R$ 1 é absorvido)'],
  ['cofre', 'Dinheiro do cofre e envios', 'contagem diferente do Saipos, ou envio do São Braz sem confirmação'],
  ['troca', 'Bandeira trocada', 'registrada numa forma, passou em outra: o robô troca no Saipos'],
  ['pix', 'PIX que não entrou no banco', 'registrado como PIX e nenhum crédito desse valor no banco em até 5 dias'],
  ['semcobr', 'Venda sem cobrança ou cobrado diferente', 'o Saipos registrou e a maquininha não mostra (ou mostra outro valor)'],
  ['online', 'Online com a forma errada', 'a forma registrada não bate com o canal do pedido'],
  ['quebra', 'Quebra a descontar ou repor', 'quebra registrada esperando desconto ou reposição'],
  ['erro', 'Dia que não consegui conferir', 'abrir o dia para ver o que aconteceu'],
  ['aguardando', 'Aguardando — não precisa fazer nada', 'o robô troca a bandeira no Saipos; vale leva até 5 dias para aparecer na Rede; a maquininha ainda não mandou o dia'],
];
// 5º pedido (dono 06/11/2026, via Financeiro: "muito poluída ... tem que estar de forma clara pra ele o que tem que fazer, o que está
// pendente e como resolver"): um cartão por loja com o dia da vez e uma tarefa por linha (frase com verbo + um botão); o resto recolhido.
const CAIXA_QUEM_FECHA = { 'AGUA VERDE': 'a equipe do salão', AHU: 'o Edgar', 'SÃO BRAZ': 'o Diego' };
function caixaTarefa(x) {   // { txt, btn } da pendência, em frase
  const R = v => 'R$ ' + fmt(Math.abs(+v || 0)), dd = caixaDdm(x.dia), q = [x.hora, x.forma].filter(Boolean).join(', ');
  const B = (rot, f) => `<button class="preset-btn" style="min-width:120px;" onclick="event.stopPropagation(); ${f}">${rot}</button>`;
  switch (x.bloco) {
    case 'aberto': return { txt: `Pedir para ${CAIXA_QUEM_FECHA[x.u] || 'quem fecha o caixa'} fechar no Saipos a frente <b>${trEscH(x.frente || '')}</b> (aberta desde ${x.desde || dd})`, btn: B('Feito, atualizar', 'caixaHellenDeNovo()') };
    case 'contagem': return { txt: `Contar o dinheiro de hoje (gaveta + cofre)`, btn: B('Contar', `caixaHellenAbrir(${x.i})`) };
    case 'difsaipos': return { txt: `Explicar a ${+x.valor < 0 ? 'falta' : 'sobra'} de <b>${R(x.valor)}</b> no dinheiro do ${trEscH(x.frente || '')} (${dd})`, btn: B('Explicar', `caixaHellenExplicar(${x.i})`) };
    case 'pix': return { txt: `Achar o pagamento da ${trEscH(x.venda || 'venda')} (${dd}${q ? ', ' + trEscH(q) : ''}, <b>${R(x.valor)}</b>): o PIX não entrou no banco`, btn: B('Explicar', `caixaHellenExplicar(${x.i})`) };
    case 'semcobr': return { txt: `Conferir a ${trEscH(x.venda || 'venda')} (${dd}${q ? ', ' + trEscH(q) : ''}, <b>${R(x.valor)}</b>)${x.quem ? ' com o motoboy ' + trEscH(x.quem) : ''}: ${trEscH((x.pend && x.pend.leitura) || 'não bate com a maquininha')}`, btn: B('Explicar', `caixaHellenExplicar(${x.i})`) };
    case 'troca': return { txt: `${trEscH(x.venda || 'venda')} (${dd}, ${trEscH(x.hora || '')}, ${R(x.valor)}): passou como ${trEscH(x.para || '')} — o robô troca no Saipos`, btn: '' };
    case 'online': return { txt: `A Hellen corrige a forma do online da ${trEscH(x.venda || 'venda')} (${dd}, ${trEscH(x.forma || '')})`, btn: B('Abrir o dia', `caixaHellenAbrir(${x.i})`) };
    case 'cofre': return x.acao === 'naochegou' || x.acao === 'cofre' ? { txt: trEscH(x.oque), btn: '' } : { txt: `Explicar o dinheiro contado ${trEscH(x.venda || '')} (${dd}, <b>${R(x.valor)}</b>)`, btn: B('Abrir o dia', `caixaHellenAbrir(${x.i})`) };
    // 12/11/2026 (dono, agenda #96): a perda mostra "a confirmar" ou "confirmada por X em dd/mm"; só o dono e a Hellen confirmam
    case 'quebra': return { txt: `Descontar ou repor a quebra de <b>${R(x.valor)}</b> (${trEscH(x.quem || '')}, ${dd})${caixaEstadoFalta(x) ? ' · ' + caixaEstadoFalta(x) : ''}`,
      btn: (caixaFaltaAConfirmar(x) && caixaPodeConfirmar() ? caixaBotaoConfirmar(x.chave) + ' ' : '') + B('Abrir o dia', `caixaHellenAbrir(${x.i})`) };
    case 'aguardando': return x.robo ? { txt: `${trEscH(x.venda || 'venda')} (${dd}, ${trEscH(x.hora || '')}, ${R(x.valor)}): registrada como ${trEscH(x.de || '')}, passou como ${trEscH(x.para || '')} — o robô troca no Saipos`, btn: '' }
      : { txt: `${trEscH(x.venda || 'venda')} (${dd}, ${trEscH(q)}, ${R(x.valor)}): aguardando Rede até ${caixaDdm(caixaHellenMais(String(x.dia).slice(0, 10), CAIXA_VALE_DIAS))}`, btn: '' };   // r16
    default: return { txt: trEscH(x.oque || ''), btn: B('Abrir o dia', `caixaHellenAbrir(${x.i})`) };
  }
}
// 25/11/2026 [dono] (dono 18:03: "acho essa tela do fechamento do caixa bem confusa, muita informação misturada, muito texto, difícil
// de achar as coisas"; fluxo novo aprovado hoje, livro fechamento-caixa-novo-fluxo-5-passos): TRÊS blocos e nada mais à vista —
// 1) HOJE por loja (caixa fechado no Saipos · trocas do robô · dinheiro contado, com o botão grande "Contar dinheiro");
// 2) PARA A HELLEN, uma linha e um botão por pendência; 3) HISTÓRICO recolhido (até 24/11 fechado em lote pelo dono).
function caixaHellenHtml() {
  const H = CAIXA_HELLEN;
  if (H === null) return caixaHellenLojas().length ? '<div class="contexto">Carregando os caixas…</div>' : '';
  if (!H.lojas.length) return '';
  if (H.erro) return `<div class="contexto" style="border-color:var(--farol-fora); text-align:left;">Não foi possível carregar os caixas. <button class="preset-btn" onclick="caixaHellenDeNovo()">Tentar de novo</button></div>`;
  const todos = caixaHellenItens();
  // os descontos sem motivo viram UMA linha na lista da Hellen: lê uma vez, por fora, e redesenha quando chegar
  // (os descontos não entram mais na lista da Hellen; não precisa ler aqui)
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u;
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const ok = t => `<span style="color:var(--farol-ok);font-weight:700;">✓ ${t}</span>`;
  const nao = t => `<span style="color:var(--farol-fora);font-weight:700;">✗ ${t}</span>`;
  const esp = t => `<span style="color:var(--tx-4);">${t}</span>`;
  // 2) PARA A HELLEN: só o que é dela, uma linha e um botão
  const vis = new Set(caixaLojasVis());
  const podeNaoChegou = (typeof souODono === 'function' && souODono()) || ((rmbSessao() || {}).email || '').toLowerCase() === 'hellen@cidadaodomundo.com.br';
  const R = v => 'R$ ' + fmt(Math.abs(+v || 0));
  CAIXA_CURTA = x => {
    const dd = caixaDdm(x.dia), loja = caixaLojasVis().length > 1 ? nomeLoja(x.u) + ' · ' : '';
    const B = (rot, f) => `<button class="preset-btn" style="min-width:110px;" onclick="event.stopPropagation(); ${f}">${rot}</button>`;
    switch (x.bloco) {
      case 'semcobr': return [`${loja}${x.maq ? 'maquininha' : trEscH(x.venda || 'venda')} de ${dd} · ${R(x.valor)} · falta explicar: ${x.maq ? 'não achamos a venda no Saipos' : 'não achamos na maquininha'}`, B('Explicar', `caixaHellenExplicar(${x.i})`)];   // 30/11 (Financeiro; dono 12:40: o texto pede a ação, não diz que foi feita)
      case 'pix': return [`${loja}${trEscH(x.venda || 'venda')} de ${dd} · ${R(x.valor)} · PIX não entrou no banco`, B('Resolver', `caixaHellenExplicar(${x.i})`)];
      case 'difsaipos': return [`${loja}${+x.valor < 0 ? 'Falta' : 'Sobra'} de ${R(x.valor)} no fechamento ${trEscH(x.frente || '')} (${dd})`, B('Confirmar', `caixaHellenExplicar(${x.i})`)];
      // 02/12/2026 [dono] (21:57: "o 2 a mais do dia 26 vai ficar ali em cima mesmo?"): diferença já decidida pela Hellen fica só como ✓ com o destino
      case 'quebra': if (x.validado_em && !x.desfeita_em) { const qd = String(x.validado_em).slice(0, 10).split('-').reverse().slice(0, 2).join('/');
        return [`<span style="color:var(--tx-3);">✓ ${loja}Falta de ${R(x.valor)} (${trEscH(x.quem || 'sem responsável')}, ${dd}) → ${caixaDestinoFalta(x)} (Hellen, ${qd})${x.motivo ? ': ' + trEscH(x.motivo) : ''}</span>`, '']; }
        return [`${loja}Falta de ${R(x.valor)} · ${trEscH(x.quem || 'sem responsável')}, ${dd}${caixaEstadoFalta(x) ? ' · ' + caixaEstadoFalta(x) : ''}`,
        caixaFaltaAConfirmar(x) && caixaPodeConfirmar() ? caixaBotaoConfirmar(x.chave) : B('Abrir', `caixaHellenAbrir(${x.i})`)];
      case 'cofre': return x.acao === 'naochegou'
        ? [`Envio de São Braz · ${dd} · ${R(x.valor)} · Chegou à Água Verde?`,podeNaoChegou && x.id ? B('Não chegou', `cofreNaoChegou(${Number(x.id)})`) : '']
        : [`${loja}${trEscH(x.oque || 'dinheiro do cofre')}`, ''];
      default: return [`${loja}${trEscH(x.oque || '')}`, B('Abrir', `caixaHellenAbrir(${x.i})`)];
    }
  };
  // 30/11/2026 [dono] (14:49: "se colocarmos lá em cima um quadro igual o de 7 dias somente, assim ela veria o que está com pendência e
  // abriria o detalhe em um só lugar"): UM quadro no topo; "Caixa de ontem" e "Para a Hellen" saíram (o que era só deles entra no quadro)
  return caixaQuadroHtml(todos, vis)
    + (caixaHellenLojas().includes('AGUA VERDE') ? caixaTransitoHtml() : '')
    ;   // 30/11 16:04 (dono): descontos e cancelamentos entram no detalhe de cada dia (caixaDescCancDiaHtml)
}
let CAIXA_CURTA = null;
// O QUADRO: cada dia × loja com o estado — aberto no Saipos / N pendências / ✓ fechado —, os abertos e com pendência primeiro, o mais
// antigo em cima; os ✓ dos últimos 7 dias depois. Clicar abre a conferência do dia (envelope, Resolvidos/Pendentes/Explicar) ali mesmo,
// mais as linhas soltas do dia (falta a confirmar, envio do cofre, forma do online, PIX).
// 30/11/2026 [dono] (16:04: "inclui descontos e cancelamentos no mesmo quadro, dia a dia, a ideia é o usuário conseguir entender e
// justificar tudo que depende dele na mesma tela"): no detalhe do dia, uma tabela de descontos e uma de cancelamentos — Hora · Venda ·
// Atendente · Valor · Explicação · ação. Pede explicação o desconto sem motivo (o com motivo mostra o motivo do Saipos) e todo cancelamento.
function caixaDescCancDiaHtml(u, dia) {
  if (dia < CAIXA_DESC_DESDE) return '';
  const H = CAIXA_HELLEN || {}, R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const val = new Map((CAIXA_VALID || []).map(v => [v.chave, v]));
  const inp = 'flex:1 1 200px;background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;';
  const tabela = (tit, linhas, cols) => `<div class="cx-fd" style="padding:6px 0;border-top:1px dashed var(--line);margin-top:8px;">
    <div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;"><b>${tit}</b>${cols}</div>
    <div style="margin-top:4px;">${caixaGrade(linhas)}</div></div>`;   // rodada 12: a reserva (view fora do ar) também na grade única
  // descontos do dia
  const D = (H.desc || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.frente || caixaFrenteDoCanal(x.canal)));
  let h = '';
  if (!D.length) h += caixaQuadro('3 · Descontos', '', 0, '<div style="color:var(--tx-4);">Nenhum desconto neste dia.</div>');
  if (D.length) {
    const precisa = x => !!x.alerta_sem_motivo, abertos = D.filter(x => precisa(x) && !val.has('desc:' + x.id_sale)).length;
    const ln = D.map(x => { const d = CAIXA_DESCDET[String(x.id_sale)] || {}, e = val.get('desc:' + x.id_sale), id = 'cxDxl_' + x.id_sale;
      const hora = String(d.data_hora || '').slice(11, 16) || String(x.hora || '').slice(0, 5);
      const venda = d.ref_venda || (x.numero ? 'nº ' + x.numero : x.mesa ? 'mesa ' + x.mesa : 'venda');
      const expl = e ? `<span style="color:var(--farol-ok);">✓ ${trEscH(e.motivo || '')}</span>` : !precisa(x) ? `<span style="color:var(--tx-3);">${trEscH(x.motivo || 'com motivo no Saipos')}</span>` : '<span style="color:var(--farol-perto);">Sem motivo no Saipos · A decidir</span>';
      const G = caixaGradeVenda(x.id_sale, venda);
      return caixaGradeLinha({ id: x.id_sale, dlv: G.setor === 'delivery', hora: trEscH(hora) + caixaHorasSub(x.id_sale), mesa: G.mesa, garcom: trEscH(d.lancado_por_nome || x.lancado_por || x.quem || ''), itens: G.itens,
        reg: '', pas: '', dif: caixaGradeDif(x.desconto, false), oque: 'Desconto de ' + R(x.desconto) + ' · ' + expl, onde: trEscH('venda no Saipos (' + venda + ') · descontos do dia'),
        acao: e || !precisa(x) ? '' : caixaGradeBtDecidir() },
        e || !precisa(x) ? '' : caixaGradeExp(`<div style="display:flex;gap:6px;flex-wrap:wrap;"><input id="cxDx_${trEscH(x.id_sale)}" placeholder="Motivo (obrigatório)" style="${inp}">
          <button class="preset-btn active" onclick="caixaDescExplicar('${u.replace(/'/g, "\\'")}', '${dia}', '${trEscH(x.id_sale)}', ${Number(x.desconto) || 0}, this)">Gravar</button></div>`, id)); }).join('');
    h += tabela(`3 · Descontos · ${D.length} · ${R(D.reduce((a, x) => a + Number(x.desconto || 0), 0))}`, ln,
      `<span style="font-size:12.5px;color:${abertos ? 'var(--farol-perto)' : 'var(--farol-ok)'};">${abertos ? abertos + ' a decidir' : ''}</span>`);
  }
  // cancelamentos do dia
  const C = (H.canc || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.frente || caixaFrenteDoCanal(x.canal)));
  if (!C.length) h += caixaQuadro('4 · Cancelamentos', '', 0, '<div style="color:var(--tx-4);">Nenhum cancelamento neste dia.</div>');
  if (C.length) {
    const abertos = C.filter(x => !val.has(x.chave)).length;
    const ln = C.map(x => { const e = val.get(x.chave), id = 'cxCxl_' + x.id_sale;
      const expl = e ? `<span style="color:var(--farol-ok);">${trEscH(e.motivo || '')}</span>` : '<span style="color:var(--farol-perto);">A decidir</span>';
      const G = caixaGradeVenda(x.id_sale, x.ref_venda);
      return caixaGradeLinha({ id: x.id_sale, dlv: G.setor === 'delivery', hora: trEscH(String(x.data_hora || '').slice(11, 16)) + caixaHorasSub(x.id_sale), mesa: G.mesa,
        garcom: trEscH(x.quem_cancelou || '') + (x.autorizou && x.autorizou !== x.quem_cancelou ? caixaGradeSub('autorizou ' + trEscH(x.autorizou)) : ''),
        itens: x.itens ? `<div style="font-size:13px;">${trEscH(x.itens)}</div>` : G.itens, reg: `<b>${R(x.valor)}</b>${caixaGradeSub(x.tipo_cancelamento === 'PARCIAL' ? 'cancelamento parcial' : 'cancelamento')}`, pas: '',
        dif: caixaGradeDif(x.valor, false), oque: 'Cancelamento · ' + trEscH(x.motivo || 'Sem motivo no Saipos') + ' · ' + expl, onde: trEscH('venda no Saipos (' + (x.ref_venda || 'venda') + ') · cancelamentos do dia'),
        acao: e ? '' : caixaGradeBtDecidir() },
        e ? '' : caixaGradeExp(`<div style="display:flex;gap:6px;flex-wrap:wrap;"><input id="cxCx_${trEscH(x.id_sale)}" placeholder="Motivo (obrigatório)" style="${inp}">
          <button class="preset-btn active" onclick="caixaCancExplicar('${trEscH(x.id_sale)}', this)">Gravar</button></div>`, id)); }).join('');
    h += tabela(`4 · Cancelamentos · ${C.length} · ${R(C.reduce((a, x) => a + Number(x.valor || 0), 0))}`, ln,
      `<span style="font-size:12.5px;color:${abertos ? 'var(--farol-perto)' : 'var(--farol-ok)'};">${abertos ? abertos + ' a decidir' : ''}</span>`);
  }
  return h;
}
// Fechamento que chegou sem clique: "Saipos fechou em DD/MM às HH:MM" / "fechou sozinho às HH:MM" (releitura automática; caso c110).
// 05/12 (dono 02:04, print): "Fechados nos últimos 5 dias" usa a MESMA grade da consulta filtrada (Dia · Loja · Situação · Dinheiro
// contado), do mais antigo para o mais novo, com o Delivery/Salão e o "Saipos fechou em…" dentro da linha (casos c137 e c138)
function caixaFechadoNota(u, d) {
  const hm = t => String(t || '').slice(11, 16);
  const hmSP = t => t ? new Date(t).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '';
  // o Saipos fechou depois do turno (na manhã seguinte ou mais tarde): é o caso que a Hellen não via
  const tard = (CAIXA_TURNOS || []).filter(t => t.unidade === u && String(t.dia).slice(0, 10) === d && t.fechado && t.fechado_em
    && String(t.fechado_em).slice(0, 10) > d && hm(t.fechado_em) >= '05:00').map(t => String(t.fechado_em)).sort().pop();
  const auto = (CAIXA_ATUAL || []).filter(p => p.unidade === u && String(p.dia).slice(0, 10) === d && p.status === 'OK' && /^auto: caixa aberto/.test(p.quem || '') && p.terminado_em)
    .map(p => p.terminado_em).sort().pop();
  const out = [];
  if (tard) out.push(`Saipos fechou em ${caixaDdm(tard.slice(0, 10))} às ${hm(tard)}`);
  if (auto) out.push(`fechou sozinho às ${hmSP(auto)}`);
  return out.join(' · ');
}
// 04/12/2026 [dono] (pelo Organizador: "mostrar os últimos 5 caixas fechados, pra Hellen não ficar na dúvida se tem caixa que foi fechado...
// manter um histórico visível de 5 dias"): abaixo dos dias por fechar, sempre visível, uma linha por dia × loja fechado nos últimos 5 dias.
// 04/12 16:05 (dono: "do mais antigo pro mais novo, o que tá pendente não deve aparecer ali, somente no de cima"): só o dia fechado sem
// NADA pendente (ord 2), do mais antigo para o mais novo (caso c116). Sem botão; tocar na linha abre o dia (caso c110).
function caixaFechados5Html(LF, hojeSP, grade) {
  const L = (LF || []).filter(l => !l.antigo && l.ord === 2 && l.d >= caixaHellenMais(hojeSP, -5)).sort((a, b) => a.d.localeCompare(b.d) || a.u.localeCompare(b.u));
  if (!L.length) return '';
  return `<div class="section-label" style="text-align:left;margin-top:12px;">Fechados nos últimos 5 dias</div><div id="tabelaCaixaFechados5" style="overflow-x:auto;">${grade(L)}</div>`;
}
function caixaQuadroHtml(todos, vis) {
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u;
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const lojas = caixaLojasVis();
  // 02/12 (dono 17:51: "o botão fechados não ta abrindo os ultimos"): a lista vai a 30 dias; antes do novo fluxo (25/11) o dia entra só
  // entre os fechados, como "✓ fechado (fluxo antigo)"; as pendências continuam começando em CAIXA_NOVO_FLUXO
  const ini = CAIXA_PER ? CAIXA_PER.de : caixaHellenMais(hojeSP, -30);
  // 11/12 [dono] (11:52: o Diego fecha o caixa no mesmo dia, depois de fechar a loja): HOJE entra na lista assim que todo caixa da loja
  // estiver fechado no Saipos (caixa aberto hoje não aparece; caso c148)
  const dias = []; for (let d = CAIXA_PER ? CAIXA_PER.ate : hojeSP; d >= ini; d = caixaHellenMais(d, -1)) dias.push(d);
  const soltas = (u, d) => todos.filter(x => x.u === u && x.dia === d && vis.has(x.u) && caixaNaFrente(x.caixa) && !x.pend && !['aguardando', 'contagem', 'aberto', 'online'].includes(x.bloco)
    && !x.contCofre   // 14/12 (c167): a contagem do cofre não é pendência do caixa do dia (livro caixa-duas-contagens-dia-e-cofre)
    && !(x.bloco === 'quebra' && x.validado_em && !x.desfeita_em));   // 02/12 (dono 22:05): diferença decidida vai para Resolvidas, nada solto em cima
  const abertosDe = (u, d) => { const vs = new Set(); return (CAIXA_TURNOS || []).filter(t => t.unidade === u && t.fechado === false && String(t.aberto_em || t.dia || '').slice(0, 10) === d
    && caixaNaFrente(t.caixa === 'SALÃO' || t.caixa === 'DELIVERY' ? t.caixa : caixaFrenteDoCanal(t.canal_dominante)) && !vs.has(t.caixa + '|' + t.aberto_em) && vs.add(t.caixa + '|' + t.aberto_em))
    .map(t => trEscH(caixaFrenteNome(u, t.caixa) || 'caixa') + ' aberto desde ' + String(t.aberto_em || '').slice(11, 16)); };
  const exp = new Set((CAIXA_VALID || []).map(v => v.chave));
  const linhas = [];
  // 05/12 (dono): dia futuro, ou sem caixa aberto no Saipos naquela loja, não entra na lista — nunca "Fechado" sem caixa (caso c133)
  const temCaixa = (u, d) => (CAIXA_TURNOS || []).some(t => t.unidade === u && String(t.dia).slice(0, 10) === d) || (CAIXA_CONF || []).some(c => c.unidade === u && c.dia === d);
  dias.forEach(d => lojas.forEach(u => {
    if (caixaLojaFechada(u, d)) return;
    if (d > hojeSP || (CAIXA_TURNOS && !temCaixa(u, d))) return;
    if (!CAIXA_PER && d < caixaHellenMais(hojeSP, -7) && d < CAIXA_NOVO_FLUXO) return;   // 02/12 (dono 22:05): fechados só dos últimos 7 dias
    if (d < CAIXA_NOVO_FLUXO) { linhas.push({ u, d, ab: [], n: 0, so: [], semEnv: false, lote: true, antigo: true, ord: 2 }); return; }
    const cf = (CAIXA_CONF || []).filter(c => c.unidade === u && c.dia === d);
    const lote = cf.some(caixaFechouLote);
    const ab = abertosDe(u, d);
    if (d === hojeSP && (ab.length || !CAIXA_TURNOS || !temCaixa(u, d))) return;   // hoje só com o caixa já fechado no Saipos (c148)
    // 15/12 (c177; dono 13:29, AV: "está trazendo a linha com o caixa de hoje já, está correto?"): a madrugada do caixa de ONTEM (o Saipos
    // põe as vendas depois da meia-noite no dia seguinte) não é o caixa de hoje — hoje só entra com um caixa ABERTO hoje e já fechado
    if (d === hojeSP && !(CAIXA_TURNOS || []).some(t => t.unidade === u && caixaTurnoDoDia(t, CAIXA_TURNOS, d))) return;
    // r13 (A): a MESMA conta do dia aberto (caixaDiaContagem) — cartão e Pix, fiado, descontos e cancelamentos (caso c66)
    const pend = caixaDiaContagem(u, d).nTot;
    const so = soltas(u, d);
    const semEnv = !lote && (COFRE_CDIA || []).some(x => x.unidade === u && String(x.dia).slice(0, 10) === d && (x.caixa === 'DELIVERY' || x.caixa === 'SALÃO') && caixaNaFrente(x.caixa) && x.contado == null && !caixaSemDinheiro(x));
    const n = pend + so.length;
    const esp = cf.length ? '' : caixaEsperaTxt(u, d);   // dia fechado não espera mais nada
    // 14/12 [dono] (c168): quem diz que o caixa fechou é o banco (carimbo em caixa_conferencia), nunca a falta de pendência na tela.
    // SB 06/12 delivery seguia aberto no banco e tinha sumido daqui
    const semCarimbo = !lote && !ab.length && (CAIXA_TURNOS || []).some(t => { if (t.unidade !== u || String(t.dia).slice(0, 10) !== d) return false;
      const fr = t.caixa === 'SALÃO' || t.caixa === 'DELIVERY' ? t.caixa : caixaFrenteDoCanal(t.canal_dominante); return caixaNaFrente(fr) && !cf.some(c => c.caixa === fr); });
    // 18/12 [dono] 02:43 (c193): "fecha na próxima rodada" diz QUANDO é a próxima rodada (caixa_fechar_dias_regra no pg_cron)
    // 18/12/2026 [dono] (sex 12:41, c195: "o ideal seria ele já sumir quando estiver resolvido"): dia sem nada a decidir sai da lista na
    // hora. Se o robô ainda tem lançamento desse dia na fila, fica com "Resolvido · robô lançando (N)"; com a fila vazia vai para os
    // fechados, mesmo que o carimbo formal só venha na próxima rodada (caixa_fechar_dias_regra)
    const nFila = (CAIXA_FILA || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === d && (x.estado === 'fila' || x.estado === 'falhou')).length;
    const resolvido = semCarimbo && !n && !semEnv && !esp;
    const ord = ab.length ? 0 : (n || semEnv || esp || (semCarimbo && !resolvido) || (resolvido && nFila)) ? 1 : 2;
    const autom = '';
    // 02/12/2026 [dono] (17:49, chat Rotinas: "quando um caixa fecha, ele sai da tela de pendencias e vai pro botão 'Ver os fechados'
    // que fica abaixo"): a tabela mostra só o que falta; os ✓ (inclusive lote) dos últimos 30 dias ficam numa tabela à parte, sob o botão
    if (ord === 2 && !CAIXA_PER && d < caixaHellenMais(hojeSP, -7)) return;   // 02/12 (dono 22:05): fechados só dos últimos 7 dias; o resto pelo filtro
    linhas.push({ u, d, ab, n, so, semEnv, lote, ord, esp: esp || autom, resolvido });
  }));
  caixaSaiuDaLista(linhas.filter(l => l.ord < 2 && !l.antigo).map(l => l.u + '|' + l.d));
  // 30/11 15:13 (dono: "na lista inicial com os dias pendentes, sempre ordena do mais antigo pra mais novo"): abertos e com pendência
  // juntos, só pela data crescente; os ✓ depois
  // 05/12 (dono 02:04: a consulta filtrada saía do mais novo para o mais velho): os fechados também do mais antigo para o mais novo (caso c138)
  linhas.sort((a, b) => (a.ord < 2 ? 0 : 1) - (b.ord < 2 ? 0 : 1) || a.d.localeCompare(b.d) || a.u.localeCompare(b.u));
  // 04/12 (dono: "voltar aquele botão pra atualizar"): só na linha aberta; relê o dia no Saipos (o robô também relê de 10 em 10 min)
  const est = (l) => l.ab.length ? `<b style="color:var(--farol-fora);">Falta fechar o caixa no Saipos</b><div style="font-size:11.5px;color:var(--tx-4);">${l.ab.join(' · ')}</div>`
      + `<button class="preset-btn" style="margin-top:4px;" onclick="event.stopPropagation(); caixaAtualizarAberto(this, '${l.u}', '${l.d}')">${CAIXA_ATU_HORA[l.u + '|' + l.d] ? '✓ atualizado às ' + CAIXA_ATU_HORA[l.u + '|' + l.d] : '↻ Atualizar'}</button>`
    : l.antigo ? '<span style="color:var(--farol-ok);">Fechado pelo processo anterior</span>'
    : l.lote ? '<span style="color:var(--farol-ok);">Fechado em lote</span>'
    : l.n ? `<b style="color:var(--farol-perto);">${l.n} a decidir</b>${l.semEnv ? '<div style="font-size:11.5px;color:var(--farol-perto);">Falta contar o envelope</div>' : ''}`
    // corte de clique 3 (04/12, Organizador): envelope como única pendência = "Contar envelope" abre o dia já no campo do setor
    : l.semEnv ? `<b style="color:var(--farol-perto);">Falta contar o envelope</b><div><button class="preset-btn" style="margin-top:4px;" onclick="event.stopPropagation(); caixaContarEnvelope('${(l.u + l.d).replace(/[^A-Z0-9]/g, '')}')">Contar envelope</button></div>` : l.esp ? ''
    : l.resolvido ? (l.ord < 2 ? '' : '<span style="color:var(--farol-ok);">Resolvido</span>') : '<span style="color:var(--farol-ok);">Fechado</span>';
  const R = v => 'R$ ' + fmt(Number(v));
  const linTr = L => L.map(l => {
    const kk = (l.u + l.d).replace(/[^A-Z0-9]/g, ''), aberto = !l.antigo && CAIXA_HIST_ABERTO === kk;
    const nt = l.ord === 2 && !l.antigo ? caixaFechadoNota(l.u, l.d) : '';
    const din = (l.antigo ? '<span style="color:var(--tx-4);">—</span>' : l.lote ? '<span style="color:var(--tx-4);">—</span>' : caixaDinContadoHtml(l.u, l.d, !l.ab.length && !l.n && !l.semEnv, todos))
      + (nt ? `<div class="cx-f5-nota">${nt}</div>` : '');
    return `<tr${aberto ? ' id="cxDiaAberto"' : ''} style="cursor:pointer;${aberto ? 'background:var(--surface-2);box-shadow:inset 6px 0 0 var(--info);' : ''}" onclick="if (${l.antigo ? 'true' : 'false'} || event.target.closest('button,a,input,select')) return; CAIXA_HIST_ABERTO = CAIXA_HIST_ABERTO === '${kk}' ? null : '${kk}'; renderModuloCaixa();">
      <td class="cx-dia" style="white-space:nowrap;">${aberto ? '▾' : '▸'} ${caixaDdm(l.d)} <span style="font-size:11.5px;color:var(--tx-4);">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(l.d + 'T12:00:00').getDay()]}</span></td><td>${nomeLoja(l.u)}</td><td>${est(l)}${l.esp ? `<div style="font-size:12.5px;color:var(--tx-3);">${l.esp}</div>` : ''}${l.antigo || l.ord === 2 ? '' : caixaRetornoHtml(l.u, l.d, !l.n && !l.semEnv && !l.ab.length)}</td><td>${din}</td></tr>`
      + (aberto ? `<tr><td colspan="4" class="det-aberto" style="white-space:normal;"><div class="det-painel">${l.so.length ? `<div class="contexto" style="text-align:left;margin-bottom:8px;">${l.so.map(x => { const [t, b] = CAIXA_CURTA(x); return `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line);"><span>${t}</span>${b}</div>`; }).join('')}</div>` : ''}${caixaConfHtml(l.u, l.d)}</div></td></tr>` : '');
  }).join('');
  const LP = linhas.filter(l => l.ord < 2), LF = linhas.filter(l => l.ord === 2);
  const grade = (L, vazio) => `<table class="cx-grade"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:36%"><col style="width:40%"></colgroup><thead><tr><th>Dia</th><th>Loja</th><th>Situação</th><th>Dinheiro contado</th></tr></thead><tbody>${linTr(L) || vazio || ''}</tbody></table>`;
  const nPend = LP.length;
  // rodada 10 (dono 03/12 01:53): os fechados aparecem SÓ pela consulta de datas (saíram a lista dos últimos 7 dias e o botão de esconder);
  // link para um dia fechado recente mostra só aquele dia
  const LFv = CAIXA_PER ? { lista: LF } : (CAIXA_LINK && LF.some(l => (l.u + l.d).replace(/[^A-Z0-9]/g, '') === CAIXA_LINK) ? { lista: LF.filter(l => (l.u + l.d).replace(/[^A-Z0-9]/g, '') === CAIXA_LINK) } : null);
  return `<div class="section-label" style="text-align:left;">Caixas${nPend ? ` · <span style="color:var(--farol-perto);">${nPend} ${nPend === 1 ? 'dia por fechar' : 'dias por fechar'}</span>` : ''}</div>
    <div class="caption-label" style="text-align:left;">Toque no dia (no computador, clique). Os mais antigos aparecem primeiro.</div>
    ${caixaSaiuHtml(nomeLoja)}${caixaFilaResumoHtml()}
    <div id="tabelaCaixaQuadro" style="overflow-x:auto;">${grade(LP, '<tr><td colspan="4" style="color:var(--farol-ok);">✓ Nenhum caixa por fechar.</td></tr>')}</div>
    ${!CAIXA_PER && !LFv ? caixaFechados5Html(linhas, hojeSP, grade) : ''}
    <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;"><span style="font-size:13px;color:var(--tx-2);font-weight:600;">Consultar caixa fechado: de</span><input type="date" id="cxFiltroDe" max="${hojeSP}" value="${CAIXA_PER ? CAIXA_PER.de : ''}" style="background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:4px;">
      <span style="font-size:13px;color:var(--tx-2);font-weight:600;">até</span><input type="date" id="cxFiltroAte" max="${hojeSP}" value="${CAIXA_PER ? CAIXA_PER.ate : ''}" style="background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:4px;">
      <button class="preset-btn" onclick="caixaPeriodo(false)">Consultar</button>${CAIXA_PER ? '<button class="preset-btn" onclick="caixaPeriodo(true)">Limpar</button>' : ''}</div>
    ${LFv ? `<div class="section-label" style="text-align:left;margin-top:12px;">Caixas fechados · ${CAIXA_PER ? 'de ' + caixaDdm(CAIXA_PER.de) + ' a ' + caixaDdm(CAIXA_PER.ate) : 'dia do link'}</div>
    <div id="tabelaCaixaFechados" style="overflow-x:auto;">${grade(LFv.lista, '<tr><td colspan="4">Nenhum caixa fechado no período.</td></tr>')}</div>` : ''}`;
}
// 02/12/2026 [dono] (15:44: "na linha principal o dinheiro contado está funcionando? ... essa informação fica solta"): a coluna lia o cofre
// antigo por loja (COFRE_DIA, vazio desde a separação por setor de 26/11) e mostrava "—". Agora lê a contagem de cada setor (COFRE_CDIA,
// a mesma do detalhe do dia): "✓ contado R$ X · sobrou/faltou/bateu" ou "falta contar", por setor quando a loja tem dois.
// 02/12/2026 [dono] (Organizador 17:40: "em dia fechado a diferença não aparece mais em vermelho; mostre o destino dela"): dia fechado →
// "R$ X → sobra de caixa / quebra (empresa) / desconto do 10% / desconto do motoboy", em cor neutra; vermelho só no que depende de alguém.
// O destino vem da coluna da vw_caixa_contagem_dia quando o Financeiro expuser (destino / destino_diferenca); até lá, da decisão gravada
// no dinheiro do dia/setor (caixa_pendencia_validada.tipo); sobra sem decisão = sobra de caixa.
function caixaDinDestino(x, u, d) {
  // 02/12 (Financeiro 19:3x; dono 17:36: dia fechado mostra o destino, sem vermelho): vw_caixa_contagem_dia.destino já vem em palavras
  if (x.destino && !/_/.test(x.destino) && !x.destino_diferenca) return x.destino === 'quebra da empresa' ? 'Quebra de caixa (empresa)' : x.destino;
  const t0 = String(x.destino_diferenca || x.destino || '').toUpperCase();
  const V = (CAIXA_VALID || []).filter(v => v.unidade === u && String(v.dia).slice(0, 10) === d && v.bloco === 'dinheiro' && (!v.caixa || v.caixa === x.caixa)).map(v => String(v.tipo || '').toUpperCase());
  const t = t0 || V.slice(-1)[0] || '';
  if (/SOBRA|RECEITA/.test(t)) return 'sobra de caixa';
  if (/DESCONTO_10|SALAO_DESCONTA|DESCONTA_10/.test(t)) return 'Desconto do 10%';
  if (/DELIVERY_EMPRESA/.test(t)) return 'Quebra de caixa (empresa)';   // r16: "A empresa assume"
  if (/DELIVERY|MOTOBOY/.test(t)) return 'Desconto do motoboy em Pagar motoboys';   // r16: "Autorizo o desconto" vai direto
  if (/QUEBRA|PERDA|NAO_DESCONTA|EMPRESA|OUTRO/.test(t)) return 'Quebra de caixa (empresa)';
  return Number(x.diferenca_total) > 0 ? 'Sobra de caixa (vira receita)' : 'Quebra de caixa (empresa)';
}
// 23/12/2026 [dono] (qua 11:55: "pode corrigir todos os lançamentos necessários do caixa do SB"; caso c205): Delivery com o caixa fechado e sem venda
// em dinheiro não tem envelope — nada a contar. É a mesma regra do banco (caixa_fechar_dias_regra, dono 25/11; caso c141): SB 19, 20 e 21/12
// 23/12/2026 (Organizador 12:15; caso c206): de quem é o turno. SB 21/12: o salão foi aberto em 20/12 às 23:47 e fechado em 21/12 às 23:26, e a tela
// dizia "falta fechar". O turno é do dia d quando abriu em d, ou abriu antes e fechou em d depois do meio-dia, ou foi aberto na véspera a partir
// das 20:00 sem venda na véspera. A madrugada do caixa de ontem (fecha de madrugada ou de manhã) continua fora (c177)
function caixaTurnoDoDia(t, L, d) {
  if (String(t.dia).slice(0, 10) !== d || !t.aberto_em) return false;
  const ab = String(t.aberto_em), fe = String(t.fechado_em || '');
  if (ab.slice(0, 10) === d) return true;
  if (t.fechado !== false && (fe.slice(0, 10) > d || (fe.slice(0, 10) === d && fe.slice(11, 16) >= '12:00'))) return true;
  const vesp = caixaHellenMais(d, -1);
  return ab.slice(0, 10) === vesp && ab.slice(11, 16) >= '20:00'
    && !(L || []).some(x => x.unidade === t.unidade && x.caixa === t.caixa && x.aberto_em === t.aberto_em && String(x.dia).slice(0, 10) === vesp);
}
function caixaSemDinheiro(x) {
  if (!x || x.contado != null || x.caixa !== 'DELIVERY' || x.dinheiro_saipos == null || x.esperado_saipos == null) return false;
  if (Number(x.dinheiro_saipos) !== 0 || Math.abs(Number(x.esperado_saipos)) > 1 || Number(x.retiradas || 0)) return false;
  const T = (CAIXA_TURNOS || []).filter(t => t.unidade === x.unidade && String(t.dia).slice(0, 10) === String(x.dia).slice(0, 10));
  return T.length > 0 && T.every(t => t.fechado !== false);
}
function caixaDinContadoHtml(u, d, fechado, todos) {
  // "a explicar (Hellen)" só quando a diferença do setor é um item aberto (bloco difsaipos); até R$ 1 o painel absorve
  const abertoDin = cx => (todos || []).some(t => t.u === u && t.dia === d && t.bloco === 'difsaipos' && (!t.caixa || t.caixa === cx));
  const R = v => 'R$ ' + fmt(Math.abs(Number(v)));   // 04/12 (checklist, 375 px): "R$" não se separa do valor
  const S = (COFRE_CDIA || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === d && (x.caixa === 'DELIVERY' || x.caixa === 'SALÃO'));
  const dois = S.length > 1, V = dois ? S.filter(x => caixaNaFrente(x.caixa)) : S;
  // 21/12 (c198): "—" só quando a contagem foi LIDA e o dia não tem; leitura que falhou diz que não carregou e tenta de novo
  if (!V.length) return COFRE_CDIA_ERRO ? `<span style="color:var(--farol-perto);">Não carregou · tentando de novo</span> <button class="preset-btn" onclick="event.stopPropagation(); cofreCdiaReler(this)">↻ Carregar</button>`
    : '<span style="color:var(--tx-4);">—</span>';
  return V.sort((a, b) => String(a.caixa).localeCompare(String(b.caixa))).map(x => {
    const rot = dois ? (x.caixa === 'SALÃO' ? 'Salão: ' : 'Delivery: ') : '';
    if (caixaSemDinheiro(x)) return `<div><span style="color:var(--tx-3);">${rot}Sem dinheiro no dia</span></div>`;
    if (x.contado == null) return `<div><b style="color:var(--farol-perto);">${rot}Falta contar</b></div>`;
    if (x.destino === 'foi para o cofre') return `<div>${rot}<span style="color:var(--tx-3);">${R(x.dinheiro_saipos)} em dinheiro · Foi para o cofre da loja</span></div>`;   // c122
    // 18/12 (c194): a parte já explicada (dois dias contados juntos, retirada paga com a gaveta) sai da conta; mostra-se só a parte aberta
    const tot = x.total_contado != null ? Number(x.total_contado) : Number(x.contado), df = x.diferenca_aberta != null ? x.diferenca_aberta : x.diferenca_total;
    // 02/12/2026 [dono] (19:01, via Rotinas: "arrumar o aviso depois da troca da taxa do Gabriel"): enquanto o robô não mudar o dia
    // de um lançamento da loja (fin_robo_troca_data aberto), não mostra destino — só o "aguardando" e o resultado previsto
    const TD = df == null || (dois && x.caixa !== 'SALÃO') ? [] : (COFRE_TDATA || []).filter(t => t.unidade === u && (String(t.data_antes).slice(0, 10) === d || String(t.data_nova).slice(0, 10) === d));
    if (TD.length) {
      const prev = Math.round((Number(df) + TD.reduce((a, t) => a + (String(t.data_nova).slice(0, 10) === d ? 1 : -1) * Number(t.valor || 0), 0)) * 100) / 100;
      const mv = TD.map(t => `${trEscH(String(t.descricao || 'lançamento').toLowerCase())} (${R(t.valor)}) de ${caixaDdm(String(t.data_antes).slice(0, 10))} para ${caixaDdm(String(t.data_nova).slice(0, 10))}`).join(' e ');
      return `<div>${rot}${R(tot)} contado · <span style="color:var(--tx-4);">Ajuste automático no Saipos. Depois do ajuste: ${Math.abs(prev) < 0.005 ? 'Bateu' : (prev > 0 ? 'Sobra de ' : 'Falta de ') + R(prev)}. Detalhe: ${mv}.</span></div>`;
    }
    const res = df == null ? '<span style="color:var(--tx-4);">Aguardando o Saipos</span>' : Math.abs(Number(df)) < 0.005 ? `<span style="color:var(--farol-ok);">${Math.abs(Number(x.diferenca_total || 0)) >= 0.005 ? 'Explicada' : 'Bateu'}</span>`
      : !fechado && x.destino === 'falta: a Hellen decide' ? `<span style="color:var(--farol-fora);">Faltou ${R(df)} · A decidir</span>`   // c194: só a parte aberta
      : fechado || !abertoDin(x.caixa) || Number(df) > 0 ? `<span style="color:var(--tx-3);">${R(df)} de diferença · ${Math.abs(Number(df)) <= 1.0001 ? (Number(df) > 0 ? 'Sobra de caixa (vira receita)' : 'Diferença coberta pela empresa (até R$ 1)') : caixaDinDestino(x, u, d)}</span>`
      : `<span style="color:${Number(df) < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${Number(df) < 0 ? 'Faltou' : 'Sobrou'} ${R(df)} · A decidir</span>`;
    return `<div>${rot}${R(tot)} contado · ${res}</div>`;
  }).join('') + (V.some(x => x.caixa === 'SALÃO') ? caixaEnviadoAvTxt(u, d) : '');
}
// 18/12/2026 [dono] (sex 12:41, SB 12/12: "ainda tem uma pendencia do SB do dia 12 aparecendo"; caso c194): a falta de dinheiro sem
// destino é UMA decisão, sobre a parte ABERTA (vw_caixa_contagem_dia.diferenca_aberta = diferença − o que já está explicado em
// caixa_diferenca_explicada: dias contados juntos, retirada paga com a gaveta). Dois botões; grava em caixa_pendencia_validada
// (bloco dinheiro, efeito > 0, valor = a parte aberta), que a view lê como destino. Antes não havia botão e o dia ficava "1 a decidir".
function caixaDinDecidirHtml(u, dia, cd) {
  if (!cd || cd.destino !== 'falta: a Hellen decide') return '';
  const ab = Math.abs(Number(cd.diferenca_aberta != null ? cd.diferenca_aberta : cd.diferenca_total)), tot = Math.abs(Number(cd.diferenca_total));
  const R = v => 'R$ ' + fmt(v), kc = (u + dia + cd.caixa).replace(/[^A-Z0-9]/g, '');
  const expl = tot - ab >= 0.005 ? `<div style="font-size:12px;color:var(--tx-3);">O Saipos mostra ${R(tot)}; ${R(tot - ab)} já estão explicados (dia contado junto com outro, retirada paga com a gaveta).</div>` : '';
  const bt = (tipo, rot) => `<button class="preset-btn" onclick="caixaDinDecidir('${u}', '${dia}', '${cd.caixa}', ${ab}, '${tipo}', this)">${rot}</button>`;
  return `<div class="cx-din-decidir" id="cxDinDec_${kc}" style="margin:6px 0 4px;padding:8px 10px;border:1px solid var(--farol-fora);border-radius:8px;text-align:left;">
    <b style="color:var(--farol-fora);">Faltou ${R(ab)} no dinheiro do ${cd.caixa === 'DELIVERY' ? 'Delivery' : 'Salão'}</b> · quem cobre?${expl}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${bt('OUTRO', 'Quebra da empresa')}${bt('PERDA_SALAO', 'Desconto do 10%')}</div></div>`;
}
async function caixaDinDecidir(u, dia, caixa, valor, tipo, btn) {
  const s = rmbSessao();
  if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Gravando…'; }
  const rot = tipo === 'PERDA_SALAO' ? 'desconto do 10%' : 'quebra da empresa';
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_pendencia_validada?on_conflict=unidade,dia,chave`, {
      method: 'POST', headers: rmbHeaders({ Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ unidade: u, dia, chave: 'dinfalta:' + caixa, bloco: 'dinheiro', caixa, descricao: `Falta de dinheiro ${caixa === 'DELIVERY' ? 'Delivery' : 'Salão'} R$ ${fmt(valor)}`,
        valor: Math.round(valor * 100) / 100, efeito: Math.round(valor * 100) / 100, tipo, quebra: tipo === 'PERDA_SALAO' ? Math.round(valor * 100) / 100 : null,
        motivo: 'Falta de dinheiro: ' + rot, quem: s.email, validado_em: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    avisoAcao('ok', `✓ ${rot[0].toUpperCase() + rot.slice(1)} gravado às ${avisoHora()}.`);
    await consultarTudo('vw_caixa_contagem_dia?select=*').then(L => { COFRE_CDIA = L; }).catch(() => {});   // o destino novo vem da view (c194)
    await caixaRecarregarValidadas();
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Tentar de novo'; } avisoAcao('erro', '✗ Não foi possível gravar. Tente de novo. (' + e.message + ')'); }
}
// "Contar dinheiro": abre o dia de hoje da loja já na contagem por cédula (com o campo do troco)
// 25/11/2026 [dono] (Organizador 19:47: "o abrir detalhe podia aparecer logo abaixo da caixa do caixa do dia"): o quadro do dia
// (#concartao-dia) abre DENTRO do cartão da loja; antes de redesenhar a tela ele volta para o lugar dele (caixaDiaParaCasa)
function caixaDiaParaCasa() {
  const d = document.getElementById('concartao-dia'), casa = document.getElementById('modulo-caixa');
  if (d && casa && d.parentNode !== casa) casa.appendChild(d);
}
async function caixaAbrirNoCartao(u, dia, vendaAVenda) {
  const d = document.getElementById('concartao-dia'), lugar = document.getElementById('cxCartaoDia_' + u.replace(/[^A-Z]/g, ''));
  if (d && lugar) {
    document.querySelectorAll('.cx-cartao').forEach((c) => { c.style.gridColumn = ''; });
    if (d.parentNode === lugar && d.dataset.dia === u + dia) { caixaDiaParaCasa(); d.innerHTML = ''; d.dataset.dia = ''; return; }   // tocar de novo fecha
    lugar.appendChild(d); d.dataset.dia = u + dia;
    const cart = lugar.closest('.cx-cartao'); if (cart) cart.style.gridColumn = '1 / -1';   // o cartão aberto ocupa a largura toda
  }
  await abrirDiaConcartao(u, dia);
  if (vendaAVenda) { const r = document.getElementById('cxDiaResto'); if (r) r.style.display = '';
    const cb = document.querySelector('#concartao-dia [id^="cfBox_"]'); if (cb) cb.style.display = 'none';   // o venda a venda do caixa de ontem não é lugar de contar
    const b = [...document.querySelectorAll('#concartao-dia button')].find((x) => /venda a venda/.test(x.textContent)); if (b) b.textContent = 'esconder venda a venda'; }
  if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function caixaContarHoje(u) {
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  await caixaAbrirNoCartao(u, hojeSP, false);
  const k = (u + hojeSP).replace(/[^A-Z0-9]/g, '');
  cedSomar(k);
  const el = document.getElementById('cfBox_' + k) || document.getElementById('concartao-dia');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// 05/12 (dono 02:04): saiu o bloco "Mais informações" (aguardando · Trocas de bandeira · Diferenças no Saipos) — caso c139
// HISTÓRICO (Organizador 18:18, print do dono: "essa parte do histórico ainda está bem confusa"): uma tabela curta, 5 colunas —
// Dia · Loja · Situação · Dinheiro contado · Diferença — os últimos 7 dias à vista e "ver mais"; clicar na linha abre o dia.
function caixaHistoricoHtml() {
  const H = CAIXA_HELLEN;
  const lojas = caixaLojasVis();
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u;
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const dias = []; for (let d = caixaHellenMais(hojeSP, -1); dias.length < CAIXA_HIST_N; d = caixaHellenMais(d, -1)) dias.push(d);
  const itens = H && !H.erro && H.trs ? caixaHellenItens() : [];
  const sit = (u, d) => {
    const cf = (CAIXA_CONF || []).filter(c => c.unidade === u && c.dia === d);
    if (caixaLojaFechada(u, d)) return '<span style="color:var(--tx-4);">loja fechada</span>';
    // até 24/11 tudo fechou em lote (dono 25/11), com ou sem a linha do carimbo para aquele caixa
    if (cf.some(caixaFechouLote) || d < CAIXA_NOVO_FLUXO) return '<span style="color:var(--farol-ok);">fechado em lote pelo dono</span>';
    // 25/11/2026 (dono 20:13: "cada linha mostrar um status final, se tem pendência ou está ok"): pendência de venda + desconto sem explicação
    const pend = itens.filter(x => x.u === u && x.dia === d && x.pend && caixaNaFrente(x.caixa)).length;
    const exp = new Set((CAIXA_VALID || []).map(v => v.chave));
    const desc = caixaDescAbertos(u, d).length;
    const n = pend + desc;
    if (n) return `<b style="color:var(--farol-perto);">⚠ ${n} ${n === 1 ? 'pendência' : 'pendências'}</b>`;
    if (d >= hojeSP) return '<span style="color:var(--tx-4);">em andamento</span>';
    return '<span style="color:var(--farol-ok);">✓ ok</span>';
  };
  const R = v => 'R$ ' + fmt(Number(v));
  const linhas = dias.flatMap(d => lojas.map(u => {
    const c = (COFRE_DIA || []).find(r => r.unidade === u && String(r.dia).slice(0, 10) === d);
    const env = u === 'SÃO BRAZ' ? (COFRE_ENVIOS || []).filter(x => String(x.data_envio).slice(0, 10) === d).reduce((a, x) => a + Number(x.valor || 0), 0) : 0;
    const contado = c && c.contado != null ? R(c.contado) + (env ? `<div style="font-size:11px;color:var(--tx-4);">saiu do cofre para a AV: ${R(env)}</div>` : '') : (env ? `<span style="color:var(--tx-4);">—</span><div style="font-size:11px;color:var(--tx-4);">saiu do cofre para a AV: ${R(env)}</div>` : '<span style="color:var(--tx-4);">—</span>');
    const dif = c && c.contado != null && c.diferenca != null ? (Math.abs(Number(c.diferenca)) < 0.005 ? '<span style="color:var(--farol-ok);">bateu</span>'
      : `<span style="color:${Number(c.diferenca) < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${Number(c.diferenca) < 0 ? 'faltou' : 'sobrou'} ${R(Math.abs(Number(c.diferenca)))}</span>`) : '<span style="color:var(--tx-4);">—</span>';
    const kk = (u + d).replace(/[^A-Z0-9]/g, ''), aberto = CAIXA_HIST_ABERTO === kk;
    return `<tr><td>${caixaDdm(d)}</td><td>${nomeLoja(u)}</td><td>${sit(u, d)}</td><td>${contado}${dif.includes('—') ? '' : '<div style="font-size:11.5px;">' + dif + '</div>'}</td>
      <td><button class="preset-btn${aberto ? ' active' : ''}" onclick="CAIXA_HIST_ABERTO = CAIXA_HIST_ABERTO === '${kk}' ? null : '${kk}'; renderModuloCaixa();">${aberto ? 'Fechar' : 'Abrir'}</button></td></tr>`
      + (aberto ? `<tr><td colspan="5" class="det-aberto" style="white-space:normal;"><div class="det-painel">${caixaConfHtml(u, d)}</div></td></tr>` : '');
  })).join('');
  return `<div class="section-label" style="text-align:left;margin-top:16px;">Últimos ${CAIXA_HIST_N} dias</div>
    <div class="caption-label" style="text-align:left;">Até 24/11 fechado em lote pelo dono em 25/11. [Abrir] mostra a conferência do dia.</div>
    <div id="tabelaCaixaHistorico" style="overflow-x:auto;"><table class="cx-grade"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:36%"><col style="width:40%"></colgroup><thead><tr><th>Dia</th><th>Loja</th><th>Situação</th><th>Dinheiro contado</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
    <div style="margin-top:6px;"><button class="preset-btn" onclick="CAIXA_HIST_N = CAIXA_HIST_N > 7 ? 7 : 30; renderModuloCaixa();">${CAIXA_HIST_N > 7 ? 'ver só os últimos 7 dias' : 'ver mais (30 dias)'}</button></div>`;
}
// ---------- CONFERÊNCIA DO CAIXA DE ONTEM (25/11/2026 [regra]; dono: "ficou mais simples, mas parece que perdeu o sentido da conferência";
// livro chat-frente-financeiro/respostas/caixa-conferencia-pendencias-falta-delivery-salao; campos do Financeiro 20:05):
// 1) envelope recebido pela Hellen × o que o Saipos mandou para o envelope; 2) venda a venda: "Bateu" recolhido e "Pendente" aberto,
// cada pendente com explicação OBRIGATÓRIA e a decisão (caixa_pendencia_decidir); 3) ✓ só sem pendente; 4) descontos sem motivo ou
// sem autorização, cada um com explicação.
let CAIXA_BATEU = {}, CAIXA_ABERTO = {}, CAIXA_ATUAL = [], CAIXA_ROBO = [], CAIXA_ATUAL_VIGIA = null;
// 26/11/2026 [dono] (Organizador 18:35: "o botão fica aberto e não dá pro usuário saber se já foi feito ou não"): o botão
// o botão (hoje "↻ Reler o Saipos agora") diz o estado — relendo o Saipos → enviado ao robô → ✓ atualizado (lançado no Saipos) ou o erro.
// Lê caixa_atualizacao_pedido (o pedido de reler) e fin_robo_em_caixa (o que o robô lança depois). Sempre pode clicar de novo.
// 03/12/2026 [dono] (17:33, print: "erro em 03/12 às 17:30: falhou em 133s: File ...urllib\request.py... HTTP Error 504"): a tela NUNCA mostra
// erro técnico à equipe — só o que aconteceu, em português, com a hora; o detalhe (rastro do Python) fica no banco (caixa_atualizacao_pedido.resumo).
// Erro passageiro (Saipos sem resposta, banco cheio) o atendente recoloca sozinho na fila (até 3 vezes); o resto vai à Transição (caso c95)
// r18 item 5 (dono 03/12 17:43, print SB 28/11 mesa 30 comanda 2, R$ 285,64, parcial −101,97: "faltou o valor do lado dos itens e nesse caso
// é interessante saber qual item foi cancelado"): nos Cancelamentos (salão e delivery, 3 lojas) cada item vem "1× X — R$ 00,00"; no PARCIAL o
// cancelado vem riscado com "✗ cancelado", e os cancelados somam o cancelamento. O Saipos marca o item (saipos_itens_venda.deletado); se não
// marcar, deduz pela combinação de itens com o valor do cancelamento; mais de uma combinação = "não dá para saber qual" (caso c96).
function caixaCancItensHtml(x) {
  const L = Array.isArray(x.itens_valores) ? x.itens_valores : null;
  if (!L || !L.length) return x.itens ? `<div style="font-size:13px;">${trEscH(x.itens)}</div>` : '';
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), alvo = Number(x.valor_cancelado || 0), parcial = x.tipo_cancelamento === 'PARCIAL';
  const q = i => { const n = Number(i.q || 0); return (Math.abs(n - Math.round(n)) < 0.0005 ? String(Math.round(n)) : fmt(n)) + '×'; };
  let marc = L.map(i => !!i.c), nota = '';
  if (parcial && !marc.some(Boolean) && alvo > 0.005) {
    const K = L.map((_, k) => k).filter(k => Math.abs(Number(L[k].v || 0)) >= 0.005).slice(0, 16), achou = new Map();
    for (let m = 1; m < (1 << K.length) && achou.size < 2; m++) {
      const ix = K.filter((_, j) => m & (1 << j));
      if (Math.abs(ix.reduce((a, k) => a + Number(L[k].v || 0), 0) - alvo) < 0.005) {
        const assin = ix.map(k => L[k].p + '|' + L[k].v).sort().join('#');   // dois itens iguais com o mesmo preço = a mesma resposta
        if (!achou.has(assin)) achou.set(assin, ix);
      }
    }
    if (achou.size === 1) { const ix = [...achou.values()][0]; marc = L.map((_, k) => ix.includes(k)); nota = 'o Saipos não marcou o item: deduzido pelo valor'; }
    else nota = achou.size ? 'não dá para saber qual item saiu: mais de uma combinação dá ' + R(alvo) : 'o Saipos não diz qual item saiu';
  } else if (parcial) {
    const sc = L.reduce((a, i, k) => a + (marc[k] ? Number(i.v || 0) : 0), 0);
    if (Math.abs(sc - alvo) >= 0.005) nota = 'os itens cancelados somam ' + R(sc) + ' (cancelamento ' + R(alvo) + ')';
  }
  const ord = L.map((i, k) => ({ i, c: marc[k] })).sort((a, b) => (b.c - a.c));
  const linha = ({ i, c }) => parcial && c
    ? `<div style="font-size:13px;color:var(--farol-fora);"><s>${q(i)} ${trEscH(i.p)} — ${R(i.v)}</s> <b>✗ cancelado</b></div>`
    : `<div style="font-size:12.5px;${parcial ? 'color:var(--tx-3);' : ''}">${q(i)} ${trEscH(i.p)} — ${R(i.v)}</div>`;
  return ord.map(linha).join('') + (nota ? caixaGradeSub(nota) : '');
}
function caixaErroAmigavel(P, hh) {
  const r = String((P && P.resumo) || ''), quando = hh(P.terminado_em || P.pedido_em);
  if (/HTTP Error 50[234]|Gateway Time|timed out|TimeoutError|URLError|passou de \d+ min|sem resposta/i.test(r)) return `o Saipos não respondeu ${quando} — o robô tenta de novo sozinho`;
  if (/EMAXCONNSESSION|OperationalError|max clients/i.test(r)) return `Dados indisponíveis ${quando} · Nova tentativa automática.`;
  return `A leitura falhou ${quando} · Detalhe registrado para a equipe.`;
}
function caixaAtualBotao(u, dia) {
  // rodada 10 (dono 03/12 01:51): sem botão; só a situação escrita, com DATA e hora
  const hh = ts => { if (!ts) return ''; const d = new Date(ts); return 'em ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const nome = e => { const n = String(e || '').split('@')[0].split(/[._]/)[0]; return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; };
  const P = (CAIXA_ATUAL || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia).slice(-1)[0];
  let R = !P ? [] : (CAIXA_ROBO || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && !x.cancelado && x.pedido_em && x.pedido_em >= P.pedido_em);
  const bt = () => '';   // rodada 10: o botão "Reler o Saipos agora" saiu (o robô relê sozinho: gatilho caixa_explicacao_pede_releitura + importação diária)
  const SOZ = ' · o robô confere o Saipos sozinho';
  const cap = (cor, tx) => ` <span class="caption-label" style="color:${cor};">${tx}</span>`;
  let h;
  // rodada 7 (dono 03/12 00:04): explicação gravada pede a releitura sozinha (gatilho caixa_explicacao_pede_releitura) e o robô lança;
  // o botão só serve para não esperar o robô. Estado ao lado: "✓ tudo lançado no Saipos às HH:MM" ou "N lançamentos na fila do robô"
  const RL = '↻ Reler o Saipos agora';
  if (!P) h = cap('var(--tx-3)', 'o robô confere o Saipos sozinho');   // 30/11 (dono 15:32, §C28): a tela nunca manda ao Saipos
  else if (P.status === 'PENDENTE' && /^auto: nova tentativa/.test(String(P.quem || ''))) h = cap('var(--farol-perto)', `Saipos indisponível · Nova tentativa automática ${hh(P.pedido_em)}.`);
  else if (P.status === 'PENDENTE' || P.status === 'RODANDO') h = bt('', RL) + cap('var(--farol-perto)', `Conferindo o Saipos · Pedido de ${trEscH(nome(P.quem))} ${hh(P.pedido_em)}.`);
  else if (P.status !== 'OK') h = bt(' active', RL) + cap('var(--farol-fora)', caixaErroAmigavel(P, hh));
  else {
    // vale que espera a Rede não é erro: o robô não lança de propósito e ele vira pendência no 6º dia (aparece em "vale em espera")
    const espera = x => /vale aguardando/i.test(String(x.resultado || ''));
    // 02/12 22:4x [dono] (print da AV 27/11): JA_CERTO = o Saipos já estava certo e o robô não precisou lançar; não é erro (cinza)
    const jaCerto = R.filter(x => x.feito_em && x.resultado === 'JA_CERTO');
    const fila = R.filter(x => !x.feito_em), err = R.filter(x => x.feito_em && x.resultado !== 'LANCADO' && x.resultado !== 'JA_CERTO' && !espera(x));
    R = R.filter(x => !espera(x));
    const fim = R.map(x => x.feito_em).concat([P.terminado_em]).filter(Boolean).sort().slice(-1)[0];
    // 18/12 [dono] 02:43 (c193): o contador abre a lista desses pedidos, com o estado de cada um
    if (fila.length) h = bt('', RL) + caixaFilaLink(u, dia, cap('var(--farol-perto)', `${fila.length} lançamento${fila.length > 1 ? 's' : ''} na fila do robô${SOZ}`));
    else if (err.length) h = bt(' active', RL) + cap('var(--farol-fora)', 'Lançamento no Saipos falhou · ' + err.map(x => trEscH(x.forma_saipos + ' — ' + String(x.resultado || '').replace(/^FALHOU:\s*/, '').replace(/\s*—\s*não lançado$/, ''))).join(' · '));
    else { const nL = R.length - jaCerto.length;
      h = bt('', RL) + cap('var(--farol-ok)', `✓ tudo lançado no Saipos ${hh(fim)}${nL ? ` · ${nL} lançamento${nL > 1 ? 's' : ''} pelo robô` : ''}${SOZ}`);   // 30/11 (dono 15:32): sem "corrigir no Saipos"
    }
    if (!fila.length && jaCerto.length) h += cap('var(--tx-4)', '✓ ' + jaCerto.map(x => trEscH(String(x.forma_saipos || '').toLowerCase())).join(', ') + ' já estava certo no Saipos.');
    if (fila.length) caixaAtualVigiar();
  }
  if (P && (P.status === 'PENDENTE' || P.status === 'RODANDO')) caixaAtualVigiar();
  return h;
}
// enquanto houver pedido ou lançamento em andamento, relê o estado a cada 30 s (só o estado, não a tela inteira de dados)
function caixaAtualVigiar() {
  if (CAIXA_ATUAL_VIGIA) return;
  CAIXA_ATUAL_VIGIA = setTimeout(async () => {
    CAIXA_ATUAL_VIGIA = null;
    const H = CAIXA_HELLEN; if (!H || !H.lojas || !H.des) return;
    const un = 'unidade=in.(' + H.lojas.map(u => '"' + encodeURIComponent(u) + '"').join(',') + ')';
    const [a, b] = await Promise.all([
      consultarTudo('caixa_atualizacao_pedido?select=id,unidade,dia,quem,pedido_em,status,terminado_em,resumo&dia=gte.' + H.des + '&' + un + '&order=id').catch(() => null),
      consultarTudo('fin_robo_em_caixa?select=unidade,dia,caixa,forma_saipos,pedido_em,feito_em,resultado,cancelado&dia=gte.' + H.des + '&' + un).catch(() => null)]);
    if (a) CAIXA_ATUAL = a; if (b) CAIXA_ROBO = b;
    caixaRedesenharSeLivre();
  }, 30000);
}
// 18/12/2026 [dono] RETORNO NA HORA (sex 02:43, print do Fechamento de caixas: "essa tela o ideal é atualizar sempre que a ação foi tomada,
// é importante para o usuario sentir que está resolvendo as pendencia, quanto mais mostrarmos pra ele isso acontecendo, melhor, isso vale
// para todas as telas"; caso c193; CHECKLIST-POR-TELA item 13):
// - a linha do dia mostra o que VOCÊ fez hoje ("✓ feito por você HH:MM", do caixa_pendencia_validada já gravado), o que espera o robô
//   ("⏳ robô lança: …") e o que ele já lançou ("✓ lançado HH:MM: …"), lendo vw_caixa_robo_fila (Em caixa + cofre);
// - o contador "N lançamentos na fila do robô" abre a lista desses pedidos (#cxFilaRobo), com o estado de cada um;
// - a fila se relê a cada 60 s e depois de cada ação, sem recarregar a página; só redesenha se mudou e ninguém está digitando;
// - "Tudo resolvido… próxima rodada" diz a hora da próxima rodada.
let CAIXA_FILA = null, CAIXA_FILA_SIG = '', CAIXA_FILA_TIMER = null, CAIXA_FILA_ABERTA = '', CAIXA_FILA_1A = false;
// horário de Curitiba das rodadas de caixa_fechar_dias_regra (pg_cron em UTC: 1,31 10-12 · 31 13 · 31 14 · 1 15 · 1 18); c193 confere
const CAIXA_RODADAS_SP = ['07:01', '07:31', '08:01', '08:31', '09:01', '09:31', '10:31', '11:31', '12:01', '15:01'];
function caixaProximaRodada() {
  const agora = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false });
  const h = CAIXA_RODADAS_SP.find(r => r > agora);
  return h ? 'hoje às ' + h : 'amanhã às ' + CAIXA_RODADAS_SP[0];
}
// redesenha só com a tela do caixa aberta e ninguém digitando (o que foi digitado não se perde); senão tenta no próximo ciclo
function caixaRedesenharSeLivre() {
  if (MODULO_ATUAL !== 'caixa') return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest && a.closest('#view-caixa')) { CAIXA_FILA_SIG = ''; return; }
  renderModuloCaixa();
}
async function caixaFilaCarregar() {
  const H = CAIXA_HELLEN; if (!H || !H.lojas || !H.lojas.length) return;
  const un = 'unidade=in.(' + H.lojas.map(u => '"' + encodeURIComponent(u) + '"').join(',') + ')';
  const L = await consultarTudo('vw_caixa_robo_fila?select=*&' + un + '&order=dia,pedido_em').catch(() => null);
  if (!L) return;
  const sig = JSON.stringify(L.map(x => [x.origem, x.id, x.estado, x.feito_em]));
  const mudou = sig !== CAIXA_FILA_SIG; CAIXA_FILA = L; CAIXA_FILA_SIG = sig;
  if (mudou) caixaRedesenharSeLivre();
}
function caixaFilaVigiar() {
  if (CAIXA_FILA_TIMER) return;
  CAIXA_FILA_TIMER = setInterval(() => { if (MODULO_ATUAL === 'caixa' && !document.hidden) caixaFilaCarregar(); }, 60000);
}
const caixaFilaHm = t => t ? new Date(t).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '';
function caixaFilaNome(x) {
  const R = x.valor == null ? '' : ' R$ ' + fmt(Number(x.valor));
  if (x.origem === 'cofre') return trEscH(String(x.o_que || '').replace(/^Cofre · /, 'cofre: ').split(/ [|(-] /)[0].slice(0, 60)) + R;
  return trEscH(String(x.o_que || '').replace(/^Em caixa · /, 'Em caixa ') + (x.caixa ? ' ' + String(x.caixa).toLowerCase() : '')) + R;
}
const caixaFilaLista = L => L.slice(0, 3).map(caixaFilaNome).join(' · ') + (L.length > 3 ? ` · +${L.length - 3}` : '');
// 18/12/2026 [dono] (sex 12:41, c195: "não gostei desses textos longos coloridos na situação"): a Situação é UMA frase curta —
// "N a decidir" (o est da linha) ou "Resolvido · robô lançando (N)", discreto. A lista de lançamentos fica no clique (faixa da fila do robô).
// O retorno da ação segue (c193): "✓ feito agora" por 5 min e o aviso "✓ resolvido · saiu da lista" quando o dia some.
function caixaRetornoHtml(u, d, semDecisao) {
  const eu = String((typeof rmbSessao === 'function' && rmbSessao() || {}).email || '').toLowerCase();
  const recente = !eu ? null : (CAIXA_VALID || []).filter(v => v.unidade === u && String(v.dia).slice(0, 10) === d && !v.desfeita_em && v.validado_em
    && Date.now() - new Date(v.validado_em).getTime() < 5 * 60000 && String(v.quem || '').toLowerCase() === eu).map(v => v.validado_em).sort().pop();
  const F = (CAIXA_FILA || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === d);
  const fila = F.filter(x => x.estado === 'fila').length, err = F.filter(x => x.estado === 'falhou').length;
  const lin = (cor, tx) => `<div style="font-size:12px;color:${cor};">${tx}</div>`;
  let h = '';
  if (recente) h += lin('var(--farol-ok)', `✓ feito agora (${caixaFilaHm(recente)})`);
  if (err) h += lin('var(--farol-fora)', caixaFilaLink(u, d, `robô não lançou (${err})`));
  else if (semDecisao && fila) h += lin('var(--tx-3)', caixaFilaLink(u, d, `Resolvido · robô lançando (${fila})`));
  return h;
}
// dia que estava "por fechar" e saiu da lista: aviso curto no alto por 10 s (retorno na hora, c193/c195)
let CAIXA_LP_ANTES = null, CAIXA_SAIU = [];
function caixaSaiuDaLista(chaves) {
  const agora = Date.now(), atual = new Set(chaves);
  if (CAIXA_LP_ANTES) CAIXA_LP_ANTES.forEach(k => { if (!atual.has(k) && !CAIXA_SAIU.some(s => s.k === k)) { CAIXA_SAIU.push({ k, t: agora }); setTimeout(() => { CAIXA_SAIU = CAIXA_SAIU.filter(s => Date.now() - s.t < 10000); caixaRedesenharSeLivre(); }, 10500); } });
  CAIXA_SAIU = CAIXA_SAIU.filter(s => agora - s.t < 10000);
  CAIXA_LP_ANTES = atual;
}
function caixaSaiuHtml(nomeLoja) {
  if (!CAIXA_SAIU.length) return '';
  return `<div style="font-size:13px;color:var(--farol-ok);margin:4px 0;">${CAIXA_SAIU.map(s => { const [u, d] = s.k.split('|'); return `✓ ${trEscH(nomeLoja(u))} ${caixaDdm(d)} resolvido · saiu da lista`; }).join(' · ')}</div>`;
}
const caixaFilaLink = (u, dia, html) => `<a href="#cxFilaRobo" title="Ver cada pedido ao robô" style="color:inherit;text-decoration:underline;" onclick="event.preventDefault(); event.stopPropagation(); caixaFilaAbrir('${u}', '${dia}')">${html}</a>`;
function caixaFilaAbrir(u, dia) {
  CAIXA_FILA_ABERTA = u && dia ? u + '|' + dia : '*';
  renderModuloCaixa();
  const el = document.getElementById('cxFilaRobo'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function caixaFilaResumoHtml() {
  const F = CAIXA_FILA || []; if (!F.length) return '';
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const diaSP = t => t ? new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : '';
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u;
  const fila = F.filter(x => x.estado === 'fila'), okHoje = F.filter(x => (x.estado === 'lancado' || x.estado === 'ja_certo') && diaSP(x.feito_em) === hoje);
  const err = F.filter(x => x.estado === 'falhou');
  const filtro = CAIXA_FILA_ABERTA && CAIXA_FILA_ABERTA !== '*' ? CAIXA_FILA_ABERTA.split('|') : null;
  const L = F.filter(x => !filtro || (x.unidade === filtro[0] && String(x.dia).slice(0, 10) === filtro[1]))
    .sort((a, b) => (a.estado === 'fila' ? 0 : 1) - (b.estado === 'fila' ? 0 : 1) || String(a.dia).localeCompare(String(b.dia)));
  const est = x => x.estado === 'fila' ? `<span style="color:var(--farol-perto);">⏳ na fila desde ${caixaDdm(diaSP(x.pedido_em))} ${caixaFilaHm(x.pedido_em)}</span>`
    : x.estado === 'falhou' ? `<span style="color:var(--farol-fora);">✗ não lançou${x.resultado ? ' · ' + trEscH(String(x.resultado).replace(/^FALHOU:\s*/, '').slice(0, 80)) : ''}</span>`
    : x.estado === 'espera' ? '<span style="color:var(--tx-3);">espera a Rede</span>'
    : `<span style="color:var(--farol-ok);">✓ ${x.estado === 'ja_certo' ? 'já estava certo' : 'lançado'} ${caixaDdm(diaSP(x.feito_em))} ${caixaFilaHm(x.feito_em)}</span>`;
  const resumo = [fila.length ? `<b style="color:var(--farol-perto);">⏳ ${fila.length} lançamento${fila.length > 1 ? 's' : ''} na fila do robô</b>` : '<span style="color:var(--farol-ok);">✓ nada na fila do robô</span>',
    okHoje.length ? `<span style="color:var(--farol-ok);">✓ ${okHoje.length} lançado${okHoje.length > 1 ? 's' : ''} hoje</span>` : '',
    err.length ? `<span style="color:var(--farol-fora);">✗ ${err.length} não lançou</span>` : ''].filter(Boolean).join(' · ');
  return `<details id="cxFilaRobo" class="contexto" style="text-align:left;margin:6px 0 8px;"${CAIXA_FILA_ABERTA ? ' open' : ''} ontoggle="CAIXA_FILA_ABERTA = this.open ? (CAIXA_FILA_ABERTA || '*') : ''">
    <summary style="cursor:pointer;">${resumo} <span style="font-size:12px;color:var(--tx-4);">· toque para ver cada pedido · atualiza sozinho a cada minuto</span></summary>
    ${filtro ? `<div style="font-size:12.5px;margin:6px 0;">Só ${nomeLoja(filtro[0])} ${caixaDdm(filtro[1])} · <a href="#cxFilaRobo" onclick="event.preventDefault(); caixaFilaAbrir()">ver todos</a></div>` : ''}
    <table class="cx-grade" style="margin-top:6px;"><thead><tr><th>Dia</th><th>Loja</th><th>O que o robô lança</th><th>Situação</th></tr></thead><tbody>
    ${L.map(x => `<tr><td>${caixaDdm(String(x.dia).slice(0, 10))}</td><td>${nomeLoja(x.unidade)}</td><td>${caixaFilaNome(x)}</td><td>${est(x)}</td></tr>`).join('') || '<tr><td colspan="4">Nada neste dia.</td></tr>'}
    </tbody></table></details>`;
}
// 26/11 18:35 (dono: "no Ahu pode tirar o salão, lá é só o caixa delivery"): loja de um caixa só não mostra o filtro Salão/Delivery
const CAIXA_SO_DELIVERY = new Set(['AHU']);
// 26/11/2026 [dono] (Organizador 11:30: "precisa separar salão e delivery, pensei em botão de filtro logo acima do primeiro quadro"):
// "Todos · Salão · Delivery" filtra a tela inteira (cartões, descontos, Para a Hellen, Últimos 7 dias, Bateu/Pendentes). A contagem
// do cofre é da loja inteira e não se filtra. Item sem frente conhecida aparece nos dois (nunca some por falta de dado).
let CAIXA_VER_CX = '';
// 05/12/2026 [dono] (04/12 16:49: "pra ele não precisa aparecer o caixa do delivery, esse é fechado aqui pelos atendentes do AV, a central
// do delivery é aqui"): login de filial do São Braz (Diego) vê só o Salão; o Delivery do SB fica com a AV e a Hellen (caso c118)
const CAIXA_SB_ABRE_100 = '2026-12-05';
let CAIXA_SO_SALAO = false;
const caixaNaFrente = cx => (!CAIXA_SO_SALAO || cx !== 'DELIVERY') && (!CAIXA_VER_CX || !cx || cx === CAIXA_VER_CX);
const caixaFrenteDoCanal = c => !c ? '' : /SAL|BALC|MESA/i.test(String(c)) ? 'SALÃO' : 'DELIVERY';
function caixaFrenteSel(cx) { CAIXA_VER_CX = cx; renderModuloCaixa(); }
function caixaFrenteHtml() {
  const lj = typeof caixaHellenLojas === 'function' ? caixaHellenLojas() : [];
  if (lj.length && lj.every(u => CAIXA_SO_DELIVERY.has(u))) { CAIXA_VER_CX = ''; return ''; }
  if (CAIXA_SO_SALAO) { CAIXA_VER_CX = ''; return ''; }   // desligado em 04/12 (c124): o Diego vê o Delivery do SB
  const b = (v, t) => `<button class="preset-btn${CAIXA_VER_CX === v ? ' active' : ''}" onclick="caixaFrenteSel('${v}')">${t}</button>`;
  return `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0 8px;"><span style="font-size:12.5px;color:var(--tx-3);">Ver:</span>${b('', 'Todos')}${b('SALÃO', 'Salão')}${b('DELIVERY', 'Delivery')}</div>`;
}
// sem linha na vw_loja_dia_aberto = não se sabe: trata como aberta (nunca esconde dia por falta de dado)
const caixaLojaFechada = (u, dia) => CAIXA_ABERTO[u + '|' + dia] === false;
// DESCONTOS DO DIA ANTERIOR (dono 20:26: "a Hellen verifica os descontos do dia anterior junto com o fechamento do caixa"): bloco próprio,
// logo abaixo dos cartões; só valem de 26/11 em diante (nada antes vira pendência)
const CAIXA_DESC_DESDE = '2026-11-26';
function caixaDescAbertos(u, dia) {
  if (dia < CAIXA_DESC_DESDE) return [];
  const exp = new Set((CAIXA_VALID || []).map(v => v.chave));
  // 27/11 (Financeiro): a API do Saipos não manda quem autorizou o desconto; só "sem motivo" pede explicação
  return ((CAIXA_HELLEN && CAIXA_HELLEN.desc) || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.frente || caixaFrenteDoCanal(x.canal)) && x.alerta_sem_motivo && !exp.has('desc:' + x.id_sale));
}
let CAIXA_DESCDET = {};
// 27/11/2026 [dono] (13:10): CANCELAMENTOS DO DIA ANTERIOR, igual aos descontos: cada um com data e hora, venda, canal, itens, valor
// (TOTAL = total da venda, PARCIAL = itens cancelados, §A17), motivo, quem cancelou e quem autorizou; explicação obrigatória
function caixaCancAbertos(u, dia) {
  if (dia < CAIXA_DESC_DESDE) return [];
  const exp = new Set((CAIXA_VALID || []).map(v => v.chave));
  return ((CAIXA_HELLEN && CAIXA_HELLEN.canc) || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.frente || caixaFrenteDoCanal(x.canal)) && !exp.has(x.chave));
}
function caixaCancelamentosHtml() {
  const H = CAIXA_HELLEN; if (!H || H.erro || !H.lojas || !H.lojas.length) return '';
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), dia = caixaHellenMais(hojeSP, -1);
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u, R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const titulo = `<div class="section-label" style="text-align:left;margin-top:16px;">Cancelamentos do dia anterior (${caixaDdm(dia)})</div>`;
  if (dia < CAIXA_DESC_DESDE) return '';
  return titulo + `<div class="contexto" style="text-align:left;">` + caixaLojasVis().map(u => {
    const C = (H.canc || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.frente || caixaFrenteDoCanal(x.canal)));
    const tot = C.reduce((a, x) => a + Number(x.valor || 0), 0), ab = caixaCancAbertos(u, dia);
    return `<div style="padding:6px 0;border-top:1px solid var(--line);"><b>${nomeLoja(u)}</b> · ${C.length} ${C.length === 1 ? 'cancelamento' : 'cancelamentos'}${C.length ? ' · ' + R(tot) : ''}${ab.length ? '' : ' · <span style="color:var(--farol-ok);">✓ nada a explicar</span>'}</div>`
      + ab.map(x => `<div style="padding:6px 0 6px 12px;border-top:1px dashed var(--line);">
        <div>${trEscH(x.data_hora || '')} · <b>${trEscH(x.ref_venda || 'venda')}</b> · ${trEscH(x.canal || '')} · ${x.tipo_cancelamento === 'PARCIAL' ? 'parcial' : 'total'} <b>${R(x.valor)}</b></div>
        <div style="font-size:12.5px;color:var(--tx-3);">${x.itens ? trEscH(x.itens) + ' · ' : ''}motivo: ${trEscH(x.motivo || 'não informado')} · cancelou: <b>${trEscH(x.quem_cancelou || 'não informado')}</b>${x.autorizou ? ' · autorizou: ' + trEscH(x.autorizou) : ''}</div>
        <div style="display:flex;gap:6px;margin-top:4px;"><input id="cxCx_${trEscH(x.id_sale)}" placeholder="Motivo (obrigatório)" style="flex:1 1 220px;background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;">
        <button class="preset-btn active" onclick="caixaCancExplicar('${trEscH(x.id_sale)}', this)">Gravar</button></div></div>`).join('');
  }).join('') + `</div>`;
}
async function caixaCancExplicar(idSale, bt) {
  const x = ((CAIXA_HELLEN && CAIXA_HELLEN.canc) || []).find(y => String(y.id_sale) === String(idSale)); if (!x) return;
  const ex = (document.getElementById('cxCx_' + idSale) || {}).value || '';
  if (ex.trim().length < 3) return avisoAcao('atencao', '! Informe o motivo do cancelamento.');
  bt.disabled = true; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.unidade, p_dia: String(x.dia).slice(0, 10), p_chave: x.chave, p_bloco: 'cancelamento',
    p_valor: Number(x.valor) || 0, p_explicacao: ex.trim(), p_decisao: 'SEM_EFEITO', p_caixa: x.frente || null, p_responsavel: null,
    p_descricao: 'cancelamento · ' + (x.ref_venda || idSale) });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Gravar'; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaCancExplicar(idSale, bt)); }
  avisoAcao('ok', `✓ Motivo gravado às ${avisoHora()}.`);
  await caixaRecarregarValidadas(); renderModuloCaixa();
}
function caixaDescontosHtml() {
  const H = CAIXA_HELLEN; if (!H || H.erro || !H.lojas || !H.lojas.length) return '';
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), dia = caixaHellenMais(hojeSP, -1);
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u, R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const titulo = `<div class="section-label" style="text-align:left;margin-top:16px;">Descontos do dia anterior (${caixaDdm(dia)})</div>`;
  if (dia < CAIXA_DESC_DESDE) return titulo + `<div class="contexto" style="text-align:left;"><span style="color:var(--tx-4);">a conferência dos descontos começa com os de ${caixaDdm(CAIXA_DESC_DESDE)}</span></div>`;
  return titulo + `<div class="contexto" style="text-align:left;">` + caixaLojasVis().map(u => {
    const D = (H.desc || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.frente || caixaFrenteDoCanal(x.canal)));
    const semMot = D.filter(x => x.alerta_sem_motivo).length, ab = caixaDescAbertos(u, dia);
    return `<div style="padding:6px 0;border-top:1px solid var(--line);"><b>${nomeLoja(u)}</b> · ${D.length} ${D.length === 1 ? 'desconto' : 'descontos'} · sem motivo: ${semMot} · senha: o Saipos não informa${ab.length ? '' : ' · <span style="color:var(--farol-ok);">✓ nada a explicar</span>'}</div>`
      + ab.map(x => { const d = CAIXA_DESCDET[String(x.id_sale)] || {};
        return `<div style="padding:6px 0 6px 12px;border-top:1px dashed var(--line);"><div>${trEscH(d.data_hora || String(x.hora || '').slice(0, 5))} · <b>${trEscH(d.ref_venda || (x.numero ? 'nº ' + x.numero : x.mesa ? 'mesa ' + x.mesa : 'venda'))}</b>${d.canal ? ' · ' + trEscH(d.canal) : ''} · desconto <b>${R(x.desconto)}</b>${d.bruto != null ? ' de ' + R(d.bruto) + ' (pago ' + R(d.total) + ')' : ''} · ${x.alerta_sem_motivo ? 'sem motivo' : trEscH(x.motivo || '')}</div>
        <div style="font-size:12.5px;color:var(--tx-3);">${d.itens ? trEscH(d.itens) + ' · ' : ''}${d.forma_pagamento ? trEscH(d.forma_pagamento) + ' · ' : ''}lançou: <b>${trEscH(d.lancado_por_nome || x.lancado_por || x.quem || 'não registrado')}</b>${d.para_quem ? ' · para: ' + trEscH(d.para_quem) : ''}</div>
        <div style="display:flex;gap:6px;margin-top:4px;"><input id="cxDx_${trEscH(x.id_sale)}" placeholder="Motivo (obrigatório)" style="flex:1 1 220px;background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;">
        <button class="preset-btn active" onclick="caixaDescExplicar('${u.replace(/'/g, "\\'")}', '${dia}', '${trEscH(x.id_sale)}', ${Number(x.desconto) || 0}, this)">Gravar</button></div></div>`; }).join('');
  }).join('') + `</div>`;
}
const CX_DECISOES = [['SOBRA_RECEITA', 'Sobra de caixa (vira receita)'], ['FALTA_DELIVERY', 'Desconto do motoboy em Pagar motoboys'], ['FALTA_DELIVERY_EMPRESA', 'Quebra de caixa (empresa) · Delivery'],
  ['FALTA_SALAO_DESCONTA', 'Desconto do 10%'], ['FALTA_SALAO_NAO_DESCONTA', 'Quebra de caixa (empresa)']];
// 25/11/2026 [dono] (dono 20:48: "a parte dos detalhes de cada dia, com um bloco do resolvidos e pendentes, e o botão da explicação?"):
// o detalhe é sempre o mesmo — Resolvidos (N · R$) recolhido, Pendentes (N) aberto, e em cada pendente o botão "Explicar", que abre a
// explicação, a decisão e Gravar. Nos dias em lote (até 24/11) o detalhe aparece só para leitura, com a marca "fechado em lote".
let CAIXA_LOTE = {};
// 25/11/2026 [dono] (Organizador 21:04; Financeiro 21:50, livro venda-sem-lancamento-aviso-pontual-e-explicacao-opcoes): a explicação
// é por OPÇÕES PRONTAS + "Outro"; cada opção já leva a decisão. "Outro" e toda FALTA pedem texto (mínimo 3 letras).
// 30/11/2026 [dono] ("ok motivos", 13:46; livro chat-frente-financeiro/respostas/caixa-motivos-das-pendencias): "conta junta ou
// dividida" saiu (o sistema casa sozinho, até 4 partes)
const CX_OPC = {
  maq: [['Taxa ou item cobrado na entrega, sem registro', 'SOBRA_RECEITA'], ['Gorjeta', 'SOBRA_RECEITA'],
    ['Venda de outro dia ou loja', 'SEM_EFEITO'], ['Cobrança repetida já devolvida', 'SEM_EFEITO'], ['Outro (escrever)', '*']],
  venda: [['Outra forma de pagamento', 'SEM_EFEITO'], ['Valor digitado diferente na maquininha', 'SEM_EFEITO'],
    ['Venda registrada duas vezes', 'SEM_EFEITO'], ['Cortesia', 'FALTA_SALAO_NAO_DESCONTA'], ['Não foi pago', '#PAGO'], ['Outro (escrever)', '*']] };
const CX_DEC_TODAS = [...CX_DECISOES, ['SEM_EFEITO', 'Sem efeito no caixa']];
// 02/12/2026 [dono] (14:58: "os casos de 10% que foram lançados e não cobrados, devem ser descontados do calculo do 10% da gratificação do
// salão"; Financeiro 15:16): o item taxa: tem dois motivos fixos; o RH lê o motivo (caixa_taxa_nao_cobrada: /10%.*pag/ sem "não" = pago em
// outra forma; o resto desconta da gorjeta). No caixa, os dois são sem efeito: o desconto sai pela gratificação.
CX_OPC.taxa = [['10% não cobrado', 'SEM_EFEITO'], ['10% pago de outro jeito', 'SEM_EFEITO']];
function caixaOpcoes(p) { const c = String(p.chave || ''); return c.startsWith('rede:') || p.tipo === 'maquininha_sem_venda' ? CX_OPC.maq : c.startsWith('taxa:') || p.tipo === 'taxa_servico' ? CX_OPC.taxa : CX_OPC.venda; }
// a decisão de uma opção: '*' = a Hellen escolhe entre todas; '#PAGO' = delivery pede confirmação, salão a Hellen escolhe se desconta
function caixaDecDaOpcao(p, dec) {
  if (dec === '#PAGO') return p.caixa === 'DELIVERY' || p.quem ? 'FALTA_DELIVERY' : '#SALAO';
  return dec;
}
// 26/11/2026 [conserto] (Organizador 12:53, a Hellen não abria o "Explicar"): o mesmo dia aparece em dois lugares (cartão de ontem e
// histórico aberto) e os ids se repetiam; o botão abria o bloco do outro lugar. Agora tudo se acha DENTRO da linha clicada (.cx-pend).
function caixaPendEl(el, idx, pre) { const c = el && el.closest ? el.closest('.cx-pend') : null; return c ? c.querySelector('#' + pre + idx) : document.getElementById(pre + idx); }
function caixaOpcMudou(idx, el) {
  if (!el) { document.querySelectorAll('.cx-pend[data-idx="' + idx + '"]').forEach(c => caixaOpcMudou(idx, c)); return; }
  const P = (CAIXA_PEND_IDX || {})[idx]; if (!P) return;
  const op = caixaPendEl(el, idx, 'cxOp_'), de = caixaPendEl(el, idx, 'cxDe_'), tx = caixaPendEl(el, idx, 'cxEx_'); if (!op || !de || !tx) return;
  const [rot, d0] = caixaOpcoes(P)[Number(op.value)] || [];
  const dec = caixaDecDaOpcao(P, d0);
  const tres = caixaPend3(P);   // 02/12: no salão a decisão é pelos três botões; a lista só diz o que aconteceu
  const lista = tres ? null : dec === '*' ? CX_DEC_TODAS : dec === '#SALAO' ? CX_DECISOES.filter(([v]) => /FALTA_SALAO/.test(v)) : null;
  de.innerHTML = lista ? lista.map(([v, t]) => `<option value="${v}">${t}</option>`).join('') : '';
  de.style.display = lista ? '' : 'none';
  const precisa = !tres && (dec === '*' || dec === '#SALAO' || /^FALTA/.test(dec || ''));
  tx.placeholder = precisa ? 'Motivo (obrigatório)' : 'Detalhe (opcional)';
  tx.style.display = precisa || tx.disabled ? '' : 'none';   // rodada 12: texto só quando a escolha pede (Outro motivo / falta)
  const info = caixaPendEl(el, idx, 'cxDi_');
  if (info) info.textContent = tres || lista ? '' : (CX_DEC_TODAS.find(([v]) => v === dec) || [, ''])[1];
}
let CAIXA_PEND_IDX = {};
// 26/11/2026 [conserto] (dono 14:34: "o Explicar não está funcionando pra Hellen"): a diferença no fechamento do Saipos (dinheiro) não é
// venda — as opções de venda não serviam. Ela abre a janela de quebra/sobra (caixaHellenExplicar), a mesma do "Para você resolver".
// TROCA DE FORMA PELO ROBÔ (30/11/2026 [dono], Financeiro 577fc06): pedido em caixa_troca_forma_pedido; o robô troca no Saipos
// (passo R2h-b). TROCADO/JA_ESTAVA somem na releitura; DUVIDA/NAO_DEU mostram o texto e a escolha volta.
let CAIXA_TFP = [], CAIXA_FORMAS = {}, CAIXA_SUGF = [], CAIXA_CASAUTO = [], CAIXA_CASREGRA = [];
// 14/12/2026 [dono] (11/12 17:14: "o totem aceita debito, credito e PIXQRCode"; caso c162): venda do TOTEM (canal VNDX, numero_pedido
// "TOTEM 78") se identifica por "Totem nn" em toda linha e só oferece as três formas que o totem aceita, com o nome que o Saipos escreve
const CAIXA_TOTEM_FORMAS = [['Débito', 'Débito'], ['Crédito', 'Crédito'], ['Pix QRCode Rede', 'Pix QRCode']];
function caixaTotemDe(id) {
  if (!id) return '';
  const o = ((CAIXA_HELLEN || {}).onl || []).find(x => String(x.id_sale) === String(id)), C = (o && o.numero_pedido) ? null : caixaVendaCampos(id);
  const m = /^totem\s*(\d+)/i.exec(String((o && o.numero_pedido) || (C && C.pedido) || '').trim());
  return m ? 'Totem ' + m[1] : '';
}
// as opções da escolha de forma: venda(s) do totem = só as três; as demais = as formas da loja
function caixaFormaOpcoes(u, dia, antes, ids, sug) {
  const tot = ids.length > 0 && ids.every(caixaTotemDe);
  return (tot ? CAIXA_TOTEM_FORMAS : caixaFormasDoDia(u, dia).map(f => [f, f])).filter(([f]) => f !== antes)
    .map(([f, t]) => `<option value="${trEscH(f)}"${f === sug ? ' selected' : ''}>${trEscH(t)}</option>`).join('');
}
// 14/12/2026 [dono]: "pagamento online" com a forma errada é LINHA da grade única (Faltou: não há passada com essa venda), nunca um bloco
// solto em cima do dia. Fora dela: a troca que o robô já assumiu (FORMA_TROCADA, caso c160) e a que alguém já pediu — as duas em Resolvidas.
// Dia sem a Rede inteira também não aparece (dia_pronto vem do banco, mesma régua do c161)
function caixaOnlinePend(u, dia) {
  const H = CAIXA_HELLEN; if (!H || H.erro || !H.trs) return [];
  return caixaHellenItens().filter(x => x.bloco === 'online' && x.canal_ok === false && x.dia_pronto && x.id_sale && x.u === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.caixa)).filter(x => {
    const P = (CAIXA_TFP || []).filter(t => String(t.id_sale) === String(x.id_sale) && Number(t.seq) === Number(x.seq)), ult = P.slice(-1)[0];
    return !P.some(t => t.motivo === 'FORMA_TROCADA') && (!ult || caixaTfpNaoFeito(ult)); });
}
function caixaOnlineLinhas(L) {
  return L.map(x => { const G = caixaGradeVenda(x.id_sale, x.venda), tot = caixaTotemDe(x.id_sale), dlv = x.caixa === 'DELIVERY', setor = dlv ? 'delivery' : 'salão';
    return caixaGradeLinha({ id: x.id_sale, dlv: dlv, hora: trEscH(caixaHoraPaga(x.id_sale) || x.hora) + caixaHorasSub(x.id_sale), mesa: G.mesa, garcom: G.garcom, itens: G.itens,
      reg: `<b>R$ ${fmt(Math.abs(Number(x.valor || 0)))}</b>${caixaGradeSub(trEscH(x.tipo))}`, pas: '', dif: caixaGradeDif(x.valor, false),
      oque: tot ? `${tot} registrado como ${trEscH(x.tipo)}. O totem só recebe em débito, crédito ou Pix QRCode.` : `Registrado como ${trEscH(x.tipo)}, mas a venda não é desse canal.`,
      onde: `maquininha do ${setor} · Venda no Saipos`, acao: caixaGradeBtDecidir('Escolher a forma') },
      caixaGradeExp(caixaTfpHtml({ u: x.u, dia: x.dia, caixa: x.caixa, id_sale: x.id_sale, seq: x.seq, valor: x.valor, antes: x.tipo, motivo: 'ONLINE' }))); }).join('');
}
function caixaFormasDoDia(u, dia) {
  if ((CAIXA_FORMAS[u] || []).length) return CAIXA_FORMAS[u].slice().sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const H = CAIXA_HELLEN || {};
  const fs = new Set((H.trs || []).filter(t => t.unidade === u && String(t.dia).slice(0, 10) === dia && t.origem === 'SAIPOS' && t.detalhe).map(t => String(t.detalhe).replace(' (hora da entrega)', '')));
  ['Dinheiro', 'Pix CNPJ', 'Pix QRCode Rede', 'Pago IFood Online', 'Pago Site Online', 'Pago Online', 'Voucher iFood'].forEach(f => fs.add(f));   // nomes como o Saipos escreve (vw_saipos_pagamentos.tipo)
  return [...fs].filter(f => !/pendente/i.test(f)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
function caixaTfpHtml(o) {
  const P = (CAIXA_TFP || []).filter(x => String(x.id_sale) === String(o.id_sale) && (o.motivo === 'PENDENTE' ? x.motivo === 'PENDENTE' : Number(x.seq) === Number(o.seq))).slice(-1)[0];
  const hh = t => t ? new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
  if (P && !P.feito_em) return `<div style="font-size:12.5px;margin-top:4px;color:var(--farol-perto);">Troca solicitada em ${hh(P.pedido_em)}: ${trEscH(P.forma_antes || '')} → <b>${trEscH(P.forma_nova)}</b>. <a href="javascript:void(0)" onclick="caixaTfpCancelar(${Number(P.id)})" style="color:var(--tx-4);margin-left:6px;">Cancelar pedido</a></div>`;
  if (P && /TROCADO|JA_ESTAVA/.test(P.resultado || '')) return `<div style="font-size:12.5px;margin-top:4px;color:var(--farol-ok);">Forma alterada para ${trEscH(P.forma_nova)} em ${hh(P.feito_em)}.</div>`;
  const volta = P ? `<div style="font-size:12.5px;margin-top:4px;color:var(--farol-fora);">Não foi possível trocar a forma: ${trEscH(P.resultado || '')}.</div>` : '';
  const k = 'cxTfp_' + o.id_sale + '_' + (o.seq == null ? 'p' : o.seq);
  const sel = 'background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;';
  return volta + `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px;" onclick="event.stopPropagation()">
    <select id="${k}" style="${sel}"><option value="">Forma de pagamento</option>${caixaFormaOpcoes(o.u, o.dia, o.antes, [o.id_sale])}</select>
    <button class="preset-btn active" onclick='caixaTfpPedir(${trEscH(JSON.stringify(o))}, "${k}")'>Pedir troca no Saipos</button></div>`;
}
async function caixaTfpPedir(o, k) {
  const f = (document.getElementById(k) || {}).value || '';
  if (!f) return avisoAcao('atencao', '! Escolha a forma de pagamento.');
  const s = rmbSessao() || {};
  avisoAcao('enviando', 'Enviando pedido…');
  try { await rmbGarantirTokenValido(); } catch (e) {}
  // 30/11 (Financeiro): a venda Pendente é um pagamento do tipo "Pendente", com seq; seq nulo só para venda sem pagamento nenhum
  if (o.motivo === 'PENDENTE' && o.seq == null) {
    try { const L = await consultarTudo(`vw_saipos_pagamentos?select=seq&id_sale=eq.${Number(o.id_sale)}&tipo=eq.Pendente&limit=1`); if (L && L[0] && L[0].seq != null) o.seq = L[0].seq; } catch (e) {}
  }
  const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_troca_forma_pedido`, { method: 'POST', headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({ unidade: o.u, dia: o.dia, caixa: o.caixa || null, id_sale: Number(o.id_sale), seq: o.seq == null ? null : Number(o.seq), valor: Number(o.valor) || 0,
      forma_antes: o.antes || 'Pendente', forma_nova: f, motivo: o.motivo, quem: s.email }) });
  if (!r.ok) { const e = await trErroDe(r); return avisoAcao('erro', /duplicate|unique/i.test(e) ? '✗ Já existe um pedido para esta venda.' : /permission|policy|denied/i.test(e) ? '✗ Sua conta não pode pedir trocas nesta loja. Fale com o dono.' : `✗ Não foi possível pedir a troca: ${e}.`); }
  avisoAcao('ok', `✓ Troca para ${f} solicitada às ${avisoHora()}.`);
  await caixaTfpReler();
}
async function caixaTfpCancelar(id) {
  avisoAcao('enviando', 'Cancelando pedido…');
  const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_troca_forma_pedido?id=eq.${id}&feito_em=is.null`, { method: 'PATCH', headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify({ cancelado: true }) });
  if (!r.ok) return avisoAcao('erro', '✗ Não foi possível cancelar: ' + await trErroDe(r));
  avisoAcao('ok', `✓ Pedido cancelado às ${avisoHora()}.`);
  await caixaTfpReler();
}
async function caixaTfpReler() {
  const H = CAIXA_HELLEN || {}; if (!H.lojas) return;
  const un = 'unidade=in.(' + H.lojas.map(u => '"' + encodeURIComponent(u) + '"').join(',') + ')';
  CAIXA_TFP = await consultarTudo('caixa_troca_forma_pedido?select=*&cancelado=is.false&dia=gte.' + H.des + '&' + un + '&order=pedido_em').catch(() => CAIXA_TFP);
  renderModuloCaixa();
}
function caixaPendRow(p, idx, lote) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  CAIXA_PEND_IDX[idx] = p;
  p = Object.assign({}, p, { hora: caixaHoraPaga(caixaIdDaChave(p.chave)) || p.hora });   // 03/12 (r9): hora do pagamento no Saipos
  const ops = caixaOpcoes(p);
  setTimeout(() => caixaOpcMudou(idx), 0);
  const X = CAIXA_CTX[p.u + '|' + p.dia + '|' + p.chave] || {}, hS = h0 => h0 || '—';
  // 02/12 22:4x [dono] (regra-mãe 22:21): par venda × passada com valor diferente é o BANCO que forma (regra 4d 'dif:', 10% 'taxa:');
  // a tela só mostra o que o banco gravou: quem/mesa e "registrado R$ x · passou R$ y"
  const parB = /^(dif|taxa):/.test(String(p.chave || '')) ? String(p.det || '').replace(/(\d)\.(\d\d)\b/g, '$1,$2') : '';
  const quemV = [X.mesa ? 'mesa ' + X.mesa : '', X.comanda ? 'comanda ' + X.comanda : '', !X.mesa && !X.comanda ? p.venda : '', X.garcom ? 'garçom ' + X.garcom : ''].filter(Boolean).join(' · ') || 'venda';
  const linha = !p.tipo ? null : parB ? `<b>${trEscH(hS(p.hora))}</b> · ${trEscH(quemV)} · <b>${R(p.valor)}</b><br><span style="font-size:12px;color:var(--tx-3);">${trEscH(parB)}</span>`
    : p.tipo === 'maquininha_sem_venda'
    ? `<b>${trEscH(hS(p.hora))}</b> · <b>${R(p.valor)}</b> · ${trEscH(p.forma || '')} · ${trEscH(X.terminal_setor || p.caixa || '')}`
    : `<b>${trEscH(hS(p.hora))}</b> · ${trEscH([X.mesa ? 'mesa ' + X.mesa : '', X.comanda ? 'comanda ' + X.comanda : '', !X.mesa && !X.comanda ? p.venda : '', X.garcom ? 'garçom ' + X.garcom : ''].filter(Boolean).join(' · ') || 'venda')} · <b>${R(p.valor)}</b> · ${trEscH(p.forma || '')}${X.itens ? `<br><span style="font-size:12px;color:var(--tx-4);">${trEscH(X.itens)}</span>` : ''}`;
  return `<div class="cx-pend" data-idx="${idx}" style="padding:8px 0;border-top:1px dashed var(--line);">
    <div style="display:flex;gap:10px;align-items:center;justify-content:space-between;"><span>${linha !== null ? linha + '</span><span style="display:none;">' : ''}<b>${trEscH(p.hora || '')}</b> · ${String(p.chave || '').startsWith('rede:') ? 'maquininha' : trEscH(p.venda || 'venda')} · ${trEscH(p.forma || '')} · <b>${R(p.valor)}</b>
      <span style="font-size:12.5px;color:var(--tx-3);"> — ${trEscH(p.leitura || '')}</span>${p.detalhe ? `<br><span style="font-size:12px;color:var(--tx-4);">${trEscH(p.detalhe)}</span>` : ''}${p.pendente && !lote && caixaIdDaChave(p.chave) ? caixaTfpHtml({ u: p.u, dia: p.dia, caixa: p.caixa, id_sale: caixaIdDaChave(p.chave), seq: null, valor: p.valor, antes: 'Pendente', motivo: 'PENDENTE' }) : ''}</span>
      ${p.bloco === 'difsaipos' && !lote ? `<button class="preset-btn" onclick="caixaHellenExplicar(${idx})">Explicar</button>` : `<button class="preset-btn" onclick="const d=this.closest('.cx-pend').querySelector('.cx-exp'); d.style.display = d.style.display === 'none' ? '' : 'none';">Explicar</button>`}</div>
    ${p.tipo ? '' : caixaLadosHtml(p)}
    <div id="cxExp_${idx}" class="cx-exp" style="display:none;margin-top:6px;">${caixaPendExpHtml(p, idx, lote, ops)}</div></div>`;
}
// o bloco que decide a pendência (opção, destino, detalhe e Gravar / três botões do salão) — o mesmo na linha antiga e na grade
function caixaPendExpHtml(p, idx, lote, ops) {
  ops = ops || caixaOpcoes(p);
  return `
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        ${!lote && caixaDlvNaoCobrou(p) ? `<div style="flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;"><span style="font-size:12.5px;color:var(--tx-3);">Não achamos a cobrança na maquininha nem em Pagar motoboys › Maquininha do dia.</span>${caixaPend3Bts(idx)}</div>` : ''}
        ${lote || caixaDlvNaoCobrou(p) ? '' : `<div class="cx-opbts" style="flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;"><span style="font-size:12.5px;color:var(--tx-3);">O que aconteceu?</span>${ops.map(([t], j) => `<button class="preset-btn cx-opb" style="margin:1px 0;" onclick="caixaOpcBotao('${idx}', ${j}, this)">${trEscH(/^Outro/.test(t) ? 'Outro motivo (escrever)' : t)}</button>`).join('')}</div>`}
        <select id="cxOp_${idx}" ${lote ? 'disabled' : ''} onchange="caixaOpcMudou('${idx}', this)" style="${lote ? '' : 'display:none;'}background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;">${ops.map(([t], j) => `<option value="${j}"${p.digitado && /Valor digitado diferente/.test(t) ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <select id="cxDe_${idx}" ${lote ? 'disabled' : ''} style="display:none;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;"></select>
        <span id="cxDi_${idx}" style="font-size:12px;color:var(--tx-4);"></span>
        <input id="cxEx_${idx}" placeholder="Detalhe (opcional)" ${lote ? 'disabled' : ''} style="${lote ? '' : 'display:none;'}flex:1 1 200px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;">
        ${lote ? '<span style="color:var(--tx-4);font-size:12.5px;">Fechado em lote pelo dono · Somente consulta</span>' : caixaDlvNaoCobrou(p) ? '' : `<span id="cxPasso_${idx}" style="display:none;">${caixaPend3(p) ? caixaPend3Bts(idx)
          : `<button class="preset-btn active" onclick="caixaDecidir('${idx}', this)">Gravar</button>`}</span>`}
        ${!lote && caixaEntrouPode(p) ? caixaEntrouBts(idx) : ''}</div>`;
}
// 18/12/2026 [dono] (17/12 19:35 e 18/12 01:06; proposta contexto/propostas-telas/2026-12-18-caixa-isso-entrou.md; caso c192): a Hellen aponta
// a entrada ("Isso entrou, está aqui") ou diz que é regra nova; a linha sai da lista e o par vira CASO (caixa_barreira_caso), que o Claude do
// Fabio transforma em regra no banco com o caso real no teste (contexto/fichas/caixa-como-corrigir-regra.md). Quem lista e grava é o banco.
function caixaDiaUtilMais(dia, n) {
  const d = new Date(dia + 'T12:00:00'); let k = 0;
  while (k < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) k++; }
  return d.toISOString().slice(0, 10);
}
const caixaEntrouPode = p => caixaPodeConfirmar() && /^(venda_sem_maquininha|pix_sem_banco|maquininha_sem_venda|vale_aguardando)$/.test(p.tipo || '') && !/^(dif|taxa):/.test(String(p.chave || ''));
const caixaEntrouBts = idx => `<div class="cx-entrou" style="flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
  <button class="preset-btn" onclick="caixaEntrouAbrir('${idx}', this)">Isso entrou, está aqui</button>
  <button class="preset-btn" onclick="caixaRegraNovaAbrir('${idx}', this)">Isto é regra nova</button>
  <div class="cx-entrou-passo" style="flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;"></div></div>`;
async function caixaEntrouAbrir(idx, bt) {
  const p = (CAIXA_PEND_IDX || {})[idx]; if (!p) return;
  const passo = bt.parentElement.querySelector('.cx-entrou-passo');
  bt.disabled = true; passo.innerHTML = '<span style="font-size:12.5px;color:var(--tx-3);">Procurando as entradas sem dono…</span>';
  const r = await trRpcSeguro('caixa_entradas_sem_dono', { p_unidade: p.u, p_dia: p.dia, p_chave: p.chave });
  bt.disabled = false;
  if (!r.ok) { passo.innerHTML = ''; return avisoAcao('erro', '✗ Não foi possível listar: ' + (await trErroDe(r)), () => caixaEntrouAbrir(idx, bt)); }
  const L = ((await r.json()) || {}).entradas || [];
  if (!L.length) { passo.innerHTML = '<span style="font-size:12.5px;color:var(--tx-3);">Nenhuma entrada sem dono perto deste valor. Se você sabe a regra, use "Isto é regra nova".</span>'; return; }
  passo.innerHTML = `<span style="font-size:12.5px;color:var(--tx-3);">Qual entrada é esta?</span>
    <select class="cx-entrou-sel" style="flex:1 1 260px;background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;">${L.map(e => `<option value="${trEscH(e.id)}">${trEscH(e.txt)}</option>`).join('')}</select>
    <input class="cx-entrou-obs" placeholder="Detalhe (opcional)" style="flex:1 1 200px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;">
    <button class="preset-btn active" onclick="caixaEntrouGravar('${idx}', this)">Gravar</button>`;
}
function caixaRegraNovaAbrir(idx, bt) {
  const passo = bt.parentElement.querySelector('.cx-entrou-passo');
  passo.innerHTML = `<input class="cx-entrou-obs" placeholder="A regra em uma frase (ex.: o motoboy passa o vale no dia seguinte)" style="flex:1 1 320px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;color:var(--tx-1);padding:6px;">
    <button class="preset-btn active" onclick="caixaEntrouGravar('${idx}', this, true)">Gravar</button>`;
}
async function caixaEntrouGravar(idx, bt, regra) {
  const p = (CAIXA_PEND_IDX || {})[idx]; if (!p) return;
  const passo = bt.closest('.cx-entrou-passo'), sel = passo.querySelector('.cx-entrou-sel'), obs = passo.querySelector('.cx-entrou-obs');
  if (regra && (!obs || obs.value.trim().length < 5)) return avisoAcao('atencao', 'Escreva a regra em uma frase.');
  bt.disabled = true; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_isso_entrou', { p_unidade: p.u, p_dia: p.dia, p_chave: p.chave, p_entrada: regra ? 'REGRA_NOVA' : sel.value, p_obs: obs ? obs.value.trim() : null });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Gravar'; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaEntrouGravar(idx, bt, regra)); }
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}. A linha saiu da lista e o caso foi para o Fabio virar regra.`);
  await renderModuloCaixa();
}
// rodada 12 (dono 03/12 03:12: "vamos padronizar ... com os botões já pré definidos"): o que aconteceu é um BOTÃO; a escolha que já
// diz o destino grava num clique; a que pede decisão abre o passo seguinte (os três botões do salão ou a decisão); texto só em "Outro motivo"
function caixaOpcBotao(idx, j, b) {
  const c = b.closest('.cx-pend') || b.closest('div').parentElement, op = caixaPendEl(b, idx, 'cxOp_'), P = (CAIXA_PEND_IDX || {})[idx];
  if (!op || !P) return;
  op.value = String(j);
  (b.parentElement.querySelectorAll('.cx-opb') || []).forEach(x => x.classList.toggle('active', x === b));
  caixaOpcMudou(idx, c);
  const [, d0] = caixaOpcoes(P)[j] || [], dec = caixaDecDaOpcao(P, d0), tres = caixaPend3(P);
  const passo = caixaPendEl(b, idx, 'cxPasso_');
  if (!tres && dec && dec !== '*' && dec !== '#SALAO' && !/^FALTA/.test(dec)) { if (passo) passo.style.display = 'none'; return caixaDecidir(idx, b); }   // um clique
  if (passo) passo.style.display = '';
}
// 02/12/2026 [dono] (23:17, rodada 1 de contexto/ajustes/caixa.md: "os detalhes do pendências pode ser no mesmo formato que está trazendo
// no fiado, com campos que detalhem a venda"): as pendências do BANCO viram grade — uma linha por item, colunas, o botão na última.
// Cada item é um <tbody class="cx-pend">: a linha e, embaixo, o detalhe que decide (só a linha azul, fundo preto).
function caixaPendCtx(p) {
  const kb = p.u + '|' + p.dia + '|', ch = String(p.chave || ''), dv = ch.startsWith('dif:') ? ch.split(':') : null;
  return CAIXA_CTX[kb + ch] || (dv ? Object.assign({}, Object.values(CAIXA_CTX).find(x => kb.startsWith(x.unidade + '|' + String(x.dia).slice(0, 10) + '|') && String(x.id_sale) === dv[1]) || {},
    ...Object.entries(CAIXA_CTX).filter(([k]) => k === kb + 'rede:' + dv.slice(2).join(':')).map(([, x]) => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null)))) : {});
}
// 02/12/2026 [dono] (rodada 4, 23:48: "os detalhes têm que deixar claro por usuário a que se refere a pendência pra ele poder
// explicar e saber onde verificar"): toda linha do quadro 1 diz o que é, em frase curta, e onde conferir
function caixaExtratoDe(u) { return 'extrato do Itaú de ' + ({ 'AGUA VERDE': 'Água Verde', 'AHU': 'Ahú', 'SÃO BRAZ': 'São Braz', 'SAO BRAZ': 'São Braz' }[u] || u); }
function caixaFechOqueOnde(x) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), f = String(x.forma || ''), setor = x.caixa === 'SALÃO' ? 'salão' : 'delivery';
  const oq = Number(x.saldo) < 0 ? `${f} de ${R(x.saldo)} no Saipos, sem o valor recebido.` : `Entrou ${R(x.saldo)} a mais em ${f}.`;
  const on = /pix/i.test(f) && !/rede/i.test(f) ? `${caixaExtratoDe(x.unidade)} · Venda no Saipos (${setor})`
    : /^(pendente|pagamento não cadastrado)$/i.test(f) ? `Venda no Saipos (${setor}) · maquininha do ${setor}`
    : /pluxee|sodexo|alelo|ticket|vr\b|flash|ifood/i.test(f) ? `portal ${f} · Venda no Saipos (${setor})` : `maquininha do ${setor} · Venda no Saipos`;
  return [oq, on];
}
// "passou R$ 133.93 (Pix na maquininha … às 23:28), registrado R$ 143.02 (Pix QRCode Rede): …" → os dois lados, com vírgula
function caixaTaxaLados(det) {
  const m = /passou R\$ ([\d.,]+) \((.*?)\), registrado R\$ ([\d.,]+) \((.*?)\):/.exec(String(det || '')); if (!m) return null;
  const n = v => fmt(Number(/,/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v));
  return { pas: n(m[1]), pasTxt: m[2], reg: n(m[3]), regTxt: m[4] };
}
function caixaPendOqueOnde(p, X) {
  // regra 1d (dono 03/12 01:59): mais de uma entrada do mesmo valor — segue pendência, com as candidatas em "Onde conferir"
  if (p.candidatas) { const r0 = caixaPendOqueOnde({ ...p, candidatas: '' }, X); return [r0[0] + ' Há mais de um pagamento de R$ ' + fmt(Math.abs(Number(p.valor || 0))) + '. Confira a forma de pagamento.', r0[1] + ' · candidatas: ' + p.candidatas]; }
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), ch = String(p.chave || ''), f = String(p.forma || '').trim();
  const setor = (X.terminal_setor || p.caixa) === 'SALÃO' ? 'salão' : 'delivery';
  const ref = caixaLinhaCampos(p, X).mesaComanda;   // rodada 8: a mesma referência da coluna Mesa / comanda
  const venda = 'Venda no Saipos' + (ref ? ': ' + ref : '');
  const maq = 'maquininha ' + (X.terminal ? X.terminal + ' do ' : 'do ') + setor;
  // 03/12 (conferência no Chrome, AV 30/11 pedido 1288): par com valor diferente vem antes — há venda, o valor é que não bate
  if (ch.startsWith('dif:') || /^registrado /.test(String(p.det || ''))) { const [a1, b1] = String(p.det || '').split(' · passou ');
    const va = (/R\$ ([\d.,]+)/.exec(a1 || '') || [])[1], vb = (/R\$ ([\d.,]+)/.exec(b1 || '') || [])[1], fa = String((/\((.*?)(?: às [\d:]+)?\)\s*$/.exec(a1 || '') || [])[1] || '').replace(' (hora da entrega)', '');   // r9: 'Débito (hora da entrega)' quebrava o parêntese
    // rodada 8 (dono 03/12 00:23): "Venda de R$ 30,80 (Master crédito) passou R$ 35,00 na maquininha — R$ 4,20 a mais"
    return [va && vb ? `Venda de ${R(parseFloat(va.replace(',', '.')))}${fa ? ' (' + fa + ')' : ''} passou ${R(parseFloat(vb.replace(',', '.')))} na maquininha — ${R(p.valor)} a ${p.tipo === 'maquininha_sem_venda' ? 'mais' : 'menos'}` : `A venda e a passada não batem: diferença de ${R(p.valor)}`, venda + ' · ' + maq]; }
  // rodada 11 (dono 03/12 02:09: "para que possamos cobrar quem fez"): data, hora e maquininha da passada sem venda
  if (ch.startsWith('rede:') || p.tipo === 'maquininha_sem_venda') { const hh = String(p.hora || '').slice(0, 5), dd = new Date(String(p.origem || p.dia || '').slice(0, 10) + 'T12:00:00');
    if (hh && hh < '10:00') dd.setDate(dd.getDate() + 1);   // madrugada: a passada é do dia seguinte no calendário
    const dt = isNaN(dd) ? '' : ' em ' + String(dd.getDate()).padStart(2, '0') + '/' + String(dd.getMonth() + 1).padStart(2, '0') + (hh ? ' às ' + hh : '');
    return [`${R(p.valor)}${f ? ' em ' + f : ''} na maquininha ${(t => t ? t + ' ' : '')(X.terminal || (/ · terminal (\S+)/.exec(String(p.det || '')) || [])[1])}do ${setor}${dt}, sem venda no Saipos.`, maq + ' · vendas do Saipos no horário']; }
  const tx = p.tipo === 'taxa_servico' ? caixaTaxaLados(p.det) : null;
  if (tx) return [`Conta de R$ ${tx.reg} cobrada sem os 10%: passou R$ ${tx.pas}. Faltou ${R(p.valor)}.`, venda + ' · ' + maq];
  if (p.tipo === 'taxa_servico') return [`Taxa de serviço de ${R(p.valor)} sem registro na maquininha.`, venda];
  if (/pix/i.test(f) && !/rede/i.test(f)) return [`${f} de ${R(p.valor)} no Saipos, sem crédito no ${caixaExtratoDe(p.u)}.`, caixaExtratoDe(p.u) + ' · ' + venda];
  // r15c: no delivery a venda que não passou é, quase sempre, o motoboy que não cobrou — a frase diz com quem confirmar (se não cobrou → Pagar motoboys, r14)
  const mb = setor === 'delivery' ? caixaMotoboyDe(caixaIdDaChave(p.chave)) : '';
  // r16 (dono 16:43): não passou na maquininha nem na Maquininha do dia = o motoboy não cobrou (certeza); a Hellen decide: desconto ou empresa
  if (mb) return [`Venda de ${R(p.valor)} registrada${f ? ' como ' + f : ''} — o motoboy ${mb} não cobrou (não passou na maquininha nem na Maquininha do dia)`, venda + ' · Pagar motoboys › Maquininha do dia'];
  return [`Venda de ${R(p.valor)}${f ? ' em ' + f : ''} no Saipos, sem registro na maquininha.`, venda + ' · ' + maq];
}
// 15/12/2026 [dono] (15:57: "corrige essa tabulação do fechamento de caixas, deixa tudo na tela inicial, sem a rolagem horizontal, ajusta os
// botões também ... um botão no fim que abre a linha com os botões de ações"): 5 colunas em % (cabem em 1366 px), sem min-width; caso c179
const CX_PEND_COLS = '<colgroup>' + [19, 21, 19, 30, 11].map(w => `<col style="width:${w}%;">`).join('') + '</colgroup>';
// ⛔ GRADE ÚNICA (rodada 12, dono 03/12 03:18: "as grades de pendencias tem que ser iguais em todos os caixas e linhas, garante a
// padronização" — 3ª vez que pede): TODO bloco de pendência (Sobrou, Faltou, formas do fechamento — Pix CNPJ, Pix QR, vale, Pendente,
// Pagamento não cadastrado —, troca de forma, Fiado, Descontos, Cancelamentos, salão e delivery, 3 lojas) usa caixaGrade + caixaGradeLinha:
// as mesmas 10 colunas, na mesma ordem e largura; coluna que não se aplica = "—", no lugar. O teste c59 barra qualquer outro cabeçalho.
// 15/12 (dono 15:57): os mesmos 10 campos em 5 colunas — hora · mesa · garçom juntos; Saipos · maquininha · diferença juntos; o que é com onde conferir
const CX_PEND_TH = ['Hora · Mesa · Garçom', 'Itens', 'Saipos · Maquininha · Diferença', 'O que é · Onde conferir', ''];
const CX_PEND_NCOL = 5;
const CX_TRACO = '<span style="color:var(--tx-4);">—</span>';
// r17 (dono 03/12 17:33): a 3ª coluna se chama MOTOBOY na grade do delivery (as linhas marcam o setor; grade com os dois = "Garçom / Motoboy")
const caixaGradeTh3 = corpo => { const d = /data-setor="DELIVERY"/.test(corpo), sl = /data-setor="SALAO"/.test(corpo); return d && !sl ? 'Motoboy' : d ? 'Garçom / Motoboy' : 'Garçom'; };
function caixaGrade(corpo) {
  const th = CX_PEND_TH.map(t => t.replace('Garçom', caixaGradeTh3(corpo)));
  return `<div class="cx-pend-wrap"><table class="cx-pend-grade">${CX_PEND_COLS}<thead><tr>${th.map(t => `<th>${t}</th>`).join('')}</tr></thead>${corpo}</table></div>`;
}
// r16 (dono 03/12 16:40: "tem que padronizar as informações que vem nas grades, mesmo padrão para todas as linhas"): toda linha de toda
// grade passa por aqui — GARÇOM sem dado = "—" (nunca "…"); ITENS idem; REGISTRADO e PASSOU com o nome da forma do mesmo jeito
// ("Vr (hora da entrega)" = "Vale (VR)", sem "(hora da entrega)"); PASSOU NA MAQUININHA vazio = "nada na maquininha" (nunca "—") (caso c81)
const CX_NADA_MAQ = '<span style="color:var(--tx-4);">Sem registro na maquininha</span>';
const caixaGradeTxt = x => String(x == null ? '' : x).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
const caixaGradeVazio = x => /^(|—|-|…|\.\.\.)$/.test(caixaGradeTxt(x));
const caixaGradeForma = x => x == null ? x : String(x).replace(/\bV[Rr] \(hora da entrega\)/g, 'Vale (VR)').replace(/ \(hora da entrega\)/g, '')
  .replace(/(^|>|· |\()(?<!Vale \()V[Rr](?=$|<| ·|\)| às)/g, '$1Vale (VR)');
function caixaGradeNorm(c) {
  return Object.assign({}, c, { garcom: caixaGradeVazio(c.garcom) ? '' : c.garcom, itens: caixaGradeVazio(c.itens) ? '' : c.itens,
    reg: caixaGradeForma(c.reg), pas: caixaGradeVazio(c.pas) ? CX_NADA_MAQ : caixaGradeForma(c.pas) });
}
// uma linha da grade (c = { hora, mesa, garcom, itens, reg, pas, dif, oque, onde, acao }, já em HTML); extra = a linha escondida que decide
function caixaGradeLinha(c, extra, attrs) {
  // r17: linha do delivery (c.dlv) = o motoboy da entrega na 3ª coluna; o que estava ali (quem lançou/deu/cancelou, consumidor) desce para baixo
  if (c.dlv != null) {
    attrs = (attrs || '') + (c.dlv ? ' data-setor="DELIVERY"' : ' data-setor="SALAO"');
    if (c.dlv) c = Object.assign({}, c, { garcom: caixaMotoboyCel(c.id) + (caixaGradeVazio(c.garcom) ? '' : caixaGradeSub(c.garcom)) });
  }
  c = caixaGradeNorm(c);
  const v = x => x == null || x === '' ? CX_TRACO : x;
  // 15/12 (dono 15:57): itens curtos na linha (2), o resto na linha que o "Resolver ›" abre
  const its = String(c.itens || '').match(/<div[^>]*>.*?<\/div>/g) || [], corta = its.length > 2 && its.join('') === String(c.itens);
  const itensCel = corta ? its.slice(0, 2).join('') + `<a href="#" class="cx-it-mais" onclick="caixaGradeResolver(this, true); return false;">+ ${its.length - 2} ${its.length - 2 > 1 ? 'itens' : 'item'}</a>` : v(c.itens);
  // os botões da linha vão para a linha de ações; o botão que só abria o detalhe (Decidir, O que aconteceu?) vira o próprio "Resolver ›"
  const acao = String(c.acao || ''), abreExp = acao.search(CX_TG) >= 0, acaoSem = acao.replace(CX_TG, '').trim();
  const temBt = /<button|<select|<input/.test(acaoSem), resolver = temBt || abreExp;
  const fim = resolver ? (temBt ? '' : acaoSem) + `<button class="preset-btn cx-resolver" onclick="caixaGradeResolver(this)">Resolver ›</button>` : v(acaoSem);
  const acoes = temBt || corta ? `<tr class="cx-acoes" style="display:none;"><td colspan="${CX_PEND_NCOL}" class="det-aberto" style="white-space:normal;"><div class="det-painel">`
    + (temBt ? `<div class="cx-acoes-bts">${acaoSem}</div>` : '') + (corta ? `<div class="cx-acoes-itens"><span style="font-size:12px;color:var(--tx-3);">Todos os itens</span>${c.itens}</div>` : '') + '</div></td></tr>' : '';
  const rot = t => `<span class="cx-rot">${t}</span>`;
  return `<tbody class="cx-pend"${attrs || ''}${abreExp ? ' data-exp="1"' : ''}><tr${c.trAttrs || ''}><td class="cx-c1" style="white-space:normal;overflow-wrap:anywhere;"><div class="cx-hora">${v(c.hora)}</div><div class="cx-mesa">${v(c.mesa)}</div><div class="cx-g3" style="white-space:nowrap;">${v(c.garcom)}</div></td>
    <td class="cx-itens" style="white-space:normal;">${itensCel}</td><td class="cx-vals"><div>${rot('Saipos')}${v(c.reg)}</div><div>${rot('Maquininha')}${v(c.pas)}</div><div class="cx-dif">${rot('Diferença')}${v(c.dif)}</div></td>
    <td class="cx-oque" style="white-space:normal;font-size:12.5px;">${v(c.oque)}<div class="cx-onde" style="font-size:12px;color:var(--tx-3);margin-top:4px;">${rot('Onde conferir')}${v(c.onde)}</div></td><td class="cx-fim" style="white-space:normal;">${fim}</td></tr>${acoes}${extra || ''}</tbody>`;
}
// o botão que só abria o detalhe da linha (o mesmo onclick em toda grade)
const CX_TG = /<button class="preset-btn" onclick="const d=this\.closest\('\.cx-pend'\)\.querySelector\('\.cx-exp'\); d\.style\.display = d\.style\.display === 'none' \? '' : 'none';">[^<]*<\/button>/g;
// "Resolver ›": abre (ou fecha) embaixo da própria linha os botões de ação e, quando houver, o detalhe que decide
function caixaGradeResolver(b, soItens) {
  const tb = b.closest('.cx-pend'); if (!tb) return;
  const ac = tb.querySelector('.cx-acoes'), ex = tb.dataset.exp === '1' && !soItens ? tb.querySelector('.cx-exp') : null, bt = tb.querySelector('.cx-resolver');
  const abrir = !((ac && ac.style.display !== 'none') || (ex && ex.style.display !== 'none'));
  if (ac) ac.style.display = abrir ? '' : 'none';
  if (ex) ex.style.display = abrir ? '' : 'none';
  if (bt) { bt.textContent = abrir ? 'Fechar ‹' : 'Resolver ›'; bt.classList.toggle('active', abrir); }
}
const caixaGradeSub = s => s ? `<div style="font-size:12px;color:var(--tx-3);">${s}</div>` : '';
const caixaGradeDif = (v, sobra) => `<b style="color:${sobra ? 'var(--farol-ok)' : 'var(--farol-fora)'};font-size:15px;">${sobra ? '+' : '−'} R$ ${fmt(Math.abs(Number(v || 0)))}</b>`;
const caixaGradeBtDecidir = (rot) => `<button class="preset-btn" onclick="const d=this.closest('.cx-pend').querySelector('.cx-exp'); d.style.display = d.style.display === 'none' ? '' : 'none';">${rot || 'Decidir'}</button>`;
const caixaGradeExp = (html, id) => `<tr${id ? ' id="' + id + '"' : ''} class="cx-exp" style="display:none;"><td colspan="5" class="det-aberto" style="white-space:normal;"><div class="det-painel">${html}</div></td></tr>`;
// mesa · comanda, garçom e itens de uma venda (vw_caixa_venda_campos), os mesmos das pendências
function caixaGradeVenda(id, ref0) {
  const C = caixaVendaCampos(id), ref = CAIXA_VREF[String(id)] || {}, c = C || {};
  const dlvRef = ref.caixa === 'DELIVERY' && /^pedido nº/.test(String(ref.ref_venda || '')) ? String(ref.ref_venda) : '';   // r16
  const tot = caixaTotemDe(id);   // 14/12: "Totem 78 · pedido nº 5710"
  const mesa = (tot ? [tot, dlvRef].filter(Boolean).join(' · ') : dlvRef) || [c.mesa ? 'mesa ' + c.mesa : '', c.comanda || ref.comanda_numero ? 'comanda ' + (c.comanda || ref.comanda_numero) : ''].filter(Boolean).join(' · ')
    || String(ref0 || ref.ref_venda || '').split(' · ')[0].replace(/ sem nº no Saipos \(achar pela hora e valor\)/, '');
  const setor = ref.caixa ? (ref.caixa === 'SALÃO' ? 'salão' : 'delivery') : '';
  return { mesa: (mesa ? trEscH(mesa) : CX_TRACO) + caixaGradeSub(setor), garcom: c.garcom ? trEscH(c.garcom) : C === null ? '<span style="color:var(--tx-4);">…</span>' : '', itens: caixaItensCel(id), setor };
}
// rodada 6 (dono 03/12 00:01): na coluna Itens, um produto por linha — "1× Pepsi Black lata 350 ml — R$ 6,00"
// rodada 12 (dono 03/12 03:16: "tem como incluir a linha de itens no fiado e descontos?"): a mesma célula de itens em todo bloco
function caixaItensCel(id) { const c = caixaVendaCampos(id); return c === null ? '<span style="color:var(--tx-4);">…</span>' : c && c.itens ? caixaItensLinhas(c.itens) : '<span style="color:var(--tx-4);">—</span>'; }
function caixaItensLinhas(t) {
  return String(t || '').split(' · ').filter(Boolean).map(i => `<div style="font-size:13px;">${trEscH(i.replace(/ R\$ (-?[\d.]+)$/, (m, v) => ' — R$ ' + fmt(Number(v))))}</div>`).join('');
}
function caixaPendGrade(L) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), h = s => trEscH(s || ''), pq = s => s ? `<div style="font-size:12.5px;color:var(--tx-3);">${h(s)}</div>` : '';
  const nada = t => `<span style="color:var(--tx-4);">${t}</span>`;
  const lado = s => { const m = /^(?:registrado |passou )?R\$ ([\d.,]+) \((.*)\)$/.exec(String(s || '').trim()); return m ? `<b>${R(m[1].replace(',', '.'))}</b>${pq(m[2])}` : h(s); };
  const lin = p0 => { const idx = p0.idx; CAIXA_PEND_IDX[idx] = p0;
    const p = Object.assign({}, p0, { hora: caixaHoraPaga(caixaIdDaChave(p0.chave)) || p0.hora });
    setTimeout(() => caixaOpcMudou(idx), 0);
    const X = caixaPendCtx(p), ch = String(p.chave || ''), sobra = p.tipo === 'maquininha_sem_venda';
    // rodada 8 (dono 03/12 00:23): mesmos campos, mesmo significado em toda linha — hora do Saipos (sem venda: a da passada, que a
    // Rede manda; 00:00 é meia-noite de verdade, nunca hora vazia), mesa · comanda impressa, garçom e itens da venda
    const F = caixaLinhaCampos(p0, X);
    const hora = F.hora ? h(F.hora) + (F.horaDaPassada ? '<div style="font-size:12px;color:var(--tx-3);white-space:normal;">na maqui&shy;ninha</div>' : caixaHorasSub(F.id)) : nada('—');
    // 16/12/2026 [conserto] (dono 13:16: "porque tá trazendo uma venda do dia 09/12 no caixa do dia 15/12, me explica melhor"; caso c180):
    // diz em palavras por que a linha de outro dia está aqui — vale que esperou 5 dias e não passou, ou o que só apareceu depois
    const deOutro = p.origem ? `<div style="font-size:12px;color:var(--tx-3);white-space:normal;">${caixaDeOutroDiaTxt(p, ch)}</div>` : '';
    const setor = (X.terminal_setor || p.caixa) === 'SALÃO' ? 'salão' : 'delivery';
    const mesa = F.mesaComanda;
    let reg, pas;
    if (ch.startsWith('dif:') || /^registrado /.test(p.det || '')) { const [a, b] = String(p.det || '').split(' · passou '); reg = lado(a); pas = lado('passou ' + (b || '')); }
    else if (ch.startsWith('rede:')) { reg = nada('Sem registro no Saipos'); pas = `<b>${R(p.valor)}</b>${pq(String(p.det || '').split(' · terminal')[0] + (p0.hora ? ' às ' + String(p0.hora).slice(0, 5) : ''))}`; }
    else if (p.tipo === 'taxa_servico') { const tx = caixaTaxaLados(p.det); reg = tx ? `<b>R$ ${tx.reg}</b>${pq(tx.regTxt)}` : h(p.det || ''); pas = tx ? `<b>R$ ${tx.pas}</b>${pq(tx.pasTxt)}` : ''; }
    else { reg = `<b>${R(p.valor)}</b>${pq(p.forma || p.det)}`; pas = nada('Sem registro na maquininha'); }
    const [oq, on] = caixaPendOqueOnde(p, X), rd = caixaRecDinDe(p0);   // c174
    return caixaGradeLinha({ id: F.id, dlv: setor === 'delivery', hora: deOutro + hora, mesa: (mesa ? h(mesa) : '') + pq(setor), garcom: F.garcom ? h(F.garcom) : '', itens: F.itens ? caixaItensLinhas(F.itens) : '',
      reg, pas, dif: `<b style="color:${sobra ? 'var(--farol-ok)' : 'var(--farol-fora)'};font-size:15px;">${sobra ? '+' : '−'} ${R(p.valor)}</b>`, oque: h(oq), onde: h(on),
      // corte de clique 1 (04/12, Organizador): falta do delivery sem cobrança achada = os dois botões direto na linha, sem "Decidir"
      acao: (caixaDlvNaoCobrou(p) ? `<div style="display:flex;flex-direction:column;gap:4px;">${caixaPend3Bts(idx, rd && rd.cobre)}</div>`
        : `<button class="preset-btn" onclick="const d=this.closest('.cx-pend').querySelector('.cx-exp'); d.style.display = d.style.display === 'none' ? '' : 'none';">${sobra ? 'O que aconteceu?' : 'Decidir'}</button>`)
        + (rd && !rd.cobre ? `<div style="margin-top:4px;">${caixaRecDinBt(idx)}</div>` : '') },
      caixaRecDinLinha(idx, rd) + `<tr id="cxExp_${idx}" class="cx-exp" style="display:none;"><td colspan="${CX_PEND_NCOL}" class="det-aberto" style="white-space:normal;"><div class="det-painel">${caixaPendExpHtml(p, idx, false)}</div></td></tr>`, ` data-idx="${idx}"`); };
  // rodada 6 (dono 03/12 00:01): Sobrou e Faltou com a mesma grade e as mesmas larguras (colgroup + table-layout fixo)
  return caixaGrade(L.map(lin).join(''));
}
// r15c: as linhas de Sobrou/Faltou e as formas do fechamento numa grade só
function caixaPendLinhas(L) { const g = caixaPendGrade(L), a = g.indexOf('</thead>'), b = g.lastIndexOf('</table>'); return a < 0 || b < 0 ? g : g.slice(a + 8, b); }
// 02/12/2026 [dono] (18:15, via Rotinas: "pensa se vc fosse um usuário, quais informações vc precisaria ter nessa tela de pendências
// pra poder verificar o ocorrido"): os dois lados lado a lado, a conta, o que pode ser o par e o que já se decidiu em caso igual
function caixaLadosHtml(p) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), L = p.lados || {}, C = p.cands, h = s => trEscH(s || '');
  const cx = 'font-size:12.5px;color:var(--tx-3);';
  const hr = (o, maq) => maq && /^00:00/.test(o.hora || '') ? '' : o.hora;
  // 02/12/2026 [dono] (Financeiro 19:5x, vw_caixa_pendencia_contexto): quem atendeu, o que foi vendido, em que maquininha
  // par com diferença (dif:<venda>:<NSU>): junta o contexto da venda e o da passada
  const kb = p.u + '|' + p.dia + '|', ch = String(p.chave || ''), dv = ch.startsWith('dif:') ? ch.split(':') : null;
  const X = CAIXA_CTX[kb + ch] || (dv ? Object.assign({}, Object.values(CAIXA_CTX).find(x => kb.startsWith(x.unidade + '|' + String(x.dia).slice(0, 10) + '|') && String(x.id_sale) === dv[1]) || {},
    ...Object.entries(CAIXA_CTX).filter(([k, x]) => k === kb + 'rede:' + dv.slice(2).join(':')).map(([, x]) => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null)))) : {});
  const qS = [X.mesa ? 'mesa ' + X.mesa : '', X.comanda ? 'comanda ' + X.comanda : '', X.garcom ? 'garçom ' + X.garcom : ''].filter(Boolean).join(' · ');
  const xS = (qS ? '<br>' + h(qS) : '') + (X.itens ? `<br><span style="color:var(--tx-4);">${h(X.itens)}</span>` : '');
  const xR = X.terminal ? '<br>maquininha ' + h(X.terminal) + (X.terminal_setor ? ' · ' + h(X.terminal_setor) : '') : '';
  const ladoS = o => o ? `<b>${R(o.valor)}</b> · ${h(o.forma)} · ${h(hr(o))}${o.venda ? '<br>' + h(o.venda) : ''}${caixaHorasTxt(o.ref) ? '<br>' + h(caixaHorasTxt(o.ref)) : ''}${xS}` : '<span style="color:var(--farol-perto);">Sem registro no Saipos</span>';
  const ladoR = o => o ? `<b>${R(o.valor)}</b> · ${h(o.forma)} · ${h(hr(o, true))}${xR}` : '<span style="color:var(--farol-perto);">Sem registro na maquininha</span>';
  let out = '';
  // sem os dois lados (ex.: PIX), o garçom, os itens e a maquininha numa linha só
  if (!L.S && !L.R && (xS || xR)) out += `<div style="${cx}margin-top:4px;">${(xS + xR).replace(/^<br>/, '')}</div>`;
  const ent = String(X.entregas_30min || '').split(' | ').filter(Boolean);
  // 04/12 (GPT 281, TIRAR): sem listas de candidatos (entregas e PIX a ±30 min) — a tela não sugere par
  if (false && X.pix_extrato_livre) out += `<div style="${cx}margin-top:4px;color:var(--tx-4);">PIX no extrato sem venda (do mais perto ao mais longe): ${h(X.pix_extrato_livre)}${X.mesa_comandas ? ` · na mesa: ${h(X.mesa_comandas)}${X.mesa_total != null ? ' = ' + R(X.mesa_total) : ''}` : ''}</div>`;
  if (L.S || L.R) {
    const s = L.S ? L.S.valor : 0, r = L.R ? L.R.valor : 0, d = Math.round((s - r) * 100) / 100;
    out += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px;margin-top:6px;${cx}">
      <div style="border:1px solid var(--line);border-radius:8px;padding:6px 8px;"><div style="color:var(--tx-4);">No Saipos</div>${ladoS(L.S)}</div>
      <div style="border:1px solid var(--line);border-radius:8px;padding:6px 8px;"><div style="color:var(--tx-4);">Na maquininha</div>${ladoR(L.R)}</div></div>
      <div style="${cx}margin-top:4px;">No Saipos ${R(s)} · Na maquininha ${R(r)} · <b style="color:${Math.abs(d) < 0.005 ? 'var(--farol-ok)' : 'var(--farol-fora)'};">${Math.abs(d) < 0.005 ? 'Bateu' : d > 0 ? 'Faltou ' + R(d) + ' na maquininha' : 'Sobrou ' + R(d) + ' na maquininha'}</b></div>`;
    // maquininha sem venda (o valor) ou par com diferença (a diferença): múltiplo de taxa (1,40 · 2,80 · 6,99)
    const vt = L.R && !L.S ? r : L.R && L.S ? Math.abs(d) : 0;
    const m = vt && [6.99, 2.80, 1.40].find(m => { const n = vt / m; return n >= 1 && n <= 10 && Math.abs(n - Math.round(n)) < 0.002; });
    if (m && false) out += '';   // 04/12 (GPT 281, TIRAR): sem palpite de taxa
  }
  if (false && C && (C.L.length || C.somas.length)) {   // 04/12 (GPT 281, TIRAR): sem 'Pode ser a conta dividida' nem candidatos
    const um = o => `${h(hr(o, !L.R))} ${R(o.valor)} ${h(o.forma)}${o.venda ? ' (' + h(o.venda) + ')' : ''}`;
    const quem = L.R && !L.S ? 'Vendas do Saipos sem cartão' : 'Passadas da maquininha sem venda';
    out += `<div style="${cx}margin-top:4px;">${C.somas.map(([a, b]) => `<div>Pode ser a conta dividida: <b>${R(a.valor + b.valor)} = ${R(a.valor)} + ${R(b.valor)}</b> (${um(a)} · ${um(b)})</div>`).join('')}`
      + (C.L.length ? `<div>${quem} a ±30 min: ${C.L.map(um).join(' · ')}</div>` : '') + '</div>';
  }
  // dinheiro: a nossa contagem bateu → a diferença é do fechamento do Saipos (sem a gaveta), não da loja
  if (p.bloco === 'difsaipos') {
    const cd = (COFRE_CDIA || []).find(x => x.unidade === p.u && String(x.dia).slice(0, 10) === p.dia && x.caixa === p.caixa);
    if (cd && cd.diferenca_total != null && Math.abs(+cd.diferenca_total) < 0.005) out += `<div style="${cx}margin-top:4px;color:var(--farol-ok);">A contagem bateu. O ajuste no Saipos é automático.</div>`;
  }
  // caso igual já decidido (mesma loja, mesmo tipo, mesmo valor)
  const tipo = String(p.chave || '').split(':')[0], v0 = Math.abs(Number(p.valor || 0));
  const iguais = (CAIXA_VALID || []).filter(v => v.unidade === p.u && v.dia !== p.dia && String(v.chave || '').split(':')[0] === tipo && Math.abs(Math.abs(+v.valor) - v0) < 0.01)
    .sort((a, b) => String(b.dia).localeCompare(String(a.dia))).slice(0, 2);
  // 04/12 (GPT 283, TIRAR): "Já decidido em … (mesmo valor)" saiu — mesmo valor não identifica a venda
  return out;
}
function caixaBateuTabela(it) {
  if (!it || !it.length) return '';
  const td = 'padding:3px 6px;border-top:1px solid var(--line);text-align:left;';
  return `<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;color:var(--tx-3);"><tr><th style="${td}">Hora</th><th style="${td}">Venda</th><th style="${td}">Setor</th><th style="${td}">No Saipos</th><th style="${td}">Na maquininha / banco</th><th style="${td}text-align:right;">Valor</th></tr>`
    + it.map(x => `<tr><td style="${td}white-space:nowrap;">${trEscH(x.hora)}</td><td style="${td}white-space:nowrap;">${trEscH(x.venda)}</td><td style="${td}">${trEscH(x.setor || '')}</td><td style="${td}">${trEscH(x.saipos)}</td><td style="${td}">${trEscH(x.outro)}</td><td style="${td}text-align:right;white-space:nowrap;">R$ ${fmt(x.valor)}</td></tr>`).join('') + '</table></div>';
}
// hora em que o robô lê a abertura (gaveta) do Saipos — SB salão: seg, qua a sex 16:10; sáb e dom 11:10; terça fechado (Financeiro 15:43)
function caixaHoraLeitura(u, cx, diaLeitura) {
  if (u === 'SÃO BRAZ' && cx === 'SALÃO') { const w = new Date(diaLeitura + 'T12:00:00').getDay(); return w === 2 ? 'terça o salão está fechado' : w === 0 || w === 6 ? 'salão às 11:10' : 'salão às 16:10'; }
  return cx === 'SALÃO' ? 'salão às 11:10' : 'delivery às 10:10';
}
function caixaResPendHtml(res, pend, lote, semFiltro) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  if (CAIXA_VER_CX && !semFiltro) { pend = pend.filter(p => caixaNaFrente(p.caixa)); if (res && res.porCx) res = res.porCx(CAIXA_VER_CX); }
  // sem nenhuma venda de cartão lida para o dia não é "tudo certo": diz que falta o dado
  if ((!res || !res.n) && !pend.length) return '<div style="color:var(--tx-4);">Dados de cartão ainda indisponíveis para este dia.</div>';
  return (res ? `<details><summary style="cursor:pointer;color:var(--farol-ok);">Resolvidas · ${res.n} · ${R(res.v)}</summary>${caixaBateuTabela(res.itens)}</details>` : '')
    + (pend.length ? `<div style="margin-top:6px;font-weight:700;color:var(--farol-perto);">Diferenças registradas (${pend.length})</div>${pend.map((p) => caixaPendRow(p, p.idx, lote)).join('')}`
      : '<div style="color:var(--farol-ok);">Nenhuma diferença registrada</div>');
}
// o dia em lote: busca o dia e roda o mesmo cruzamento, sem gravar nada
async function caixaConfLote(u, dia, k) {
  if (CAIXA_LOTE[k]) return;
  CAIXA_LOTE[k] = { carregando: true };
  const mais = (d, n) => caixaHellenMais(d, n), q = encodeURIComponent(u);
  try {
    const [trs, pix, cobr, forma, robo] = await Promise.all([
      consultarTudo('vw_cartao_transacoes?select=*&dia=in.(' + [mais(dia, -1), dia, mais(dia, 1)].join(',') + ')&unidade=eq.' + q + '&order=dia,hora'),
      consultarTudo('vw_pix_conciliacao?select=*&dia=in.(' + dia + ',' + mais(dia, 1) + ')&unidade=eq.' + q + '&order=entrega'),
      consultarTudo('vw_cartao_entrega_cobranca?select=id_sale,entregador&dia=eq.' + dia + '&unidade=eq.' + q),
      consultarTudo('vw_cartao_bandeira_divergente?select=*&dia=eq.' + dia + '&unidade=eq.' + q + '&order=hora'),
      consultarTudo('vw_caixa_troca_bandeira_robo?select=*&dia=eq.' + dia + '&unidade=eq.' + q).catch(() => [])]);
    const pixT = (pix || []).filter((x) => (x.dia_turno || x.dia) === dia);
    const r = renderDiaConcartao(u, dia, trs, pixT, cobr, forma, [], [], { robo });
    const pend = (r && r.abertas || []).map((x, j) => Object.assign({}, x, caixaHellenCampos(x), { idx: 'L' + k + j }));
    CAIXA_LOTE[k] = { res: r && r.bateu, pend };
  } catch (e) { CAIXA_LOTE[k] = { erro: e.message }; }
  const el = document.getElementById('cxLote_' + k); if (el) el.innerHTML = caixaLoteCorpo(k);
}
function caixaLoteCorpo(k) {
  const L = CAIXA_LOTE[k];
  if (!L || L.carregando) return '<div class="caption-label" style="text-align:left;">Carregando…</div>';
  if (L.erro) return `<div style="color:var(--farol-fora);">Não foi possível carregar este dia.</div>`;
  return caixaResPendHtml(L.res, L.pend, true);
}
// cabeçalho padrão dos quadros do detalhe do dia (02/12, dono 16:06): título · contagem e valor; aberto quando há o que decidir
function caixaQuadro(tit, info, n, corpo, id) {
  // rodada 1 (dono 23:17: "muito texto espalhado e letras pequenas confundem"): cada quadro é um bloco separado, título forte e maior (.cx-quadro)
  return `<details${id ? ` id="cxq_${id}"` : ''} class="cx-quadro"${n ? ' open' : ''}><summary><b>${tit}</b>${info ? ` <span style="color:${n ? 'var(--farol-perto)' : 'var(--tx-3)'};">· ${info}</span>` : ''}</summary><div class="cx-quadro-corpo">${corpo}</div></details>`;
}
// 14/12/2026 [conserto]: a linha que chegou depois do fechamento ('|depois:AAAA-MM-DD') mostra o dia da VENDA, não o da chegada
const caixaOrigemDe = ch => (/\|depois:(\d{4}-\d{2}-\d{2})/.exec(String(ch || '')) || [])[1] || '';
const caixaDetLimpo = d => String(d || '').replace(/^chegou depois do fechamento de \d{2}\/\d{2} · /, '');
// 16/12/2026 [conserto] (dono 13:16, caso c180): "Venda de 09/12 que chegou depois" não explicava nada. Venda em vale espera 5 dias o vale
// passar; no 6º vira Faltou e, com o dia de origem já fechado, entra no dia em que venceu. O resto só apareceu (Saipos ou maquininha) depois.
function caixaDeOutroDiaTxt(p, ch) {
  const de = caixaDdm(p.origem), aqui = caixaDdm(String(p.dia || '').slice(0, 10)), rede = String(ch || '').startsWith('rede:');
  const vale = !rede && p.tipo === 'venda_sem_maquininha' && /vouchers?|vale|\bvr\b|alelo|pluxee|sodexo|ticket/i.test(String(p.forma || p.det || ''));
  if (vale) return `Venda de ${de} em vale: esperamos 5 dias o vale passar na maquininha e não passou; aparece em ${aqui} porque o ${de} já estava fechado`;
  if (String(ch || '').startsWith('pix:')) return `Venda de ${de} em Pix que não achamos no banco até ${aqui}; aparece aqui porque o ${de} já estava fechado`;
  return rede ? `Pagamento de ${de} que só chegou da maquininha em ${aqui}; aparece aqui porque o ${de} já estava fechado`
              : `Venda de ${de} que só ficou pendente em ${aqui}; aparece aqui porque o ${de} já estava fechado`;
}
// 14/12/2026 [dono] (11/12 16:26: "consultar todas as vendas ... trava e testa"): o dia que ainda espera um dos lados diz isso, em cinza
function caixaEsperaTxt(u, dia) {
  const e = CAIXA_ESPERA[u + '|' + dia];
  return e === 'SAIPOS' ? 'Esperando o Saipos mandar o resto das vendas deste dia' + caixaBaseLida('Saipos', u) + '. Não precisa fazer nada.'
    : e ? 'Esperando a Rede terminar de mandar as vendas deste dia' + caixaBaseLida('Rede', u) + '. Não precisa fazer nada.' : '';
}
// 18/12/2026 [dono] 01:06 (c190): "esperando a base X" diz até quando ela chegou e a hora da última leitura (vw_caixa_bases_frescas)
function caixaBaseLida(nome, u) {
  const b = (CAIXA_BASES || []).filter(x => String(x.base || '').startsWith(nome) && (!x.unidade || x.unidade === u))
    .sort((a, c) => String(a.cobre_ate).localeCompare(String(c.cobre_ate)))[0];
  if (!b || !b.cobre_ate) return '';
  const h = b.ultima_leitura ? new Date(b.ultima_leitura) : null;
  return ` (chegou até ${caixaDdm(String(b.cobre_ate).slice(0, 10))}${h ? ', lida em ' + h.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : ''})`;
}
// r13 (A, Organizador 03/12 12:34, AV 27/11: a lista dizia "1 a decidir" e o dia "✓ pronto para fechar"): UMA conta das decisões do dia,
// usada pelo dia aberto (quadros 1 a 4) e pela lista de caixas — nunca duas contas de fontes diferentes (caso c66)
function caixaDiaContagem(u, dia) {
  const H = CAIXA_HELLEN, k = (u + dia).replace(/[^A-Z0-9]/g, '');
  const doDia = (COFRE_CDIA || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia);
  const doisCx = doDia.filter(x => x.caixa === 'DELIVERY' || x.caixa === 'SALÃO').length > 1;
  let setores = doDia.filter(x => x.caixa === 'DELIVERY' || x.caixa === 'SALÃO').filter(x => !doisCx || caixaNaFrente(x.caixa)).map(x => x.caixa);
  // sem a contagem lida ainda, a forma do fechamento conta pelos caixas que ela mesma traz (antes: 0 no dia e N na lista)
  if (!setores.length) setores = [...new Set((CAIXA_FECHDIF || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && caixaNaFrente(x.caixa)).map(x => x.caixa))];
  // r15 (dono 03/12 15:36, AV Salão 02/12: "Faltou R$ 210,00 em Dinheiro — não passou na maquininha"): dinheiro nunca é pendência de
  // maquininha — a diferença do fechamento do Saipos (bloco difsaipos) se confere pelo dinheiro contado, no bloco do dinheiro (caso c75)
  const pend = (H && !H.erro && H.trs ? caixaHellenItens().filter(x => x.u === u && x.dia === dia && x.pend && x.bloco !== 'difsaipos' && !/^dinheiro$/i.test(String(x.forma || ''))) : [])
    .map(x => ({ hora: x.hora, venda: x.venda, forma: x.forma, valor: x.valor, leitura: x.pend.leitura, efeito: x.pend.efeito, caixa: x.caixa, quem: x.quem, chave: x.pend.chave, idx: x.i, bloco: x.bloco, detalhe: x.pend.detalheFech || caixaRefTxt(caixaIdDaChave(x.pend.chave)), pendente: x.pend.pendente, u: x.u, dia: x.dia, lados: x.pend.lados, cands: x.pend.cands }));
  if (Array.isArray(CAIXA_PABERTA)) {   // 02/12 22:17 [dono]: sobrou × faltou vêm do banco; a tela não forma par
    const val = new Set((CAIXA_VALID || []).filter(v => v.unidade === u && String(v.dia).slice(0, 10) === dia).map(v => v.chave));
    const db = CAIXA_PABERTA.filter(r => r.unidade === u && String(r.dia).slice(0, 10) === dia && !val.has(r.chave)
      && ((CAIXA_CTX[u + '|' + dia + '|' + r.chave] || {}).situacao || 'aberta') === 'aberta')
      .map((r, j) => ({ u, dia, chave: r.chave, tipo: r.tipo, valor: +r.valor, hora: String(r.hora || '').slice(0, 5), caixa: r.caixa,
        origem: caixaOrigemDe(r.chave), forma: caixaDetLimpo(r.detalhe).split(' · terminal')[0], venda: /^(venda_sem_maquininha|pix_sem_banco)$/.test(r.tipo) || /^dif:/.test(r.chave) ? ((CAIXA_VREF || {})[String(r.referencia)] || {}).ref_venda || '' : '',
        det: caixaDetLimpo(r.detalhe), candidatas: r.candidatas || '', bloco: 'semcobr', idx: 'B' + k + j, pend: { chave: r.chave, bloco: 'semcobr' } }));
    pend.splice(0, pend.length, ...pend.filter(p => p.bloco !== 'semcobr' && !/^(rede|pdv|dif|quase|taxa|pix):/.test(String(p.chave || ''))), ...db);
  } else {   // 02/12 22:4x [dono]: enquanto o banco não respondeu, nenhum par feito pela tela aparece
    pend.splice(0, pend.length, ...pend.filter(p => p.bloco !== 'semcobr' && !/^(rede|pdv|dif|quase|taxa|pix):/.test(String(p.chave || ''))));
  }
  const pendF = doisCx ? pend.filter(p => caixaNaFrente(p.caixa)) : pend;
  const nDesc = caixaQDN('desc', u, dia), nCanc = caixaQDN('canc', u, dia), abertosF = caixaFiadoAbertos(u, dia).filter(f => !doisCx || caixaNaFrente(f.caixa || 'DELIVERY'));
  // 03/12 (conferência no Chrome): forma do fechamento cujas vendas já estão como linha do quadro não aparece de novo (nada em dobro)
  const idsPend = new Set(pendF.map(p => String(caixaIdDaChave(p.chave) || '')).filter(Boolean));
  // 03/12 03:10 (Organizador, AV 27/11 R$ 6,60): venda já decidida na linha de Pix/cartão também explica a forma do fechamento
  (CAIXA_VALID || []).forEach(v => { if (v.unidade === u && String(v.dia).slice(0, 10) === dia && !v.desfeita_em && /^(pix|pdv|dif|quase|taxa):/.test(String(v.chave || ''))) { const id = caixaIdDaChave(v.chave); if (id) idsPend.add(String(id)); } });
  const fechDup = x => { const V = caixaFormaVendas(u, dia, x.forma, x.caixa); return !!(V && V.length && V.every(v => idsPend.has(String(v.id_sale)))); };
  const fechN = sn => setores.reduce((a, cx) => a.concat((CAIXA_FECHDIF || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && x.caixa === cx && (x.situacao === 'PENDENTE' || x.situacao === 'SUGESTAO_FORMA') && caixaFechNaoFiado(x) && !fechDup(x) && (sn === 'S' ? Number(x.saldo) > 0 : Number(x.saldo) <= 0))), []);
  const fS = fechN('S'), fF = fechN('F');
  const onlP = caixaOnlinePend(u, dia);   // 14/12: pagamento online com a forma errada conta no quadro 1 (antes era bloco solto, fora da conta do dia)
  const nCart = pendF.length + fS.length + fF.length + onlP.length, vCart = pendF.concat(onlP).reduce((a, p) => a + Math.abs(Number(p.valor || 0)), 0) + fS.concat(fF).reduce((a, x) => a + Math.abs(Number(x.saldo || 0)), 0);
  const nCob = caixaCobAbertos(u, dia).filter(c => !doisCx || caixaNaFrente(c.caixa || 'DELIVERY')).length;   // r20: cancelado e cobrado, a perguntar ao delivery
  // 05/12 (dono: "dia com pendência não aparece nos fechados"): falta em dinheiro sem destino (acima de R$ 1,00) é decisão aberta — o dia
  // fica no bloco de cima e conta no placar, nunca "✓ fechado" (caso c131; AV 03/12 R$ 100,00 era a reabertura do caixa, corrigida no banco)
  const nDin = doDia.filter(x => setores.includes(x.caixa) && x.destino === 'falta: a Hellen decide').length;
  return { setores, pendF, onlP, nDesc, nCanc, nCob, nDin, abertosF, fechDup, fechN, nCart, vCart, nFiado: abertosF.length, nTot: nCart + abertosF.length + nDesc + nCanc + nCob + nDin };
}
// ---- TAXA DA REDE DO DIA (11/12/2026 [dono], Word de 10/12: "Taxas da maquininha nunca conseguimos usar ... talvez incluir isso na
// rotina do fechamento de caixa e maquininhas do dia"; livro chat-frente-financeiro/respostas/caixa-taxa-cobrada-x-combinada;
// regra 6 da ficha rede.md): cobrado × combinado numa linha, junto da conferência de cartão do dia. Fonte única:
// vw_caixa_taxa_rede_dia (a conta e o texto do que difere vêm prontos do banco; filial só vê a própria loja). Lida SÓ quando o dia
// é aberto (0,4 s), nunca na lista dos caixas (meta de 3 s, c136/c140). É informação para o Fabio e a Hellen: não pede ação ao
// caixa; vermelho só quando o banco diz DIFERENTE. Dia sem linha (a Rede entrega em D-1): não mostra nada. Caso c147.
let CAIXA_TAXA_REDE = {};   // 'loja|dia' → 'lendo' | a linha da view | null (o dia não tem linha) | false (não leu)
function caixaTaxaRedeTxt(r) {
  if (!r || r === 'lendo') return '';
  const R = v => 'R$ ' + fmt(Number(v || 0));
  return r.estado === 'DIFERENTE'
    ? `<span style="color:var(--farol-fora);">⚠ Taxa da Rede diferente do combinado: ${trEscH(r.o_que_difere || 'cobrado ' + R(r.taxa_cobrada) + ' × combinado ' + R(r.taxa_combinada))}</span>`
    : `<span style="color:var(--farol-ok);">✓</span> Taxa da Rede: cobrado ${R(r.taxa_cobrada)} · combinado ${R(r.taxa_combinada)}`;
}
function caixaTaxaRedeHtml(u, dia) {
  const ch = u + '|' + dia, k = (u + dia).replace(/[^A-Z0-9]/g, '');
  if (CAIXA_TAXA_REDE[ch] === undefined) { CAIXA_TAXA_REDE[ch] = 'lendo'; setTimeout(() => caixaTaxaRedeCarregar(u, dia, k), 0); }
  return `<div id="cxTaxaRede_${k}" style="margin:6px 0;">${caixaTaxaRedeTxt(CAIXA_TAXA_REDE[ch])}</div>`;
}
async function caixaTaxaRedeCarregar(u, dia, k) {
  const ch = u + '|' + dia;
  try {
    const L = await consultarTudo('vw_caixa_taxa_rede_dia?select=unidade,dia,taxa_cobrada,taxa_combinada,o_que_difere,estado&unidade=eq.' + encodeURIComponent(u) + '&dia=eq.' + dia);
    CAIXA_TAXA_REDE[ch] = L[0] || null;
  } catch (e) { CAIXA_TAXA_REDE[ch] = false; return; }   // não leu: a linha fica de fora (é só informação), sem segurar o dia
  const el = document.getElementById('cxTaxaRede_' + k);
  if (el) el.innerHTML = caixaTaxaRedeTxt(CAIXA_TAXA_REDE[ch]);
}

function caixaConfHtml(u, dia) {
  const H = CAIXA_HELLEN, R = v => 'R$ ' + fmt(Math.abs(Number(v || 0)));
  const k = (u + dia).replace(/[^A-Z0-9]/g, '');
  const sec = (tit, corpo) => `<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line);"><div style="font-weight:700;margin-bottom:4px;">${tit}</div>${corpo}</div>`;
  if (caixaLojaFechada(u, dia)) return sec(`Caixa de ${caixaDdm(dia)} · <span style="color:var(--tx-4);">Loja fechada no dia</span>`, '');
  if (dia < CAIXA_NOVO_FLUXO) {
    setTimeout(() => caixaConfLote(u, dia, k), 0);
    return sec(`Caixa de ${caixaDdm(dia)} · <span style="color:var(--farol-ok);">Fechado em lote pelo dono</span>`, `<div id="cxLote_${k}">${caixaLoteCorpo(k)}</div>` + caixaTaxaRedeHtml(u, dia));
  }
  // 1) dinheiro do caixa: envelope (Hellen) + gaveta (abertura do dia seguinte no Saipos) = total × dinheiro do dia no Saipos
  // 26/11/2026 [dono] (Organizador 13:40: "as contagens do envelope devem ser separadas pra cada setor, delivery e salão"; Financeiro
  // 13:48): a view traz uma linha por loja, dia e caixa (DELIVERY/SALÃO). 'LOJA' = envelope único de antes da separação: segue numa linha só.
  const doDia = (COFRE_CDIA || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia);
  // 26/11 15:09 (dono: "sempre vai ser diferente os valores de cada caixa"): o envelope único (LOJA) acabou; cada setor grava o seu
  // 26/11 15:28 (dono: Ahú "não abre a contagem e não mostra"): loja de um caixa só (o Ahú: o balcão entra no Atendimento) não some no filtro
  const doisCx = doDia.filter(x => x.caixa === 'DELIVERY' || x.caixa === 'SALÃO').length > 1;
  const setores = doDia.filter(x => x.caixa === 'DELIVERY' || x.caixa === 'SALÃO').filter(x => !doisCx || caixaNaFrente(x.caixa)).sort((a, b) => String(a.caixa).localeCompare(String(b.caixa)));
  const num = (v) => v == null ? null : Number(v);
  const ag = '<span style="color:var(--tx-4);">Aguardando dados do Saipos</span>', tr = '<span style="color:var(--tx-4);">—</span>';
  // 02/12 (dono 15:44: "como não tem linha e a distancia entre o enunciado e o valor é grande, fica dificil a leitura"): leader de pontos
  // rodada 5 (dono 02/12 23:58: "alinhar o número abaixo do 150"): o valor numa coluna só, à direita; botão e "✓ gravado" na coluna ao lado
  const ln = (rot, val, ext) => `<div class="cx-ln"><span>${rot}</span><span class="cx-ln-pt"></span><span class="cx-ln-v">${val}</span><span class="cx-ln-x">${ext || ''}</span></div>`;
  let envGrav = setores.length > 0;
  const din = !setores.length ? ln('Envelope contado', ag) : setores.map(cd => caixaRecDinNoDia(u, dia, cd.caixa, (() => {
    const cx = cd.caixa || 'LOJA', kc = k + cx.replace(/[^A-Z]/g, '');
    // 26/11 18:56 (dono, Financeiro): abertura de até R$ 0,01 vale R$ 0,00 — o Saipos não abre zerado; a view já devolve 0 e a tela diz "sem troco"
    const gav = num(cd.gaveta_abertura_dia_seguinte), abre = num(cd.abertura_do_dia);
    if (caixaSemDinheiro(cd) && !CDIA_CORRIGINDO[kc]) return `<div style="margin-top:6px;"><div style="font-weight:700;color:var(--tx-2);">Delivery</div>`
      + ln('Sem venda em dinheiro no dia', '<span style="color:var(--farol-ok);">Nada a contar</span>', `<button class="preset-btn" onclick="CDIA_CORRIGINDO['${kc}']=true; renderModuloCaixa();">Informar valor</button>`) + '</div>';
    const grav = cd.contado != null && !CDIA_CORRIGINDO[kc]; if (!grav) envGrav = false;
    // 02/12/2026 [dono] (18:34: "quando o usuário grava o dinheiro, poderia aparecer algo que sinalize ... que já foi gravado")
    const gravTxt = cd.atualizado_em ? new Date(cd.atualizado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
    const gravPor = grav ? `<span style="font-size:12px;color:var(--farol-ok);margin-right:6px;">Gravado${cd.quem ? ' por ' + trEscH(String(cd.quem).split('@')[0]) : ''}${gravTxt ? ' em ' + gravTxt : ''}</span>` : '';
    const envCampo = grav ? `<b>${R(cd.contado)}</b>`
      : `${cd.contado == null ? '<span style="font-size:12px;color:var(--farol-perto);margin-right:6px;">Valor contado</span>' : ''}<input type="number" step="0.01" min="0" inputmode="decimal" id="cdV_${kc}" value="${cd.contado != null ? cd.contado : ''}" style="width:120px;text-align:right;background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:6px;">
       <button class="preset-btn active" onclick="cofreGravarDia('${u.replace(/'/g, "\'")}', '${dia}', '${kc}', '${cx}')">Gravar envelope</button>`;
    const envExt = grav ? `<button class="preset-btn" onclick="CDIA_CORRIGINDO['${kc}']=true; renderModuloCaixa();">Corrigir</button>${gravPor}` : '';
    // 04/12/2026 [dono] ("Tem que finalizar no chegou, sem mais cliques"; "Não é no mesmo dia, o Diego lança a saída, mas a Hellen pode
    // confirmar alguns dias depois"): o "Chegou" zera sozinho o envelope da filial no dia da SAÍDA (gatilho caixa_envelope_recebido_zera);
    // até lá a view diz 'enviado à AV, falta a Hellen confirmar que chegou' e a linha não é sobra (casos c104/c105). Sem botão aqui.
    const envAvTx = cx === 'SALÃO' && caixaEnviadoAvTxt(u, dia) ? ln('Dinheiro para a Água Verde', caixaEnviadoAvTxt(u, dia)) : '';
    const envPend = /^enviado à AV/.test(String(cd.destino || ''));
    const tot = num(cd.total_contado), esp = num(cd.esperado_saipos), df = num(cd.diferenca_total);
    const tit = cx === 'LOJA' ? 'Envelope único (todos os setores)' : cx === 'DELIVERY' ? 'Delivery' : 'Salão';
    // r15 — 04/12/2026 [dono] (03/12 15:36, livro caixa-gaveta-abertura-fixa-100): "quem fecha o caixa manda todo o dinheiro pra cima ...
    // a abertura vai ser sempre 100": a gaveta zera; contado = envelope; esperado = dinheiro do dia − retiradas; abertura ≠ R$ 100 = aviso (caso c76)
    // 04/12/2026 [dono] ("O aviso do 100 do caixa é só pro AV"): gaveta que zera e abertura fixa R$ 100 só na Água Verde; Ahú e SB seguem
    // a conta de antes (caso c103). Quem decide é a vw_caixa_contagem_dia.gaveta_zera; sem a coluna, a mesma regra aqui
    if (cd.gaveta_zera != null ? cd.gaveta_zera === true : (dia >= CAIXA_GAVETA_ZERA && u === 'AGUA VERDE')) return `<div style="margin-top:6px;"><div style="font-weight:700;color:var(--tx-2);">${tit}</div>`
      + ln('Envelope contado · dinheiro do caixa', envCampo, envExt) + envAvTx
      + (cx === 'SALÃO' ? ln('Troco de abertura do Salão', abre == null ? `<span style="color:var(--tx-4);">Aguardando o Saipos · Salão, ${caixaHoraLeitura(u, cx, dia)}</span>`
          : cd.aviso_abertura ? `<b style="color:var(--farol-perto);">⚠ ${caixaTrocoTxt(abre, cd.reforco_do_dia)}</b><div style="font-size:12px;color:var(--farol-perto);">a abertura tem que ser R$ 100,00</div>` : `<span style="color:var(--tx-3);">${caixaTrocoTxt(abre, cd.reforco_do_dia)} ✓</span>`) : '')
      // 07/12/2026 [dono] (Fábio: "o troco de abertura do Salão é sempre R$ 100,00 ... fica dentro do envelope"; AV Salão 04/12 mostrava
      // sobrou R$ 201,33 e o certo é R$ 101,33): o esperado do banco já soma o troco (caixa_troco_envelope); o troco da linha sai da
      // própria conta do banco (esperado − dinheiro do dia + retiradas), sem número escrito aqui
      + (() => { const trc = esp != null && cd.dinheiro_saipos != null ? Math.round((esp - num(cd.dinheiro_saipos) + (num(cd.retiradas) || 0)) * 100) / 100 : null;
          return ln(`Esperado · ${trc != null && Math.abs(trc) >= 0.005 ? 'troco ' + R(trc) + ' + ' : ''}dinheiro do dia ${cd.dinheiro_saipos != null ? R(cd.dinheiro_saipos) : '…'}${num(cd.retiradas) ? ' − retiradas ' + R(cd.retiradas) : ''}`, esp != null ? `<b>= ${esp < 0 ? '− ' : ''}${R(esp)}</b>` : ag); })()
      + (num(cd.retiradas) ? ln('Retiradas pagas com a gaveta', `<span style="font-size:12.5px;">${trEscH(cd.retiradas_detalhe || '')}</span>`) : '')
      + ln('Diferença', esp != null && esp < 0 ? '<b style="color:var(--farol-perto);">As retiradas superam o dinheiro do dia. Confira se há retirada repetida ou em outro dia.</b>' : df == null ? tr : Math.abs(df) < 0.005 ? '<b style="color:var(--farol-ok);">bateu</b>' : envPend ? `<b style="color:var(--tx-3);">${trEscH(cd.destino)}</b><div style="font-size:12px;color:var(--tx-4);">R$ ${fmt(Math.abs(df))} saíram para a Água Verde; quando ela marcar "Chegou", esta linha fecha sozinha</div>` : `<b style="color:${df < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${df < 0 ? 'faltou' : 'sobrou'} ${R(df)}</b>${cd.destino && !/^(bateu|falta)/.test(cd.destino) ? `<div style="font-size:12px;color:var(--tx-3);">${trEscH(cd.destino)}</div>` : df < 0 && !num(cd.retiradas) ? '<div style="font-size:12px;color:var(--farol-perto);">Confira se houve pagamento em dinheiro.</div>' : ''}`)
      + '</div>';
    // 05/12/2026 [dono] (04/12 16:49: "a partir de amanhã o Diego vai sempre abrir o caixa com 100, e vai informar na contagem o valor total
    // (incluindo o 100 da abertura)"; livro caixa-sb-abertura-100-contagem-com-abertura): SB Salão — contado = total com os R$ 100;
    // esperado = abertura + dinheiro do dia − retiradas (vw_caixa_contagem_dia); abertura ≠ R$ 100 = aviso (caso c118)
    if (u === 'SÃO BRAZ' && cx === 'SALÃO' && dia >= CAIXA_SB_ABRE_100) return `<div style="margin-top:6px;"><div style="font-weight:700;color:var(--tx-2);">${tit}</div>`
      + ln('Dinheiro contado (com os R$ 100 da abertura)', envCampo, envExt) + envAvTx
      // 17/12/2026 [dono] (c182): de 16/12 em diante a abertura do SB Salão é fixa em R$ 100 (não espera a leitura do Saipos); o Diego informa o envio à AV
      + (dia >= CAIXA_SB_ABRE_100_FIXA ? ln('Troco de abertura do Salão', '<span style="color:var(--tx-3);">R$ 100,00 (fixo)</span>')
          + ln(`Esperado (abertura R$ 100,00 + dinheiro do dia ${cd.dinheiro_saipos != null ? R(cd.dinheiro_saipos) : '…'}${num(cd.retiradas) ? ' − retiradas ' + R(cd.retiradas) : ''})`, esp != null ? `<b>${esp < 0 ? '− ' : ''}${R(esp)}</b>` : ag)
          + (num(cd.retiradas) ? ln('Retiradas pagas com a gaveta', `<span style="font-size:12.5px;">${trEscH(cd.retiradas_detalhe || '')}</span>`) : '')
          + ln('Diferença', df == null ? tr : Math.abs(df) < 0.005 ? '<b style="color:var(--farol-ok);">bateu</b>' : `<b style="color:${df < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${df < 0 ? 'faltou' : 'sobrou'} ${R(df)}</b>${cd.destino && !/^(bateu|falta)/.test(cd.destino) ? `<div style="font-size:12px;color:var(--tx-3);">${trEscH(cd.destino)}</div>` : ''}`) + '</div>' : (''
      + ln('Troco de abertura do Salão', abre == null ? `<span style="color:var(--tx-4);">Aguardando o Saipos · Salão, ${caixaHoraLeitura(u, cx, dia)}</span>`
          : cd.aviso_abertura ? `<b style="color:var(--farol-perto);">⚠ ${caixaTrocoTxt(abre, cd.reforco_do_dia)}</b><div style="font-size:12px;color:var(--farol-perto);">a abertura tem que ser R$ 100,00</div>` : `<span style="color:var(--tx-3);">${caixaTrocoTxt(abre, cd.reforco_do_dia)} ✓</span>`)
      + ln(`Esperado no Saipos (abertura ${abre != null ? R(abre) : '…'} + dinheiro do dia ${cd.dinheiro_saipos != null ? R(cd.dinheiro_saipos) : '…'}${num(cd.retiradas) ? ' − retiradas ' + R(cd.retiradas) : ''})`, esp != null ? `<b>${esp < 0 ? '− ' : ''}${R(esp)}</b>` : (abre == null ? ag : tr))
      + (num(cd.retiradas) ? ln('Retiradas pagas com a gaveta', `<span style="font-size:12.5px;">${trEscH(cd.retiradas_detalhe || '')}</span>`) : '')
      + ln('Diferença', esp != null && esp < 0 ? '<b style="color:var(--farol-perto);">As retiradas superam o dinheiro do dia. Confira se há retirada repetida ou em outro dia.</b>' : df == null ? tr : Math.abs(df) < 0.005 ? '<b style="color:var(--farol-ok);">bateu</b>' : envPend ? `<b style="color:var(--tx-3);">${trEscH(cd.destino)}</b>` : `<b style="color:${df < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${df < 0 ? 'faltou' : 'sobrou'} ${R(df)}</b>${cd.destino && !/^(bateu|falta)/.test(cd.destino) ? `<div style="font-size:12px;color:var(--tx-3);">${trEscH(cd.destino)}</div>` : ''}`)
      + '</div>'));
    return `<div style="margin-top:6px;"><div style="font-weight:700;color:var(--tx-2);">${tit}</div>`
      + ln('Envelope contado', envCampo, envExt) + envAvTx
      + ln(`Troco na gaveta em ${caixaDdm(caixaHellenMais(dia, 1))} (lido do Saipos)`, gav != null ? (Math.abs(gav) < 0.015 ? '<span style="color:var(--tx-3);">Sem troco</span>' : R(gav)) : `<span style="color:var(--tx-4);">Aguardando o Saipos · ${caixaHoraLeitura(u, cx, caixaHellenMais(dia, 1))}</span>`)
      + ln('Total contado (envelope + gaveta)', tot != null ? `<b>${R(tot)}</b>` : tr)
      // 30/11/2026 [dono] (13:44: "considerar as retiradas de caixa, valores pagos pelo dinheiro do dia… não vir pra Hellen como dinheiro que
      // deveria ter entrado"; Financeiro): o esperado já vem do banco descontando as retiradas (salão e envelope único)
      + ln(`Esperado no Saipos (abertura ${abre != null ? (Math.abs(abre) < 0.015 ? 'sem troco' : R(abre)) : '…'} + dinheiro do dia ${cd.dinheiro_saipos != null ? R(cd.dinheiro_saipos) : '…'}${num(cd.retiradas) ? ' − retiradas ' + R(cd.retiradas) : ''})`, esp != null ? `<b>${esp < 0 ? '− ' : ''}${R(esp)}</b>` : (abre == null ? ag : tr))
      + (num(cd.retiradas) ? ln('Retiradas pagas com a gaveta', `<span style="font-size:12.5px;">${trEscH(cd.retiradas_detalhe || '')}</span>`) : '')
      // 30/11 (Financeiro): esperado negativo = retirada maior que o dinheiro do dia (lançada em dobro ou em outro dia)
      + ln('Diferença', esp != null && esp < 0 ? '<b style="color:var(--farol-perto);">As retiradas superam o dinheiro do dia. Confira se há retirada repetida ou em outro dia.</b>' : df == null ? tr : Math.abs(df) < 0.005 ? '<b style="color:var(--farol-ok);">bateu</b>' : envPend ? `<b style="color:var(--tx-3);">${trEscH(cd.destino)}</b><div style="font-size:12px;color:var(--tx-4);">R$ ${fmt(Math.abs(df))} saíram para a Água Verde; quando ela marcar "Chegou", esta linha fecha sozinha</div>` : `<b style="color:${df < 0 ? 'var(--farol-fora)' : 'var(--farol-ok)'};">${df < 0 ? 'faltou' : 'sobrou'} ${R(df)}</b>${cd.destino && !/^(bateu|falta)/.test(cd.destino) ? `<div style="font-size:12px;color:var(--tx-3);">${trEscH(cd.destino)}</div>` : df < 0 && !num(cd.retiradas) ? '<div style="font-size:12px;color:var(--farol-perto);">Confira se houve pagamento em dinheiro.</div>' : ''}`)
      + '</div>';
  })()) + caixaDinDecidirHtml(u, dia, cd)).join('');
  // 2) venda a venda — r13 (A, Organizador 03/12: lista "1 a decidir" × dia "✓ pronto", AV 27/11): a conta vem de caixaDiaContagem,
  // a MESMA que a lista de caixas usa (caso c66: contador da lista = soma dos quadros do dia)
  const CT = caixaDiaContagem(u, dia), { pendF, onlP, nDesc, nCanc, nCob, abertosF, fechDup, fechN } = CT;
  const eu = String((rmbSessao() || {}).email || '').toLowerCase();
  const podeConf = (typeof souODono === 'function' && souODono()) || (CAIXA_RESP || []).some(r => r.unidade === u && String(r.email).toLowerCase() === eu);
  const ok = !pendF.length && !onlP.length && !nDesc && !nCanc && !abertosF.length && envGrav;
  // 26/11 (dono: SB "1 a fazer" com "nenhuma pendente"): diz QUAL é a coisa a fazer
  const faltaEnv = setores.filter(cd => cd.contado == null && !caixaSemDinheiro(cd)).map(cd => 'contar o envelope do ' + (cd.caixa === 'SALÃO' ? 'Salão' : 'Delivery'));
  const fechPend = setores.reduce((a, cd) => a + (CAIXA_FECHDIF || []).filter(x => x.unidade === u && String(x.dia).slice(0, 10) === dia && x.caixa === cd.caixa && (x.situacao === 'PENDENTE' || x.situacao === 'SUGESTAO_FORMA') && caixaFechNaoFiado(x)).length, 0);
  if (fechPend) faltaEnv.push(fechPend + (fechPend === 1 ? ' pendência de pagamento do fechamento do Saipos' : ' pendências de pagamento do fechamento do Saipos'));
  const faltaCont = faltaEnv.filter(t => /^contar/.test(t));
  // 02/12/2026 [dono] (16:06): depois do dinheiro, os quadros onde se decide, nesta ordem — 1 Cartão (a maior e a menor), 2 Fiado,
  // 3 Descontos, 4 Cancelamentos, 5 Resolvidas (fechado: tudo que bateu, com o detalhe da venda, e a conta do fechamento do Saipos)
  const cxs = CT.setores;   // os mesmos caixas da conta (r13 A)
  const fechS = cxs.map(cx => caixaFechSaiposHtml(u, dia, cx, 'decidir', 'S', fechDup)).join(''), fechF = cxs.map(cx => caixaFechSaiposHtml(u, dia, cx, 'decidir', 'F', fechDup)).join('');
  const { nCart, vCart } = CT;
  // rodada 4 (dono 23:48): o quadro vale para cartão e Pix; só duas listas, Sobrou e Faltou (as formas do fechamento entram nelas)
  const q1 = caixaQuadro('1 · Pendências de pagamento (cartão e Pix)', nCart ? `${nCart} a decidir${vCart ? ' · ' + R(vCart) : ''}` : '', nCart,
    (nCart ? (() => { const S = pendF.filter(p => p.tipo === 'maquininha_sem_venda'), F = pendF.filter(p => p.tipo !== 'maquininha_sem_venda');
      const fS = fechN('S'), fF = fechN('F');
      const tit = (t, L, fx, fh, d) => (L.length || fx.length) ? `<div class="cx-sub">${t} ${d} <span>· ${L.length + fx.length} · ${R(L.reduce((a, p) => a + Math.abs(+p.valor || 0), 0) + fx.reduce((a, x) => a + Math.abs(+x.saldo || 0), 0))}</span></div>` + caixaGrade((L.length ? caixaPendLinhas(L) : '') + fh) : '';
      return tit('Sobrou', S, fS, fechS, 'na maquininha') + tit('Faltou', F, fF.concat(onlP.map(x => ({ saldo: x.valor }))), fechF + caixaOnlineLinhas(onlP), 'na maquininha'); })() : '')
    || '', k + 'q1');
  const q2 = caixaFiadoQuadroHtml(u, dia, null);
  const q34 = caixaQDHtml('desc', u, dia) + caixaQDHtml('canc', u, dia) + caixaCobQuadroHtml(u, dia);   // r20: cancelado e cobrado na entrega
  // 02/12 (Organizador: "Faltam N decisões: X cartão · Y fiado · Z desconto · W cancelamento", cada item leva ao quadro)
  const nFiado = abertosF.length, nDinD = CT.nDin || 0, nTot = nCart + nFiado + nDesc + nCanc + nCob + nDinD;   // 18/12 (c194): falta de dinheiro também é decisão
  const esp = (CAIXA_CONF || []).some(c => c.unidade === u && c.dia === dia) ? '' : caixaEsperaTxt(u, dia);   // 14/12
  const ir = (n, rot, id) => n ? `<a href="javascript:void(0)" onclick="caixaIrQuadro('cxq_${id}')" style="color:var(--farol-perto);">${n} ${rot}</a>` : '';
  const resumo = `<div style="margin:6px 0 10px;padding:8px 10px;border:1px solid var(--line-2);border-radius:8px;">`
    + (nTot ? `<b style="color:var(--farol-perto);">${nTot} ${nTot === 1 ? 'decisão' : 'decisões'} da responsável financeira</b> · ` + [ir(nCart, nCart === 1 ? 'pagamento' : 'pagamentos', k + 'q1'), ir(nFiado, nFiado === 1 ? 'fiado' : 'fiados', k + 'fiado'), ir(nDesc, nDesc === 1 ? 'desconto' : 'descontos', k + 'desc'), ir(nCanc, nCanc === 1 ? 'cancelamento' : 'cancelamentos', k + 'canc'), ir(nCob, nCob === 1 ? 'cancelado e cobrado' : 'cancelados e cobrados', k + 'cob'), nDinD ? `<a href="javascript:void(0)" onclick="const e=document.querySelector('.cx-din-decidir'); if (e) e.scrollIntoView({behavior:'smooth',block:'center'});" style="color:var(--farol-perto);">falta de dinheiro</a>` : ''].filter(Boolean).join(' · ')
      : faltaCont.length || esp ? '' : '<b style="color:var(--farol-ok);">✓ Dia pronto para fechar</b>')
    + (esp ? `<div style="color:var(--tx-3);">${esp}</div>` : '')
    + (faltaCont.length ? `${nTot ? '<br>' : ''}<b style="color:var(--farol-perto);">Falta contar: ${faltaCont.map(t => t.replace('contar o envelope do ', '')).join(' e ')}.</b>` : '')
    + (CAIXA_TFP || []).filter(t => t.unidade === u && String(t.dia).slice(0, 10) === dia && caixaTfpNaoFeito(t))
      .map(t => `<br><b style="color:var(--farol-fora);">✗ A troca de forma não foi feita no Saipos</b> <span style="font-size:12.5px;color:var(--tx-3);">— ${trEscH(caixaTfpNaoFeitoTxt(t))}</span>`).join('') + '</div>';
  const res = CAIXA_BATEU[u + '|' + dia], resF = res && CAIXA_VER_CX && doisCx && res.porCx ? res.porCx(CAIXA_VER_CX) : res;
  const fechRes = cxs.map(cx => caixaFechSaiposHtml(u, dia, cx, 'resolvidas') + caixaValeEsperaHtml(u, dia, cx)).join('')
    + caixaFiadoQuadroHtml(u, dia, null, 'resolvidas') + caixaQDHtml('desc', u, dia, 'resolvidas') + caixaQDHtml('canc', u, dia, 'resolvidas')
    + caixaQuebrasResolvidasHtml(u, dia) + caixaCobQuadroHtml(u, dia, 'resolvidas');
  const q5 = `<details class="cx-quadro"><summary><b style="color:var(--farol-ok);">5 · Resolvidas</b>${resF && resF.n ? ` <span style="color:var(--tx-3);">· ${resF.n} · ${R(resF.v)}</span>` : ''}</summary><div class="cx-quadro-corpo">
    ${resF && resF.n ? '<div class="cx-sub">Cartões conferidos <span>Maquininha e banco batem com o Saipos.</span></div>' + caixaBateuTabela(resF.itens) : '<div style="color:var(--tx-4);">Ainda sem dados de cartão neste dia.</div>'}
    ${fechRes ? `<div style="margin-top:8px;">${fechRes}</div>` : ''}${caixaFormaTrocadaHtml(u, dia)}${caixaCasadoRegraHtml(u, dia)}</div></details>`;
  return sec(`Conferência do caixa de ${caixaDdm(dia)}`,
    resumo + `<div style="margin-bottom:8px;">${din}</div>` + q1 + caixaTaxaRedeHtml(u, dia) + q2 + q34 + q5
    + (podeConf ? `<div style="margin-top:8px;">${caixaAtualBotao(u, dia)}</div>` : ''));
}
// regra 1d (dono 03/12 01:59): a forma trocada que o banco achou vira UMA linha em Resolvidas, com o pedido ao robô
function caixaFormaTrocadaHtml(u, dia) {
  const L = (CAIXA_TFP || []).filter(t => (t.motivo === 'FORMA_TROCADA' || t.motivo === 'ONLINE' || t.motivo === 'RECEBIDO_DINHEIRO') && t.unidade === u && String(t.dia).slice(0, 10) === dia);
  if (!L.length) return '';
  const reaisCc = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return '<div class="cx-sub" style="margin-top:8px;">Trocas de forma de pagamento</div>'
    + L.map(t => `<div style="padding:4px 0;border-top:1px dashed var(--line);font-size:13px;">${caixaTotemDe(t.id_sale) ? caixaTotemDe(t.id_sale) + ' · ' : ''}${trEscH(caixaRefTxt(t.id_sale) || 'venda ' + t.id_sale)} · ${reaisCc(t.valor)} · ${trEscH(t.forma_antes || '')} → ${trEscH(t.forma_nova || '')} · ${caixaTfpNaoFeito(t)
      ? `<b style="color:var(--farol-fora);">✗ a troca não foi feita no Saipos</b>${caixaGradeSub(trEscH(caixaTfpNaoFeitoTxt(t)))}`
      : `<span style="color:var(--tx-3);">${t.feito_em ? '✓ ' + trEscH(String(t.resultado || 'trocado no Saipos').split(':')[0].toLowerCase().replace('_', ' ')) : 'Troca automática pendente'}</span>`}</div>`).join('');
}
// r17 (dono 03/12 17:33, AV 02/12: "esse 72,75 sem venda está estranho"): o que o banco resolveu sozinho por regra fora do par venda × passada
// — pedido CANCELADO e cobrado na entrega (o dinheiro entrou; a venda segue cancelada) e pedido da logística do iFood cobrado pelo iFood (vem no
// repasse). Uma linha em Resolvidas, sem decisão (caso c94)
// r20 (dono 03/12 18:08: "a pergunta pra Hellen tem que ir pra tela de Fechamento, já faz isso"; livro
// caixa-cancelado-e-cobrado-hellen-pergunta-delivery): o "cancelado e cobrado na entrega" (regra 4h — o iFood cancelou e o motoboy cobrou
// mesmo assim) NÃO fica mudo em Resolvidas: vira pergunta da Hellen no Fechamento, com Decidir, até a resposta. Duas respostas:
// "entregue, fica com a empresa" e "devolver ao cliente" (caixa_pendencia_decidir SEM_EFEITO, chave 'cancob:NSU …'). Ex.: AV 02/12 pedido
// 1866 / iFood 7422, R$ 72,75, Robson Leal: o iFood cancelou às 21:38 e o motoboy cobrou às 21:41. O WhatsApp foi cancelado: a tela é o
// único lugar da pergunta (caso c99).
const caixaCobChave = c => 'cancob:' + String(c.chave || '').replace(/^rede:/, '');
const caixaCobDec = c => (CAIXA_VALID || []).filter(v => v.unidade === c.unidade && String(v.dia).slice(0, 10) === String(c.dia).slice(0, 10) && v.chave === caixaCobChave(c) && !v.desfeita_em).slice(-1)[0];
const caixaCobDoDia = (u, dia) => (CAIXA_CASREGRA || []).filter(c => c.regra === 'CANCELADO_COBRADO' && c.unidade === u && String(c.dia).slice(0, 10) === dia);
const caixaCobAbertos = (u, dia) => caixaCobDoDia(u, dia).filter(c => !caixaCobDec(c));
function caixaCobHoras(c) {
  const t = String(c.texto || ''), a = /iFood às (\d\d:\d\d)/.exec(t), b = /às (\d\d:\d\d), maquininha/.exec(t);
  return { canc: a ? a[1] : '?', cobr: b ? b[1] : String(c.hora || '').slice(0, 5) };
}
function caixaCobQuadroHtml(u, dia, modo) {
  const R = v => 'R$ ' + fmt(Math.abs(Number(v || 0))), k = (u + dia).replace(/[^A-Z0-9]/g, '');
  const T = caixaCobDoDia(u, dia).filter(c => caixaNaFrente(c.caixa || 'DELIVERY')), A = T.filter(c => !caixaCobDec(c)), F = T.filter(c => caixaCobDec(c));
  const lin = c => { const H = caixaCobHoras(c), d = caixaCobDec(c), G = caixaGradeVenda(c.id_sale), ch = caixaCobChave(c);
    const perg = `confirmar com a equipe do delivery: o iFood cancelou às ${H.canc} e o motoboy cobrou às ${H.cobr} — entregou? o cliente quis pagar?`;
    const bt = (rot, op) => `<button class="preset-btn" style="padding:3px 10px;margin:1px 0;" onclick="caixaCobDecidir('${trEscH(u)}', '${dia}', '${trEscH(ch)}', '${op}', this)">${rot}</button>`;
    const quem = d ? String(d.quem || '').split('@')[0] : '', qd = d && d.validado_em ? new Date(d.validado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
    const decTx = d ? `<b style="color:var(--farol-ok);">✓ ${trEscH(/devolver/i.test(String(d.descricao || '')) ? 'devolver ao cliente' : 'entregue, fica com a empresa')}</b>${caixaGradeSub((quem ? 'por ' + trEscH(quem) : '') + (qd ? ' em ' + qd : ''))}` : '';
    return caixaGradeLinha({ id: c.id_sale, dlv: true, hora: trEscH(H.cobr), mesa: G.mesa, garcom: G.garcom, itens: G.itens,
      reg: `<b>${R(c.valor)}</b>${caixaGradeSub('venda cancelada no iFood às ' + H.canc)}`, pas: `<b>${R(c.valor)}</b>${caixaGradeSub('cobrado às ' + H.cobr)}`, dif: caixaGradeDif(c.valor, true),
      oque: `<b>cancelado e cobrado na entrega</b>${caixaGradeSub(trEscH(perg))}`, onde: trEscH(String(c.texto || '').replace(/^.*?maquininha/, 'maquininha')),
      acao: d ? decTx + caixaGradeBtDecidir('Mudar') : caixaGradeBtDecidir('Decidir') },
      caixaGradeExp(`<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;"><span style="font-size:12.5px;color:var(--tx-3);">${trEscH(perg)}</span> ${bt('entregue, fica com a empresa', 'E')} ${bt('devolver ao cliente', 'D')}</div>`)); };
  if (modo === 'resolvidas') return F.length ? `<div style="margin-top:8px;font-size:12.5px;color:var(--tx-3);">Cancelado e cobrado na entrega (${F.length})</div>` + caixaGrade(F.map(lin).join('')) : '';
  if (!A.length) return '';
  return caixaQuadro('Cancelado e cobrado na entrega',`${A.length} a decidir · ${R(A.reduce((a, c) => a + Number(c.valor || 0), 0))}`, A.length, caixaGrade(A.map(lin).join('')), k + 'cob');
}
async function caixaCobDecidir(u, dia, chave, op, bt) {
  const c = caixaCobDoDia(u, dia).find(x => caixaCobChave(x) === chave); if (!c) return;
  const H = caixaCobHoras(c), dev = op === 'D';
  bt.disabled = true; const t0 = bt.textContent; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: u, p_dia: dia, p_chave: chave, p_bloco: 'cancelado_cobrado', p_valor: Number(c.valor) || 0,
    p_explicacao: (dev ? 'devolver ao cliente' : 'entregue, fica com a empresa') + ' (o iFood cancelou às ' + H.canc + ', o motoboy cobrou às ' + H.cobr + ')',
    p_decisao: 'SEM_EFEITO', p_caixa: c.caixa || 'DELIVERY', p_responsavel: null,
    p_descricao: 'cancelado e cobrado na entrega: ' + (dev ? 'devolver ao cliente R$ ' + fmt(Number(c.valor)) : 'entregue, fica com a empresa') });
  if (!r.ok) { bt.disabled = false; bt.textContent = t0; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaCobDecidir(u, dia, chave, op, bt)); }
  avisoAcao('ok', `✓ ${dev ? 'Devolução ao cliente decidida' : 'Valor fica com a empresa'} · Gravado às ${avisoHora()}.`);
  await caixaRecarregarValidadas();
}
function caixaCasadoRegraHtml(u, dia) {
  const L = (CAIXA_CASREGRA || []).filter(c => c.unidade === u && String(c.dia).slice(0, 10) === dia && c.regra !== 'CANCELADO_COBRADO');   // r20: o 4h é pergunta à Hellen (caixaCobQuadroHtml)
  if (!L.length) return '';
  const tit = { CANCELADO_COBRADO: 'cancelado e cobrado na entrega', PAGO_PELO_IFOOD: 'cobrado pelo iFood', CANCELADO_IFOOD_SEM_COBRANCA: 'cancelado pelo iFood, nada a cobrar' };   // 16/12 (c180)
  return '<div class="cx-sub" style="margin-top:8px;">Resolvido pelo banco</div>'
    + L.map(c => `<div style="padding:4px 0;border-top:1px dashed var(--line);font-size:13px;">${trEscH(caixaRefTxt(c.id_sale) || (c.id_sale ? 'venda ' + c.id_sale : 'venda'))} · R$ ${fmt(Number(c.valor))} · <b style="color:var(--farol-ok);">✓ ${tit[c.regra] || trEscH(c.regra)}</b>${caixaGradeSub(trEscH(c.texto || ''))}</div>`).join('');
}
// r14b (Organizador 03/12 14:59, pedido 24: AV 27/11 venda 955593078 Débito → Dinheiro R$ 20,00, o robô cancelou porque o Saipos mexeu na
// Diferença): resultado NAO_DEU/DUVIDA do robô = a troca NÃO foi feita no Saipos. Nunca aparece como ✓; fica em vermelho em Resolvidas e no
// resumo do dia, com o que fazer à mão. Se o robô tentar de novo (a causa do pedido 24 ficou com a Transição), o pedido volta a "o robô troca
// no Saipos" e, trocado, vira ✓; a releitura do dia confirma (caso c74)
const caixaTfpNaoFeito = t => !!t && !t.cancelado && /^(NAO_DEU|DUVIDA)/.test(String(t.resultado || ''));
function caixaTfpNaoFeitoTxt(t) {
  const mot = String(t.resultado || '').replace(/^(NAO_DEU|DUVIDA):?\s*/, '');
  return `troque à mão no Saipos: ${caixaRefTxt(t.id_sale) || 'venda ' + t.id_sale}, pagamento de R$ ${fmt(Number(t.valor))} de ${t.forma_antes || '?'} para ${t.forma_nova || '?'}${mot ? ' (o robô: ' + mot.slice(0, 120) + ')' : ''}`;
}
// 02/12/2026 [dono] (22:05: "essa diferença dos dois reais não deve aparecer ali em cima, confunde"): a diferença de dinheiro que a
// Hellen já decidiu fica em 5 · Resolvidas, com o destino (vw_caixa_quebras: validado_em, motivo, tipo)
function caixaQuebrasResolvidasHtml(u, dia) {
  const Q = ((CAIXA_HELLEN || {}).quebras || []).filter(q => q.unidade === u && String(q.dia).slice(0, 10) === dia && q.validado_em && !q.desfeita_em && caixaNaFrente(q.caixa || ''));
  if (!Q.length) return '';
  const dd = t => String(t).slice(0, 10).split('-').reverse().slice(0, 2).join('/');
  return `<div style="margin-top:8px;"><b>Diferenças de dinheiro resolvidas</b>${Q.map(q => `<div style="font-size:12.5px;color:var(--tx-3);padding:3px 0;border-top:1px solid var(--line);">${trEscH(q.caixa || '')} · Faltou R$ ${fmt(Math.abs(+q.quebra))} (${trEscH(q.responsavel || 'sem responsável')}) · ${caixaDestinoFalta(q)}${q.motivo ? ' · ' + trEscH(q.motivo) : ''} · Hellen, ${dd(q.validado_em)}</div>`).join('')}</div>`;
}
// o nome do TrackEat ("Leonardo Borges") e o do cadastro podem diferir em acento e caixa: casa pelo começo
const caixaMesmoNome = (a, b) => { const n = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return !!(a && b) && (n(a) === n(b) || n(a).startsWith(n(b)) || n(b).startsWith(n(a))); };
// os blocos que o banco aceita (Financeiro 20:15): dinheiro, maquininha, pix_chave, online, desconto
const caixaBlocoBanco = (b) => ({ cofre: 'dinheiro', difsaipos: 'dinheiro', semcobr: 'maquininha', troca: 'maquininha', pix: 'maquininha' }[b] || b);
// 02/12 (dono 16:20, #3356; Financeiro 16:47): pendência de cartão do SALÃO (venda, diferença, 10%) decide-se por três botões —
// Autorizo = SEM_EFEITO · Não autorizo · desconta do 10% = FALTA_SALAO_DESCONTA · Não autorizo · quebra de caixa (empresa) = FALTA_SALAO_NAO_DESCONTA.
// O motivo da lista continua dizendo o que aconteceu (o RH lê o do 10%). Maquininha sem venda (sobra) e delivery seguem como estavam.
const CX_TRES = [['Autorizo', 'SEM_EFEITO'], ['Não autorizo · desconta do 10%', 'FALTA_SALAO_DESCONTA'], ['Não autorizo · quebra de caixa (empresa)', 'FALTA_SALAO_NAO_DESCONTA']];
// 03/12 12:32 (dono: "na sobra tem necessidade dos botões autorizo, etc?"; livro chat-frente-telas/respostas/caixa-sobrou-sem-autorizo):
// sobra não tira dinheiro da empresa — em Sobrou (maquininha_sem_venda, inclusive a venda que passou a mais) só "O que aconteceu?"
// r14 (dono 03/12 14:39: "todas as regras foram aplicadas no caixa delivery também? ali o que muda é o destino do desconto da falta, ele vai pro
// fluxo do pagar motoboys"; livros caixa-descontos-dia-falta-delivery-pelo-pagar-motoboys e falta-delivery-unida-ao-pagar-motoboys): o Faltou
// do DELIVERY decide-se pelos mesmos botões do salão; o "Não autorizo" vai ao Pagar motoboys — primeiro o delivery confirma que não recebeu
// (a falta fica "aguardando o delivery"), nunca direto ao motoboy; confirmada, desconta do motoboy da entrega (caso c73)
// r16 (dono 03/12 16:43; livro chat-frente-telas/respostas/caixa-delivery-nao-cobrou-desconta-ou-empresa-assume): o Faltou do delivery que
// nenhuma regra casou e que a Maquininha do dia também não achou é CERTEZA de não cobrado — só dois botões, sem "O que aconteceu?" nem
// botão de "outra forma" (as regras de casamento já pegam Pix e dinheiro). "Autorizo o desconto" vai direto ao Pagar motoboys (desconta do
// motoboy da entrega; o passo "o delivery confirma" ficou SUPERADO); "A empresa assume" = quebra da empresa. Motoboy que comprovar que cobrou:
// a Hellen estorna no Pagar motoboys › Acertos do dia e o valor volta no próximo pagamento (caso c80)
const CX_DOIS_DLV = [['Autorizo o desconto · Pagar motoboys', 'FALTA_DELIVERY'], ['A empresa assume', 'FALTA_DELIVERY_EMPRESA']];
// só quando há motoboy da entrega (cartão/vale cobrado na porta, a mesma lista da Maquininha do dia): sem motoboy não há de quem descontar —
// a linha segue com "O que aconteceu?" e o destino "A empresa assume" (ex.: AV 02/12 Débito R$ 14,98 pago no balcão)
const caixaDlvNaoCobrou = p => !!p && p.caixa === 'DELIVERY' && p.tipo !== 'maquininha_sem_venda' && !String(p.chave || '').startsWith('rede:') && p.bloco !== 'difsaipos' && !!caixaMotoboyDe(caixaIdDaChave(p.chave));
const CX_DLV_SEM_MOTO = [['A empresa assume · Entrega sem motoboy', 'FALTA_DELIVERY_EMPRESA']];
const caixaTres = p => p && p.caixa === 'DELIVERY' ? (caixaDlvNaoCobrou(p) ? CX_DOIS_DLV : CX_DLV_SEM_MOTO) : CX_TRES;
const caixaPend3 = p => (p.caixa === 'SALÃO' ? !p.quem : p.caixa === 'DELIVERY') && !String(p.chave || '').startsWith('rede:') && p.tipo !== 'maquininha_sem_venda' && p.bloco !== 'difsaipos';
const caixaPend3Bts = (idx, semDestaque) => caixaTres((CAIXA_PEND_IDX || {})[idx]).map(([rot], j) => `<button class="preset-btn${j || semDestaque ? '' : ' active'}" style="margin:1px 0;" onclick="caixaDecidir('${idx}', this, ${j})">${rot}</button>`).join(' ');
// 14/12/2026 [dono] 16:52 ("o 75,25 em dinheiro é referente a venda que sobrou ... um botão recebido em dinheiro na linha?"; livro
// chat-frente-telas/respostas/caixa-botao-recebido-em-dinheiro; caso c174): a venda que faltou na maquininha e foi paga em dinheiro. Quem
// grava e confere é o banco (caixa_recebido_dinheiro_gravar): só a Hellen e o dono, nunca em dia fechado, nunca sem clique. A sobra que
// cobre o valor só sugere; sem cobrir, o banco devolve o efeito e pede a confirmação.
let CAIXA_RECDIN = [];
const CX_RECDIN_URL = 'vw_caixa_recebido_dinheiro?select=id,unidade,dia,dia_venda,caixa_venda,id_sale,valor,forma_antes,quem,em&desfeito_em=is.null';
const caixaRecDinFechado = (u, dia, cx) => (CAIXA_CONF || []).some(c => c.unidade === u && String(c.dia).slice(0, 10) === dia && (!c.caixa || c.caixa === cx));
function caixaRecDinDe(p) {
  const ch = String(p.chave || '');
  if (!caixaPodeConfirmar() || !/^(venda_sem_maquininha|pix_sem_banco)$/.test(p.tipo || '') || !/^(pdv|pix|dif):\d+:/.test(ch) || caixaOrigemDe(ch)
    || /vendas da mesa/.test(p.det || '') || caixaRecDinFechado(p.u, p.dia, p.caixa)) return null;
  const cd = (COFRE_CDIA || []).find(x => x.unidade === p.u && String(x.dia).slice(0, 10) === p.dia && x.caixa === p.caixa);
  const sobra = cd && cd.diferenca_total != null ? Number(cd.diferenca_total) : null;
  return { sobra, cobre: sobra != null && sobra + 0.005 >= Math.abs(Number(p.valor || 0)) };
}
const caixaRecDinBt = (idx, forte) => `<button class="preset-btn${forte ? ' active' : ''}" onclick="caixaRecDin('${idx}', this)">Recebido em dinheiro</button>`;
// a linha embaixo da venda: a sugestão quando a sobra cobre; a confirmação quando o banco pede
function caixaRecDinLinha(idx, rd) {
  if (!rd) return '';
  return `<tr class="cx-recdin"${rd.cobre ? '' : ' style="display:none;"'}><td colspan="${CX_PEND_NCOL}" style="white-space:normal;"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">${rd.cobre
    ? `<b style="color:var(--farol-perto);">Sobrou R$ ${fmt(rd.sobra)} no dinheiro. Esta venda foi paga em dinheiro?</b>${caixaRecDinBt(idx, true)}` : ''}</div></td></tr>`;
}
async function caixaRecDin(idx, bt, ciente) {
  const p = (CAIXA_PEND_IDX || {})[idx]; if (!p) return;
  const t0 = bt.textContent; bt.disabled = true; bt.textContent = 'Gravando…';
  const volta = () => { bt.disabled = false; bt.textContent = t0; };
  const r = await trRpcSeguro('caixa_recebido_dinheiro_gravar', { p_unidade: p.u, p_dia: p.dia, p_chave: p.chave, p_ciente: !!ciente });
  if (!r.ok) { volta(); return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaRecDin(idx, bt, ciente)); }
  const j = await r.json();
  if (j.confirmar) {
    volta();
    const tr = bt.closest('.cx-pend').querySelector('.cx-recdin'); tr.style.display = '';
    tr.querySelector('div').innerHTML = `<b style="color:var(--farol-fora);">${trEscH(j.texto)}</b><button class="preset-btn active" onclick="caixaRecDin('${idx}', this, true)">Confirmar: recebido em dinheiro</button><button class="preset-btn" onclick="renderModuloCaixa()">Voltar</button>`;
    return;
  }
  const d = j.sobra_depois == null ? null : Number(j.sobra_depois);
  avisoAcao(d != null && d < -0.005 ? 'atencao' : 'ok', `✓ Gravado às ${avisoHora()}.` + (d == null ? '' : Math.abs(d) < 0.005 ? ' O dinheiro bateu.' : ` ${d < 0 ? 'Falta' : 'Sobra'} de R$ ${fmt(Math.abs(d))} no dinheiro.`));
  await caixaRecDinReler();
}
async function caixaRecDinDesfazer(id, bt) {
  bt.disabled = true; bt.textContent = 'Desfazendo…';
  const r = await trRpcSeguro('caixa_recebido_dinheiro_desfazer', { p_id: id });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Desfazer'; return avisoAcao('erro', '✗ Não foi possível desfazer: ' + (await trErroDe(r)), () => caixaRecDinDesfazer(id, bt)); }
  avisoAcao('ok', `✓ Desfeito às ${avisoHora()}. A venda voltou para a lista.`);
  await caixaRecDinReler(true);
}
async function caixaRecDinReler(voltou) {
  const H = CAIXA_HELLEN || {}, un = 'unidade=in.(' + (H.lojas || []).map(u => '"' + encodeURIComponent(u) + '"').join(',') + ')';
  await Promise.all([cofreCarregar(),
    consultarTudo('caixa_pendencia_validada?select=*&dia=gte.' + CAIXA_VALID_DESDE()).then(L => { CAIXA_VALID = L; }).catch(() => {}),
    consultarTudo(CX_RECDIN_URL + '&dia=gte.' + H.des + '&' + un).then(L => { CAIXA_RECDIN = L; }).catch(() => {}),
    consultarTudo('caixa_troca_forma_pedido?select=*&cancelado=is.false&dia=gte.' + H.des + '&' + un + '&order=pedido_em').then(L => { CAIXA_TFP = L; }).catch(() => {})]);
  CAIXA_HELLEN_CALC = null; renderModuloCaixa();
  if (voltou && caixaHellenCarregar.ctx) caixaHellenCarregar.ctx();   // a pendência pode ter saído da lista lida
}
// no dinheiro do setor: o que entrou na conta por este botão, quem marcou e o desfazer (enquanto o caixa não fechou)
function caixaRecDinNoDia(u, dia, cx, html) {
  const L = (CAIXA_RECDIN || []).filter(r => r.unidade === u && String(r.dia_venda).slice(0, 10) === dia && r.caixa_venda === cx);
  if (!L.length) return html;
  const hh = t => new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  const pode = caixaPodeConfirmar() && !caixaRecDinFechado(u, dia, cx);
  const lin = L.map(r => `<div class="cx-ln"><span>Recebido em dinheiro · ${trEscH(((CAIXA_VREF || {})[String(r.id_sale)] || {}).ref_venda || 'venda ' + r.id_sale)} <span style="color:var(--tx-4);">(estava em ${trEscH(r.forma_antes)})</span></span><span class="cx-ln-pt"></span><span class="cx-ln-v">R$ ${fmt(Number(r.valor))}</span><span class="cx-ln-x">${pode
    ? `<button class="preset-btn" onclick="caixaRecDinDesfazer(${Number(r.id)}, this)">Desfazer</button>` : ''}<span style="font-size:12px;color:var(--tx-3);">${trEscH(String(r.quem || '').split('@')[0])} em ${hh(r.em)}</span></span></div>`).join('');
  return html.replace(/<\/div>$/, lin + '</div>');
}
async function caixaDecidir(i, bt, tres) {
  const x = (CAIXA_HELLEN_CALC && CAIXA_HELLEN_CALC.itens[i]) || (CAIXA_PEND_IDX || {})[i]; if (!x || !x.pend) return;   // 'B…' = item do banco (02/12)
  const P = (CAIXA_PEND_IDX || {})[i] || {};
  const opI = Number((caixaPendEl(bt, i, 'cxOp_') || {}).value || 0), [rot, d0] = caixaOpcoes(P)[opI] || ['Outro', '*'];
  const d1 = caixaDecDaOpcao(P, d0);
  const T3 = tres != null ? caixaTres(P.caixa ? P : x)[tres] : null;
  const de = T3 ? T3[1] : d1 === '*' || d1 === '#SALAO' ? (caixaPendEl(bt, i, 'cxDe_') || {}).value : d1;
  const tx = ((caixaPendEl(bt, i, 'cxEx_') || {}).value || '').trim();
  const precisa = !T3 && (d1 === '*' || d1 === '#SALAO' || /^FALTA/.test(de || ''));
  if (precisa && tx.length < 3) return avisoAcao('atencao', '! Informe o motivo.');
  const ex = (T3 && caixaDlvNaoCobrou(P.caixa ? P : x) ? 'Motoboy não cobrou · ' + T3[0] : T3 ? rot + ' · ' + T3[0] : rot) + (tx ? ' — ' + tx : '');
  bt.disabled = true; const t0 = bt.textContent; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: x.u, p_dia: x.dia, p_chave: x.pend.chave, p_bloco: caixaBlocoBanco(x.pend.bloco), p_valor: Number(x.valor) || 0,
    p_explicacao: ex, p_decisao: de, p_caixa: x.caixa || null, p_responsavel: null, p_descricao: [x.hora, x.venda, x.forma].filter(Boolean).join(' · ') });
  if (!r.ok) { bt.disabled = false; bt.textContent = t0; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaDecidir(i, bt, tres)); }
  avisoAcao('ok', `✓ Gravado às ${avisoHora()}.`);
  await caixaRecarregarValidadas(); CAIXA_HELLEN_CALC = null; renderModuloCaixa();
}
async function caixaDescExplicar(u, dia, idSale, valor, bt) {
  const ex = (document.getElementById('cxDx_' + idSale) || {}).value || '';
  if (ex.trim().length < 3) return avisoAcao('atencao', '! Informe o motivo do desconto.');
  bt.disabled = true; bt.textContent = 'Gravando…';
  const r = await trRpcSeguro('caixa_pendencia_decidir', { p_unidade: u, p_dia: dia, p_chave: 'desc:' + idSale, p_bloco: 'desconto', p_valor: valor,
    p_explicacao: ex.trim(), p_decisao: 'DESCONTO_EXPLICADO', p_caixa: null, p_responsavel: null, p_descricao: 'desconto ' + idSale });
  if (!r.ok) { bt.disabled = false; bt.textContent = 'Gravar'; return avisoAcao('erro', '✗ Não foi possível gravar: ' + (await trErroDe(r)), () => caixaDescExplicar(u, dia, idSale, valor, bt)); }
  avisoAcao('ok', `✓ Motivo gravado às ${avisoHora()}.`);
  await caixaRecarregarValidadas(); renderModuloCaixa();
}
// 25/11/2026 [dono] (Organizador 20:16, desenho final): a contagem do dinheiro fica no FIM da tela, um cartão por loja (data e momento
// escolhidos); o "Contar dinheiro" do topo só rola até ela. O quadro do dia (venda a venda) saiu do caminho principal.
function caixaContagemFimHtml() {
  const H = CAIXA_HELLEN, lojas = caixaLojasVis();
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const nomeLoja = u => typeof lojaNome === 'function' ? lojaNome(u) : u;
  if (!cofreContaGeral()) return '';   // 11/12 (c148): a filial não conta o cofre
  return `<div class="section-label" style="text-align:left;margin-top:16px;">Contagem do dinheiro</div>`
    + lojas.map(u => `<div id="cxCont_${u.replace(/[^A-Z]/g, '')}" style="margin-top:6px;"><b>${nomeLoja(u)}</b>${cofreLinhaDia(u, hojeSP)}</div>`).join('');
}
function caixaIrContagem(u) {
  const el = document.getElementById('cxCont_' + u.replace(/[^A-Z]/g, ''));
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); const i = el.querySelector('input'); if (i) setTimeout(() => i.focus(), 400); }
}
function caixaContarEnvelope(kk) {
  CAIXA_HIST_ABERTO = kk; renderModuloCaixa();
  setTimeout(() => { const el = document.querySelector('input[id^="cdV_' + kk + '"]'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } }, 50);
}
function caixaHellenDeNovo() { CAIXA_HELLEN = null; renderModuloCaixa(); caixaHellenCarregar(); }
async function caixaHellenAbrir(i) {
  const x = CAIXA_HELLEN_CALC && CAIXA_HELLEN_CALC.itens[i];
  if (!x) return;
  if (x.acao === 'cofre' || x.acao === 'naochegou') { caixaHellenCofre(); return; }
  await abrirDiaConcartao(x.u, x.dia);
  if (x.acao === 'contar') { const el = document.querySelector('#concartao-dia input[id^="cfT_"]'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } return; }
  if (x.caixa) caixaDrillFiltro(x.caixa);
  // 05/11/2026 (Financeiro, regra 8): a troca é feita no Saipos; depois, o "atualizar este dia" confere de novo
  if (x.bloco === 'online' && x.botao === 'corrigir a forma') {
    avisoAcao('atencao', `! Forma online a conferir pela responsável financeira. A tela atualiza sozinha depois da leitura.`);
  }
}
function caixaHellenCofre() {
  const el = document.querySelector('#view-caixa .cards') || document.getElementById('tabelaCofreSbPend');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function caixaHellenExplicar(i) {
  const x = CAIXA_HELLEN_CALC && CAIXA_HELLEN_CALC.itens[i];
  if (x && x.pend) await caixaExplicarItem({ unidade: x.u, dia: x.dia }, x.pend);
}

// ── TELA DO DIEGO (SB), 3 PASSOS ─────────────────────────────────────────────────────────────────────────────────────────────
// 17/12/2026 [dono] (qui 13:38, pelo Organizador, prints do SB 16/12): "Pensei em tirar o delivery do acesso do Diego, tirar os detalhes das
// diferenças e também da contagem do dinheiro total / Ele só precisa fechar no Saipos no dia, lançar o total de dinheiro que ele tem na gaveta
// referente ao dia, e lançar o que está mandando de dinheiro pro Agua Verde"; "o valor sempre vai ser 100, então já podemos deixar esse valor
// fixo como abertura do dia seguinte". SUPERA, só para o login do SB, o c124 (Diego vê o Delivery) e o detalhe do dia. Livro
// chat-frente-telas/respostas/caixa-sb-diego-tres-passos; caso c182. Quem é: o login cujo caixa_responsaveis é só o SÃO BRAZ (o dono vê como
// ele com ?como=diego). A gaveta é o total contado, JÁ COM os R$ 100 do troco (ele conta tudo, sem conta de cabeça); a conta e a diferença
// ficam com a Hellen (vw_caixa_contagem_dia: esperado = 100 + dinheiro do dia − retiradas, desde 16/12). Os passos 2 e 3 nunca travam: com o
// caixa ainda aberto no Saipos ele grava assim mesmo e a tela diz o que falta.
const CAIXA_SB_ABRE_100_FIXA = '2026-12-16';
let CAIXA_DG = null, CAIXA_DG_CORR = {};
function caixaModoDiego() {
  const dono = typeof souODono === 'function' && souODono();
  if (dono) return /[?&]como=diego\b/.test(location.search);
  const eu = String((rmbSessao() || {}).email || '').toLowerCase();
  const minhas = [...new Set((CAIXA_RESP || []).filter(r => String(r.email).toLowerCase() === eu).map(r => r.unidade))];
  return minhas.length === 1 && minhas[0] === 'SÃO BRAZ';
}
// o "dia do caixa": até as 05:00 ainda é o turno de ontem (o Diego fecha perto da meia-noite)
const caixaDgTurno = () => new Date(Date.now() - 5 * 3600e3).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
async function caixaDiegoCarregar() {
  const alvo = document.getElementById('view-caixa'); if (!alvo) return;
  if (!CAIXA_DG) alvo.innerHTML = '<div class="contexto">Carregando o caixa…</div>';
  const U = encodeURIComponent('SÃO BRAZ'), de = caixaHellenMais(caixaDgTurno(), -6);
  const [tur, cont, fren, abr, difs] = await Promise.all([
    consultarTudo('vw_fechamento_caixa_turno?select=dia,caixa,aberto_em,fechado_em,fechado,canal_dominante&unidade=eq.' + U + '&dia=gte.' + de).catch(() => null),
    consultarTudo('caixa_contagem_dia?select=dia,contado,enviado_av,quem,atualizado_em&unidade=eq.' + U + '&caixa=eq.' + encodeURIComponent('SALÃO') + '&dia=gte.' + (de < CAIXA_SB_ABRE_100_FIXA ? de : CAIXA_SB_ABRE_100_FIXA)).catch(() => []),
    consultarTudo('caixa_frente_nome?select=caixa_usuario,nome&unidade=eq.' + U).catch(() => []),
    consultarTudo('vw_loja_dia_aberto?select=dia,aberto&unidade=eq.' + U + '&dia=gte.' + de).catch(() => []),
    consultarTudo('vw_caixa_contagem_dia?select=dia,diferenca_total&unidade=eq.' + U + '&caixa=eq.' + encodeURIComponent('SALÃO') + '&dia=gte.' + CAIXA_SB_ABRE_100_FIXA).catch(() => [])]);
  const salao = new Set((fren || []).filter(f => /sal/i.test(f.nome)).map(f => 'Caixa ' + f.caixa_usuario));
  CAIXA_DG = { tur: (tur || []).filter(t => salao.has(t.caixa) || (!/^Caixa \d/.test(t.caixa) && /SAL|BALC/i.test(t.canal_dominante || t.caixa))),
    leu: tur !== null, cont: cont || [], dif: new Map((difs || []).map(x => [String(x.dia).slice(0, 10), Number(x.diferenca_total || 0)])), fechada: new Set((abr || []).filter(x => x.aberto === false).map(x => String(x.dia).slice(0, 10))) };
  caixaDiegoDesenhar();
}
function caixaDiegoPasso1(d) {
  // só o caixa do salão ABERTO neste dia (a madrugada do caixa de ontem não conta: c177)
  const t = (CAIXA_DG.tur || []).filter(x => caixaTurnoDoDia(x, CAIXA_DG.tur, d));
  const hm = x => String(x || '').slice(11, 16);
  const bt = `<button class="preset-btn" onclick="caixaAtualizarDia(this, 'SÃO BRAZ', '${d}')">Já fechei, conferir</button>`;
  if (!t.length) return { ok: false, txt: `<span style="color:var(--tx-3);">O painel ainda não leu o caixa do salão deste dia.</span>`, bt };
  const ab = t.find(x => x.fechado === false);
  if (ab) return { ok: false, txt: `<b style="color:var(--farol-fora);">Ainda aberto no Saipos</b> <span style="color:var(--tx-3);">(aberto ${String(ab.aberto_em).slice(0, 10) === d ? '' : 'em ' + caixaDdm(ab.aberto_em) + ' '}às ${hm(ab.aberto_em)})</span>`, bt };
  const f = t.map(x => x.fechado_em).filter(Boolean).sort().pop();
  return { ok: true, txt: `<b style="color:var(--farol-ok);">✓ Fechado no Saipos${f ? ' em ' + caixaDdm(f) + ' às ' + hm(f) : ''}</b>`, bt: '' };
}
// 17/12/2026 19:15 [dono] ("combinei com ele que vai ser um envio semanal pra cá toda segunda, tem como o campo do envio aparecer somente
// na segunda pra ele?"; livro chat-frente-telas/respostas/caixa-sb-envio-so-na-segunda; caso c185): o passo 3 (envio à AV) só aparece na
// segunda — ou no 1º dia aberto da semana, se a segunda estiver fechada; nos outros dias o envio grava 0. Fora a gaveta (100 do troco), o
// dinheiro da semana fica no ENVELOPE DA SEMANA: envelope = soma de (gaveta − 100) desde 16/12 − o que foi mandado. É o que o saldo do SB
// no Saipos tem que mostrar além dos 100 (prova da gaveta e do envelope do SB).
function caixaDiegoDiaDeEnvio(d) {
  const w = new Date(d + 'T12:00:00').getDay(); if (w === 1) return true;
  const k = (w + 6) % 7; if (!k) return false;
  for (let i = 1; i <= k; i++) if (!CAIXA_DG.fechada.has(caixaHellenMais(d, -i))) return false;
  return true;
}
function caixaDiegoEnvelope(ate) {   // envelope da semana depois do dia `ate` (inclusive): null se faltou contar algum dia aberto
  // 23/12/2026 [dono] (caso c204): o que ficou na gaveta acima dos R$ 100 não se soma de novo no dia seguinte. SB 18/12 = 270 (170 a mais) e
  // 19/12 = 402 com sobra de 170,03: a sobra do dia é o dinheiro de ontem (até R$ 1), já contado; antes a tela sugeria mandar R$ 984
  let e = 0, ultimo = null, ontem = 0;
  for (const c of (CAIXA_DG.cont || []).slice().sort((a, b) => String(a.dia).localeCompare(String(b.dia)))) {
    const d = String(c.dia).slice(0, 10); if (d < CAIXA_SB_ABRE_100_FIXA || d > ate || c.contado == null) continue;
    let dia = Number(c.contado) - 100 - Number(c.enviado_av || 0);
    const dif = CAIXA_DG.dif ? CAIXA_DG.dif.get(d) || 0 : 0, resto = ontem;
    ontem = Math.max(0, dia);
    if (resto >= 1 && Math.abs(dif - resto) <= 1) dia -= resto;
    e += dia; ultimo = d;
  }
  return { valor: Math.round(e * 100) / 100, ultimo };
}
function caixaDiegoCartao(d, principal) {
  const sem = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(d + 'T12:00:00').getDay()];
  const c = (CAIXA_DG.cont || []).find(x => String(x.dia).slice(0, 10) === d), p1 = caixaDiegoPasso1(d), k = d.replace(/-/g, '');
  const gravado = c && c.contado != null && !CAIXA_DG_CORR[d];
  const envio = caixaDiegoDiaDeEnvio(d), env = caixaDiegoEnvelope(caixaHellenMais(d, gravado ? 0 : -1));
  const quando = c && c.atualizado_em ? new Date(c.atualizado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às') : '';
  const inp = (id, v) => `<input type="number" step="0.01" min="0" inputmode="decimal" id="${id}" value="${v == null ? '' : v}" placeholder="R$" style="width:140px;text-align:right;font-size:17px;background:var(--surface-2);border:1px solid var(--farol-perto);border-radius:8px;color:var(--tx-1);padding:8px;">`;
  const passo = (n, tit, sub, dir) => `<div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;justify-content:space-between;padding:10px 0;border-top:1px solid var(--line);">
      <div style="flex:1 1 220px;"><div style="font-weight:700;"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:var(--surface-2);text-align:center;line-height:22px;margin-right:6px;">${n}</span>${tit}</div>
      <div style="font-size:12.5px;color:var(--tx-3);margin:2px 0 0 28px;">${sub}</div></div><div style="text-align:right;">${dir}</div></div>`;
  const val = v => `<b style="font-size:16px;">R$ ${fmt(Number(v || 0))}</b>`;
  const falta = gravado && !p1.ok ? `<div class="contexto" style="border-color:var(--farol-perto);margin-top:8px;">Falta só o passo 1: feche o caixa no Saipos e toque em “Já fechei, conferir”.</div>` : '';
  const feito = gravado && p1.ok ? `<div style="margin-top:8px;color:var(--farol-ok);font-weight:700;">✓ Caixa de ${caixaDdm(d)} pronto. Deixe R$ 100,00 na gaveta para abrir o próximo dia.</div>` : '';
  return `<div class="contexto" style="text-align:left;margin:10px 0;${principal ? 'border-color:var(--farol-perto);' : ''}">
    <div style="font-weight:700;font-size:15px;">Caixa do salão de ${sem} ${caixaDdm(d)}${principal ? '' : ' <span style="color:var(--farol-perto);">· ficou para trás</span>'}</div>
    ${passo(1, 'Feche o caixa no Saipos', 'Depois de fechar a loja, ainda à noite.', p1.txt + (p1.bt ? '<div style="margin-top:4px;">' + p1.bt + '</div>' : ''))}
    ${passo(2, 'Dinheiro na gaveta do dia', 'Conte todo o dinheiro da gaveta, já com os R$ 100,00 do troco. Depois deixe R$ 100,00 na gaveta e guarde o resto no envelope da semana.', gravado ? val(c.contado) : inp('dgG_' + k, c ? c.contado : null))}
    ${envio ? passo(3, 'Dinheiro que está mandando para a Água Verde', `Segunda é dia de mandar o envelope da semana${env.ultimo ? ' (até ' + caixaDdm(env.ultimo) + ': R$ ' + fmt(env.valor) + ')' : ''}. Os R$ 100,00 do troco ficam na gaveta.`, gravado ? val(c.enviado_av) : inp('dgE_' + k, c && c.enviado_av != null ? c.enviado_av : (env.ultimo ? env.valor : null)))
      : `<div style="font-size:12.5px;color:var(--tx-3);padding:8px 0 0 28px;border-top:1px solid var(--line);">Envelope da semana${env.ultimo ? ' até ' + caixaDdm(env.ultimo) + ': <b style="color:var(--tx-1);">R$ ' + fmt(env.valor) + '</b>' : ''} · vai para a Água Verde na segunda.</div>`}
    <div style="display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap;margin-top:6px;">
      ${gravado ? `<span style="font-size:12px;color:var(--farol-ok);">Gravado${c.quem ? ' por ' + trEscH(String(c.quem).split('@')[0]) : ''}${quando ? ' em ' + quando : ''}</span>
        <button class="preset-btn" onclick="CAIXA_DG_CORR['${d}']=true; caixaDiegoDesenhar();">Corrigir</button>`
        : `<button class="preset-btn active" style="font-size:15px;padding:8px 18px;" onclick="caixaDiegoGravar('${d}', this)">Gravar</button>`}
    </div>${!gravado && !p1.ok ? '<div style="font-size:12px;color:var(--tx-4);text-align:right;margin-top:4px;">Pode gravar agora, mesmo com o caixa aberto no Saipos.</div>' : ''}${falta}${feito}</div>`;
}
function caixaDiegoDesenhar() {
  const alvo = document.getElementById('view-caixa'); if (!alvo || !CAIXA_DG) return;
  const lt = document.getElementById('cxLeitura'); if (lt) lt.style.display = 'none';   // a hora dos robôs não é do Diego
  const hoje = caixaDgTurno(), aberta = d => !CAIXA_DG.fechada.has(d);
  const temSalao = d => (CAIXA_DG.tur || []).some(x => caixaTurnoDoDia(x, CAIXA_DG.tur, d));
  const contado = d => (CAIXA_DG.cont || []).some(x => String(x.dia).slice(0, 10) === d && x.contado != null);
  const atras = []; for (let i = 6; i >= 1; i--) { const d = caixaHellenMais(hoje, -i); if (d >= CAIXA_SB_ABRE_100_FIXA && aberta(d) && temSalao(d) && (!contado(d) || CAIXA_DG_CORR[d])) atras.push(d); }
  const feitos = []; for (let i = 1; i <= 6 && feitos.length < 3; i++) { const d = caixaHellenMais(hoje, -i); if (aberta(d) && contado(d) && !atras.includes(d)) feitos.push(d); }
  feitos.reverse();   // 17/12 [dono] (15:16: "ordena os blocos de caixa do mais antigo pra mais novo"), como a tela completa (c138); caso c184
  const linhaFeito = d => { const c = CAIXA_DG.cont.find(x => String(x.dia).slice(0, 10) === d), p1 = caixaDiegoPasso1(d);
    return `<div style="padding:4px 0;border-top:1px solid var(--line);font-size:13px;">${p1.ok ? '<span style="color:var(--farol-ok);">✓</span>' : '<span style="color:var(--farol-fora);">●</span>'} ${caixaDdm(d)} · gaveta R$ ${fmt(Number(c.contado || 0))}${Number(c.enviado_av || 0) > 0 ? ' · mandou para a Água Verde R$ ' + fmt(Number(c.enviado_av)) : ''}${p1.ok ? '' : ' · <b style="color:var(--farol-fora);">falta fechar no Saipos</b>'}</div>`; };
  alvo.innerHTML = `<div class="section-label">Fechamento do caixa · São Braz · Salão</div>
    <div class="contexto" style="text-align:left;">Todo dia, depois de fechar a loja: <b>1</b> feche o caixa no Saipos · <b>2</b> conte a gaveta e deixe R$ 100,00 nela · na <b>segunda</b>, <b>3</b> mande o envelope da semana para a Água Verde.</div>
    ${feitos.length ? `<div style="margin-top:12px;"><div style="font-weight:700;font-size:13px;color:var(--tx-3);">Últimos dias</div>${feitos.map(linhaFeito).join('')}</div>` : ''}
    ${atras.map(d => caixaDiegoCartao(d, false)).join('')}
    ${aberta(hoje) ? caixaDiegoCartao(hoje, true) : `<div class="contexto">Hoje (${caixaDdm(hoje)}) a loja está fechada: nada a fazer.</div>`}`;
}
async function caixaDiegoGravar(d, bt) {
  const k = d.replace(/-/g, ''), g = (document.getElementById('dgG_' + k) || {}).value, e = (document.getElementById('dgE_' + k) || {}).value;
  if (g === '' || g == null || !(Number(g) >= 0)) { avisoAcao('atencao', '! Passo 2: digite o dinheiro que está na gaveta (com os R$ 100,00 do troco).'); return; }
  if (e !== '' && e != null && !(Number(e) >= 0)) { avisoAcao('atencao', '! Passo 3: digite um valor de R$ 0,00 ou mais.'); return; }
  const s = rmbSessao(); if (!s || !s.email) { avisoAcao('atencao', '! Entre novamente na sua conta.'); return; }
  bt.disabled = true; avisoAcao('enviando', 'Gravando…');
  try {
    if (typeof rmbGarantirTokenValido === 'function') await rmbGarantirTokenValido();
    const r = await fetch(`${SUPABASE_URL}/rest/v1/caixa_contagem_dia?on_conflict=unidade,dia,caixa`, { method: 'POST',
      headers: rmbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ unidade: 'SÃO BRAZ', dia: d, caixa: 'SALÃO', contado: Math.round(Number(g) * 100) / 100,
        enviado_av: caixaDiegoDiaDeEnvio(d) ? Math.round(Number(e || 0) * 100) / 100 : 0, quem: s.email, atualizado_em: new Date().toISOString() }) });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160));
    CAIXA_DG_CORR[d] = false; COFRE_CDIA = null;
    avisoAcao('ok', `✓ Gravado às ${avisoHora()}.`);
    await caixaDiegoCarregar();
  } catch (x) { bt.disabled = false; avisoAcao('erro', '✗ Não foi possível gravar. Tente de novo. (' + x.message + ')', () => caixaDiegoGravar(d, bt)); }
}
function renderModuloCaixa() {
  const alvo = document.getElementById('view-caixa');
  if (caixaModoDiego()) { if (CAIXA_DG) caixaDiegoDesenhar(); else caixaDiegoCarregar(); return; }   // 17/12 (c182): o Diego vê só os 3 passos
  caixaDiaParaCasa();   // o quadro do dia pode estar dentro de um cartão: volta para o lugar dele antes de redesenhar
  // a loja escolhida não estava nos dados lidos (ex.: abriu numa loja e trocou para a Rede): lê de novo
  if (CAIXA_HELLEN && !CAIXA_HELLEN.erro && CAIXA_HELLEN.lojas && caixaHellenLojas().some((u) => !CAIXA_HELLEN.lojas.includes(u))) { caixaHellenDeNovo(); return; }
  const visao = caixaLojaVisao();
  // 15/12/2026 (caso c176): saiu daqui a lista antiga de dias por loja com os filtros recolhidos: era montada a cada desenho e não aparecia
  // na tela desde a lista nova dos caixas
  alvo.innerHTML = `
    <div class="section-label">Fechamento de caixa${visao ? ' · ' + (typeof lojaNome === 'function' ? lojaNome(visao) : visao) : ''}</div>
    ${visao === null ? '<div class="contexto" style="border-color:var(--farol-fora);">Sua conta ainda não tem acesso à loja. Em Ajuda, informe sua loja e cidade.</div>' : ''}
    ${caixaFrenteHtml()}
    ${(() => { try { return caixaHellenHtml(); } catch (e) { return '<div class="contexto">Não foi possível carregar os caixas.</div>'; } })()}
    ${caixaContagemFimHtml()}
`;
  if (CAIXA_HELLEN !== null) caixaGuia();   // só com a lista "o que fazer" montada, nunca no "Montando…"
  // c193: a 1ª leitura da fila do robô sai quando as lojas já estão lidas (antes disso não há o que filtrar)
  if (CAIXA_FILA === null && !CAIXA_FILA_1A && CAIXA_HELLEN && CAIXA_HELLEN.lojas && CAIXA_HELLEN.lojas.length) { CAIXA_FILA_1A = true; caixaFilaCarregar(); }
}
// 05/12/2026 (dono: "excluir essa tela antiga dos descontos"): saiu a tela à parte "Descontos do salão e do balcão" (?modo=descontos);
// os descontos se decidem no quadro "3 · Descontos" de cada dia (caso c132).
// GUIA DE PRIMEIRO ACESSO (09/11/2026, dono: "pode sim, eu gostei do formato"; mecanismo no nucleo.js): abre uma vez por
// login; o "?" no canto revê. Registra uma vez por carga da página, para o redesenho não reabrir o guia no meio.
let CAIXA_GUIA_OK = false;
function caixaGuia() {
  if (CAIXA_GUIA_OK || typeof guiaRegistrar !== 'function') return;
  CAIXA_GUIA_OK = true;
  guiaRegistrar('caixa2', [   // 30/11/2026: o guia segue o quadro único
    { sel: '#tabelaCaixaQuadro', texto: 'Toque no dia (no computador, clique) para contar o envelope ou decidir pendências.' },
  ]);
  guiaTalvez('caixa2');
}

