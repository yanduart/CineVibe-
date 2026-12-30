const { test } = require("node:test");
const assert = require("node:assert/strict");
const { selecionarVideos, resumirAvaliacoes, completarAvaliacoes } = require("./tmdb");
const catalogo = require("./catalogo-publico.json");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

test("O index.html tem uma cópia completa do catálogo publicado, inclusive Populares", () => {
  const script = readFileSync(join(__dirname, "catalogo-local.js"), "utf8").trim();
  const inicio = "const catalogoLocal = ";
  assert.ok(script.startsWith(inicio) && script.endsWith(";"));
  const { capas, ...dados } = JSON.parse(script.slice(inicio.length, -1));
  assert.deepEqual(dados, catalogo);
  for (const tipo of ["now_playing", "upcoming", "popular"]) {
    assert.ok(dados.listas[tipo].length);
  }
  for (const id of capas) assert.ok(dados.filmes[id]);
});

test("Prioriza trailer brasileiro e mantém as alternativas válidas sem duplicação", () => {
  const base = { type: "Trailer", site: "YouTube", official: true };
  const dados = [
    { ...base, key: "01234567890", iso_639_1: "en" },
    { ...base, key: "98765432109", type: "Teaser", iso_639_1: "pt" },
    { ...base, key: "abcdefghijk", iso_639_1: "pt", iso_3166_1: "BR" },
    { ...base, key: "123" },
    { ...base, key: "abcdefghijk" },
    { ...base, key: "XXXXXXXXXXX", type: "Clip" }
  ];
  assert.deepEqual(selecionarVideos(dados).map(v => v.key), ["abcdefghijk", "01234567890"]);
  assert.deepEqual(selecionarVideos([]), []);
});

test("Dá preferência à dublagem brasileira, à versão legendada e ao idioma informado", () => {
  const video = { type: "Trailer", site: "YouTube", iso_639_1: "pt", iso_3166_1: "BR" };
  const lista = selecionarVideos([
    { ...video, key: "11111111111", name: "Trailer oficial" },
    { ...video, key: "22222222222", name: "Trailer oficial 2 (leg)" },
    { ...video, key: "33333333333", name: "Trailer português", iso_3166_1: "PT" },
    { ...video, key: "44444444444", name: "Official Trailer", iso_639_1: "en", iso_3166_1: "US" },
    { ...video, key: "44444444444", name: "Trailer final Dublado" }
  ]);
  assert.deepEqual(lista.map(v => v.key), ["44444444444", "22222222222", "11111111111", "33333333333"]);
  assert.equal(lista[0].versao, "Dublado");
  assert.equal(lista[1].versao, "Legendado");
  assert.equal(lista[2].versao, "");
});

test("Atribui trechos curtos aos autores e não inventa opiniões ausentes", () => {
  const exemplo = { author: "Ana", id: "a".repeat(24), content: "<b>Texto</b> " + "teste ".repeat(40) };
  const [resumo] = resumirAvaliacoes({ results: [exemplo] }, "pt");
  assert.equal(resumo.autor, exemplo.author);
  assert.equal(resumo.id, exemplo.id);
  assert.equal(resumo.trecho.split(" ").length, 24);
  assert.equal(resumo.trecho.includes("<"), false);
  assert.deepEqual(resumirAvaliacoes({ results: [] }, "pt"), []);
});

test("Exibe até cinco opiniões em ordem, priorizando português e evitando repetições", () => {
  const criar = i => ({ id: String(i).padStart(24, "0"), author: "Autor " + i, content: "Opinião " + i });
  const portugues = resumirAvaliacoes({ results: [1, 2].map(criar) }, "pt");
  const ingles = { results: [2, 3, 4, 5, 6, 7].map(criar) };
  const lista = completarAvaliacoes(portugues, ingles);
  assert.deepEqual(lista.map(a => a.autor), ["Autor 1", "Autor 2", "Autor 3", "Autor 4", "Autor 5"]);
  assert.deepEqual(lista.map(a => a.idioma), ["pt", "pt", "en", "en", "en"]);
  assert.deepEqual(completarAvaliacoes(portugues, null), portugues);
  assert.deepEqual(completarAvaliacoes([], null), []);
});

test("Os filmes do catálogo publicado têm ficha e apenas referências válidas de mídia e avaliação", () => {
  const { listas, filmes } = catalogo;
  for (const id of [...Object.values(listas).flat(), 693134, 414906, 1184918, 157336, 569094]) {
    const filme = filmes[id];
    assert.equal(filme.id, id);
    assert.ok(filme.title);
    assert.ok(filme.videos.length > 0);
    for (const video of filme.videos) {
      assert.equal(video.type, "Trailer");
      assert.match(video.key, /^[\w-]{11}$/);
    }
    assert.ok(filme.avaliacoes.length <= 5);
    for (const autor of filme.avaliacoes) assert.match(autor.id, /^[a-f0-9]{24}$/i);
  }
});
