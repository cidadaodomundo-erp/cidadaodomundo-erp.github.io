// SETORES DENTRO DO AGRUPAMENTO "Operação das lojas" (id 'outras', montado em sistema.html outrasTelas()).
// Pedido (12/11/2026): organizar ESSE agrupamento por setor (Delivery, RH, Salão…), sem mexer nos módulos do
// Neto (casca/modulos.js), sem criar grupo paralelo e sem tirar nenhuma tela de lá. O Ponto ao Vivo (pao) fica aqui, no RH.
//
// Só apresentação: a lista de telas do agrupamento continua sendo a "sobra" calculada pela casca (nada some). Tela da sobra
// que não estiver em nenhum setor cai em "Demais telas". Quem vê cada tela continua sendo visivel()/PODE/painel_acesso.
// Tela com integração pendente (acesso ainda não conectado: sem linha em casca/paginas.js, mesmo que o arquivo da página
// exista) aparece SEM botão ativo, com o aviso.
//
// Correção 12/11/2026: os botões deste agrupamento funcionam DENTRO do portal novo. Nenhum atalho para o portal
// antigo. Chegada completa, Fila e edição da Escala estão em migração: só um aviso em texto, sem botão nem link.
// Nenhum timer, nenhuma leitura de rede, nenhuma escrita neste arquivo.
window.CASCA_SETORES_FABIO = {
  setores: [
    { id: 'delivery', nome: 'Delivery', icone: '🛵', chaves: ['delivery', 'chegada', 'pagarmoto', 'garantido', 'motodocs', 'escalaclima', 'pausadosdel', 'avaldel', 'qualidel'],
      aviso: 'Ainda sem tela: Fila de pedidos e edição da Escala.' },
    { id: 'salao', nome: 'Salão', icone: '🍽️', chaves: ['salao', 'reservas', 'pausados', 'avalsalao'] },
    { id: 'rh', nome: 'RH', icone: '👥', chaves: ['pao', 'pcartao', 'peventos', 'escalaequipe', 'freelas', 'taxaponto'] },
    { id: 'cozinha', nome: 'Cozinha e encomendas', icone: '👨‍🍳', chaves: ['cozinha'] },
    { id: 'manutencao', nome: 'Manutenção e compras', icone: '🔧', chaves: ['manutencao', 'prestadores', 'mercadolivre'] },
    { id: 'gestao', nome: 'Gestão e lojas', icone: '🗓️', chaves: ['reuniao', 'tvs'] },
  ],
  // nome do setor de sobra (tela do agrupamento que não está acima)
  demais: { id: 'demais', nome: 'Demais telas', icone: '📁' },
  // palavras de busca das telas do agrupamento que ainda não tinham (não sobrescreve casca/busca.js)
  busca: {
    pagarmoto: ['pagar motoboys', 'pagamento motoboy', 'quanto pagar', 'garantido', 'motoboy pix'],
    delivery: ['delivery do dia', 'placar do delivery', 'tempo de entrega', 'cancelamentos do dia', 'avaliacoes do dia', 'entregas'],
    salao: ['salao', 'mesas', 'comandas'],
    garantido: ['garantido', 'escala dos motoboys', 'jaison', 'chegada na fila', 'corridas do motoboy'],
    motodocs: ['documentos dos motoboys', 'cnh', 'mei', 'contrato motoboy', 'bag termica', 'bau', 'placa da moto'],
    escalaclima: ['escala', 'clima', 'chuva', 'previsao do tempo', 'quantos motoboys'],
    escalaequipe: ['escala', 'escala da equipe', 'escala funcionarios', 'quem trabalha hoje', 'buraco', 'pedir taxa'],
    taxaponto: ['ponto dos taxas', 'qr code', 'qr do ponto', 'taxa bater ponto', 'hellen'],
    avaldel: ['avaliacoes do dia', 'avaliacoes ifood', 'notas do ifood', 'sem resposta'],
    qualidel: ['qualidade', 'qualidade do delivery', 'como fomos', 'cancelamentos', 'motivo do cancelamento', 'negociacoes', 'notas baixas'],
    avalsalao: ['avaliacoes do google', 'google', 'notas do google', 'avaliacoes do salao'],
    pcartao: ['consulta de ponto', 'batidas', 'cartao de ponto', 'entrada e saida'],
    peventos: ['eventos', 'ausencias', 'ocorrencias', 'faltas', 'atestados'],
  },
};
