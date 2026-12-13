// QUEM CHAMAMOS (12/12/2026, pedido do Fábio): um lugar para ver todas as pessoas interessadas em taxa/freela/fixo,
// quem chamamos, quando, por qual canal, quem respondeu e o status. Marca de confiança: titular (ponta firme),
// em avaliação, não chamar. Conta quantas vezes trabalhou e quantas faltou.
// Lê pela RPC freela_acompanhar_listar e anota pela RPC freela_registrar (o servidor confere a loja da conta).
// Não envia mensagem, não abre WhatsApp, não guarda texto de conversa. Depende de nucleo.js (trRpc, trErroDe) e loja.js.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SEQ = 0;
  var DADOS = [];
  var CANAIS = ['CDM IA', 'SAC Água Verde', 'WhatsApp Ahú', 'Freela Certo', 'Pessoalmente', 'Outro'];
  var SITUACAO = {
    interessado: ['Interessado', 'ac-amarelo'], chamado: ['Chamado', 'ac-azul'], confirmou: ['Confirmou', 'ac-verde'],
    recusou: ['Recusou', 'ac-cinza'], sumiu: ['Sumiu', 'ac-cinza'], nao_chamar: ['Não chamar', 'ac-vermelho']
  };
  var CONFIANCA = { titular: '⭐ Titular (ponta firme)', avaliacao: '🔎 Em avaliação', nao_chamar: '⛔ Não chamar' };
  var EVENTO = {
    chamamos: 'Chamamos', respondeu: 'Respondeu', confirmou: 'Confirmou', recusou: 'Recusou', trabalhou: 'Trabalhou',
    faltou: 'Faltou', sumiu: 'Sumiu', nao_chamar: 'Marcado não chamar', titular: 'Virou titular', avaliacao: 'Em avaliação'
  };
  var BOTOES = ['chamamos', 'respondeu', 'confirmou', 'recusou', 'trabalhou', 'faltou', 'sumiu'];

  function el(tag, cls, texto) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = texto;
    return e;
  }
  function chave(l) { return String(l || '').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function dia(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try { return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return d.toISOString().slice(0, 16); }
  }

  // Grupos na ordem que o Fábio precisa olhar: primeiro quem está esperando resposta nossa.
  function grupoDe(p) {
    if (p.confianca === 'nao_chamar' || p.situacao === 'nao_chamar') return 'nao';
    if (p.esperando_nos) return 'esperando';
    if (p.confianca === 'titular') return 'titular';
    return 'avaliacao';
  }
  var GRUPOS = [
    ['esperando', '🔴 Esperando resposta nossa', 'Responderam e ninguém respondeu de volta. Responda e toque no que aconteceu.'],
    ['titular', '⭐ Titulares (ponta firme)', 'Os que não faltam. São os primeiros a chamar.'],
    ['avaliacao', '🔎 Em avaliação e interessados', 'Novos ou ainda conversando.'],
    ['nao', '⛔ Não chamar', 'Por ordem do Fábio. Não chamar de novo.']
  ];

  function filtrados() {
    var loja = typeof lojaAtual === 'function' ? lojaAtual() : null;
    var k = chave(loja);
    var setor = $('acSetor') ? $('acSetor').value : '';
    return DADOS.filter(function (p) {
      if (k && k !== 'REDE' && chave(p.loja) !== k) return false;
      if (setor && p.setor !== setor) return false;
      return true;
    });
  }

  function cartao(p) {
    var card = el('section', 'fl-card ac-card');
    var topo = el('div', 'ac-topo');
    topo.appendChild(el('h4', 'fl-nome', p.nome || '(sem nome)'));
    var s = SITUACAO[p.situacao];
    if (s) topo.appendChild(el('span', 'ac-selo ' + s[1], s[0]));
    if (p.esperando_nos) topo.appendChild(el('span', 'ac-selo ac-vermelho', 'Esperando a gente'));
    card.appendChild(topo);

    var linha = [p.setor || 'Setor a confirmar', p.tipo, CONFIANCA[p.confianca] || 'Sem marca'].filter(Boolean).join(' · ');
    card.appendChild(el('p', 'ac-linha', linha));
    var ult = p.ultimo_contato_em ? 'Último contato: ' + dia(p.ultimo_contato_em) + (p.canal ? ' pelo ' + p.canal : '') : 'Ainda não chamamos';
    if (p.respondeu_em) ult += ' · Respondeu: ' + dia(p.respondeu_em);
    card.appendChild(el('p', 'ac-linha', ult));
    card.appendChild(el('p', 'ac-linha', 'Trabalhou ' + (p.trabalhou || 0) + 'x · Faltou ' + (p.faltas || 0) + 'x'));

    if (Array.isArray(p.eventos) && p.eventos.length) {
      var hist = el('details', 'ac-hist');
      hist.appendChild(el('summary', null, 'Histórico'));
      var ul = el('ul');
      p.eventos.forEach(function (e) {
        var t = dia(e.quando) + ' — ' + (EVENTO[e.tipo] || e.tipo) + (e.canal ? ' (' + e.canal + ')' : '') + (e.quem ? ' · ' + e.quem : '');
        ul.appendChild(el('li', null, t));
      });
      hist.appendChild(ul);
      card.appendChild(hist);
    }

    if (grupoDe(p) !== 'nao') card.appendChild(acoes(p));
    return card;
  }

  function acoes(p) {
    var box = el('details', 'ac-acoes');
    box.appendChild(el('summary', null, 'Anotar o que aconteceu'));
    var campo = el('label', 'fl-campo');
    campo.appendChild(el('span', 'fl-rot', 'Por qual canal'));
    var sel = el('select');
    CANAIS.forEach(function (c) { var o = el('option', null, c); o.value = c; if (c === p.canal) o.selected = true; sel.appendChild(o); });
    campo.appendChild(sel);
    box.appendChild(campo);
    var grade = el('div', 'ac-botoes');
    var recado = el('p', 'fl-recado'); recado.setAttribute('role', 'status');
    function botao(tipo, rot) {
      var b = el('button', 'fl-btn', rot); b.type = 'button';
      b.addEventListener('click', function () { anotar(p, tipo, sel.value, recado, grade); });
      grade.appendChild(b);
    }
    BOTOES.forEach(function (t) { botao(t, EVENTO[t]); });
    if (p.confianca !== 'titular') botao('titular', '⭐ Virar titular');
    if (p.confianca !== 'avaliacao') botao('avaliacao', '🔎 Em avaliação');
    botao('nao_chamar', '⛔ Não chamar mais');
    box.appendChild(grade);
    box.appendChild(recado);
    return box;
  }

  async function anotar(p, tipo, canal, recado, grade) {
    if (tipo === 'nao_chamar' && !window.confirm('Marcar ' + p.nome + ' como NÃO CHAMAR MAIS?')) return;
    var bts = grade.querySelectorAll('button');
    bts.forEach(function (b) { b.disabled = true; });
    recado.className = 'fl-recado'; recado.textContent = 'Gravando…';
    var semCanal = tipo === 'titular' || tipo === 'avaliacao' || tipo === 'nao_chamar' || tipo === 'trabalhou' || tipo === 'faltou';
    var r = null, erro = null;
    try { r = await trRpc('freela_registrar', { p_id: p.id, p_tipo: tipo, p_canal: semCanal ? null : canal }); }
    catch (e) { erro = 'Sem conexão com o banco.'; }
    if (!erro && r && !r.ok) erro = await trErroDe(r);
    if (erro) {
      recado.className = 'fl-recado fl-erro'; recado.textContent = 'Não gravou: ' + erro;
      bts.forEach(function (b) { b.disabled = false; });
      return;
    }
    carregar();
  }

  // 13/12/2026 (Fábio: "identificando essas pessoas que está funcionando, deixa bonitinho, separa salão e cozinha, faz um
  // design bonito"): quadro "Time que está dando certo" no topo. Entra quem é titular ou já trabalhou com a gente sem faltar mais
  // do que trabalhou; quem é "não chamar" nunca entra. Só mostra, não grava nada.
  function daCerto(p) {
    if (p.confianca === 'nao_chamar' || p.situacao === 'nao_chamar') return false;
    return p.confianca === 'titular' || ((p.trabalhou || 0) > 0 && (p.faltas || 0) < (p.trabalhou || 0));
  }
  function nomeBonito(n) {
    var t = String(n || '').trim();
    if (t && t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s(])\S/g, function (c) { return c.toUpperCase(); });
    return t || '(sem nome)';
  }
  function iniciais(n) {
    var ps = nomeBonito(n).replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
    return ((ps[0] || '?')[0] + (ps.length > 1 ? ps[ps.length - 1][0] : '')).toUpperCase();
  }
  var COLUNAS = [['Cozinha', '🍳 Cozinha', 'tb-coz'], ['Salão', '🍽️ Salão', 'tb-sal'], ['Produção', '🥖 Produção', 'tb-pro'], ['', '❔ Setor a confirmar', 'tb-sem']];
  function timeBom(lista) {
    var bons = lista.filter(daCerto);
    if (!bons.length) return null;
    var box = el('div', 'tb-box');
    var cab = el('div', 'tb-cab');
    cab.appendChild(el('h3', 'tb-titulo', '🏆 Time que está dando certo'));
    cab.appendChild(el('span', 'tb-total', bons.length + (bons.length === 1 ? ' pessoa' : ' pessoas')));
    box.appendChild(cab);
    box.appendChild(el('p', 'fl-nota', 'Titulares (⭐) e quem já veio trabalhar e foi bem (✅). São os primeiros a chamar para cobrir a escala.'));
    var cols = el('div', 'tb-cols');
    COLUNAS.forEach(function (c) {
      var dela = bons.filter(function (p) { var k = chave(p.setor); return c[0] ? k === chave(c[0]) : (['COZINHA', 'SALAO', 'PRODUCAO'].indexOf(k) < 0); });
      if (!dela.length) return;
      dela.sort(function (a, b) { return (a.confianca === 'titular' ? 0 : 1) - (b.confianca === 'titular' ? 0 : 1) || (b.trabalhou || 0) - (a.trabalhou || 0) || nomeBonito(a.nome).localeCompare(nomeBonito(b.nome), 'pt-BR'); });
      var col = el('section', 'tb-col ' + c[2]);
      var h = el('h4', 'tb-col-tit', c[1]); h.appendChild(el('span', 'tb-n', String(dela.length))); col.appendChild(h);
      dela.forEach(function (p) {
        var it = el('div', 'tb-pessoa');
        it.appendChild(el('span', 'tb-av', iniciais(p.nome)));
        var tx = el('div', 'tb-tx');
        tx.appendChild(el('b', null, nomeBonito(p.nome)));
        var sub = (p.confianca === 'titular' ? '⭐ Titular' : '✅ Foi bem') + ' · trabalhou ' + (p.trabalhou || 0) + 'x' + ((p.faltas || 0) ? ' · faltou ' + p.faltas + 'x' : '');
        tx.appendChild(el('small', null, sub));
        it.appendChild(tx);
        col.appendChild(it);
      });
      cols.appendChild(col);
    });
    box.appendChild(cols);
    return box;
  }

  function desenhar() {
    var alvo = $('acLista');
    if (!alvo) return;
    alvo.textContent = '';
    var lista = filtrados();
    $('acContagem').textContent = lista.length + ' pessoa(s) nesta loja.';
    var tb = timeBom(lista); if (tb) alvo.appendChild(tb);
    GRUPOS.forEach(function (g) {
      var dela = lista.filter(function (p) { return grupoDe(p) === g[0]; });
      if (!dela.length) return;
      var bloco = el('div', 'ac-grupo ac-g-' + g[0]);
      bloco.appendChild(el('h3', 'ac-titulo', g[1] + ' (' + dela.length + ')'));
      bloco.appendChild(el('p', 'fl-nota', g[2]));
      var grade = el('div', 'fl-lista');
      dela.forEach(function (p) { grade.appendChild(cartao(p)); });
      bloco.appendChild(grade);
      alvo.appendChild(bloco);
    });
    if (!lista.length) alvo.appendChild(el('p', 'fl-estado', 'Ninguém acompanhado nesta loja ainda.'));
  }

  async function carregar() {
    var meu = ++SEQ;
    var st = $('acStatus');
    if (!st) return;
    st.className = 'fl-estado'; st.textContent = 'Carregando…';
    var r = null, erro = null, j = null;
    try { r = await trRpc('freela_acompanhar_listar', {}); } catch (e) { erro = 'Sem conexão com o banco.'; }
    if (meu !== SEQ) return;
    if (!erro && r && !r.ok) erro = await trErroDe(r);
    if (!erro) { try { j = await r.json(); } catch (e) { erro = 'Resposta inválida do banco.'; } }
    if (meu !== SEQ) return;
    if (erro || !Array.isArray(j)) {
      st.className = 'fl-estado fl-erro'; st.textContent = 'Não foi possível carregar quem chamamos: ' + (erro || 'resposta inválida') + '.';
      DADOS = []; desenhar();
      return;
    }
    DADOS = j;
    st.textContent = 'Lido agora: ' + dia(new Date().toISOString()) + '.';
    desenhar();
  }

  function iniciar() {
    if (!$('acLista')) return;
    if ($('acSetor')) $('acSetor').addEventListener('change', desenhar);
    if ($('acAtualizar')) $('acAtualizar').addEventListener('click', carregar);
    if (typeof aoMudarLoja === 'function') aoMudarLoja(desenhar);
    carregar();
  }

  window.FreelasAcompanha = { iniciar: iniciar, grupoDe: grupoDe, daCerto: daCerto, nomeBonito: nomeBonito };
})();
