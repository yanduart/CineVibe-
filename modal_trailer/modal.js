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

function buscarTrailer(filme) {
  const videos = (filme.videos?.results || []).filter(v => v.site === "YouTube" && v.type === "Trailer");
  return (videos.find(v => v.iso_639_1 === "pt") || videos[0])?.key || filme.trailer;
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
        <button id="irComentarios">${icone("fala")} Ver comentários</button>
        <p id="sinopse"></p>
        <div id="extras"></div>
      </section>
    </div>
    <section id="discussao" aria-label="Comentários do filme"></section>`;

  const tela = $(".visual-filme");
  const botao = $("#reproduzir");
  function exibirMidia() {
    const chave = buscarTrailer(filme);
    if (reproduzir && chave && /^[\w-]{11}$/.test(chave)) {
      tela.hidden = false;
      tela.innerHTML = `<iframe title="Trailer de ${escapar(filme.title)}"
        src="https://www.youtube-nocookie.com/embed/${chave}?autoplay=1&rel=0"
        allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      botao.innerHTML = icone("fechar") + "Fechar trailer";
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
      botao.disabled = !chave;
      botao.innerHTML = chave ? icone("play") + "Ver trailer" : "Sem trailer";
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
    $("#comentar input").focus({ preventScroll: true });
  };
  try {
    const dados = await consultar("/catalogo/" + id, { signal });
    if (signal.aborted) return;
    filme = guardarFilme(dados);
    mostrarDados();
    if (!reproduzir) exibirMidia();
  } catch {
    // A ficha resumida e a conversa independem da consulta de detalhes.
  }
}
