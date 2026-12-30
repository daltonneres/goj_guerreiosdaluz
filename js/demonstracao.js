// Painel de demonstração: só funciona enquanto js/config.js está vazio.
// Mostra pessoas inventadas, aceita quaisquer 6 números (equipe) ou 7 (administrador) e não salva nada.
// Quando o Firebase for configurado, este arquivo não faz mais nada.
(function () {
  if (Banco.pronto) return;

  const pessoa = (nome, sexo, data_nascimento, cidade, outros) => ({
    nome, sexo, data_nascimento, cidade, telefone: '46900000000', ja_participou: true, pago: false, presente: false,
    pagamento: 'pix', valor: 50, lote: 1, comprovante: false, ...outros,
  });
  const listas = {
    inscricoes: [
      pessoa('Ana Exemplo', 'feminino', '2001-05-12', 'Dois Vizinhos', { pago: true, comprovante: true }),
      pessoa('Bruno Exemplo', 'masculino', '2011-03-25', 'Verê', { telefone_responsavel: '46900000001', ja_participou: false, comprovante: true }),
      pessoa('Carla Exemplo', 'feminino', '1999-11-02', 'São João', { restricao_alimentar: 'Lactose', pagamento: 'dinheiro', valor: 65, lote: 0, pago: true, presente: true }),
      pessoa('Diego Exemplo', 'masculino', '2009-08-30', 'Dois Vizinhos', { telefone_responsavel: '46900000002', restricao_alimentar: 'Glúten', pagamento: 'dinheiro', valor: 65, lote: 0 }),
      pessoa('Elisa Exemplo', 'feminino', '2004-01-17', 'Francisco Beltrão', { ja_participou: false }),
    ],
    camisetas: [
      { nome: 'Ana Exemplo', telefone: '46900000000', tamanho: 'M', quantidade: 1, centavos: 4500, comprovante: true, pago: true, entregue: false },
      { nome: 'Bruno Exemplo', telefone: '46900000000', tamanho: 'G', quantidade: 3, centavos: 13500, comprovante: true, pago: false, entregue: false },
    ],
  };
  for (const [nome, linhas] of Object.entries(listas)) {
    linhas.forEach((l, i) => { l.id = nome + i; l.criado_em = new Date(Date.now() - i * 3600000).toISOString(); });
  }
  const situacao = { inscricoes: true, camisetas: false, pix_chave: 'exemplo@example.com', pix_nome: 'Nome de Exemplo', camiseta_centavos: 4500 };
  const ouvintes = { inscricoes: null, camisetas: null, situacao: null };
  let admin = false;

  const avisar = (lista) => ouvintes[lista]?.(listas[lista].map((l) => ({ ...l })), false);

  window.Banco = {
    linkDeFotos: Banco.linkDeFotos,
    encerradas: Banco.encerradas,
    demonstracao: true,
    entrar: async (senha) => { admin = senha.length === 7; return ''; },
    sair: async () => {},
    temSessao: async () => false,
    ehAdmin: () => admin,
    quandoPerderAcesso() {},
    async acompanhar(lista, aoReceber) {
      ouvintes[lista] = aoReceber;
      setTimeout(() => avisar(lista));
      return () => { ouvintes[lista] = null; };
    },
    async marcar(lista, id, campo, valor) {
      listas[lista].find((l) => l.id === id)[campo] = valor;
      avisar(lista);
    },
    async apagar(lista, { id }) {
      listas[lista] = listas[lista].filter((l) => l.id !== id);
      avisar(lista);
    },
    async comprovante(lista, { nome, valor, centavos }) {
      const tela = document.createElement('canvas');
      tela.width = 600;
      tela.height = 760;
      const p = tela.getContext('2d');
      p.fillStyle = '#fdeeee';
      p.fillRect(0, 0, 600, 760);
      p.fillStyle = '#070707';
      p.font = '600 34px Montserrat, Arial';
      ['Comprovante de exemplo', nome, Lotes.reais(valor || centavos / 100)].forEach((t, i) => p.fillText(t, 48, 120 + i * 70));
      return new Promise((r) => tela.toBlob(r, 'image/jpeg'));
    },
    async acompanharSituacao(aoReceber) {
      ouvintes.situacao = aoReceber;
      aoReceber({ ...situacao });
      return () => { ouvintes.situacao = null; };
    },
    async mudarSite(mudancas) {
      Object.assign(situacao, mudancas);
      ouvintes.situacao?.({ ...situacao });
    },
  };
})();
