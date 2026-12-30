// Conversa com o Firebase: envio dos formulários e painel da equipe.
window.Banco = (function () {
  const config = window.CONFIG;
  const pronto = Boolean(config.apiKey && config.projectId);

  // ---- Site público: envia direto pela API do Firestore, sem baixar a biblioteca do Firebase ----
  const API = 'https://firestore.googleapis.com/v1';
  const MARCACOES = { inscricoes: ['pago', 'presente', 'comprovante'], camisetas: ['pago', 'entregue', 'comprovante'] };
  const COMPROVANTES = { inscricoes: 'comprovantes', camisetas: 'comprovantes_camisetas' };

  function valorDaApi(v) {
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return { integerValue: String(v) };
    return { stringValue: v };
  }

  const base = `projects/${config.projectId}/databases/(default)/documents`;
  const chave = `key=${encodeURIComponent(config.apiKey)}`;

  // Só links do Google viram botão na página inicial (as regras conferem o mesmo).
  const linkDeFotos = (link) => /^https:\/\/(drive\.google\.com|photos\.google\.com|photos\.app\.goo\.gl)\/[^\s]+$/.test(link);

  async function ler(documento) {
    const resposta = await fetch(`${API}/${base}/${documento}?${chave}`, { cache: 'no-store' });
    if (!resposta.ok && resposta.status !== 404) throw Object.assign(new Error(await resposta.text()), { status: resposta.status });
    return resposta.ok ? (await resposta.json()).fields || {} : {};
  }

  // As inscrições fecham sozinhas no sábado do retiro, às 8h30. A mesma hora está nas regras do banco.
  const ENCERRA = Date.parse('2027-02-06T08:30:00-03:00');
  const encerradas = () => Date.now() >= ENCERRA;

  // O que o administrador deixou no site e quantas vagas do 1º lote já saíram: { inscricoes, camisetas, fotos, pix, centavos (de uma camiseta), promo (valor de 2 inscrições, ou 0), usadas }.
  // Sem registro, está fechado.
  async function situacao() {
    const [campos, vagas] = await Promise.all([ler('config/site'), ler('vagas/lote1')]);
    const fotos = campos.fotos?.stringValue || '';
    return {
      inscricoes: campos.inscricoes?.booleanValue === true && !encerradas(),
      camisetas: campos.camisetas?.booleanValue === true,
      fotos: linkDeFotos(fotos) ? fotos : '',
      pix: { chave: campos.pix_chave?.stringValue || '', nome: campos.pix_nome?.stringValue || '' },
      centavos: Number(campos.camiseta_centavos?.integerValue || 0),
      promo: campos.promocao?.booleanValue === true ? Number(campos.promo_valor?.integerValue || 0) : 0,
      usadas: Number(vagas.usadas?.integerValue || 0),
    };
  }

  // Grava tudo ou nada. Se duas pessoas gravarem no mesmo instante, tenta de novo sozinho.
  async function gravar(writes, tentativas = 4) {
    const resposta = await fetch(`${API}/${base}:commit?${chave}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes }),
    });
    if (resposta.ok) return;
    if (resposta.status === 409 && tentativas > 1) {
      await new Promise((r) => setTimeout(r, 200 + Math.random() * 600));
      return gravar(writes, tentativas - 1);
    }
    throw Object.assign(new Error(await resposta.text()), { status: resposta.status });
  }

  function registroNovo(tabela, { id, ...dados }) {
    MARCACOES[tabela].forEach((m) => { dados[m] = false; });
    return {
      update: {
        name: `${base}/${tabela}/${id}`,
        fields: Object.fromEntries(Object.entries(dados).map(([c, v]) => [c, valorDaApi(v)])),
      },
      updateTransforms: [{ fieldPath: 'criado_em', setToServerValue: 'REQUEST_TIME' }],
    };
  }

  // Promoção: as duas inscrições entram juntas ou nenhuma entra.
  const enviarDupla = (a, b) => gravar([
    registroNovo('inscricoes', { ...a, dupla: b.id }),
    registroNovo('inscricoes', { ...b, dupla: a.id }),
  ]);

  // deNovo: a resposta do envio anterior se perdeu. Se ele chegou, basta repetir a inscrição, sem gastar outra vaga.
  async function enviar(tabela, dados, deNovo = false) {
    const { id } = dados;
    const registro = registroNovo(tabela, dados);
    if (dados.lote !== 1) return gravar([registro]);
    if (deNovo) {
      try { return await gravar([registro]); } catch (erro) { if (erro.status !== 403) throw erro; }
    }
    return gravar([registro, {
      update: { name: `${base}/vagas/lote1`, fields: { ultima: valorDaApi(id) } },
      updateMask: { fieldPaths: ['ultima'] },
      updateTransforms: [{ fieldPath: 'usadas', increment: { integerValue: '1' } }],
    }]);
  }

  // arquivo: { tipo, base64 }. Na promoção, o mesmo comprovante vale para as duas inscrições.
  const enviarComprovante = (tabela, ids, { tipo, base64 }) => gravar(ids.flatMap((id) => [
    {
      update: { name: `${base}/${COMPROVANTES[tabela]}/${id}`, fields: { tipo: valorDaApi(tipo), arquivo: { bytesValue: base64 } } },
      updateTransforms: [{ fieldPath: 'criado_em', setToServerValue: 'REQUEST_TIME' }],
    },
    {
      update: { name: `${base}/${tabela}/${id}`, fields: { comprovante: valorDaApi(true) } },
      updateMask: { fieldPaths: ['comprovante'] },
    },
  ]));

  // ---- Painel: duas contas do Firebase, iguais nas regras. A quantidade de números diz qual é ----
  const ADMIN = 'admin@example.com';
  const CONTAS = { 6: 'painel@example.com', 7: ADMIN };
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
  const GAVETA = 'rebanhao-painel'; // hora em que este aparelho entrou
  const VALIDADE = 12 * 60 * 60 * 1000; // as regras do banco usam o mesmo prazo
  let carregando = null;
  let dentro = false;
  let admin = false;
  let aoPerder = () => {};

  function carregar() {
    carregando ??= Promise.all(['app', 'auth', 'firestore'].map((m) => import(`${SDK}${m}.js`)))
      .then(([a, b, c]) => {
        const app = a.initializeApp(config);
        // long polling: no modo padrão, listas grandes podem travar em redes com antivírus ou proxy
        const db = c.initializeFirestore(app, { experimentalForceLongPolling: true });
        const f = { ...b, ...c, auth: b.getAuth(app), db };
        // senha trocada ou saída em outra aba
        f.onAuthStateChanged(f.auth, (usuario) => { if (!usuario) perder(); });
        return f;
      })
      .catch((erro) => { carregando = null; throw erro; });
    return carregando;
  }

  const venceu = () => Date.now() - Number(localStorage.getItem(GAVETA)) > VALIDADE;

  async function sair() {
    dentro = false;
    localStorage.removeItem(GAVETA);
    const f = await carregar();
    await f.signOut(f.auth);
  }

  function perder() {
    if (!dentro) return;
    sair().catch(console.error);
    aoPerder();
  }
  setInterval(() => { if (dentro && venceu()) perder(); }, 60000);

  async function temSessao() {
    const f = await carregar();
    await f.auth.authStateReady();
    if (f.auth.currentUser && venceu()) await sair();
    dentro = Boolean(f.auth.currentUser);
    admin = f.auth.currentUser?.email === ADMIN;
    return dentro;
  }

  // Devolve '' se entrou, ou o motivo: 'senha', 'espera' (muitas tentativas) ou 'desativado'.
  async function entrar(senha) {
    const f = await carregar();
    try {
      await f.signInWithEmailAndPassword(f.auth, CONTAS[senha.length], senha);
    } catch (erro) {
      const motivo = {
        'auth/invalid-credential': 'senha',
        'auth/wrong-password': 'senha',
        'auth/user-not-found': 'senha',
        'auth/too-many-requests': 'espera',
        'auth/operation-not-allowed': 'desativado',
        'auth/configuration-not-found': 'desativado',
      }[erro.code];
      if (motivo) return motivo;
      throw erro;
    }
    localStorage.setItem(GAVETA, Date.now());
    dentro = true;
    admin = f.auth.currentUser.email === ADMIN;
    return '';
  }

  // Chama aoReceber(linhas, semInternet) agora e a cada mudança feita em qualquer aparelho.
  // Devolve a função que para de acompanhar.
  async function acompanhar(lista, aoReceber, aoFalhar) {
    const f = await carregar();
    return f.onSnapshot(f.collection(f.db, lista), { includeMetadataChanges: true }, (foto) => {
      const linhas = foto.docs.map((d) => {
        const dados = d.data({ serverTimestamps: 'estimate' });
        return { ...dados, id: d.id, criado_em: dados.criado_em.toDate().toISOString() };
      });
      linhas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.criado_em.localeCompare(b.criado_em));
      aoReceber(linhas, foto.metadata.fromCache);
    }, aoFalhar);
  }

  async function acompanharSituacao(aoReceber) {
    const f = await carregar();
    return f.onSnapshot(f.doc(f.db, 'config', 'site'), { includeMetadataChanges: true }, (foto) => {
      if (foto.exists() || !foto.metadata.fromCache) aoReceber(foto.data() || {});
    }, console.error);
  }

  async function mudarSite(mudancas) {
    const f = await carregar();
    await f.setDoc(f.doc(f.db, 'config', 'site'), mudancas, { merge: true });
  }

  // Sem internet, as gravações esperam a conexão voltar para terminar.
  async function marcar(lista, id, campo, valor) {
    const f = await carregar();
    await f.updateDoc(f.doc(f.db, lista, id), { [campo]: valor });
  }

  // Apagar leva junto o comprovante e, se o 1º lote ainda não esgotou, devolve a vaga.
  async function apagar(lista, { id, lote }) {
    const f = await carregar();
    const tudo = f.writeBatch(f.db);
    tudo.delete(f.doc(f.db, lista, id));
    tudo.delete(f.doc(f.db, COMPROVANTES[lista], id));
    if (lote === 1) {
      const vagas = f.doc(f.db, 'vagas', 'lote1');
      const usadas = (await f.getDoc(vagas)).data()?.usadas || 0;
      if (usadas > 0 && usadas < Lotes.VAGAS) tudo.update(vagas, { usadas: f.increment(-1) });
    }
    await tudo.commit();
  }

  async function comprovante(lista, { id }) {
    const f = await carregar();
    const d = (await f.getDoc(f.doc(f.db, COMPROVANTES[lista], id))).data();
    return d ? new Blob([d.arquivo.toUint8Array()], { type: d.tipo }) : null;
  }

  return {
    pronto, situacao, encerradas, enviar, enviarDupla, enviarComprovante, comprovante, entrar, sair, temSessao, acompanhar, marcar, apagar, acompanharSituacao, mudarSite, linkDeFotos,
    ehAdmin: () => admin,
    quandoPerderAcesso: (f) => { aoPerder = f; },
  };
})();

// Teste sem banco: abra index.html?teste ou inscricao.html?teste. Mostra tudo funcionando e não envia nada.
// Quando o Firebase for configurado, isto não faz mais nada.
if (!Banco.pronto && location.search === '?teste' && !document.querySelector('.painel')) {
  Object.assign(Banco, {
    pronto: true,
    teste: true,
    situacao: async () => ({ inscricoes: true, camisetas: false, fotos: '', centavos: 0, promo: 0, usadas: 37, pix: { chave: 'teste@example.com', nome: 'Teste, não pague' } }),
    enviar: async () => {},
    enviarComprovante: async () => {},
  });
  const faixa = document.createElement('p');
  faixa.className = 'demonstracao';
  faixa.textContent = 'Teste: nada é enviado e o Pix é de mentira.';
  document.body.prepend(faixa);
}
