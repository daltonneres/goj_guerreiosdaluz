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

// As camisetas acendem quando aparecem na tela
(function () {
  const foto = document.querySelector('svg.camiseta-foto');
  if (!foto || !window.IntersectionObserver) return;
  foto.classList.add('espera');
  const olho = new IntersectionObserver(([item]) => {
    if (!item.isIntersecting) return;
    olho.disconnect();
    foto.classList.replace('espera', 'acesa');
  }, { threshold: .4 });
  olho.observe(foto);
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
