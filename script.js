const secoes = {
  "em-cartaz": { titulo: "Em cartaz", tipo: "now_playing" },
  "em-breve": { titulo: "Em breve", tipo: "upcoming" },
  "populares": { titulo: "Populares", tipo: "popular" }
};
const catalogo = $("#catalogo");
const campo = $("#inputBusca");
const menu = $("#menuGeneros");
const rota = () => location.hash.slice(1) || "inicio";
let posicao = 0;
let versao = 0;
let espera;

function destacar(indice) {
  posicao = (indice + destaques.length) % destaques.length;
  const f = destaques[posicao];
  $("#destaque").dataset.arte = f.arte;
  $("#cena").innerHTML = `<img src="assets/${f.arte}.jpg" fetchpriority="high" alt="">`;
  $("#chamada").innerHTML = `
    <div class="rotulo">${icone("fogo")} Em destaque</div>
    <h1><img src="assets/${f.arte}.png" alt="${f.title}"></h1>
    ${ficha(f)}
    <p>${f.overview}</p>
    <div class="acoes">
      <button class="botao principal" data-trailer="${f.id}">${icone("play")} Ver trailer</button>
      <button class="botao vidro" data-filme="${f.id}">${icone("info")} Mais detalhes</button>
    </div>`;
  [...$("#pontos").children].forEach((btn, i) => btn.setAttribute("aria-current", i === posicao));
}

destaques.forEach((filme, i) => {
  const btn = document.createElement("button");
  btn.setAttribute("aria-label", "Mostrar " + filme.title);
  btn.onclick = () => destacar(i);
  $("#pontos").append(btn);
});
$("#anterior").onclick = () => destacar(posicao - 1);
$("#proximo").onclick = () => destacar(posicao + 1);
let toque;
$("#destaque").addEventListener("touchstart", e => { toque = e.touches[0]; }, { passive: true });
$("#destaque").addEventListener("touchend", e => {
  if (!toque) return;
  const delta = toque.clientX - e.changedTouches[0].clientX;
  if (Math.abs(delta) > 60 && Math.abs(delta) > Math.abs(toque.clientY - e.changedTouches[0].clientY)) {
    destacar(posicao + Math.sign(delta));
  }
  toque = null;
});
destacar(0);

function prepararFilmes(filmes, tipo) {
  const lista = filmes.filter(f => !f.adult && f.videos?.some(v => v.type === "Trailer")).map(guardarFilme);
  if (tipo !== "upcoming") return lista;
  const agora = new Date();
  agora.setHours(0, 0, 0, 0);
  return lista.filter(f => new Date(f.release_date + "T12:00:00") >= agora)
    .sort((a, b) => a.release_date.localeCompare(b.release_date));
}

function fileira(chave, lista) {
  const { titulo, tipo } = secoes[chave];
  return `<section class="secao">
    <div class="titulo"><h2>${titulo}</h2><a href="#${chave}">Ver todos ${icone("dir")}</a></div>
    <div class="grade fileira">${lista.slice(0, 6).map(f => cartao(f, tipo === "upcoming")).join("")}</div>
  </section>`;
}

async function inicio(atual) {
  catalogo.innerHTML = Object.entries(secoes).map(([chave, { tipo }]) => fileira(chave, previa[tipo])).join("");
  atualizarBotoes();
  const blocos = await Promise.all(Object.entries(secoes).map(async ([chave, { tipo }]) => {
    try {
      const dados = await consultar("/catalogo/" + tipo);
      const filmes = prepararFilmes(dados.results, tipo);
      if (filmes.length) return fileira(chave, filmes);
    } catch { /* A prévia continua acessível sem rede. */ }
    return "";
  }));
  if (versao !== atual) return;
  catalogo.innerHTML = (blocos[0] || fileira("em-cartaz", previa.now_playing))
    + (blocos[1] || fileira("em-breve", previa.upcoming)) + (blocos[2] || fileira("populares", previa.popular))
    + (blocos[0] && blocos[1] ? "" : mensagemOffline());
  atualizarBotoes();
}

function mensagemOffline() {
  return `<p class="mensagem">Catálogo em modo de prévia. As datas podem ter mudado.
    <button data-tentar>Tentar atualizar</button></p>`;
}

const normalizar = texto => texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
async function minhaLista() {
  const ids = [...favoritos].reverse();
  await Promise.allSettled(ids.filter(id => !acervo.has(id)).map(async id => guardarFilme(await consultar("/catalogo/" + id))));
  return ids.map(id => acervo.get(id)).filter(Boolean);
}

async function abrirPagina(atual, pagina, busca, genero) {
  const salvo = !busca && pagina === "minha-lista";
  const secao = secoes[pagina];
  const tipo = busca ? "busca" : secao?.tipo;
  const titulo = busca ? "Resultados para “" + busca + "”" : salvo ? "Minha lista" : genero ? generos[genero] : secao.titulo;
  document.title = titulo + " • CineVibe";
  catalogo.innerHTML = `<div class="titulo"><h1>${escapar(titulo)}</h1>
    <label>Ordenar
      <select id="ordem">
        <option value="">${salvo ? "Adicionados recentemente" : tipo === "upcoming" ? "Próximas estreias" : "Relevância"}</option>
        <option value="nota">Maior nota</option>
        <option value="titulo">Título A–Z</option>
        <option value="data">Mais recentes</option>
      </select>
    </label></div>
    <div class="grade" id="resultados"></div>
    <div class="mensagem" id="status" role="status">Carregando filmes…</div>
    <button class="botao vidro" id="mais" hidden>Carregar mais</button>`;
  let filmes = [];
  let numero = 0;
  let offline = false;
  const mais = $("#mais");
  const ordem = $("#ordem");

  function renderizar() {
    const lista = [...filmes];
    if (ordem.value === "titulo") lista.sort((a,b) => a.title.localeCompare(b.title, "pt-BR"));
    if (ordem.value === "nota") lista.sort((a,b) => b.vote_average - a.vote_average);
    if (ordem.value === "data") lista.sort((a,b) => (b.release_date || "").localeCompare(a.release_date || ""));
    $("#resultados").innerHTML = lista.map(f => cartao(f, tipo === "upcoming")).join("");
    $("#status").textContent = lista.length ? "" : salvo ? "Sua lista está vazia. Use o marcador nos pôsteres para salvar filmes." : "Nenhum filme encontrado.";
    if (offline) $("#status").insertAdjacentHTML("beforeend", mensagemOffline());
    atualizarBotoes();
  }
  ordem.onchange = renderizar;

  async function carregar() {
    mais.disabled = true;
    mais.textContent = "Carregando…";
    try {
      if (salvo) {
        filmes = await minhaLista();
        offline = filmes.length !== favoritos.size;
      } else {
        const rotaBusca = genero ? "genero/" + genero : tipo;
        const dados = await consultar("/catalogo/" + rotaBusca + "?page=" + (numero + 1) + "&query=" + encodeURIComponent(busca));
        if (versao !== atual) return;
        filmes.push(...prepararFilmes(dados.results, tipo));
        filmes = [...new Map(filmes.map(f => [f.id, f])).values()];
        if (tipo === "upcoming") filmes.sort((a,b) => a.release_date.localeCompare(b.release_date));
        mais.hidden = ++numero >= Math.min(dados.total_pages, 500);
        offline = false;
      }
    } catch {
      offline = true;
      if (!numero) {
        filmes = previa[tipo] || [...acervo.values()].filter(f =>
          genero ? f.genre_ids.includes(genero) : normalizar(f.title).includes(normalizar(busca)));
      }
    }
    if (versao !== atual) return;
    mais.disabled = false;
    mais.textContent = "Carregar mais";
    renderizar();
  }
  mais.onclick = carregar;
  await carregar();
}

function navegar() {
  clearTimeout(espera);
  menu.open = false;
  const busca = campo.value.trim();
  const pagina = rota();
  const genero = !busca && pagina.startsWith("genero/") ? Number(pagina.slice(7)) : 0;
  const home = !busca && !Object.hasOwn(secoes, pagina) && pagina !== "minha-lista" && !generos[genero];
  const atual = ++versao;
  document.body.classList.toggle("interna", !home);
  $("#destaque").hidden = !home;
  $("#btnLimpar").hidden = !campo.value;
  document.querySelectorAll(".barra a[href]").forEach(link => {
    if (!busca && link.hash === "#" + pagina) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.title = "CineVibe • Descubra seu próximo filme";
  window.scrollTo(0, 0);
  if (home) inicio(atual);
  else abrirPagina(atual, pagina, busca, genero);
}

$("#generos").innerHTML = Object.entries(generos).sort((a,b) => a[1].localeCompare(b[1], "pt-BR"))
  .map(([id,nome]) => `<a href="#genero/${id}">${nome}</a>`).join("");
window.addEventListener("hashchange", () => { campo.value = ""; navegar(); });
campo.oninput = () => {
  $("#btnLimpar").hidden = !campo.value;
  clearTimeout(espera);
  versao++;
  espera = setTimeout(navegar, campo.value.trim() ? 300 : 0);
};
$("#busca").onsubmit = evento => { evento.preventDefault(); navegar(); campo.blur(); };
$("#btnLimpar").onclick = () => { campo.value = ""; navegar(); campo.focus(); };
document.addEventListener("keydown", evento => {
  if (evento.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
});
document.addEventListener("click", evento => {
  if (!menu.contains(evento.target)) menu.open = false;
  const alvo = evento.target.closest("a,button");
  if (!alvo) return;
  if (alvo.matches('a[href^="#"]') && alvo.hash === location.hash) {
    campo.value = "";
    navegar();
  }
  if (alvo.hasAttribute("data-tentar")) navegar();
  if (alvo.dataset.salvar) {
    alternarFavorito(Number(alvo.dataset.salvar));
    if (rota() === "minha-lista" && !campo.value) navegar();
  }
  if (alvo.dataset.filme || alvo.dataset.trailer) {
    abrirModal(Number(alvo.dataset.filme || alvo.dataset.trailer), !!alvo.dataset.trailer);
  }
});
navegar();
