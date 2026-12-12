-- 12/12/2026 — carga inicial do "Quem chamamos" (ordem do Fábio em 12/12). Só cadastro mínimo: nome, setor, loja, marca e datas.
-- Datas e canal vêm do WhatsApp da Cidadão do Mundo IA (só a data do contato; nenhum texto de conversa).
-- Titulares (ponta firme, não faltam): Ingry, Adriana, Meiry, Eduardo.
update freela_contato set confianca = 'titular', loja = coalesce(loja, 'AGUA VERDE') where id in (87, 88, 89);
-- Não chamar (ordem do Fábio): Diego, Lua (Lucineia). Ficam fora da lista, mas aparecem no bloco "Não chamar" para ninguém chamar de novo.
update freela_contato set confianca = 'nao_chamar', situacao = 'nao_chamar', loja = coalesce(loja, 'AGUA VERDE') where id in (29, 52, 38);

insert into freela_contato (nome, setor, tipo, loja, ativo, chamado, confianca, situacao, canal_ultimo, ultimo_contato_em, respondeu_em, esperando_nos)
values
 ('Eduardo',               'Cozinha',      'Taxa', 'AGUA VERDE', true,  true,  'titular',    null,          null,          null, null, false),
 ('Deryck',                'Cozinha', 'Taxa', 'AGUA VERDE', true,  true,  'avaliacao',  'interessado', 'CDM IA', '2026-12-08 13:09-03', '2026-12-08 23:23-03', true),
 ('Lucas Teixeira',        'Cozinha', 'Taxa', 'AGUA VERDE', true,  false, 'avaliacao',  'interessado', 'CDM IA', '2026-12-06 23:00-03', '2026-12-06 23:00-03', true),
 ('Ricardo Matsudo',       'Cozinha', 'Taxa', 'AGUA VERDE', true,  true,  'avaliacao',  'confirmou',   'Freela Certo', '2026-12-06 23:42-03', '2026-12-06 23:42-03', false),
 ('Jaqueline',             'Cozinha', 'Taxa', 'AGUA VERDE', true,  true,  'avaliacao',  'chamado',     'CDM IA', '2026-12-07 16:49-03', '2026-12-07 16:49-03', false),
 ('Jeremias',              'Cozinha',      'Taxa', 'AGUA VERDE', true,  true,  'avaliacao',  'chamado',     'WhatsApp Ahú', null, null, false),
 ('Richard Eri',           'Cozinha',      'Taxa', 'AGUA VERDE', true,  true,  'avaliacao',  'confirmou', null, null, null, false),
 ('Marcos',                'Salão',      'Taxa', 'AGUA VERDE', true,  true,  'avaliacao',  'confirmou', null, null, null, false),
 ('Esposa do Marcos (nome a confirmar)', 'Salão', 'Taxa', 'AGUA VERDE', true, true, 'avaliacao', 'confirmou', null, null, null, false),
 ('Cauay', null, 'Taxa', 'AGUA VERDE', true, true, 'avaliacao', 'confirmou', 'Freela Certo', null, null, false),
 ('Cherlie',               null,      'Taxa', 'AGUA VERDE', false, true,  'nao_chamar', 'nao_chamar',  null, null, null, false);

-- Histórico do Deryck (o caso que deixou o Fábio perdido)
insert into freela_contato_evento (contato_id, quando, tipo, canal, quem)
select id, q::timestamptz, t, 'CDM IA', 'carga inicial 12/12 (WhatsApp CDM IA)' from freela_contato,
 (values ('2026-12-07 00:09-03','respondeu'), ('2026-12-08 13:09-03','chamamos'), ('2026-12-08 13:59-03','respondeu')) v(q, t)
where nome = 'Deryck' and loja = 'AGUA VERDE';
-- Fábio 12/12: "hoje foram" Richard Eri, Marcos e a esposa, e o Cauay (Freela Certo) -> 1 vez trabalhou.
update freela_contato set trabalhou = 1 where loja = 'AGUA VERDE' and nome in ('Richard Eri', 'Marcos', 'Esposa do Marcos (nome a confirmar)', 'Cauay');
