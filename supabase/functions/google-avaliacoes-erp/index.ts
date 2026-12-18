// @ts-nocheck
// Edge Function google-avaliacoes-erp (28/11/2026). API oficial do Google (Perfil da Empresa) DENTRO do ERP.
// Lê nota e avaliações das 4 lojas e grava pela porta google_avaliacao_receber (tela Salão → Avaliações do dia).
// Robô de respostas: a cada 5 min pega a fila (google_fila_publicar, modelo fixo, sem IA), publica e confirma.
// O robô só responde Água Verde, São Braz e Ahú; Boqueirão é só leitura.
// Segredos só no Vault do ERP (google_api.*), lidos por google_api_segredo (só service_role). Nada vai para log.
// Ações (POST, cabeçalho x-robo): coletar, testar. Sem cabeçalho: GET ?acao=entrar (link do Permitir),
// retorno do Google (?code=), POST guardar_cliente (senha de uso único).
import { createClient } from "jsr:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL");
const sb = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const SELF = `${SB_URL}/functions/v1/google-avaliacoes-erp`;
const SCOPE = "https://www.googleapis.com/auth/business.manage";
const UNIDADE = { "Água Verde": "AGUA VERDE", "Ahú": "AHU", "São Braz": "SÃO BRAZ", "Boqueirão": "BOQUEIRAO" };
const ESTRELA = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

const PRIVACIDADE = `Politica de privacidade - CDM Avaliacoes Google

1. O app so le e responde as avaliacoes dos perfis do Google das proprias lojas do Cidadao do Mundo Burgers & Arts.
2. Nome de cliente e guardado so com as iniciais.
3. Os dados ficam no banco interno da empresa e nao sao vendidos nem repassados a terceiros.
4. A autorizacao do Google fica em cofre criptografado e pode ser revogada em https://myaccount.google.com/permissions .
5. Nenhum dado de usuario do Google e usado para propaganda.`;

async function seg(nome) {
  const { data, error } = await sb.rpc("google_api_segredo", { p_nome: nome });
  if (error) throw new Error("cofre: " + error.message);
  return data;
}
async function guardar(nome, valor) {
  const { error } = await sb.rpc("google_api_guardar", { p_nome: nome, p_valor: valor });
  if (error) throw new Error("cofre: " + error.message);
}
const txt = (m, s = 200) => new Response(m, { status: s, headers: { "content-type": "text/plain; charset=utf-8" } });
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

async function accessToken() {
  const [cid, csec, rt] = await Promise.all([seg("client_id"), seg("client_secret"), seg("refresh_token")]);
  if (!cid || !csec) throw new Error("falta a credencial OAuth no cofre");
  if (!rt) throw new Error("falta o Fabio clicar Permitir (sem refresh token)");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cid, client_secret: csec, refresh_token: rt, grant_type: "refresh_token" }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("token recusado pelo Google: " + (j.error || r.status));
  return j.access_token;
}
async function g(url, tok, init = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + tok, "content-type": "application/json", ...(init.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`Google ${r.status} em ${url.split("?")[0].replace(/\d{6,}/g, "#")}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}
function unidadeDe(titulo, endereco) {
  const s = (titulo + " " + endereco).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (s.includes("sao braz")) return "São Braz";
  if (s.includes("agua verde")) return "Água Verde";
  if (s.includes("boqueirao")) return "Boqueirão";
  if (s.includes("ahu") || s.includes("delivery")) return "Ahú";
  return null;
}
const iniciais = (n) => ((n || "").split(/\s+/).filter(Boolean).map((p) => p[0].toUpperCase() + ".").join(" ") || "?").slice(0, 20);
const limpa = (c) => (c || "").replace(/\(Translated by Google\)[\s\S]*$/, "").replace(/\(Original\)\s*/, "").replace(/\s+/g, " ").trim();

async function locais(tok) {
  const contas = (await g("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", tok)).accounts || [];
  const out = [];
  for (const c of contas) {
    let pt = "";
    do {
      const j = await g(`https://mybusinessbusinessinformation.googleapis.com/v1/${c.name}/locations?readMask=name,title,storefrontAddress&pageSize=100` + (pt ? `&pageToken=${pt}` : ""), tok);
      for (const l of j.locations || []) {
        const end = [l.storefrontAddress?.addressLines?.join(" "), l.storefrontAddress?.sublocality, l.storefrontAddress?.locality].filter(Boolean).join(", ");
        const u = unidadeDe(l.title || "", end);
        if (u && !out.find((x) => x.unidade === u)) out.push({ unidade: u, caminho: `${c.name}/${l.name}` });
      }
      pt = j.nextPageToken || "";
    } while (pt);
  }
  return out;
}

async function coletar(gravar, forcar) {
  const tok = await accessToken();
  const lojas = await locais(tok);
  const chave = await seg("porta");
  const saida = [];
  for (const l of lojas) {
    const un = UNIDADE[l.unidade];
    try {
      const rv = await g(`https://mybusiness.googleapis.com/v4/${l.caminho}/reviews?pageSize=50&orderBy=updateTime%20desc`, tok);
      const recentes = (rv.reviews || []).map((r) => ({
        id: String(r.reviewId || (r.name || "").split("/").pop() || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 200),
        estrelas: ESTRELA[r.starRating], iniciais: iniciais(r.reviewer?.displayName),
        avaliada_em: r.createTime || null, atualizada_em: r.updateTime || null,
        texto: limpa(r.comment).slice(0, 1500), respondida: !!r.reviewReply?.comment,
      })).filter((x) => x.id && x.estrelas);
      if (!gravar) { saida.push({ unidade: un, nota: rv.averageRating, num: rv.totalReviewCount, recentes: recentes.length }); continue; }
      const { data, error } = await sb.rpc("google_avaliacao_receber", { p_chave: chave, p_unidade: un, p_nota: Math.round(rv.averageRating * 10) / 10, p_num: rv.totalReviewCount, p_recentes: recentes });
      saida.push({ unidade: un, ok: !error && data?.ok === true, erro: error?.message || null });
    } catch (e) { saida.push({ unidade: un, ok: false, erro: String(e.message).slice(0, 200) }); }
  }
  let robo = null;
  if (gravar && (forcar || new Date().getUTCMinutes() % 5 === 0)) robo = await publicarFila(tok, lojas, chave);
  return { lojas: saida, robo };
}

async function publicarFila(tok, lojas, chave) {
  const { data: fila, error } = await sb.rpc("google_fila_publicar", { p_chave: chave });
  if (error || !fila?.ok) return { erro: error?.message || "fila recusou" };
  const itens = fila.itens || [];
  const conf = [];
  for (const it of itens.slice(0, 30)) {
    const loja = lojas.find((l) => UNIDADE[l.unidade] === it.unidade);
    const id = String(it.id || "").replace(/[^A-Za-z0-9_-]/g, "");
    if (!loja || !id || !it.texto) { conf.push({ rid: it.rid, ok: false, erro: "faltou loja, id ou texto" }); continue; }
    try {
      await g(`https://mybusiness.googleapis.com/v4/${loja.caminho}/reviews/${id}/reply`, tok, { method: "PUT", body: JSON.stringify({ comment: String(it.texto).slice(0, 4000) }) });
      conf.push({ rid: it.rid, ok: true });
    } catch (e) { conf.push({ rid: it.rid, ok: false, erro: String(e.message).slice(0, 200) }); }
  }
  if (conf.length) await sb.rpc("google_fila_confirmar", { p_chave: chave, p_itens: conf });
  return { fila: itens.length, publicadas: conf.filter((c) => c.ok).length };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  try {
    if (req.method === "GET" && url.searchParams.get("pagina") === "privacidade") return txt(PRIVACIDADE);
    if (req.method === "GET" && (url.searchParams.get("code") || url.searchParams.get("error"))) {
      if (url.searchParams.get("error")) return txt("O Google nao autorizou. Pode fechar e avisar o Claude.", 400);
      const estado = await seg("estado");
      if (!estado || url.searchParams.get("state") !== estado) return txt("Link vencido. Avise o Claude para abrir de novo.", 400);
      const [cid, csec] = await Promise.all([seg("client_id"), seg("client_secret")]);
      const r = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code: url.searchParams.get("code"), client_id: cid, client_secret: csec, redirect_uri: SELF, grant_type: "authorization_code" }),
      });
      const j = await r.json();
      await guardar("estado", null);
      if (!j.refresh_token) return txt("O Google respondeu, mas sem a chave de longa duracao. Avise o Claude.", 400);
      await guardar("refresh_token", j.refresh_token);
      return txt("PRONTO, FABIO! O Google liberou o portal novo. Pode fechar esta aba e avisar o Claude.");
    }
    if (req.method === "GET" && url.searchParams.get("acao") === "entrar") {
      const cid = await seg("client_id");
      if (!cid) return txt("Ainda falta a credencial. Avise o Claude.", 400);
      const estado = crypto.randomUUID();
      await guardar("estado", estado);
      const a = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      a.search = new URLSearchParams({ client_id: cid, redirect_uri: SELF, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state: estado }).toString();
      return Response.redirect(a.toString(), 302);
    }
    if (req.method !== "POST") return txt("CDM Avaliacoes Google (portal novo). Privacidade: " + SELF + "?pagina=privacidade");
    const body = await req.json().catch(() => ({}));
    if (body.acao === "guardar_cliente") {
      const setup = await seg("setup");
      if (!setup || body.setup !== setup) return json({ ok: false, erro: "senha de uso unico invalida" }, 401);
      if (!/\.apps\.googleusercontent\.com$/.test(body.client_id || "") || !(body.client_secret || "").length) return json({ ok: false, erro: "credencial com formato estranho" }, 400);
      await guardar("client_id", body.client_id);
      await guardar("client_secret", body.client_secret);
      await guardar("setup", null);
      return json({ ok: true });
    }
    const robo = await seg("robo");
    if (!robo || req.headers.get("x-robo") !== robo) return json({ ok: false, erro: "nao autorizado" }, 401);
    if (body.acao === "testar") return json({ ok: true, ...(await coletar(false, false)) });
    if (body.acao === "coletar") return json({ ok: true, ...(await coletar(true, body.forcar === true)) });
    return json({ ok: false, erro: "acao desconhecida" }, 400);
  } catch (e) {
    return json({ ok: false, erro: String(e.message || e).slice(0, 300) }, 500);
  }
});
