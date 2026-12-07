// 07/12/2026 [dono] Teste que barra a publicação: caixa do Salão da Água Verde de 04/12.
// Envelope 324,00 (com o troco de R$ 100,00 dentro); dinheiro do dia 222,67; retirada 100,00 → esperado 222,67 · sobrou 101,33.
// A conta mora no banco do ERP (vw_caixa_contagem_dia + caixa_troco_envelope); o teste pergunta ao banco e falha se der outro valor.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../nucleo/nucleo.js', import.meta.url), 'utf8');
const url = (src.match(/const SUPABASE_URL\s*=\s*"([^"]+)"/) || [])[1];
const key = (src.match(/const SUPABASE_ANON_KEY\s*=\s*"([^"]+)"/) || [])[1];
if (!url || !key) { console.error('FALHOU: não achei o endereço do banco em nucleo/nucleo.js'); process.exit(1); }
const r = await fetch(url + '/rest/v1/rpc/caixa_teste_troco_salao', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: '{}' });
if (!r.ok) { console.error('FALHOU: o banco respondeu ' + r.status + ' ' + await r.text()); process.exit(1); }
const t = await r.json();
const ok = t && Number(t.esperado) === 222.67 && Number(t.diferenca) === 101.33 && t.view_usa_troco === true && t.ao_vivo_ok === true && t.ok === true;
console.log((ok ? 'PASSOU' : 'FALHOU') + ': Salão AV 04/12 · esperado ' + t.esperado + ' · diferença ' + t.diferenca + ' (certo: 222.67 e 101.33) · view usa o troco: ' + t.view_usa_troco + ' · linha real de 04/12: ' + t.ao_vivo_ok);
process.exit(ok ? 0 : 1);
