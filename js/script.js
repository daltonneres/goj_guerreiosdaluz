// Mostra o que o administrador abriu ou fechou no painel. Sem resposta do banco, a página fica como está.
(async function () {
  if (!Banco.pronto) return;
  try {
    const aberto = await Banco.situacao();
    const botao = document.querySelector('.botao-inscricao');
    if (aberto.fotos) {
      botao.href = aberto.fotos;
      botao.target = '_blank';
      botao.rel = 'noopener';
      botao.textContent = 'CLIQUE AQUI PARA VER AS FOTOS';
    } else if (!aberto.inscricoes) {
      botao.removeAttribute('href');
      botao.textContent = 'INSCRIÇÕES FECHADAS';
    }
    document.querySelector('a.botao-pedido').hidden = !aberto.camisetas;
    document.querySelector('button.botao-pedido').hidden = aberto.camisetas;
    document.querySelector('.em-breve').hidden = aberto.camisetas;
  } catch (erro) { console.error(erro); }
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

// Repete o texto da faixa do rodapé, para ela passar sem buracos
(function () {
  const texto = document.querySelector('.faixa p');
  for (let i = 0; i < 4; i++) {
    const copia = texto.cloneNode(true);
    copia.setAttribute('aria-hidden', 'true');
    texto.parentNode.append(copia);
  }
})();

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
