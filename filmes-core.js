const $ = seletor => document.querySelector(seletor);
const icone = nome => `<svg class="icone" aria-hidden="true"><use href="#i-${nome}"/></svg>`;
const escapar = texto => String(texto ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);

const generos = {
  28: "Ação", 12: "Aventura", 16: "Animação", 35: "Comédia", 80: "Crime",
  99: "Documentário", 18: "Drama", 10751: "Família", 14: "Fantasia", 36: "História",
  27: "Terror", 10402: "Música", 9648: "Mistério", 10749: "Romance", 878: "Ficção científica",
  10770: "Cinema TV", 53: "Suspense", 10752: "Guerra", 37: "Faroeste"
};

// Seleção editorial independente da programação dos cinemas.
const destaques = [
  {
    id: 693134, arte: "duna", title: "Duna: Parte Dois", release_date: "2024-02-29",
    vote_average: 8.1, runtime: 166, genre_ids: [878, 12], trailer: "4upWeOF30zI",
    overview: "Paul Atreides se une a Chani e aos Fremen em uma jornada de vingança contra os conspiradores que destruíram sua família."
  },
  {
    id: 414906, arte: "batman", title: "Batman", release_date: "2022-03-03",
    vote_average: 7.7, runtime: 185, genre_ids: [80, 9648, 53], trailer: "IQaP0hYraMw",
    overview: "Uma série de assassinatos leva Batman ao submundo de Gotham. Para decifrar as pistas do Charada, ele terá de investigar a própria família."
  },
  {
    id: 1184918, arte: "robo", title: "Robô Selvagem", release_date: "2024-10-10",
    vote_average: 8.3, runtime: 101, genre_ids: [16, 10751, 878], trailer: "tfXWLr00DBc",
    overview: "Após um naufrágio, a robô Roz precisa se adaptar a uma ilha selvagem. Tudo muda quando um pequeno ganso órfão a escolhe como mãe."
  },
  {
    id: 157336, arte: "interestelar", title: "Interestelar", release_date: "2014-11-06",
    vote_average: 8.5, runtime: 169, genre_ids: [12, 18, 878], trailer: "i6avfCqKcQo",
    overview: "Com a Terra à beira do colapso, Cooper deixa os filhos para atravessar um buraco de minhoca em busca de um novo lar para a humanidade."
  },
  {
    id: 569094, arte: "aranhaverso", title: "Homem-Aranha: Através do Aranhaverso", release_date: "2023-06-01",
    vote_average: 8.3, runtime: 140, genre_ids: [16, 28, 12], trailer: "LZBlXkDvhh4",
    overview: "Miles Morales reencontra Gwen Stacy e atravessa o multiverso. Uma nova missão o coloca em conflito com outros heróis pelo destino de sua família."
  }
];

const acervo = new Map();
const capasLocais = new Map();
const previa = {};
for (const [tipo, ids] of Object.entries(catalogoLocal.listas)) {
  previa[tipo] = ids.map(id => catalogoLocal.filmes[id]);
}
for (const id of catalogoLocal.capas) capasLocais.set(id, "assets/" + id + ".jpg");
for (const f of Object.values(catalogoLocal.filmes)) acervo.set(f.id, f);
for (const f of destaques) {
  capasLocais.set(f.id, "assets/" + f.arte + "-poster.jpg");
  acervo.set(f.id, { ...acervo.get(f.id), ...f });
}

function guardarFilme(f) {
  const filme = {
    ...acervo.get(f.id), ...f,
    genre_ids: f.genre_ids || f.genres?.map(g => g.id) || []
  };
  acervo.set(f.id, filme);
  return filme;
}

// Ao abrir o HTML pelo disco, busque a versão publicada uma vez por abertura.
// A cópia completa incluída na pasta também funciona sem servidor ou internet.
let catalogoPublicado;
async function carregarCatalogo() {
  if (!arquivoLocal) return catalogoLocal;
  if (!catalogoPublicado) {
    catalogoPublicado = fetch(URL_CATALOGO, {
      credentials: "omit", cache: "no-cache", signal: AbortSignal.timeout(5500)
    }).then(async resposta => {
      if (!resposta.ok) throw Error("Catálogo indisponível");
      const dados = await resposta.json();
      for (const tipo of Object.keys(catalogoLocal.listas)) {
        const ids = dados.listas?.[tipo];
        if (!Array.isArray(ids) || !ids.length || ids.some(id => !dados.filmes?.[id])) {
          throw Error("Catálogo incompleto");
        }
      }
      return dados;
    }).catch(() => catalogoLocal);
  }
  return catalogoPublicado;
}

async function consultarEstatico(rota) {
  const { filmes, listas } = await carregarCatalogo();
  const url = new URL(rota, URL_CATALOGO);
  const tipo = url.pathname.slice("/catalogo/".length);
  if (/^\d+$/.test(tipo)) {
    if (!filmes[tipo]) throw Error("Filme indisponível");
    return filmes[tipo];
  }
  let lista;
  if (tipo === "busca") {
    const texto = normalizar(url.searchParams.get("query") || "");
    lista = Object.values(filmes).filter(f => normalizar(f.title).includes(texto));
  } else if (tipo.startsWith("genero/")) {
    const id = Number(tipo.slice(7));
    lista = Object.values(filmes).filter(f => f.genre_ids.includes(id));
  } else {
    lista = listas[tipo].map(id => filmes[id]);
  }
  const inicio = (Number(url.searchParams.get("page") || 1) - 1) * 20;
  return { results: lista.slice(inicio, inicio + 20), total_pages: Math.ceil(lista.length / 20) };
}

async function consultar(rota, opcoes = {}) {
  if (modoPages || arquivoLocal) return consultarEstatico(rota);
  const resposta = await fetch(API + rota, opcoes);
  if (!resposta.ok) throw Error("Serviço indisponível");
  return resposta.json();
}

function lerLocal(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; }
  catch { return padrao; }
}
function salvarLocal(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); }
  catch { avisar("O navegador não permitiu salvar neste aparelho."); }
}
let timerAviso;
function avisar(texto) {
  $("#aviso").textContent = texto;
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => { $("#aviso").textContent = ""; }, 2500);
}

// Mantém os IDs das versões anteriores e salva uma ficha para uso sem conexão.
const favoritos = new Set(lerLocal("cinevibe_favoritos", []));
for (const f of lerLocal("cinevibe_fichas", [])) {
  if (favoritos.has(f.id) && (f.trailer || Array.isArray(f.videos) && f.videos.some(v => v.type === "Trailer"))) guardarFilme(f);
}

function atualizarBotoes() {
  document.querySelectorAll("[data-salvar]").forEach(btn => {
    const id = Number(btn.dataset.salvar);
    const salvo = favoritos.has(id);
    btn.setAttribute("aria-pressed", salvo);
    btn.setAttribute("aria-label", (salvo ? "Remover da minha lista — " : "Salvar na minha lista — ") + acervo.get(id).title);
    if (btn.querySelector("span")) btn.querySelector("span").textContent = salvo ? "Na minha lista" : "Minha lista";
  });
}

function alternarFavorito(id) {
  if (favoritos.has(id)) favoritos.delete(id);
  else favoritos.add(id);
  salvarLocal("cinevibe_favoritos", [...favoritos]);
  salvarLocal("cinevibe_fichas", [...favoritos].map(i => acervo.get(i)).filter(Boolean));
  atualizarBotoes();
  avisar(favoritos.has(id) ? "Filme salvo na minha lista" : "Filme removido da minha lista");
}

function nota(f) {
  return f.vote_average > 0
    ? `<span class="nota">${icone("nota")}${f.vote_average.toFixed(1).replace(".", ",")}</span>` : "";
}
function ficha(f) {
  const duracao = f.runtime ? [f.runtime >= 60 && Math.floor(f.runtime / 60) + "h",
    f.runtime % 60 && f.runtime % 60 + "min"].filter(Boolean).join(" ") : "";
  const tipos = f.genre_ids.map(g => generos[g]).filter(Boolean).slice(0, 2);
  const itens = [nota(f), escapar(f.release_date?.slice(0, 4)), duracao, tipos.join(", ")];
  return `<div class="ficha">${itens.filter(Boolean).map(x => `<span>${x}</span>`).join("")}</div>`;
}

function estreia(data) {
  if (!data) return "Estreia a definir";
  const hoje = new Date();
  const dias = Math.round((Date.parse(data) - Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
  const curta = new Date(data + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  if (dias === 0) return "Estreia hoje";
  if (dias === 1) return "Amanhã";
  return dias > 1 ? curta + " • Em " + dias + " dias" : curta;
}

function poster(f) {
  const local = capasLocais.get(f.id);
  if (local) return `<img src="${local}" alt="" loading="lazy" decoding="async">`;
  if (!f.poster_path) return "";
  const caminho = tamanho => `https://image.tmdb.org/t/p/w${tamanho}${escapar(f.poster_path)}`;
  return `<img src="${caminho(500)}" alt="" loading="lazy" decoding="async"
    srcset="${caminho(342)} 342w, ${caminho(500)} 500w, ${caminho(780)} 780w"
    sizes="(max-width: 540px) 46vw, (max-width: 800px) 30vw, (max-width: 1100px) 23vw, 260px">`;
}

function cartao(f, futuro = false) {
  const tipo = generos[f.genre_ids[0]] || "";
  const legenda = futuro ? estreia(f.release_date) : [tipo, f.release_date?.slice(0, 4)].filter(Boolean).join("  •  ");
  return `<article class="cartao">
    <button class="abrir" data-filme="${f.id}" aria-label="Ver detalhes de ${escapar(f.title)}">
      <span class="poster">
        <span class="sem-arte">${escapar(f.title)}</span>${poster(f)}
        ${futuro ? "" : nota(f)}
      </span>
      <strong>${escapar(f.title)}</strong><small>${escapar(legenda)}</small>
    </button>
    <button class="redondo salvar" data-salvar="${f.id}">${icone("lista")}</button>
  </article>`;
}

document.addEventListener("error", evento => {
  if (evento.target.matches?.(".poster img, .visual-filme img")) evento.target.remove();
}, true);
