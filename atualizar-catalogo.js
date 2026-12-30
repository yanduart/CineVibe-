const fs = require("node:fs");
const { consultarTMDB, obterFilme } = require("./tmdb");

if (fs.existsSync(".env")) process.loadEnvFile();
if (!process.env.TMDB_TOKEN) throw Error("Configure TMDB_TOKEN para atualizar o catálogo.");

// Verifica se há uma incorporação disponível. Uma falha temporária do YouTube
// não deve ser confundida com uma remoção confirmada do vídeo.
async function validarTrailer(filme) {
  for (const video of filme.videos) {
    const destino = "https://www.youtube.com/watch?v=" + video.key;
    try {
      const resposta = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(destino),
        { signal: AbortSignal.timeout(5500) });
      if (resposta.ok) {
        await resposta.json();
        return [video, ...filme.videos.slice(filme.videos.indexOf(video) + 1)];
      }
      if ([400, 401, 404, 410].includes(resposta.status)) continue;
      return filme.videos;
    } catch { return filme.videos; }
  }
  return [];
}

async function atualizar() {
  const listas = {};
  const datasBR = new Map();
  const ids = new Set([693134, 414906, 1184918, 157336, 569094]);
  for (const nome of ["now_playing", "upcoming", "popular"]) {
    const lista = new Set();
    for (let page = 1; page <= 2; page++) {
      const dados = await consultarTMDB("movie/" + nome, { region: "BR", page });
      for (const filme of dados.results) {
        if (filme.adult) continue;
        lista.add(filme.id);
        if (filme.release_date && !datasBR.has(filme.id)) datasBR.set(filme.id, filme.release_date);
        ids.add(filme.id);
      }
      if (page >= dados.total_pages) break;
    }
    listas[nome] = [...lista];
  }
  const filmes = {};
  const fila = [...ids];
  while (fila.length) {
    const lote = fila.splice(0, 4);
    const resultados = await Promise.all(lote.map(async id => {
      try { return await obterFilme(id); }
      catch {
        await new Promise(resolve => setTimeout(resolve, 1500));
        return obterFilme(id);
      }
    }));
    await Promise.all(resultados.map(async filme => { filme.videos = await validarTrailer(filme); }));
    for (const filme of resultados) {
      if (!filme.videos.length) continue;
      if (datasBR.has(filme.id)) filme.release_date = datasBR.get(filme.id);
      filmes[filme.id] = filme;
    }
    await new Promise(resolve => setTimeout(resolve, 180));
  }
  for (const nome of Object.keys(listas)) listas[nome] = listas[nome].filter(id => filmes[id]);
  const todos = Object.values(filmes);
  if (todos.length < 12 || !listas.now_playing.length || !listas.popular.length || !listas.upcoming.length) throw Error("Os dados recebidos estão incompletos.");
  const dados = { atualizado: new Date().toISOString(), listas, filmes };
  const previa = {};
  for (const nome of ["now_playing", "upcoming"]) {
    previa[nome] = listas[nome].slice(0, 6).map(id => ({
      ...filmes[id], capaLocal: fs.existsSync("assets/" + id + ".jpg")
    }));
  }
  fs.writeFileSync("catalogo-local.js", "const previa = " + JSON.stringify(previa) + ";\n");
  fs.writeFileSync("catalogo-publico.json", JSON.stringify(dados) + "\n");
  console.log(`${todos.length} filmes, ${todos.filter(f => f.videos.length).length} com vídeos, ${todos.filter(f => f.avaliacoes.length).length} com avaliações.`);
}

atualizar().catch(erro => { console.error(erro.message); process.exitCode = 1; });
