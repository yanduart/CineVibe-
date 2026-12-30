const { test } = require("node:test");
const assert = require("node:assert/strict");
const { selecionarVideos, resumirAvaliacoes } = require("./tmdb");
const catalogo = require("./catalogo-publico.json");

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

test("Atribui trechos curtos aos autores e não inventa opiniões ausentes", () => {
  const exemplo = { author: "Ana", id: "a".repeat(24), content: "<b>Texto</b> " + "teste ".repeat(40) };
  const [resumo] = resumirAvaliacoes({ results: [exemplo] }, "pt");
  assert.equal(resumo.autor, exemplo.author);
  assert.equal(resumo.id, exemplo.id);
  assert.equal(resumo.trecho.split(" ").length, 24);
  assert.equal(resumo.trecho.includes("<"), false);
  assert.deepEqual(resumirAvaliacoes({ results: [] }, "pt"), []);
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
    for (const autor of filme.avaliacoes) assert.match(autor.id, /^[a-f0-9]{24}$/i);
  }
});
