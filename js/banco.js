// Conversa com o Firebase: envio dos formulários e painel da equipe.
window.Banco = (function () {
  const config = window.CONFIG;
  const pronto = Boolean(config.apiKey && config.projectId);

  // ---- Site público: envia direto pela API do Firestore, sem baixar a biblioteca do Firebase ----
  const API = 'https://firestore.googleapis.com/v1';
  const MARCACOES = { inscricoes: ['pago', 'presente'], camisetas: ['pago', 'entregue'] };

  function valorDaApi(v) {
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return { integerValue: String(v) };
    return { stringValue: v };
  }

  const base = `projects/${config.projectId}/databases/(default)/documents`;
  const chave = `key=${encodeURIComponent(config.apiKey)}`;

  // Só links do Google viram botão na página inicial (as regras conferem o mesmo).
  const linkDeFotos = (link) => /^https:\/\/(drive\.google\.com|photos\.google\.com|photos\.app\.goo\.gl)\/[^\s]+$/.test(link);

  // O que o administrador deixou no site: { inscricoes, camisetas, fotos }. Sem registro, está fechado.
  async function situacao() {
    const resposta = await fetch(`${API}/${base}/config/site?${chave}`, { cache: 'no-store' });
    if (!resposta.ok && resposta.status !== 404) throw Object.assign(new Error(await resposta.text()), { status: resposta.status });
    const campos = resposta.ok ? (await resposta.json()).fields || {} : {};
    const fotos = campos.fotos?.stringValue || '';
    return {
      inscricoes: campos.inscricoes?.booleanValue === true,
      camisetas: campos.camisetas?.booleanValue === true,
      fotos: linkDeFotos(fotos) ? fotos : '',
    };
  }

  async function enviar(tabela, { id, ...dados }) {
    MARCACOES[tabela].forEach((m) => { dados[m] = false; });
    const resposta = await fetch(`${API}/${base}:commit?${chave}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        writes: [{
          update: {
            name: `${base}/${tabela}/${id}`,
            fields: Object.fromEntries(Object.entries(dados).map(([c, v]) => [c, valorDaApi(v)])),
          },
          updateTransforms: [{ fieldPath: 'criado_em', setToServerValue: 'REQUEST_TIME' }],
        }],
      }),
    });
    if (!resposta.ok) throw Object.assign(new Error(await resposta.text()), { status: resposta.status });
  }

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

  async function apagar(lista, id) {
    const f = await carregar();
    await f.deleteDoc(f.doc(f.db, lista, id));
  }

  return {
    pronto, situacao, enviar, entrar, sair, temSessao, acompanhar, marcar, apagar, acompanharSituacao, mudarSite, linkDeFotos,
    ehAdmin: () => admin,
    quandoPerderAcesso: (f) => { aoPerder = f; },
  };
})();
