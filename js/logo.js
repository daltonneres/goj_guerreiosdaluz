// O logo entra se contorcendo, como pano ao vento, até parar na forma dele.
// Os pontos das letras são movidos um a um, então elas continuam nítidas. Se algo falhar, fica a imagem parada.
document.querySelectorAll('.hero-texto h1, .sobre h2, .lateral-logo').forEach(async (titulo) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const DURACAO = 3200;
  const FORCA = 46; // altura da onda, nas medidas do desenho (o logo tem 248 de altura)
  const img = titulo.querySelector('img');
  let svg;
  try {
    const resposta = await fetch(img.src);
    if (!resposta.ok) return;
    svg = new DOMParser().parseFromString(await resposta.text(), 'image/svg+xml').documentElement;
  } catch { return; }
  const letras = [...svg.querySelectorAll('path')].map((path) => ({ path, original: path.getAttribute('d') }));
  // só funciona com pontos absolutos em pares x y
  if (!svg.viewBox?.baseVal?.width || !letras.length || letras.some((l) => /[^MLCZ\d\s.,-]/.test(l.original))) return;
  const { x: inicio, width: largura } = svg.viewBox.baseVal;
  letras.forEach((l) => { l.partes = l.original.match(/[MLCZ]|-?[\d.]+/g).map((p) => (/[MLCZ]/.test(p) ? p : Number(p))); });

  function desenhar(tempo, forca) {
    const giro = tempo / 230;
    for (const { path, partes } of letras) {
      let d = '';
      for (let i = 0; i < partes.length; i++) {
        if (typeof partes[i] === 'string') { d += partes[i]; continue; }
        const x = partes[i];
        const y = partes[++i];
        const fase = ((x - inicio) / largura) * 7.5 - giro;
        d += `${(x + Math.cos(fase + y / 90) * forca * 0.3).toFixed(1)} ${(y + Math.sin(fase) * forca).toFixed(1)} `;
      }
      path.setAttribute('d', d);
    }
  }

  let ondulando = false;
  // crescer: começa parado e ganha força, para não dar um salto quando o logo já está na tela
  function ondular(forca, crescer) {
    if (ondulando) return;
    ondulando = true;
    let comeco;
    requestAnimationFrame(function quadro(agora) {
      comeco ??= agora;
      const tempo = agora - comeco;
      if (tempo >= DURACAO) {
        letras.forEach((l) => l.path.setAttribute('d', l.original));
        ondulando = false;
        return;
      }
      desenhar(tempo, forca * (1 - tempo / DURACAO) ** 2 * (crescer ? Math.min(1, tempo / 350) : 1));
      requestAnimationFrame(quadro);
    });
  }

  svg.setAttribute('class', 'logo-vivo');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', img.alt);
  img.replaceWith(svg);
  titulo.addEventListener('pointerenter', () => ondular(FORCA * 0.5, true));
  if (titulo.matches('.sobre h2')) { // este fica no meio da página: ondula quando aparece
    const jaVisto = !titulo.classList.contains('oculta');
    if (!jaVisto) desenhar(0, FORCA);
    new IntersectionObserver((itens, olho) => {
      if (!itens.some((i) => i.isIntersecting)) return;
      olho.disconnect();
      ondular(FORCA, jaVisto);
    }, { threshold: .15 }).observe(titulo);
    return;
  }
  const entrada = titulo.getAnimations()[0];
  const espera = entrada ? entrada.effect.getTiming().delay - (entrada.currentTime || 0) : 0;
  if (espera > 0) {
    desenhar(0, FORCA);
    setTimeout(() => ondular(FORCA), espera);
  } else ondular(FORCA, true); // a internet demorou e o logo já apareceu
});
