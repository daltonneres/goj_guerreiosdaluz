// Mostra o que o administrador abriu ou fechou no painel, e confere de novo a cada 30 segundos.
// Sem resposta do banco, a página fica como está.
(function () {
  if (!Banco.pronto) return;
  const botao = document.querySelector('.botao-inscricao');
  async function conferir() {
    if (document.hidden) return;
    try {
      const aberto = await Banco.situacao();
      // sem link, o botão fica com a faixa "EM BREVE"
      const [texto, link] = aberto.fotos ? ['CLIQUE AQUI PARA VER AS FOTOS', aberto.fotos]
        : Banco.encerradas() ? ['FOTOS DO REBANHÃO', '']
          : ['FAÇA SUA INSCRIÇÃO', aberto.inscricoes ? 'inscricao.html' + (Banco.teste ? '?teste' : '') : ''];
      botao.querySelector('.rotulo').textContent = texto;
      botao.querySelector('.em-breve').hidden = Boolean(link);
      if (link) botao.setAttribute('href', link); else botao.removeAttribute('href');
      if (aberto.fotos) { botao.target = '_blank'; botao.rel = 'noopener'; } else botao.removeAttribute('target');
      document.querySelector('a.botao-pedido').hidden = !aberto.camisetas;
      document.querySelector('button.botao-pedido').hidden = aberto.camisetas;
    } catch (erro) { console.error(erro); }
  }
  conferir();
  setInterval(conferir, 30000);
  document.addEventListener('visibilitychange', conferir);
})();

// O resto da página surge conforme a pessoa desce. Sem este código, tudo aparece normalmente.
(function () {
  if (!window.IntersectionObserver) return;
  const olho = new IntersectionObserver((itens) => itens.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    olho.unobserve(target);
    target.classList.replace('oculta', 'surge');
  }), { threshold: .15 });
  document.querySelectorAll('.camiseta h2, .camiseta .botao-pedido, .tema-simbolo, .tema-frase, .tema cite, .sobre h2, .sobre-texto p, .playlist > *, .faq h2, .faq details, .rodape > *').forEach((e) => {
    e.classList.add('oculta');
    olho.observe(e);
  });
})();

// As camisetas acendem quando aparecem na tela; no celular, o cronômetro e o botão também
(function () {
  if (!window.IntersectionObserver) return;
  const olho = new IntersectionObserver((itens) => itens.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    olho.unobserve(target);
    target.classList.replace('espera', 'acesa');
  }), { threshold: .4 });
  const celular = matchMedia('(max-width: 899.98px)').matches;
  document.querySelectorAll('svg.camiseta-foto' + (celular ? ', .cronometro, .botao-inscricao' : '')).forEach((e) => {
    e.classList.add('espera');
    olho.observe(e);
  });
})();

// Repete o texto das faixas (rodapé e "em breve"), para elas passarem sem buracos
document.querySelectorAll('.faixa p, .em-breve > span').forEach((texto) => {
  for (let i = 0; i < 7; i++) {
    const copia = texto.cloneNode(true);
    copia.setAttribute('aria-hidden', 'true');
    texto.parentNode.append(copia);
  }
});

// Troca a imagem da playlist pelo player do Spotify.
// Basta colar o link da playlist no atributo data-playlist do index.html.
// Sem link (ou com link inválido), a imagem continua aparecendo.
(function () {
  const player = document.querySelector('.playlist-player');
  if (!player) return;

  const link = player.dataset.playlist.trim();
  const achado = link.match(/^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/([A-Za-z0-9]+)/);
  if (!achado) return;

  const iframe = document.createElement('iframe');
  iframe.src = 'https://open.spotify.com/embed/playlist/' + achado[1];
  iframe.title = 'Playlist oficial do Guerreiros da Luz no Spotify';
  iframe.loading = 'lazy';
  iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  player.replaceChildren(iframe);
})();
