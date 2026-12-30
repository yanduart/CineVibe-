const modal = $("#modal");
const corpo = $("#modalCorpo");
let sessao;
const ampliado = $("#ampliado");
ampliado.onclick = () => ampliado.close();

function ampliarCartaz(filme) {
  const cartaz = $("#ampliado img");
  const falha = $("#ampliado p");
  const local = capasLocais.get(filme.id);
  falha.hidden = true;
  cartaz.hidden = false;
  cartaz.alt = "Cartaz de " + filme.title;
  cartaz.onerror = () => {
    cartaz.hidden = true;
    falha.hidden = false;
  };
  cartaz.src = local || "https://image.tmdb.org/t/p/w780" + filme.poster_path;
  ampliado.showModal();
}
$("#modalFechar").onclick = () => modal.close();
modal.addEventListener("click", evento => {
  if (evento.target === modal) modal.close();
});
modal.addEventListener("close", () => {
  sessao?.abort();
  corpo.replaceChildren();
});

function videosDoFilme(filme) {
  const opcoes = new Map();
  if (/^[\w-]{11}$/.test(filme.trailer || "")) {
    opcoes.set(filme.trailer, { key: filme.trailer, type: "Trailer", idioma: "pt" });
  }
  for (const v of filme.videos || []) {
    if (/^[\w-]{11}$/.test(v.key)) opcoes.set(v.key, v);
  }
  return [...opcoes.values()];
}

// A página carrega a API do YouTube somente após o espectador pedir um vídeo.
let apiYouTube;
function monitorarPlayer(iframe, aoFalhar) {
  if (!apiYouTube) {
    apiYouTube = new Promise(resolve => {
      if (window.YT?.Player) return resolve();
      window.onYouTubeIframeAPIReady = resolve;
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = () => { apiYouTube = null; resolve(); };
      document.head.append(script);
    });
  }
  apiYouTube.then(() => {
    if (!iframe.isConnected || !window.YT?.Player) return;
    new YT.Player(iframe, { events: {
      onError() { if (iframe.isConnected) aoFalhar(); }
    } });
  });
}

async function abrirModal(id, reproduzir = false) {
  sessao?.abort();
  sessao = new AbortController();
  const { signal } = sessao;
  let filme = acervo.get(id);
  corpo.innerHTML = `
    <div class="detalhes">
      <div class="visual-filme"></div>
      <section class="dados-filme">
        <h2 id="tituloModal"></h2>
        <div id="metadados"></div>
        <div class="acoes">
          <button class="botao principal" id="reproduzir">${icone("play")} Ver trailer</button>
          <button class="botao vidro" data-salvar="${id}">${icone("lista")}<span>Minha lista</span></button>
        </div>
        <div id="opcoesTrailer"></div>
        <button id="irComentarios">${icone("fala")} Ver comentários</button>
        <p id="sinopse"></p>
        <div id="extras"></div>
      </section>
    </div>
    <section id="discussao" aria-label="Comentários do filme"></section>`;

  const tela = $(".visual-filme");
  const botao = $("#reproduzir");
  const opcoes = $("#opcoesTrailer");
  let indice = 0;
  let carregando = true;
  function exibirMidia() {
    const videos = videosDoFilme(filme);
    const video = videos[indice];
    opcoes.replaceChildren();
    botao.disabled = false;
    if (reproduzir && video) {
      tela.hidden = false;
      const nome = "Trailer";
      const origem = location.protocol === "file:" ? "" : "&origin=" + encodeURIComponent(location.origin);
      tela.innerHTML = `<iframe id="playerTrailer" title="${nome} de ${escapar(filme.title)}"
        src="https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1&rel=0&playsinline=1&enablejsapi=1${origem}"
        referrerpolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      botao.innerHTML = icone("fechar") + "Fechar trailer";
      opcoes.innerHTML = videos.length > 1 ? '<button id="trocarVideo">Outro trailer</button>' : "";
      const trocar = $("#trocarVideo");
      if (trocar) trocar.onclick = () => { indice = (indice + 1) % videos.length; exibirMidia(); };
      monitorarPlayer($("#playerTrailer"), () => {
        if (signal.aborted) return;
        if (indice + 1 < videos.length) {
          indice++;
          exibirMidia();
        } else {
          tela.innerHTML = '<div class="video-indisponivel">Este trailer não pôde ser reproduzido agora.<button class="botao vidro">Tentar de novo</button></div>';
          tela.querySelector("button").onclick = () => { indice = 0; exibirMidia(); };
        }
      });
    } else {
      const imagem = filme.arte ? `assets/${filme.arte}.jpg` :
        filme.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + filme.backdrop_path : capasLocais.get(id);
      tela.innerHTML = imagem ? `<img alt="" src="${escapar(imagem)}">` : "";
      tela.hidden = !imagem;
      if (filme.poster_path || capasLocais.has(id)) {
        tela.hidden = false;
        tela.insertAdjacentHTML("beforeend", '<button id="ampliar">' + icone("ampliar") + 'Ver cartaz</button>');
        $("#ampliar").onclick = () => ampliarCartaz(filme);
      }
      if (video) {
        botao.innerHTML = icone("play") + "Ver trailer";
      } else if (carregando) {
        botao.textContent = "Buscando vídeo…";
        botao.disabled = true;
      } else {
        botao.disabled = true;
        botao.textContent = "Trailer indisponível";
      }
    }
  }
  function mostrarDados() {
    $("#tituloModal").textContent = filme.title;
    $("#metadados").innerHTML = ficha(filme);
    $("#sinopse").textContent = filme.overview || "Sinopse ainda não disponível.";
    const moeda = valor => valor.toLocaleString("pt-BR", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
    const extra = [
      filme.release_date && "Lançamento em " + filme.release_date.split("-").reverse().join("/"),
      filme.budget && "Orçamento de " + moeda(filme.budget),
      filme.revenue && "Bilheteria de " + moeda(filme.revenue)
    ].filter(Boolean);
    $("#extras").innerHTML = extra.length ? `<details><summary>Ficha técnica</summary>${extra.map(t => `<p>${escapar(t)}</p>`).join("")}</details>` : "";
  }
  botao.onclick = () => {
    reproduzir = !reproduzir;
    indice = 0;
    exibirMidia();
    tela.scrollIntoView({ block: "nearest" });
  };
  mostrarDados();
  exibirMidia();
  atualizarBotoes();
  modal.showModal();
  modal.scrollTop = 0;
  abrirComentarios(id, $("#discussao"), signal);
  $("#irComentarios").onclick = () => {
    $("#discussao").scrollIntoView({ block: "start" });
    $("#discussao h3")?.focus({ preventScroll: true });
  };
  try {
    const dados = await consultar("/catalogo/" + id, { signal });
    if (signal.aborted) return;
    filme = guardarFilme({ ...dados, release_date: filme.release_date || dados.release_date });
    mostrarDados();
  } catch {
    // A ficha resumida e a conversa independem da consulta de detalhes.
  } finally {
    if (!signal.aborted) {
      carregando = false;
      mostrarAvaliacoes(filme);
      if (!reproduzir) exibirMidia();
      else if (videosDoFilme(filme).length > 1 && !$("#trocarVideo")) {
        const trocar = document.createElement("button");
        trocar.textContent = "Outro trailer";
        trocar.onclick = () => { indice = 1; exibirMidia(); };
        opcoes.append(trocar);
      }
    }
  }
}
