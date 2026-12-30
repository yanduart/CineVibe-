// Consultas compartilhadas pelo servidor e pelo catálogo estático do GitHub Pages.
async function consultarTMDB(caminho, params = {}) {
  const url = new URL("https://api.themoviedb.org/3/" + caminho);
  url.search = new URLSearchParams({ language: "pt-BR", ...params });
  const resposta = await fetch(url, {
    headers: { Authorization: "Bearer " + process.env.TMDB_TOKEN },
    signal: AbortSignal.timeout(9500), redirect: "error"
  });
  if (!resposta.ok) throw Error("TMDB " + resposta.status);
  return resposta.json();
}

function classificarVideo(v) {
  const idioma = v.iso_639_1 || "";
  const pais = v.iso_3166_1 || "";
  const nome = v.name || "";
  let versao = "";
  if (idioma === "pt") {
    if (/\b(dub|dublad[oa]s?)\b/i.test(nome)) versao = "Dublado";
    else if (/\b(leg|legendad[oa]s?)\b/i.test(nome)) versao = "Legendado";
  }
  const prioridade = (idioma === "pt" ? 100 : 0) + (idioma === "pt" && pais === "BR" ? 30 : 0)
    + (versao === "Dublado" ? 20 : versao === "Legendado" ? 10 : 0) + (v.official ? 5 : 0);
  return { key: v.key, type: v.type, idioma, pais, versao, prioridade };
}

function selecionarVideos(videos) {
  const unicos = new Map();
  for (const v of videos) {
    if (v.site !== "YouTube" || !/^[\w-]{11}$/.test(v.key) || v.type !== "Trailer") continue;
    const video = classificarVideo(v);
    const anterior = unicos.get(video.key);
    if (!anterior || video.prioridade > anterior.prioridade) unicos.set(video.key, video);
  }
  return [...unicos.values()].sort((a,b) => b.prioridade - a.prioridade)
    .slice(0, 8).map(({ prioridade, ...video }) => video);
}

function resumirAvaliacoes(dados, idioma) {
  return (dados?.results || []).filter(a => a.content?.trim() && a.author && /^[a-f0-9]{24}$/i.test(a.id))
    .slice(0, 5).map(a => {
      const texto = a.content.replace(/<[^>]*>/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_#>`]/g, "").replace(/\s+/g, " ").trim();
      const palavras = texto.split(" ");
      return { autor: a.author, nota: a.author_details?.rating, idioma, id: a.id,
        trecho: palavras.slice(0, 24).join(" ") + (palavras.length > 24 ? "…" : "") };
    });
}

function completarAvaliacoes(portugues, ingles) {
  const lista = [...portugues, ...resumirAvaliacoes(ingles, "en")];
  return lista.filter((item, i) => lista.findIndex(a => a.id === item.id) === i).slice(0, 5);
}

async function obterAvaliacoes(id) {
  const caminho = "movie/" + id + "/reviews";
  const pt = resumirAvaliacoes(await consultarTMDB(caminho), "pt");
  const en = pt.length < 5 ? await consultarTMDB(caminho, { language: "en-US" }) : null;
  return completarAvaliacoes(pt, en);
}

async function obterFilme(id) {
  // A lista multilíngue pode omitir vídeos brasileiros. Junte a consulta regional antes de ordenar.
  const [filme, brasileiros] = await Promise.all([
    consultarTMDB("movie/" + id, {
      append_to_response: "videos,reviews", include_video_language: "pt,en,null"
    }),
    consultarTMDB("movie/" + id + "/videos", { language: "pt-BR" }).catch(() => null)
  ]);
  const opcoes = [...(brasileiros?.results || []), ...(filme.videos?.results || [])];
  let videos = selecionarVideos(opcoes);
  const idioma = filme.original_language;
  const avaliacoes = resumirAvaliacoes(filme.reviews, "pt");
  const outroIdioma = idioma && !["pt","en"].includes(idioma) && !videos.length;
  const [originais, ingles] = await Promise.all([
    outroIdioma ? consultarTMDB(`movie/${id}/videos`, { language: idioma }).catch(() => null) : null,
    avaliacoes.length < 5 ? consultarTMDB(`movie/${id}/reviews`, { language: "en-US" }).catch(() => null) : null
  ]);
  if (originais) videos = selecionarVideos([...opcoes, ...originais.results]);
  const { title, overview, poster_path, backdrop_path, release_date, vote_average, runtime, budget, revenue } = filme;
  return { id: filme.id, title, overview, poster_path, backdrop_path, release_date, vote_average, runtime, budget, revenue,
    genre_ids: filme.genres.map(g => g.id), videos, avaliacoes: completarAvaliacoes(avaliacoes, ingles) };
}

module.exports = { consultarTMDB, obterFilme, obterAvaliacoes, selecionarVideos, resumirAvaliacoes, completarAvaliacoes };
