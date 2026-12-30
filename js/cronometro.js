// Contagem regressiva da abertura. As datas ficam em data-inicio e data-fim, no index.html.
(function () {
  const caixa = document.querySelector('.cronometro');
  const inicio = Date.parse(caixa.dataset.inicio);
  const fim = Date.parse(caixa.dataset.fim);
  const partes = [['dias', 'dia', 86400], ['horas', 'hora', 3600], ['minutos', 'minuto', 60], ['segundos', 'segundo', 1]];
  const blocos = partes.map(() => {
    const div = document.createElement('div');
    div.append(document.createElement('strong'), document.createElement('span'));
    return div;
  });

  // O número que muda desce no lugar do anterior
  const parado = matchMedia('(prefers-reduced-motion: reduce)');
  function trocar(alvo, texto) {
    if (alvo.textContent === texto) return;
    const primeira = !alvo.textContent;
    alvo.textContent = texto;
    if (primeira || parado.matches) return;
    alvo.animate([{ opacity: 0, transform: 'translateY(-30%)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(.23, 1, .32, 1)' });
  }

  function atualizar() {
    const agora = Date.now();
    if (agora >= fim) { caixa.hidden = true; return; }
    caixa.hidden = false;
    if (agora >= inicio) {
      caixa.classList.add('comecou');
      caixa.textContent = 'O Rebanhão começou!';
      setTimeout(atualizar, 60000);
      return;
    }
    let resto = Math.ceil((inicio - agora) / 1000);
    partes.forEach(([plural, singular, tamanho], i) => {
      const n = Math.floor(resto / tamanho);
      resto %= tamanho;
      trocar(blocos[i].firstChild, String(n).padStart(2, '0'));
      blocos[i].lastChild.textContent = n === 1 ? singular : plural;
    });
    if (!blocos[0].isConnected) caixa.replaceChildren(...blocos);
    setTimeout(atualizar, 1000 - (agora % 1000));
  }
  atualizar();
})();
