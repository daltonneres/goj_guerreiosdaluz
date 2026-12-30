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
  const textoBotao = botao.textContent;
  const PRIMEIRO_DIA = '2027-02-06';
  let id = novoId();

  // O navegador lembra só o primeiro nome de quem já enviou, para mostrar o agradecimento na volta.
  const MEMORIA = 'rebanhao-2027-' + form.dataset.tabela;
  let enviados = [];
  try {
    const salvos = JSON.parse(localStorage.getItem(MEMORIA));
    if (Array.isArray(salvos)) enviados = salvos.map(String);
  } catch { /* navegador sem memória: segue sem lembrar */ }

  function fechar() {
    form.classList.add('fechado');
    botao.disabled = true;
    aviso.textContent = form.dataset.fechado;
    sucesso.querySelector('button').hidden = true;
  }

  // Sem resposta do banco, o formulário continua aberto: quem decide é o envio.
  async function conferirAberto() {
    try {
      if (!(await Banco.situacao())[form.dataset.tabela]) fechar();
    } catch (erro) { console.error(erro); }
  }

  function mostrarSucesso() {
    sucesso.querySelector('.primeiro-nome').textContent = enviados[enviados.length - 1];
    const feitas = sucesso.querySelector('.feitas');
    feitas.hidden = enviados.length < 2;
    feitas.querySelector('strong').textContent = enviados.join(', ');
    form.hidden = true;
    sucesso.hidden = false;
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

  function ehMenor() {
    const iso = lerData(form.elements.data_nascimento?.value || '');
    if (!iso) return false;
    return `${Number(iso.slice(0, 4)) + 18}${iso.slice(4)}` > PRIMEIRO_DIA;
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
    if (!Banco.pronto || botao.disabled) return;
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

    botao.disabled = true;
    botao.textContent = 'ENVIANDO...';
    try {
      // "site" é uma isca invisível: só robôs preenchem
      if (!form.elements.site.value) await Banco.enviar(form.dataset.tabela, dados);
      enviados.push(dados.nome.split(' ')[0]);
      try { localStorage.setItem(MEMORIA, JSON.stringify(enviados)); } catch { /* sem memória */ }
      mostrarSucesso();
      sucesso.focus();
      window.scrollTo(0, 0);
    } catch (erro) {
      console.error(erro);
      aviso.textContent = erro.status
        ? 'Não foi possível enviar. Confira as respostas e tente de novo. Se continuar, fale com a equipe.'
        : 'Sem conexão com a internet. Suas respostas continuam aqui: tente enviar de novo.';
      if (erro.status === 403) await conferirAberto(); // fechou enquanto a pessoa preenchia
    } finally {
      botao.disabled = form.classList.contains('fechado');
      botao.textContent = textoBotao;
    }
  });

  sucesso.querySelector('button').addEventListener('click', () => {
    form.reset();
    id = novoId();
    atualizarCondicionais();
    sucesso.hidden = true;
    form.hidden = false;
    form.querySelector('input').focus();
  });

  if (Banco.pronto) conferirAberto();
  else {
    // banco ainda não conectado: dá para ver as perguntas, mas não enviar
    botao.disabled = true;
    aviso.textContent = form.dataset.fechado;
  }
  atualizarCondicionais();
  if (enviados.length) mostrarSucesso();
})();
