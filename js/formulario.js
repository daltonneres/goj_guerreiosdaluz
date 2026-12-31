// Serve para inscricao.html e camiseta.html. As perguntas ficam no HTML:
//   name="..."            campo no banco
//   data-tipo="..."       telefone | data | sim-nao | numero (como conferir e converter)
//   data-quando="..."     só aparece se: "menor" ou "campo=valor"
//   data-so-na-tela       não vai para o banco
(function () {
  const form = document.querySelector('.formulario');
  const botao = form.querySelector('[type=submit]');
  const aviso = form.querySelector('.aviso');
  const sucesso = document.querySelector('.sucesso');
  const textoOriginal = botao.textContent;
  // só em dinheiro este botão já conclui; com Pix, ele leva ao pagamento
  const textoBotao = () => ({ dinheiro: 'ENVIAR INSCRIÇÃO', promo: 'CONTINUAR COM A 2ª PESSOA' }[form.elements.pagamento?.value] || textoOriginal);
  const PRIMEIRO_DIA = '2027-02-06';
  const IDADE_MINIMA = 14; // no primeiro dia; também está nas regras do banco
  const textoOutra = sucesso.querySelector('.outra').textContent;
  let id = novoId();
  let incerto = null; // pagamento de um envio que ficou sem resposta

  // O navegador lembra só o primeiro nome de quem já enviou, para mostrar o agradecimento na volta,
  // e o código e o valor da inscrição com Pix, para anexar o comprovante depois.
  const MEMORIA = (Banco.teste ? 'teste-' : '') + 'rebanhao-2027-' + form.dataset.tabela;
  let enviados = []; // { nome, id, valor, comprovante }
  try {
    const salvos = JSON.parse(localStorage.getItem(MEMORIA));
    if (Array.isArray(salvos)) enviados = salvos.filter((e) => typeof e?.nome === 'string');
  } catch { /* navegador sem memória: segue sem lembrar */ }

  function fechar() {
    form.classList.add('fechado');
    botao.disabled = true;
    aviso.textContent = (Banco.encerradas() && form.dataset.encerrado) || form.dataset.fechado;
    sucesso.querySelector('.outra').hidden = true;
  }

  const lembrar = () => { try { localStorage.setItem(MEMORIA, JSON.stringify(enviados)); } catch { /* sem memória */ } };

  // ---- Lote e valores ----
  const pagamento = form.querySelector('.pagamento');
  // Camisetas: sempre Pix, e o total é a quantidade vezes o valor cadastrado no painel.
  const total = form.querySelector('.total');
  let centavos = 0;
  function mostrarTotal() {
    if (!total) return;
    const quantidade = Number(form.elements.quantidade.value);
    const certa = Number.isInteger(quantidade) && quantidade >= 1 && quantidade <= 999;
    total.querySelector('strong').textContent = !centavos ? 'Valor em breve' : Lotes.reais((certa ? quantidade : 1) * centavos / 100);
    total.querySelector('small').textContent = centavos ? `${Lotes.reais(centavos / 100)} cada camiseta, no Pix` : 'O valor ainda não foi divulgado.';
  }
  let usadas = 0;
  let promo = 0; // valor de 2 inscrições, enquanto a promoção estiver ligada no painel
  let primeira = null; // { dados, respostas } da 1ª pessoa, enquanto a 2ª preenche
  let pix = null; // { chave, nome }, cadastrados no painel; null enquanto o banco não respondeu
  let pintarPix = []; // um para cada pagamento na tela

  function mostrarValores() {
    if (!pagamento) return;
    const lote = Lotes.atual(usadas);
    const comPix = pagamento.querySelector('.com-pix');
    comPix.hidden = !lote;
    pagamento.querySelector('.nota-pix').hidden = !lote;
    if (lote) {
      comPix.querySelector('strong').textContent = Lotes.reais(lote.valor);
      comPix.querySelector('small').textContent = `${lote.numero}º lote`;
    } else comPix.querySelector('input').checked = false;
    const comPromo = pagamento.querySelector('.com-promo');
    const aviso2 = form.querySelector('.promocao');
    comPromo.hidden = aviso2.hidden = !(promo && lote) || Boolean(primeira);
    if (promo) comPromo.querySelector('strong').textContent = aviso2.querySelector('strong').textContent = `2 inscrições por ${Lotes.reais(promo)}`;
    if (!(promo && lote)) comPromo.querySelector('input').checked = false;
    pagamento.querySelector('.no-dia strong').textContent = Lotes.reais(Lotes.NO_DIA);
  }

  // Sem resposta do banco, o formulário continua aberto: quem decide é o envio.
  async function conferirAberto() {
    try {
      const agora = await Banco.situacao();
      usadas = Math.min(agora.usadas, Lotes.VAGAS);
      pix = agora.pix;
      centavos = agora.centavos;
      promo = agora.promo;
      mostrarTotal();
      pintarPix.forEach((pintar) => pintar());
      contarVagas();
      mostrarValores();
      if (!agora[form.dataset.tabela]) fechar();
    } catch (erro) { console.error(erro); }
  }

  // ---- Promoção: a 1ª pessoa fica guardada só nesta página até a 2ª terminar ----
  const dupla = form.querySelector('.dupla');
  const topo = () => { form.querySelector('h1').scrollIntoView(); form.elements.nome.focus({ preventScroll: true }); };
  function mostrarDupla() {
    pagamento.hidden = Boolean(primeira);
    dupla.hidden = !primeira;
    if (primeira) dupla.querySelector('strong').textContent = `1ª pessoa: ${primeira.dados.nome}`;
    form.querySelectorAll('.campo').forEach((c) => mostrarErro(c, ''));
    mostrarValores();
    atualizarCondicionais();
  }
  function irParaSegunda(dados) {
    const respostas = [...form.elements].filter((e) => e.name).map((e) => [e, e.value, e.checked]);
    primeira = { dados, respostas };
    form.reset();
    id = novoId();
    mostrarDupla();
    topo();
  }
  function voltarParaPrimeira() {
    primeira.respostas.forEach(([e, valor, marcado]) => { e.value = valor; e.checked = marcado; });
    id = primeira.dados.id;
    primeira = null;
    mostrarDupla();
    topo();
  }
  function promoAcabou() {
    if (primeira) voltarParaPrimeira();
    aviso.textContent = 'A promoção acabou agora. Os dados da 1ª pessoa continuam aqui: escolha outra forma de pagamento.';
  }
  dupla?.querySelector('button').addEventListener('click', () => { aviso.textContent = ''; voltarParaPrimeira(); });

  // previa: banco ainda não conectado. Mostra a tela de pagamento travada, e nada fica salvo.
  function mostrarSucesso(previa) {
    // inscrição com Pix só está completa com o comprovante
    const pendente = (e) => e.pix && !e.comprovante;
    const lista = previa ? [previa] : enviados;
    const ultima = lista[lista.length - 1];
    const falta = lista.some(pendente);
    sucesso.querySelector('.outra').textContent = previa ? 'VOLTAR ÀS PERGUNTAS' : textoOutra;
    sucesso.querySelector('.primeiro-nome').textContent = ultima.nome;
    sucesso.querySelectorAll('.pronta').forEach((e) => { e.hidden = falta; });
    sucesso.querySelectorAll('.falta').forEach((e) => { e.hidden = !falta; });
    sucesso.classList.toggle('pendente', falta);
    // só a última inscrição e as que ainda esperam comprovante; as outras já terminaram
    const mostrar = lista.filter((e) => e.valor && (e === ultima || pendente(e))).reverse();
    pintarPix = [];
    sucesso.querySelector('.pagamentos')?.replaceChildren(...mostrar.map(blocoDePagamento));
    form.hidden = true;
    sucesso.hidden = false;
  }

  // ---- Contagem das vagas do 1º lote: o número desce até o que o banco disse ----
  const vagas = form.querySelector('.vagas');
  const parado = matchMedia('(prefers-reduced-motion: reduce)');
  let contadas = 0;
  let contando = false;

  function pintarVagas() {
    const lote = Lotes.atual(usadas);
    const primeiro = lote?.numero === 1 || (lote?.numero === 2 && contadas < usadas);
    const restam = Lotes.VAGAS - contadas;
    vagas.querySelector('strong').textContent = primeiro ? restam : 'R$ ' + (lote ? lote.valor : Lotes.NO_DIA);
    vagas.querySelector('span').textContent = primeiro ? `${restam === 1 ? 'última vaga' : 'vagas'} do 1º lote, por R$ 50 no Pix`
      : lote ? `${lote.numero}º lote no Pix, até ${lote.ate}` : 'em dinheiro, no dia do retiro';
    vagas.querySelector('.vagas-barra').hidden = !primeiro;
    vagas.querySelector('i').style.transform = `scaleX(${restam / Lotes.VAGAS})`;
  }

  async function contarVagas() {
    if (!vagas || contando) return;
    if (!contadas && Lotes.atual(usadas)?.numero !== 1) contadas = usadas; // chegou depois do 1º lote
    contando = true;
    while (contadas !== usadas) {
      const falta = Math.abs(usadas - contadas);
      contadas = parado.matches || document.hidden ? usadas : contadas + Math.sign(usadas - contadas);
      pintarVagas();
      await new Promise((r) => setTimeout(r, falta < 12 ? 150 - falta * 9 : 26)); // desacelera no fim
    }
    contando = false;
    pintarVagas();
  }

  function blocoDePagamento(inscricao) {
    const { id: codigo, nome, valor, previa } = inscricao;
    if (!inscricao.pix) {
      const bloco = document.querySelector('#modelo-dinheiro').content.firstElementChild.cloneNode(true);
      bloco.querySelector('h2').textContent = `${Lotes.reais(valor)} em dinheiro, inscrição de ${nome}`;
      return bloco;
    }
    const bloco = document.querySelector('#modelo-pix').content.firstElementChild.cloneNode(true);
    const $ = (s) => bloco.querySelector(s);
    const recado = $('.aviso');
    $('h2').textContent = `Pix de ${Lotes.reais(valor)}, ${total ? 'pedido' : inscricao.par ? 'inscrições' : 'inscrição'} de ${nome}`;
    $('.valor').textContent = Lotes.reais(valor);
    const passo = $('.passo').textContent;
    pintarPix.push(() => {
      const mostrar = Boolean(pix?.chave || previa);
      $('.dados-pix').hidden = $('.copiar').hidden = !mostrar;
      $('.chave').textContent = pix?.chave || 'Em breve';
      $('.recebedor').textContent = pix?.nome || 'Em breve';
      $('.passo').textContent = mostrar ? passo
        : pix ? '1. A chave Pix ainda não está no site. Fale com a equipe.'
          : '1. Buscando a chave Pix. Se demorar, confira a internet.';
    });
    pintarPix[pintarPix.length - 1]();
    $('.copiar').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pix.chave);
        $('.copiar').textContent = 'CHAVE COPIADA';
        setTimeout(() => { $('.copiar').textContent = 'COPIAR CHAVE PIX'; }, 3000);
      } catch { prompt('Copie a chave Pix:', pix.chave); }
    });

    // Anexa primeiro; só o botão envia.
    const arquivo = $('input[type=file]');
    const concluir = $('.concluir');
    const textoConcluir = concluir.textContent;
    let anexo = null;
    function mostrar() {
      const feito = inscricao.comprovante;
      $('.falta-pagar').hidden = feito;
      $('.reserva').textContent = total ? `O pedido de ${nome} está anotado, mas só fica completo com o comprovante.`
        : inscricao.par ? `As vagas de ${nome} estão reservadas por ${Lotes.reais(valor)}. As inscrições só ficam completas com o comprovante.`
        : `A vaga de ${nome} está reservada por ${Lotes.reais(valor)}. A inscrição só fica completa com o comprovante.`;
      $('.recebido').textContent = feito ? 'Comprovante recebido.' : '';
      $('.anexar span').textContent = anexo ? 'COMPROVANTE ANEXADO' : 'ANEXAR COMPROVANTE';
      $('.anexar').hidden = feito;
      $('.anexado').textContent = anexo ? `Anexado: ${anexo.nome}` : '';
      concluir.hidden = feito;
      concluir.textContent = textoConcluir;
    }
    arquivo.addEventListener('change', async () => {
      const escolhido = arquivo.files[0];
      if (!escolhido) return;
      recado.textContent = '';
      try {
        anexo = { nome: escolhido.name, ...await prepararArquivo(escolhido) };
      } catch (erro) {
        console.error(erro);
        anexo = null;
        recado.textContent = erro.paraPessoa || 'Não deu para abrir esse arquivo. Tente de novo.';
      }
      arquivo.value = '';
      mostrar();
    });
    concluir.addEventListener('click', async () => {
      if (!anexo) { recado.textContent = `Anexe o comprovante do Pix para enviar ${total ? 'o pedido' : 'a inscrição'}.`; return; }
      recado.textContent = '';
      concluir.disabled = arquivo.disabled = true;
      concluir.textContent = 'ENVIANDO...';
      try {
        await Banco.enviarComprovante(form.dataset.tabela, inscricao.par ? [codigo, inscricao.par] : [codigo], anexo);
        inscricao.comprovante = true;
        enviados = [...enviados.filter((e) => e !== inscricao), inscricao]; // passa a ser a última
        lembrar();
        mostrarSucesso();
        sucesso.focus();
        window.scrollTo(0, 0);
      } catch (erro) {
        console.error(erro);
        recado.textContent = erro.status === 403
          ? 'O comprovante não foi aceito. Se a equipe já confirmou seu pagamento, está tudo certo. Se não, fale com a equipe.'
          : 'Não foi possível enviar. Confira a internet e tente de novo.';
        concluir.disabled = arquivo.disabled = false;
        mostrar();
      }
    });
    mostrar();
    if (previa) {
      $('.reserva').textContent = 'A inscrição ainda não foi feita, e nada foi salvo. Não faça o Pix agora.';
      recado.textContent = form.dataset.fechado;
      $('.copiar').disabled = arquivo.disabled = concluir.disabled = true;
    }
    return bloco;
  }

  // Foto vira JPEG menor, para caber no banco. PDF vai como está.
  async function prepararArquivo(arquivo) {
    const recusar = (texto) => { throw Object.assign(new Error(texto), { paraPessoa: texto }); };
    const LIMITE = 900000;
    let pronto = arquivo;
    if (arquivo.type === 'application/pdf') {
      if (arquivo.size > LIMITE) recusar('Esse PDF é grande demais. Envie um print do comprovante.');
    } else {
      const foto = new Image();
      foto.src = URL.createObjectURL(arquivo);
      try { await foto.decode(); } catch { recusar('Não deu para abrir esse arquivo. Envie um print ou o PDF do comprovante.'); }
      let lado = 1600;
      do {
        const escala = Math.min(1, lado / Math.max(foto.naturalWidth, foto.naturalHeight));
        const tela = document.createElement('canvas');
        tela.width = Math.max(1, Math.round(foto.naturalWidth * escala));
        tela.height = Math.max(1, Math.round(foto.naturalHeight * escala));
        const pincel = tela.getContext('2d');
        pincel.fillStyle = '#fff';
        pincel.fillRect(0, 0, tela.width, tela.height);
        pincel.drawImage(foto, 0, 0, tela.width, tela.height);
        pronto = await new Promise((r) => tela.toBlob(r, 'image/jpeg', 0.8));
        lado *= 0.75;
      } while (pronto && pronto.size > LIMITE / 2 && lado > 500);
      URL.revokeObjectURL(foto.src);
      if (!pronto) recusar('Não deu para abrir esse arquivo. Envie um print ou o PDF do comprovante.');
    }
    const base64 = await new Promise((certo, errado) => {
      const leitor = new FileReader();
      leitor.onload = () => certo(leitor.result.split(',')[1]);
      leitor.onerror = () => errado(leitor.error);
      leitor.readAsDataURL(pronto);
    });
    return { tipo: pronto.type, base64 };
  }

  function novoId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    return [...b].map((n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0')).join('');
  }

  const digitos = (t) => t.replace(/\D/g, '');

  function lerData(texto) {
    const p = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!p) return null;
    const iso = `${p[3]}-${p[2]}-${p[1]}`;
    const d = new Date(iso + 'T00:00:00Z');
    if (isNaN(d) || d.toISOString().slice(0, 10) !== iso) return null;
    return iso >= '1920-01-01' && d <= new Date() ? iso : null;
  }

  // Se ainda não tem essa idade no primeiro dia do retiro
  const temMenosDe = (anos, iso) => `${Number(iso.slice(0, 4)) + anos}${iso.slice(4)}` > PRIMEIRO_DIA;

  // Só para quem pode participar: abaixo da idade mínima, basta o aviso.
  function ehMenor() {
    const iso = lerData(form.elements.data_nascimento?.value || '');
    return Boolean(iso) && temMenosDe(18, iso) && !temMenosDe(IDADE_MINIMA, iso);
  }

  const mascaras = {
    telefone(t) {
      const d = digitos(t).slice(0, 11);
      if (d.length < 3) return d;
      const meio = d.length > 10 ? 7 : 6;
      return `(${d.slice(0, 2)}) ${d.slice(2, meio)}${d.length > meio ? '-' + d.slice(meio) : ''}`;
    },
    data: (t) => digitos(t).slice(0, 8).replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2'),
  };

  function valorDe(campo) {
    const marcado = campo.querySelector('input[type=radio]:checked, input[type=checkbox]:checked');
    if (campo.querySelector('input[type=radio], input[type=checkbox]')) return marcado ? marcado.value : '';
    return campo.querySelector('input, select, textarea').value.trim().replace(/\s+/g, ' ');
  }

  function erroDe(campo, valor) {
    if (!valor) return campo.dataset.vazio;
    const tipo = campo.dataset.tipo;
    if (tipo === 'nome' && (valor.length < 5 || !valor.includes(' '))) return 'Escreva o nome e o sobrenome.';
    if (tipo === 'telefone' && !/^[1-9]\d{9,10}$/.test(digitos(valor))) return 'Confira o telefone: DDD e número, como (46) 99999-0000.';
    if (tipo === 'data' && !lerData(valor)) return 'Confira a data: dia, mês e ano, como 25/03/2008.';
    if (tipo === 'data' && temMenosDe(IDADE_MINIMA, lerData(valor))) return `A idade mínima é ${IDADE_MINIMA} anos, completos até 06/02/2027.`;
    // 999 é só para barrar erro de digitação
    if (tipo === 'numero' && !(/^\d{1,3}$/.test(valor) && +valor >= 1)) return 'Confira a quantidade: um número a partir de 1.';
    if (tipo === 'texto' && valor.length < 2) return campo.dataset.vazio;
    return '';
  }

  function converter(campo, valor) {
    switch (campo.dataset.tipo) {
      case 'telefone': return digitos(valor);
      case 'data': return lerData(valor);
      case 'sim-nao': return valor === 'sim';
      case 'numero': return Number(valor);
      default: return valor;
    }
  }

  function mostrarErro(campo, texto) {
    campo.querySelector('.erro').textContent = texto || '';
    campo.classList.toggle('com-erro', Boolean(texto));
    campo.querySelectorAll('input, select, textarea').forEach((e) => {
      if (texto) e.setAttribute('aria-invalid', 'true'); else e.removeAttribute('aria-invalid');
    });
  }

  function atualizarCondicionais() {
    form.querySelectorAll('[data-quando]').forEach((campo) => {
      const [nome, valor] = campo.dataset.quando.split('=');
      campo.hidden = nome === 'menor' ? !ehMenor() : form.elements[nome].value !== valor;
    });
    mostrarTotal();
    if (!botao.disabled) botao.textContent = textoBotao();
  }

  const visiveis = () => [...form.querySelectorAll('.campo')].filter((c) => !c.hidden);

  form.querySelectorAll('.campo').forEach((campo, i) => {
    const erro = campo.querySelector('.erro');
    erro.id = 'erro-' + i;
    (campo.matches('fieldset') ? [campo] : campo.querySelectorAll('input, select, textarea')).forEach((e) => e.setAttribute('aria-describedby', erro.id));
  });

  form.addEventListener('input', (evento) => {
    const campo = evento.target.closest('.campo');
    const mascara = campo && mascaras[campo.dataset.tipo];
    const noFim = evento.target.selectionStart === evento.target.value.length;
    if (mascara && noFim) evento.target.value = mascara(evento.target.value);
    if (campo?.classList.contains('com-erro')) mostrarErro(campo, erroDe(campo, valorDe(campo)));
    atualizarCondicionais();
  });

  form.addEventListener('focusout', (evento) => {
    const campo = evento.target.closest('.campo');
    if (!campo || campo.matches('fieldset')) return;
    const mascara = mascaras[campo.dataset.tipo];
    if (mascara) evento.target.value = mascara(evento.target.value);
    if (valorDe(campo)) mostrarErro(campo, erroDe(campo, valorDe(campo)));
    atualizarCondicionais();
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (botao.disabled) return;
    aviso.textContent = '';

    const dados = { id };
    let primeiroErro = null;
    for (const campo of visiveis()) {
      const valor = valorDe(campo);
      const erro = erroDe(campo, valor);
      mostrarErro(campo, erro);
      if (erro) primeiroErro ??= campo;
      else if (!('soNaTela' in campo.dataset)) dados[campo.querySelector('[name]').name] = converter(campo, valor);
    }
    if (primeiroErro) {
      primeiroErro.scrollIntoView({ block: 'center' });
      primeiroErro.querySelector('input, select, textarea').focus({ preventScroll: true });
      return;
    }

    const naPromo = primeira || dados.pagamento === 'promo';
    if (naPromo) {
      if (!promo) { promoAcabou(); return; }
      Object.assign(dados, { pagamento: 'pix', valor: promo / 2, lote: 4 });
      if (!primeira) { irParaSegunda(dados); return; }
      primeira.dados.valor = dados.valor;
      if (dados.nome.toLowerCase() === primeira.dados.nome.toLowerCase() && dados.data_nascimento === primeira.dados.data_nascimento) {
        aviso.textContent = 'A 2ª pessoa precisa ser diferente da 1ª.';
        return;
      }
    } else if (pagamento) {
      const lote = Lotes.atual(usadas);
      const pix = dados.pagamento === 'pix' && lote;
      Object.assign(dados, pix ? { valor: lote.valor, lote: lote.numero } : { pagamento: 'dinheiro', valor: Lotes.NO_DIA, lote: 0 });
    }
    if (total) {
      if (!centavos) await conferirAberto(); // a página pode ter aberto sem internet
      if (!centavos) { aviso.textContent = 'O valor da camiseta ainda não está no site. Tente de novo mais tarde.'; return; }
      if (botao.disabled) return;
      dados.centavos = dados.quantidade * centavos;
    }
    if (!Banco.pronto) {
      aviso.textContent = form.dataset.fechado;
      if (dados.pagamento !== 'pix') return;
      mostrarSucesso({ nome: dados.nome.split(' ')[0], valor: dados.valor, pix: true, previa: true });
      sucesso.focus();
      window.scrollTo(0, 0);
      return;
    }
    const loteDoEnvio = dados.lote;

    botao.disabled = true;
    botao.textContent = 'ENVIANDO...';
    try {
      // "site" é uma isca invisível: só robôs preenchem
      if (!form.elements.site.value) {
        // a internet caiu no envio anterior: se ele chegou, vale o preço daquela hora
        const repetir = incerto?.pagamento === dados.pagamento;
        if (repetir) Object.assign(dados, incerto);
        if (primeira) await Banco.enviarDupla(primeira.dados, dados);
        else await Banco.enviar(form.dataset.tabela, dados, repetir);
      }
      incerto = null;
      const primeiroNome = (d) => d.nome.split(' ')[0];
      if (primeira) {
        enviados.push({ nome: `${primeiroNome(primeira.dados)} e ${primeiroNome(dados)}`, id, par: primeira.dados.id, valor: dados.valor * 2, pix: true });
        primeira = null;
        mostrarDupla();
      } else enviados.push({ nome: primeiroNome(dados), id, ...(total ? { valor: dados.centavos / 100, pix: true } : { valor: dados.valor, pix: dados.pagamento === 'pix' }) });
      lembrar();
      mostrarSucesso();
      sucesso.focus();
      window.scrollTo(0, 0);
    } catch (erro) {
      console.error(erro);
      aviso.textContent = erro.status
        ? 'Não foi possível enviar. Confira as respostas e tente de novo. Se continuar, fale com a equipe.'
        : 'Sem conexão com a internet. Suas respostas continuam aqui: tente enviar de novo.';
      if (!erro.status && pagamento && !primeira) incerto = { pagamento: dados.pagamento, valor: dados.valor, lote: dados.lote };
      if (erro.status) incerto = null;
      if (erro.status === 403) { // fechou ou mudou de lote enquanto a pessoa preenchia
        const antes = centavos;
        const promoAntes = promo;
        await conferirAberto();
        if (primeira && promo !== promoAntes && !form.classList.contains('fechado')) {
          if (promo) aviso.textContent = `A promoção mudou para ${Lotes.reais(promo)}. Confira e envie de novo.`;
          else promoAcabou();
          return;
        }
        if (total && centavos !== antes && !form.classList.contains('fechado')) {
          aviso.textContent = 'O valor da camiseta mudou agora. Confira o total e envie de novo.';
        }
        const novo = Lotes.atual(usadas);
        if (loteDoEnvio && loteDoEnvio !== 4 && novo?.numero !== loteDoEnvio && !form.classList.contains('fechado')) {
          aviso.textContent = `O ${loteDoEnvio}º lote acabou agora. ${novo ? `O Pix passou para ${Lotes.reais(novo.valor)}.` : 'O pagamento agora é em dinheiro, no dia.'} Confira e envie de novo.`;
        }
      }
    } finally {
      botao.disabled = form.classList.contains('fechado');
      botao.textContent = textoBotao();
    }
  });

  sucesso.querySelector('.outra').addEventListener('click', () => {
    if (Banco.pronto) { // na prévia, as respostas continuam
      form.reset();
      id = novoId();
      atualizarCondicionais();
    }
    sucesso.hidden = true;
    form.hidden = false;
    form.querySelector('input').focus();
  });

  mostrarValores();
  if (vagas) pintarVagas();
  if (Banco.pronto) {
    conferirAberto();
    setInterval(() => { if (!document.hidden && (!form.hidden || sucesso.classList.contains('pendente'))) conferirAberto(); }, 15000);
  } else {
    // banco ainda não conectado: a inscrição vai até a tela de pagamento, sem enviar nada
    botao.disabled = !pagamento;
    aviso.textContent = form.dataset.fechado;
  }
  atualizarCondicionais();
  if (Banco.pronto && enviados.length) mostrarSucesso();
})();
