(function () {
  const $ = (s) => document.querySelector(s);
  const login = $('.login');
  const painel = $('.painel');
  const avisoLogin = $('.login .aviso');
  const aviso = $('.painel .aviso');
  const rede = $('.rede');
  const PRIMEIRO_DIA = '2027-02-06';
  const TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'XG'];

  const dataBR = (iso) => iso.split('-').reverse().join('/');
  const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
  const simNao = (v) => (v ? 'Sim' : 'Não');
  const fone = (d) => (d ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : '');
  const simplificar = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const idade = (nasc) => PRIMEIRO_DIA.slice(0, 4) - nasc.slice(0, 4) - (nasc.slice(5) > PRIMEIRO_DIA.slice(5) ? 1 : 0);
  const somar = (l) => l.reduce((t, p) => t + p.quantidade, 0);
  const contar = (l, f) => l.filter(f).length;

  function linkFone(numero) {
    if (!numero) return '';
    const a = document.createElement('a');
    a.href = 'https://wa.me/55' + numero;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = fone(numero);
    return a;
  }

  // Caixa de marcar: grava na hora. Desmarcar pede confirmação, para evitar toque sem querer.
  function caixa(campo, nome) {
    return (linha) => {
      const rotulo = document.createElement('label');
      const c = document.createElement('input');
      const texto = document.createElement('span');
      rotulo.className = 'marcar';
      c.type = 'checkbox';
      c.checked = linha[campo];
      c.dataset.chave = linha.id + campo;
      c.setAttribute('aria-label', `${nome}: ${linha.nome}`);
      texto.textContent = nome;
      rotulo.append(c, texto);
      c.addEventListener('change', () => {
        const valor = c.checked;
        if (!valor && !confirm(`Desmarcar "${nome}" de ${linha.nome}?`)) { c.checked = true; return; }
        gravar(Banco.marcar(aba, linha.id, campo, valor), `Não foi possível salvar "${nome}" de ${linha.nome}. Tente de novo.`);
      });
      return rotulo;
    };
  }

  // pedidos de camiseta são sempre no Pix
  const parDe = (i) => (recebidas.inscricoes || []).find((o) => i.dupla && o.id === i.dupla);
  const textoPagamento = (i) => ('quantidade' in i ? (i.centavos ? `Pix ${Lotes.reais(i.centavos / 100).replace(',00', '')}` : '') : `${i.pagamento === 'pix' ? 'Pix' : 'Dinheiro'} ${Lotes.reais(i.valor).replace(',00', '')}`);

  // Para a equipe e o administrador, o comprovante fica a um toque.
  function pagamentoNaTela(i) {
    const s = document.createElement('span');
    s.textContent = textoPagamento(i);
    if (!textoPagamento(i).startsWith('Pix')) return s;
    if (i.dupla) {
      const promo = document.createElement('small');
      promo.className = 'da-promo';
      promo.textContent = 'Promoção';
      s.append(promo);
    }
    if (!i.comprovante) {
      const falta = document.createElement('small');
      falta.className = 'sem';
      falta.textContent = 'Sem comprovante';
      s.append(falta);
      return s;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ver-comprovante';
    b.textContent = 'Ver comprovante';
    b.setAttribute('aria-label', 'Ver comprovante de ' + i.nome);
    b.addEventListener('click', () => verComprovante(i));
    s.append(b);
    return s;
  }

  function nomeComIdade(i) {
    const caixaNome = document.createElement('span');
    caixaNome.textContent = i.nome;
    if (idade(i.data_nascimento) < 18) {
      const s = document.createElement('small');
      s.textContent = `Menor de idade, ${idade(i.data_nascimento)} anos`;
      caixaNome.append(s);
    }
    return caixaNome;
  }

  // [título, texto para tela e planilha, elemento na tela (opcional), classe]
  // classe "extra": no celular só aparece em "Ver mais"; "so-planilha": não aparece na tela
  // equipe: o que sobra na visão da equipe, para achar a pessoa e marcar rápido
  const ABAS = {
    inscricoes: {
      equipe: {
        colunas: ['Nome', 'Pago', 'Presente', 'Pagamento', 'Restrição alimentar', 'Idade'],
        filtros: ['Todas as inscrições', 'Falta pagar', 'Falta chegar', 'Presentes', 'Menores de 18 anos', 'Com restrição alimentar'],
      },
      titulo: 'Inscrições',
      situacao: ['Inscrições abertas', 'Inscrições fechadas'],
      alternar: ['Abrir inscrições', 'Fechar inscrições'],
      busca: 'Buscar por nome, cidade ou telefone',
      buscarEm: ['nome', 'cidade', 'telefone', 'telefone_responsavel'],
      colunas: [
        ['Nome', (i) => i.nome, nomeComIdade],
        ['Telefone', (i) => fone(i.telefone), (i) => linkFone(i.telefone), 'numero'],
        ['Responsável', (i) => fone(i.telefone_responsavel), (i) => linkFone(i.telefone_responsavel), 'numero'],
        ['Pago', (i) => simNao(i.pago), caixa('pago', 'Pago'), 'acao'],
        ['Presente', (i) => simNao(i.presente), caixa('presente', 'Presente'), 'acao'],
        ['Pagamento', textoPagamento, pagamentoNaTela],
        ['Lote', (i) => (i.dupla ? 'Promoção' : i.lote ? `${i.lote}º lote` : 'No dia'), null, 'so-planilha'],
        ['Valor', (i) => i.valor, null, 'so-planilha'],
        ['Comprovante', (i) => simNao(i.comprovante), null, 'so-planilha'],
        ['Restrição alimentar', (i) => i.restricao_alimentar || ''],
        ['Idade', (i) => idade(i.data_nascimento), null, 'numero extra'],
        ['Nascimento', (i) => dataBR(i.data_nascimento), null, 'numero extra'],
        ['Sexo', (i) => (i.sexo === 'feminino' ? 'Feminino' : 'Masculino'), null, 'extra'],
        ['Cidade', (i) => i.cidade, null, 'extra'],
        ['Já participou', (i) => simNao(i.ja_participou), null, 'extra'],
        ['Enviado em', (i) => quando(i.criado_em), null, 'numero extra'],
      ],
      filtros: {
        'Todas as inscrições': () => true,
        'Falta pagar': (i) => !i.pago,
        'Comprovante para conferir': (i) => i.comprovante && !i.pago,
        'Pix sem comprovante': (i) => i.pagamento === 'pix' && !i.comprovante && !i.pago,
        'Promoção': (i) => i.dupla,
        'Dinheiro no dia': (i) => i.pagamento === 'dinheiro',
        'Falta chegar': (i) => !i.presente,
        'Presentes': (i) => i.presente,
        'Menores de 18 anos': (i) => idade(i.data_nascimento) < 18,
        'Primeira vez': (i) => !i.ja_participou,
        'Com restrição alimentar': (i) => i.restricao_alimentar,
        'Feminino': (i) => i.sexo === 'feminino',
        'Masculino': (i) => i.sexo === 'masculino',
      },
      totais: (l) => [
        ['inscrições', l.length],
        ['pagos', contar(l, (i) => i.pago)],
        ['reais recebidos', l.filter((i) => i.pago).reduce((t, i) => t + i.valor, 0).toLocaleString('pt-BR')],
        ['comprovantes para conferir', contar(l, (i) => i.comprovante && !i.pago)],
        ['presentes', contar(l, (i) => i.presente)],
        ['feminino', contar(l, (i) => i.sexo === 'feminino')],
        ['masculino', contar(l, (i) => i.sexo === 'masculino')],
        ['menores de 18', contar(l, (i) => idade(i.data_nascimento) < 18)],
        ['primeira vez', contar(l, (i) => !i.ja_participou)],
        ['com restrição alimentar', contar(l, (i) => i.restricao_alimentar)],
      ],
      repetida: (i) => simplificar(i.nome) + i.data_nascimento,
    },
    camisetas: {
      equipe: {
        colunas: ['Nome', 'Tamanho', 'Quantidade', 'Pago', 'Entregue', 'Pagamento'],
        filtros: ['Todos os pedidos', 'Falta pagar', 'Pago, falta entregar', ...TAMANHOS.map((t) => 'Tamanho ' + t)],
      },
      titulo: 'Camisetas',
      situacao: ['Pedidos de camiseta abertos', 'Pedidos de camiseta fechados'],
      alternar: ['Abrir pedidos', 'Fechar pedidos'],
      busca: 'Buscar por nome',
      buscarEm: ['nome'],
      colunas: [
        ['Nome', (p) => p.nome],
        ['Telefone', (p) => fone(p.telefone), null, 'so-planilha'],
        ['Tamanho', (p) => p.tamanho],
        ['Quantidade', (p) => p.quantidade],
        ['Pago', (p) => simNao(p.pago), caixa('pago', 'Pago'), 'acao'],
        ['Entregue', (p) => simNao(p.entregue), caixa('entregue', 'Entregue'), 'acao'],
        ['Pagamento', textoPagamento, pagamentoNaTela],
        ['Valor', (p) => (p.centavos ? (p.centavos / 100).toFixed(2).replace('.', ',') : ''), null, 'so-planilha'],
        ['Comprovante', (p) => simNao(p.comprovante), null, 'so-planilha'],
        ['Enviado em', (p) => quando(p.criado_em), null, 'so-planilha'],
      ],
      filtros: {
        'Todos os pedidos': () => true,
        'Falta pagar': (p) => !p.pago,
        'Comprovante para conferir': (p) => p.comprovante && !p.pago,
        'Sem comprovante': (p) => !p.comprovante && !p.pago,
        'Pago, falta entregar': (p) => p.pago && !p.entregue,
        ...Object.fromEntries(TAMANHOS.map((t) => ['Tamanho ' + t, (p) => p.tamanho === t])),
      },
      totais: (l) => [
        ['camisetas', somar(l)],
        ['pagas', somar(l.filter((p) => p.pago))],
        ...(Banco.ehAdmin() ? [
          ['reais recebidos', (l.filter((p) => p.pago).reduce((t, p) => t + (p.centavos || 0), 0) / 100).toLocaleString('pt-BR')],
          ['comprovantes para conferir', contar(l, (p) => p.comprovante && !p.pago)],
        ] : []),
        ...TAMANHOS.map((t) => ['tamanho ' + t, somar(l.filter((p) => p.tamanho === t))]),
      ],
    },
  };

  let aba = 'inscricoes';
  let linhas = [];
  let recebidas = {}; // última lista de cada aba
  let acompanhando = {}; // funções que param de acompanhar cada aba
  let acabouDeEntrar = false;
  let pendentes = 0; // marcações que ainda não chegaram ao banco
  let semInternet = false;
  let abertos = null; // o que está recebendo envios: { inscricoes, camisetas }
  let esperaRede;
  let prontas = new Map(); // linhas já desenhadas, por id
  const abertas = new Set();

  // O administrador vê tudo; a equipe, só o essencial.
  function visao() {
    const tudo = ABAS[aba];
    if (Banco.ehAdmin()) return tudo;
    const { colunas, filtros } = tudo.equipe;
    return {
      ...tudo,
      busca: 'Buscar por nome',
      buscarEm: ['nome'],
      colunas: tudo.colunas.filter(([titulo]) => colunas.includes(titulo)),
      filtros: Object.fromEntries(filtros.map((f) => [f, tudo.filtros[f]])),
      totais: aba === 'camisetas' ? tudo.totais : () => [],
    };
  }

  function limparLista() {
    prontas = new Map();
    $('.lista tbody').replaceChildren();
  }

  function mostrarLogin(texto = '') {
    Object.values(acompanhando).forEach((parar) => parar.then((f) => f?.()));
    acompanhando = {};
    recebidas = {};
    linhas = [];
    abertos = null;
    mostrarFotos();
    mostrarPix();
    mostrarPreco();
    mostrarPromo();
    semInternet = false;
    mostrarRede();
    limparLista();
    if ($('.visor').open) $('.visor').close();
    painel.hidden = true;
    login.hidden = false;
    avisoLogin.textContent = texto;
  }

  // Só avisa se a demora passar de 3 segundos, para não piscar a cada marcação.
  function mostrarRede() {
    clearTimeout(esperaRede);
    const texto = pendentes ? 'Sem internet. O que você marcou será salvo quando a conexão voltar: não feche esta página.'
      : semInternet ? 'Sem internet. A lista pode estar desatualizada.' : '';
    if (!texto || rede.textContent) rede.textContent = texto;
    else esperaRede = setTimeout(() => { rede.textContent = texto; }, 3000);
  }

  // A marcação aparece na hora; se o banco recusar, ela volta sozinha e o aviso explica.
  async function gravar(gravacao, mensagem) {
    aviso.textContent = '';
    pendentes += 1;
    mostrarRede();
    try {
      await gravacao;
    } catch (erro) {
      console.error(erro);
      aviso.textContent = mensagem;
    } finally {
      pendentes -= 1;
      mostrarRede();
    }
  }
  window.addEventListener('beforeunload', (evento) => { if (pendentes) evento.preventDefault(); });

  function filtradas() {
    const { filtros, buscarEm } = visao();
    const termo = simplificar($('.busca').value.trim());
    const numeros = /^[\d\s()-]+$/.test(termo) ? termo.replace(/\D/g, '') : '';
    const passa = filtros[$('.filtro').value];
    const achadas = linhas.filter((l) => passa(l) && (!termo || buscarEm.some((c) => simplificar(l[c]).includes(numeros || termo))));
    // "João" também acha quem mora em São João: quem tem o termo no nome vem primeiro
    const noNome = (l) => simplificar(l.nome).includes(termo);
    return termo ? [...achadas.filter(noNome), ...achadas.filter((l) => !noNome(l))] : achadas;
  }

  function desenhar() {
    const corpo = $('.lista tbody');
    const foco = document.activeElement?.dataset?.chave;
    const { totais, repetida } = visao();
    $('.totais').replaceChildren(...totais(linhas).map(([nome, valor]) => {
      const div = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = nome;
      dd.textContent = valor;
      div.append(dt, dd);
      return div;
    }));

    const vezes = {};
    if (repetida) linhas.forEach((l) => { const k = repetida(l); vezes[k] = (vezes[k] || 0) + 1; });

    const lista = filtradas();
    $('.contagem').textContent = !linhas.length ? 'Nada recebido ainda. Os envios do site aparecem aqui.'
      : !lista.length ? 'Nada encontrado com essa busca ou filtro.'
      : `Mostrando ${lista.length} de ${linhas.length}.`;
    $('.lista').hidden = !lista.length;

    // Só refaz a linha que mudou: trocar a lista toda perderia um toque feito nessa hora.
    const antes = prontas;
    prontas = new Map();
    const trs = lista.map((linha) => {
      const versao = JSON.stringify(Object.entries(linha).sort()) + Boolean(repetida && vezes[repetida(linha)] > 1);
      const pronta = antes.get(linha.id);
      const tr = pronta?.versao === versao ? pronta.tr : montarLinha(linha, repetida && vezes[repetida(linha)] > 1);
      prontas.set(linha.id, { versao, tr });
      return tr;
    });
    const ficam = new Set(trs);
    [...corpo.children].forEach((tr) => { if (!ficam.has(tr)) tr.remove(); });
    trs.forEach((tr, i) => { if (corpo.children[i] !== tr) corpo.insertBefore(tr, corpo.children[i] || null); });
    if (foco) document.querySelector(`[data-chave="${foco}"]`)?.focus({ preventScroll: true });
  }

  function montarLinha(linha, repetida) {
    const tr = document.createElement('tr');
    for (const [titulo, texto, elemento, classe] of visao().colunas) {
      if (classe === 'so-planilha') continue;
      const td = tr.insertCell();
      td.dataset.coluna = titulo;
      if (classe) td.className = classe;
      const conteudo = elemento ? elemento(linha) : String(texto(linha));
      if (conteudo !== '') td.append(conteudo);
    }
    if (repetida) {
      const s = document.createElement('small');
      s.textContent = 'Inscrição repetida';
      tr.cells[0].append(s);
    }
    if (!Banco.ehAdmin()) return tr; // ver mais e apagar são do administrador
    const td = tr.insertCell();
    td.className = 'fim';
    tr.classList.toggle('aberta', abertas.has(linha.id));
    const mais = document.createElement('button');
    mais.type = 'button';
    mais.className = 'mais';
    const rotular = () => {
      const aberta = abertas.has(linha.id);
      mais.textContent = aberta ? 'Ver menos' : 'Ver mais';
      mais.setAttribute('aria-expanded', aberta);
    };
    rotular();
    mais.addEventListener('click', () => {
      if (!abertas.delete(linha.id)) abertas.add(linha.id);
      tr.classList.toggle('aberta', abertas.has(linha.id));
      rotular();
    });
    if (tr.querySelector('.extra')) td.append(mais);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = tr.querySelector('.extra') ? 'apagar extra' : 'apagar';
    b.textContent = 'Apagar';
    b.setAttribute('aria-label', 'Apagar ' + linha.nome);
    b.addEventListener('click', () => {
      if (!confirm(`Apagar o registro de ${linha.nome}? Não dá para desfazer.${linha.dupla && parDe(linha) ? ` ${parDe(linha).nome}, da mesma promoção, continua na lista.` : ''}`)) return;
      gravar(Banco.apagar(aba, linha), 'Não foi possível apagar. Tente de novo.');
    });
    td.append(b);
    return tr;
  }

  const visor = $('.visor');
  async function verComprovante(i) {
    const lista = aba;
    const corpo = $('.visor-corpo');
    const confirmar = $('.visor .confirmar');
    const baixarArquivo = $('.visor .guardar');
    let endereco = '';
    $('.visor h2').textContent = i.nome;
    $('.visor-valor').textContent = `${textoPagamento(i)}, ${i.dupla ? `promoção${parDe(i) ? `, junto com ${parDe(i).nome}` : ''}. O comprovante é das duas inscrições, no total de ${Lotes.reais(i.valor * 2)}` : i.lote ? `${i.lote}º lote` : `${i.quantidade} ${i.quantidade === 1 ? 'camiseta' : 'camisetas'}`}. Confira o valor, a data e quem recebeu.`;
    corpo.textContent = 'Carregando...';
    baixarArquivo.hidden = true;
    confirmar.hidden = i.pago;
    confirmar.onclick = () => {
      gravar(Banco.marcar(lista, i.id, 'pago', true), `Não foi possível salvar "Pago" de ${i.nome}. Tente de novo.`);
      visor.close();
    };
    visor.onclose = () => { URL.revokeObjectURL(endereco); corpo.replaceChildren(); };
    visor.showModal();
    try {
      const arquivo = await Banco.comprovante(lista, i);
      if (!visor.open || $('.visor h2').textContent !== i.nome) return;
      if (!arquivo) { corpo.textContent = 'O comprovante não foi encontrado.'; return; }
      endereco = URL.createObjectURL(arquivo);
      const pdf = arquivo.type === 'application/pdf';
      baixarArquivo.href = endereco;
      baixarArquivo.download = `comprovante-${simplificar(i.nome).replace(/[^a-z0-9]+/g, '-')}.${pdf ? 'pdf' : 'jpg'}`;
      baixarArquivo.hidden = false;
      if (pdf) {
        const a = document.createElement('a');
        a.href = endereco;
        a.target = '_blank';
        a.textContent = 'Abrir o PDF em outra aba';
        corpo.replaceChildren(a);
      } else {
        const foto = new Image();
        foto.alt = 'Comprovante de ' + i.nome;
        foto.src = endereco;
        corpo.replaceChildren(foto);
      }
    } catch (erro) {
      console.error(erro);
      corpo.textContent = 'Não foi possível carregar. Confira a internet e tente de novo.';
    }
  }
  $('.visor .fechar').addEventListener('click', () => visor.close());

  function marcarAba() {
    document.querySelectorAll('[data-aba]').forEach((b) => (b.dataset.aba === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  }

  function abrir(nova) {
    aba = nova;
    $('[data-aba=promocao]').hidden = !Banco.ehAdmin();
    painel.classList.toggle('so-promocao', aba === 'promocao');
    if (aba === 'promocao') {
      marcarAba();
      aviso.textContent = '';
      $('.titulo').textContent = 'Promoção';
      mostrarPromo();
      return;
    }
    const { titulo, busca, filtros, colunas } = visao();
    painel.classList.toggle('equipe', !Banco.ehAdmin());
    ajustarTela();
    aviso.textContent = '';
    marcarAba();
    $('.titulo').textContent = titulo;
    $('.busca').value = '';
    $('.busca').placeholder = busca;
    $('.filtro').replaceChildren(...Object.keys(filtros).map((f) => new Option(f, f)));
    const tr = document.createElement('tr');
    for (const [t, , , classe] of Banco.ehAdmin() ? [...colunas, ['']] : colunas) {
      if (classe === 'so-planilha') continue;
      const th = document.createElement(t ? 'th' : 'td');
      th.textContent = t;
      tr.append(th);
    }
    $('.lista thead').replaceChildren(tr);
    limparLista();
    mostrarSituacao();
    mostrarLista();
    acompanhando[aba] ??= acompanhar(aba);
  }

  function mostrarLista() {
    linhas = recebidas[aba] || [];
    $('.baixar').disabled = !recebidas[aba];
    if (recebidas[aba]) { desenhar(); return; }
    $('.lista').hidden = true;
    limparLista();
    $('.totais').replaceChildren();
    $('.contagem').textContent = 'Carregando...';
  }

  // Celular: cartões. Computador: uma pessoa por linha; a lista completa precisa de mais largura.
  function ajustarTela() {
    const completa = Banco.ehAdmin() && aba === 'inscricoes';
    const estreita = window.innerWidth < (completa ? 1240 : Banco.ehAdmin() ? 1000 : 800);
    painel.classList.toggle('cartoes', estreita);
    painel.classList.toggle('linhas', !estreita);
    painel.classList.toggle('pedidos', !estreita && aba === 'camisetas');
    painel.classList.toggle('completa', !estreita && completa);
  }
  window.addEventListener('resize', ajustarTela);

  function mostrarFotos() {
    const link = abertos?.fotos || '';
    $('.fotos').hidden = !abertos || !Banco.ehAdmin() || aba !== 'inscricoes';
    $('.fotos button').textContent = link ? 'Tirar do site' : 'Mostrar no site';
    const campo = $('.fotos input');
    if (link) { campo.value = link; $('.fotos').open = true; }
    else if (campo.readOnly) campo.value = '';
    campo.readOnly = Boolean(link);
  }

  // Só troca o que está nos campos quando o Pix salvo muda, para não apagar o que está sendo digitado.
  let pixNaTela = null;
  function mostrarPix() {
    const { pix_chave: chave = '', pix_nome: nome = '' } = abertos || {};
    $('.pix').hidden = !abertos || !Banco.ehAdmin();
    $('.pix summary').textContent = chave ? 'Chave Pix' : 'Chave Pix: falta cadastrar';
    const agora = abertos && chave + ' ' + nome;
    if (agora === pixNaTela) return;
    if (pixNaTela === null) $('.pix').open = !chave;
    pixNaTela = agora;
    $('.pix [name=chave]').value = chave;
    $('.pix [name=nome]').value = nome;
  }

  let precoNaTela = null;
  function mostrarPreco() {
    const preco = abertos ? abertos.camiseta_centavos || 0 : null;
    $('.preco').hidden = !abertos || !Banco.ehAdmin() || aba !== 'camisetas';
    $('.preco summary').textContent = preco ? `Valor da camiseta: ${Lotes.reais(preco / 100)}` : 'Valor da camiseta: falta cadastrar';
    if (preco === precoNaTela) return;
    if (precoNaTela === null) $('.preco').open = !preco;
    precoNaTela = preco;
    $('.preco input').value = preco ? (preco / 100).toFixed(2).replace('.', ',') : '';
  }

  // Promoção: fica desligada até o administrador ativar.
  const PROMO_PADRAO = 100;
  let promoNaTela = null;
  function mostrarPromo() {
    $('.promo').hidden = !abertos || !Banco.ehAdmin() || aba !== 'promocao';
    if (!abertos) { promoNaTela = null; return; }
    const valor = abertos.promo_valor || PROMO_PADRAO;
    const ligada = abertos.promocao === true;
    $('.promo-situacao').classList.toggle('ligada', ligada);
    $('.promo-situacao span').textContent = `${ligada ? 'Promoção ligada' : 'Promoção desligada'}: 2 inscrições por ${Lotes.reais(valor)}`;
    $('.promo-situacao button').textContent = ligada ? 'Desligar promoção' : 'Ligar promoção';
    const feitas = contar(recebidas.inscricoes || [], (i) => i.dupla);
    $('.promo-feitas').textContent = feitas ? `Inscrições feitas na promoção: ${feitas}. Para ver quais são, use o filtro "Promoção" na aba Inscrições.` : 'Nenhuma inscrição feita na promoção ainda.';
    if (promoNaTela !== valor) { promoNaTela = valor; $('.promo input').value = valor; }
  }

  // CPF, CNPJ e telefone ficam só com números (e o +55, se tiver). E-mail e chave aleatória ficam como estão.
  function limparChave(texto) {
    const chave = texto.trim();
    return /^\+?[\d\s().\/-]+$/.test(chave) ? chave.replace(/[^\d+]/g, '') : chave;
  }
  const chaveValida = (c) => /^(\d{11}|\d{14}|\+55\d{10,11}|[^\s@]+@[^\s@]+\.[^\s@]+|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(c);

  function mostrarSituacao() {
    mostrarFotos();
    mostrarPix();
    mostrarPreco();
    mostrarPromo();
    if (!ABAS[aba]) return;
    const { situacao, alternar } = ABAS[aba];
    const encerrou = aba === 'inscricoes' && Banco.encerradas();
    const aberta = Boolean(abertos?.[aba]) && !encerrou;
    $('.situacao').classList.toggle('aberta', aberta);
    $('.situacao span').textContent = abertos ? situacao[aberta ? 0 : 1] : '';
    if (aba === 'inscricoes' && aberta) $('.situacao span').textContent += '. Fecham sozinhas no sábado, 06/02, às 8h30';
    $('.situacao').hidden = !Banco.ehAdmin();
    if (abertos && encerrou) $('.situacao span').textContent = 'Inscrições encerradas desde sábado, 06/02, às 8h30';
    $('.alternar').hidden = !abertos || encerrou;
    $('.alternar').textContent = alternar[aberta ? 1 : 0];
  }

  setInterval(() => { if (abertos && aba === 'inscricoes') mostrarSituacao(); }, 30000); // para mostrar o fechamento das 8h30

  // Vários aparelhos usam o painel ao mesmo tempo: o banco avisa cada mudança na hora.
  function acompanhar(lista) {
    return Banco.acompanhar(lista, (novas, fora) => {
      if (!acompanhando[lista]) return;
      semInternet = fora;
      mostrarRede();
      if (fora && !recebidas[lista]) return; // sem internet ao abrir: ainda não sabe se há inscrições
      acabouDeEntrar = false;
      recebidas[lista] = novas;
      if (lista === aba) mostrarLista();
      mostrarPromo();
    }, (erro) => falhou(lista, erro)).catch((erro) => falhou(lista, erro));
  }

  function falhou(lista, erro) {
    console.error(erro);
    if (!acompanhando[lista]) return;
    if (erro.code === 'permission-denied') {
      Banco.sair().catch(console.error);
      mostrarLogin(acabouDeEntrar
        ? 'A senha está certa, mas o banco recusou o acesso. Confira se as regras de firebase/firestore.rules foram publicadas.'
        : 'Seu acesso venceu. Digite a senha de novo.');
      return;
    }
    delete acompanhando[lista];
    aviso.textContent = erro.code === 'resource-exhausted'
      ? 'O limite gratuito do Firebase acabou por hoje. Ele volta amanhã.'
      : 'Não foi possível carregar a lista. Atualize a página para tentar de novo.';
    if (lista === aba && !recebidas[lista]) $('.contagem').textContent = '';
  }

  function baixar() {
    const { colunas, titulo } = visao();
    // aspas simples na frente de = + - @ impede que o Excel execute o texto como fórmula
    const celula = (v) => '"' + String(v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""') + '"';
    const csv = [colunas.map((c) => c[0]), ...filtradas().map((l) => colunas.map((c) => c[1](l)))]
      .map((l) => l.map(celula).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `rebanhao-2027-${simplificar(titulo)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function iniciar() {
    login.hidden = true;
    painel.hidden = false;
    abrir('inscricoes');
    acompanhando.situacao = Banco.acompanharSituacao((s) => { abertos = s; mostrarSituacao(); }).catch(console.error);
  }

  const senha = $('#senha');
  senha.addEventListener('input', () => {
    senha.value = senha.value.replace(/\D/g, '');
    if (senha.value.length === 7) login.requestSubmit(); // com 6 pode ser a da equipe ou a do administrador pela metade
  });

  login.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const botao = login.querySelector('button');
    if (botao.disabled) return;
    if (senha.value.length < 6) { avisoLogin.textContent = 'A senha está incompleta.'; return; }
    botao.disabled = true;
    avisoLogin.textContent = '';
    try {
      const erro = await Banco.entrar(senha.value);
      senha.value = '';
      if (erro) {
        avisoLogin.textContent = {
          senha: 'Senha incorreta.',
          espera: 'Muitas senhas erradas. Espere alguns minutos e tente de novo.',
          desativado: 'O login por e-mail e senha ainda não foi ativado no Firebase.',
        }[erro];
        senha.focus();
      } else {
        acabouDeEntrar = true;
        iniciar();
      }
    } catch (erro) {
      console.error(erro);
      avisoLogin.textContent = 'Não foi possível entrar. Confira a internet e tente de novo.';
    } finally {
      botao.disabled = false;
    }
  });

  document.querySelectorAll('[data-aba]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.aba)));
  $('.busca').addEventListener('input', desenhar);
  $('.filtro').addEventListener('change', desenhar);
  $('.baixar').addEventListener('click', baixar);
  $('.alternar').addEventListener('click', () => {
    const acao = $('.alternar').textContent;
    const abrindo = !abertos[aba];
    const tiraFotos = aba === 'inscricoes' && abrindo && abertos.fotos;
    const semPix = abrindo && !abertos.pix_chave;
    aviso.textContent = '';
    if (aba === 'camisetas' && abrindo && (semPix || !abertos.camiseta_centavos)) {
      aviso.textContent = `Antes de abrir os pedidos, cadastre ${semPix ? 'a chave Pix' : ''}${semPix && !abertos.camiseta_centavos ? ' e ' : ''}${abertos.camiseta_centavos ? '' : 'o valor da camiseta'}.`;
      return;
    }
    if (!confirm(`${acao}? O site muda para todos na hora.${tiraFotos ? ' O link das fotos sai da página inicial.' : ''}${semPix ? ' Atenção: a chave Pix ainda não foi cadastrada, e quem escolher Pix não vai conseguir pagar.' : ''}`)) return;
    gravar(Banco.mudarSite({ [aba]: abrindo, ...(tiraFotos && { fotos: '' }) }), 'Não foi possível mudar. Tente de novo.');
  });
  $('.pix form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const chave = limparChave($('.pix [name=chave]').value);
    const nome = $('.pix [name=nome]').value.trim().replace(/\s+/g, ' ');
    aviso.textContent = '';
    if (!chaveValida(chave)) {
      aviso.textContent = 'Confira a chave Pix: CPF, CNPJ, e-mail, chave aleatória ou telefone com +55 e DDD.';
    } else if (nome.length < 3) {
      aviso.textContent = 'Escreva o nome de quem recebe.';
    } else if (confirm(`O dinheiro das inscrições e das camisetas vai para:\n\nChave: ${chave}\nNome: ${nome}\n\nEstá certo?`)) {
      const botao = $('.pix button');
      await gravar(Banco.mudarSite({ pix_chave: chave, pix_nome: nome }), 'Não foi possível salvar o Pix. Tente de novo.');
      if (aviso.textContent) return;
      $('.pix [name=chave]').value = chave;
      botao.textContent = 'Pix salvo';
      setTimeout(() => { botao.textContent = 'Salvar Pix'; }, 3000);
    }
  });
  $('.promo-situacao button').addEventListener('click', () => {
    const ligar = abertos.promocao !== true;
    const valor = abertos.promo_valor || PROMO_PADRAO;
    aviso.textContent = '';
    if (ligar && !abertos.pix_chave) { aviso.textContent = 'Antes de ligar a promoção, cadastre a chave Pix na aba Inscrições.'; return; }
    if (!confirm(ligar ? `Ligar a promoção de 2 inscrições por ${Lotes.reais(valor)}? Ela aparece na inscrição na hora.` : 'Desligar a promoção? Quem já se inscreveu nela continua com o mesmo valor.')) return;
    gravar(Banco.mudarSite({ promocao: ligar, promo_valor: valor }), 'Não foi possível mudar. Tente de novo.');
  });
  $('.promo form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const texto = $('.promo input').value.replace(/R\$|\s|,00$/g, '');
    const valor = /^\d{1,4}$/.test(texto) ? Number(texto) : 0;
    aviso.textContent = '';
    if (valor < 2 || valor > 1000 || valor % 2) { aviso.textContent = 'Confira o valor: um número par, sem centavos, como 100.'; return; }
    if (!confirm(`As 2 inscrições juntas vão custar ${Lotes.reais(valor)}. Está certo?`)) return;
    await gravar(Banco.mudarSite({ promo_valor: valor }), 'Não foi possível salvar o valor. Tente de novo.');
    if (aviso.textContent) return;
    $('.promo form button').textContent = 'Valor salvo';
    setTimeout(() => { $('.promo form button').textContent = 'Salvar valor'; }, 3000);
  });
  $('.preco form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const texto = $('.preco input').value.replace(/R\$|\s/g, '').replace('.', ',');
    const centavos = /^\d{1,3}(,\d{2})?$/.test(texto) ? Math.round(Number(texto.replace(',', '.')) * 100) : 0;
    aviso.textContent = '';
    if (!centavos) { aviso.textContent = 'Confira o valor da camiseta: escreva como 45 ou 45,00.'; return; }
    if (!confirm(`Cada camiseta vai custar ${Lotes.reais(centavos / 100)}. Está certo?`)) return;
    await gravar(Banco.mudarSite({ camiseta_centavos: centavos }), 'Não foi possível salvar o valor. Tente de novo.');
    if (aviso.textContent) return;
    $('.preco button').textContent = 'Valor salvo';
    setTimeout(() => { $('.preco button').textContent = 'Salvar valor'; }, 3000);
  });
  $('.fotos form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const link = $('.fotos input').value.trim();
    aviso.textContent = '';
    if (abertos.fotos) {
      if (confirm('Tirar o link das fotos da página inicial?')) gravar(Banco.mudarSite({ fotos: '' }), 'Não foi possível mudar. Tente de novo.');
    } else if (!Banco.linkDeFotos(link)) {
      aviso.textContent = 'Cole o link completo do Google Drive ou do Google Fotos, começando com https://';
    } else if (confirm('Mostrar as fotos na página inicial? As inscrições serão fechadas.')) {
      gravar(Banco.mudarSite({ fotos: link, inscricoes: false }), 'Não foi possível mudar. Tente de novo.');
    }
  });
  $('.sair').addEventListener('click', () => {
    if (pendentes && !confirm('Há marcações que ainda não foram salvas. Sair mesmo assim?')) return;
    Banco.sair().catch(console.error);
    mostrarLogin();
  });
  Banco.quandoPerderAcesso(() => mostrarLogin('Seu acesso venceu. Digite a senha de novo.'));

  async function comecar() {
    const botao = login.querySelector('button');
    mostrarLogin();
    botao.disabled = true;
    avisoLogin.textContent = 'Carregando...';
    try {
      if (await Banco.temSessao()) { iniciar(); return; }
      avisoLogin.textContent = Banco.demonstracao
        ? 'O banco ainda não foi conectado. Para ver o painel com dados de exemplo, digite quaisquer 6 números (equipe) ou 7 (administrador).' : '';
    } catch (erro) {
      console.error(erro);
      avisoLogin.textContent = 'Sem conexão. Confira a internet e tente de novo.';
    } finally {
      botao.disabled = false;
    }
    if (senha.value.length === 7) login.requestSubmit(); // digitou enquanto carregava
  }
  $('.demonstracao').hidden = !Banco.demonstracao;
  comecar();
})();
