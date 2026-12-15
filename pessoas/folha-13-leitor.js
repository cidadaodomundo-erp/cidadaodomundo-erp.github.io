// LEITOR DA FOLHA DO 13º (15/12/2026 [dono] 11:52: "tem que colocar os botões de importar a folha para conferencia, no conferencia da
// folha nas parcelas do 13º"). Lê na própria tela, com a mesma biblioteca da fatura do cartão (pdf.js 3.11.174), os dois papéis que a
// contabilidade manda: o Extrato ("Cálculo: 13o Adiantamento" = 1ª parcela, "13o Integral" = 2ª) e o Recibo de Pagamento (mesmas
// palavras no alto da folha). Só lê e devolve o que está escrito; quem confere a parcela, o ano, as somas e grava é o banco
// (rh_13_importar). A folha do mês continua no outro caminho (robô) e nunca passa por aqui.
// Teste: script/testes/folha_casos.py (casos t13_*), que roda este arquivo num navegador sem janela.
const F13_CNPJ = { '32620507000134': '350', '47578541000165': '413', '56202561000128': '944', '56201967000196': '945' };
const f13Num = (t) => Number(String(t).replace(/\./g, '').replace(',', '.'));
const f13Cent = (v) => Math.round(v * 100) / 100;
const f13Data = (t) => { const m = /(\d\d)\/(\d\d)\/(\d{4})/.exec(t || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const F13_VALOR = /^-?[\d.]*\d,\d\d$/;

// páginas = [{ itens: [{ t, x, y, w, reto }], altura }] → linhas de cima para baixo, cada uma da esquerda para a direita
function f13Linhas(itens) {
  const L = [];
  for (const i of itens.filter((k) => k.reto && k.t.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const u = L[L.length - 1];
    if (u && Math.abs(u.y - i.y) <= 2) u.itens.push(i); else L.push({ y: i.y, itens: [i] });
  }
  for (const l of L) { l.itens.sort((a, b) => a.x - b.x); l.txt = l.itens.map((i) => i.t.trim()).join(' ').replace(/\s+/g, ' '); }
  return L;
}
function f13Tipo(t) {
  return /13o?\.?\s*Adiantamento/i.test(t) ? '13_1' : /13o?\.?\s*Integral/i.test(t) ? '13_2' : null;
}
// rubricas → os campos da conferência (base do 13º, média, 1ª parcela descontada, INSS, IRRF, outros)
function f13Resumo(p) {
  const s = (f) => f13Cent(p.rubricas.filter(f).reduce((a, r) => a + r.valor, 0));
  const P = (r) => r.tipo === 'P', D = (r) => r.tipo === 'D';
  const media = (r) => P(r) && /MEDIA/i.test(r.nome), base = (r) => P(r) && !media(r) && /^13\S* SAL/i.test(r.nome);
  const prim = (r) => D(r) && /ADIANT/i.test(r.nome) && /13/.test(r.nome), inss = (r) => D(r) && /^INSS/i.test(r.nome), irrf = (r) => D(r) && /^IRRF/i.test(r.nome);
  const b = p.rubricas.find(base);
  return { ...p, avos: b && F13_VALOR.test(b.ref || '') ? f13Num(b.ref) : null, base: s(base), media: s(media), outros_prov: s((r) => P(r) && !base(r) && !media(r)),
    primeira: s(prim), inss: s(inss), irrf: s(irrf), outros_desc: s((r) => D(r) && !prim(r) && !inss(r) && !irrf(r)) };
}
function f13Extrato(paginas) {
  const linhas = paginas.flatMap((pg) => f13Linhas(pg.itens)), tudo = linhas.map((l) => l.txt).join('\n');
  const calc = /C[áa]lculo: (.+?)(?= Horas:|\n|$)/.exec(tudo), comp = /Compet[êe]ncia: (\d\d)\/(\d{4})/.exec(tudo), emp = /Empresa: (\d{3}) - (.+?)(?= P[áa]gina:|\n)/.exec(tudo);
  const geral = /L[íi]quido Geral: (-?[\d.]+,\d\d)/.exec(tudo);
  const pessoas = []; let p = null, emRub = false;
  const RUB = /(\d{1,5}) ((?:13\S* |[A-ZÀ-Ú(]).*?) (?:(-?[\d.]*\d,\d\d|\d+:\d\d) )?(-?[\d.]*\d,\d\d) ?([PD])(?= |$)/g;
  for (const l of linhas) {
    if (/^(Resumo por Rubrica|Total Geral)/.test(l.txt)) break;
    const c = /^(?:Empr\.|Contr\.?): ?(\d+) ?(.+?) Situa[çc][ãa]o:/.exec(l.txt);
    if (c) { p = { matricula: c[1], nome: c[2].trim(), admissao: f13Data((/Adm: ?(\S+)/.exec(l.txt) || [])[1]), situacao: ((/Situa[çc][ãa]o: ?(.+?) CPF:/.exec(l.txt) || [])[1] || '').trim() || null,
      salario: null, rubricas: [], proventos: null, descontos: null, liquido: null, fgts: null }; pessoas.push(p); emRub = false; continue; }
    if (!p) continue;
    if (/^Cargo:/.test(l.txt)) { const s = /Sal[áa]rio: ?([\d.]+,\d\d)/.exec(l.txt); p.salario = s ? f13Num(s[1]) : null; emRub = true; continue; }
    const t = /Proventos: ?(-?[\d.]+,\d\d) Descontos: ?(-?[\d.]+,\d\d).*? L[íi]quido: ?(-?[\d.]+,\d\d)/.exec(l.txt);
    if (t) { p.proventos = f13Num(t[1]); p.descontos = f13Num(t[2]); p.liquido = f13Num(t[3]); emRub = false; continue; }
    const g = /Valor FGTS: ?([\d.]+,\d\d)/.exec(l.txt);
    if (g) { p.fgts = f13Num(g[1]); continue; }
    if (emRub) for (const m of l.txt.matchAll(RUB)) p.rubricas.push({ cod: Number(m[1]), nome: m[2].trim(), ref: m[3] || null, valor: f13Num(m[4]), tipo: m[5] });
  }
  return { papel: 'EXTRATO', calculo: calc ? calc[1].trim() : null, tipo: f13Tipo(calc ? calc[1] : ''), mes: comp ? Number(comp[1]) : null, ano: comp ? Number(comp[2]) : null,
    empresa_cod: emp ? emp[1] : null, empresa: emp ? emp[2].trim() : null, liquido_geral: geral ? f13Num(geral[1]) : null, pessoas: pessoas.map(f13Resumo) };
}
const F13_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// Recibo: a folha traz duas vias iguais, uma em cima da outra; só a de cima é lida
function f13Recibo(paginas) {
  let cab = null; const pessoas = [];
  for (const pg of paginas) {
    const it = pg.itens.filter((i) => i.y > pg.altura / 2), L = f13Linhas(it), txt = L.map((l) => l.txt).join('\n');
    const c = /CNPJ: ?([\d./-]+)/.exec(txt), comp = /(\S+) de (\d{4})/.exec((L.find((l) => /(janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}/i.test(l.txt)) || {}).txt || '');
    if (!c) continue;
    const lc = L.find((l) => /CNPJ:/.test(l.txt)), mes = (/(\p{L}+) de \d{4}/u.exec(comp ? comp[0] : '') || [])[1];
    const h = { papel: 'RECIBO', calculo: (/(13o?\.? ?(?:Adiantamento|Integral)|Folha Mensal|Adiantamento)/i.exec(lc.txt) || [])[1] || null, tipo: f13Tipo(lc.txt), mes: mes ? F13_MES.indexOf(mes.toLowerCase()) + 1 || null : null,
      ano: comp ? Number(comp[2]) : null, empresa_cod: F13_CNPJ[c[1].replace(/\D/g, '')] || null, empresa: (L[0] || {}).txt || null, liquido_geral: null };
    if (!cab) cab = h;
    else if (cab.empresa_cod !== h.empresa_cod || cab.tipo !== h.tipo || cab.mes !== h.mes || cab.ano !== h.ano) return { ...cab, mistura: true, pessoas: [] };
    const iN = L.findIndex((l) => /Nome do Funcion[áa]rio/.test(l.txt)), ln = L.slice(iN + 1).find((l) => /^\d+ \p{L}/u.test(l.txt));
    if (iN < 0 || !ln) continue;
    const nome = ln.itens.filter((i) => i.x < 340), m = /^(\d+) (.+)$/.exec(nome.map((i) => i.t.trim()).join(' ').replace(/\s+/g, ' '));
    const tVen = it.find((i) => /^Vencimentos$/.test(i.t.trim())), tDes = it.find((i) => /^Descontos$/.test(i.t.trim())), tRef = it.find((i) => /^Refer[êe]ncia$/.test(i.t.trim())), tDesc = it.find((i) => /^Descri[çc][ãa]o$/.test(i.t.trim()));
    const yTot = (L.find((l) => /Total de Vencimentos/.test(l.txt)) || {}).y, yLiq = (L.find((l) => /Valor L[íi]quido/.test(l.txt)) || {}).y, yBase = (L.find((l) => /Sal[áa]rio Base/.test(l.txt)) || {}).y;
    if (!m || !tVen || !tDes || !tRef || yTot == null || yLiq == null || yBase == null) continue;
    const meio = (tVen.x + tVen.w + tDes.x) / 2, esq = tRef.x + tRef.w + 4;   // à direita deste ponto é valor; antes é referência
    const val = (y1, y0) => it.filter((i) => i.reto && i.y < y1 && i.y > y0 && F13_VALOR.test(i.t.trim()));
    const rubricas = [];
    for (const l of L.filter((k) => k.y < tVen.y - 2 && k.y > yTot + 2)) {
      const v = l.itens.filter((i) => i.x >= esq && F13_VALOR.test(i.t.trim())), n = l.itens.filter((i) => i.x < tRef.x - 4).map((i) => i.t.trim()).join(' ').replace(/\s+/g, ' ');
      const rf = l.itens.find((i) => i.x >= tRef.x - 4 && i.x < esq && F13_VALOR.test(i.t.trim())), k = /^(\d{1,5}) (.+)$/.exec(n);
      if (v.length !== 1) continue;
      rubricas.push({ cod: k ? Number(k[1]) : null, nome: k ? k[2] : n, ref: rf ? rf.t.trim() : null, valor: f13Num(v[0].t), tipo: v[0].x + v[0].w <= meio + 12 ? 'P' : 'D' });
    }
    const tot = val(yTot, yLiq), liq = val(yLiq + 2, yBase + 2).sort((a, b) => b.x - a.x)[0], base = val(yBase - 2, yBase - 16).sort((a, b) => a.x - b.x);
    const tp = tot.filter((i) => i.x + i.w <= meio + 12)[0], td = tot.filter((i) => i.x + i.w > meio + 12)[0];
    pessoas.push({ matricula: m[1], nome: m[2].trim(), admissao: f13Data((/Admiss[ãa]o: ?(\S+)/.exec(txt) || [])[1]), situacao: null, salario: base[0] ? f13Num(base[0].t) : null,
      rubricas, proventos: tp ? f13Num(tp.t) : null, descontos: td ? f13Num(td.t) : 0, liquido: liq ? f13Num(liq.t) : null, fgts: base[3] ? f13Num(base[3].t) : null });
  }
  return cab ? { ...cab, pessoas: pessoas.map(f13Resumo) } : null;
}
// o que está escrito no papel; null = não é Extrato nem Recibo
function f13Ler(paginas) {
  const txt = paginas.length ? f13Linhas(paginas[0].itens).map((l) => l.txt).join('\n') : '';
  if (/EXTRATO MENSAL/.test(txt) && /C[áa]lculo:/.test(txt)) return f13Extrato(paginas);
  if (/Nome do Funcion[áa]rio/.test(txt) && /Valor L[íi]quido/.test(txt)) return f13Recibo(paginas);
  return null;
}
// por que este arquivo não serve para a parcela escolhida; null = serve. O banco repete a mesma conferência antes de gravar.
function f13Recusa(d, tipo, ano) {
  const rot = { '13_1': '1ª parcela do 13º', '13_2': '2ª parcela do 13º' }, outra = tipo === '13_1' ? '13_2' : '13_1';
  if (!d) return 'este PDF não é o Extrato nem o Recibo de Pagamento da contabilidade';
  if (d.mistura) return 'o arquivo mistura empresas ou meses: envie um arquivo por empresa';
  if (!d.tipo) return /folha mensal/i.test(d.calculo || '') ? 'este arquivo é da folha do mês. Escolha o mês no filtro e importe por lá' : `este arquivo não é do 13º${d.calculo ? ` (é "${d.calculo}")` : ''}`;
  if (d.tipo !== tipo) return `este arquivo é da ${rot[d.tipo]}. Você está na ${rot[tipo]}: troque o filtro para a ${rot[outra]} e envie de novo`;
  if (d.ano !== ano || d.mes !== (tipo === '13_1' ? 11 : 12)) return `este arquivo é de ${d.mes ? String(d.mes).padStart(2, '0') + '/' : ''}${d.ano || '?'}; a ${rot[tipo]} de ${ano} é de ${tipo === '13_1' ? '11' : '12'}/${ano}`;
  if (!d.empresa_cod) return 'não reconheci a empresa deste arquivo';
  if (!d.pessoas.length) return 'não achei nenhuma pessoa no arquivo';
  return null;
}
let F13_PDFJS = null;
async function f13Paginas(dados) {
  if (!F13_PDFJS) F13_PDFJS = window.pdfjsLib ? Promise.resolve(window.pdfjsLib) : new Promise((ok, erro) => { const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; sc.onload = () => ok(window.pdfjsLib);
    sc.onerror = () => { F13_PDFJS = null; erro(new Error('a internet não deixou abrir o leitor de PDF; tente de novo')); }; document.head.appendChild(sc); });
  const lib = await F13_PDFJS;
  if (!window.pdfjsWorker) lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const doc = await lib.getDocument({ data: dados }).promise, out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n), tc = await pg.getTextContent();
    out.push({ altura: pg.view[3] - pg.view[1], itens: tc.items.filter((i) => i.str && i.str.trim()).map((i) => ({ t: i.str, x: i.transform[4], y: i.transform[5] - pg.view[1], w: i.width, reto: Math.abs(i.transform[1]) < 0.01 })) });
  }
  return out;
}
