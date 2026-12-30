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

function selecionarVideos(videos) {
  const unicos = new Map();
  function prioridade(v) {
    return (v.iso_639_1 === "pt" ? 20 : 0)
      + (v.iso_3166_1 === "BR" ? 10 : 0) + (v.official ? 5 : 0);
  }
  for (const v of videos) {
    if (v.site !== "YouTube" || !/^[\w-]{11}$/.test(v.key) || v.type !== "Trailer") continue;
    if (!unicos.has(v.key)) unicos.set(v.key, v);
  }
  return [...unicos.values()].sort((a,b) => prioridade(b) - prioridade(a))
    .slice(0, 8).map(({key,type,iso_639_1}) => ({ key, type, idioma: iso_639_1 }));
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

async function obterFilme(id) {
  const filme = await consultarTMDB("movie/" + id, {
    append_to_response: "videos,reviews", include_video_language: "pt,en,null"
  });
  let videos = selecionarVideos(filme.videos?.results || []);
  const idioma = filme.original_language;
  const avaliacoes = resumirAvaliacoes(filme.reviews, "pt");
  const outroIdioma = idioma && !["pt","en"].includes(idioma) && !videos.length;
  const [originais, ingles] = await Promise.all([
    outroIdioma ? consultarTMDB(`movie/${id}/videos`, { language: idioma }).catch(() => null) : null,
    !avaliacoes.length ? consultarTMDB(`movie/${id}/reviews`, { language: "en-US" }).catch(() => null) : null
  ]);
  if (originais) videos = selecionarVideos([...(filme.videos?.results || []), ...originais.results]);
  if (ingles) avaliacoes.push(...resumirAvaliacoes(ingles, "en"));
  const { title, overview, poster_path, backdrop_path, release_date, vote_average, runtime, budget, revenue } = filme;
  return { id: filme.id, title, overview, poster_path, backdrop_path, release_date, vote_average, runtime, budget, revenue,
    genre_ids: filme.genres.map(g => g.id), videos, avaliacoes };
}

module.exports = { consultarTMDB, obterFilme, selecionarVideos, resumirAvaliacoes };
