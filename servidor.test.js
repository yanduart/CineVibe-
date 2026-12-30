const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { criarServidor } = require("./servidor");

async function abrir(t, consultar) {
  const app = criarServidor(consultar).listen(0, "127.0.0.1");
  await once(app, "listening");
  const host = "http://127.0.0.1:" + app.address().port;
  t.after(() => new Promise(resolve => app.close(resolve)));
  return (rota, opcoes) => fetch(host + rota, opcoes);
}

test("Consulta o filme aberto a cada leitura e mantém a API privada fora da página", async t => {
  const filmes = [];
  const buscar = await abrir(t, async id => {
    filmes.push(id);
    return [{ autor: "Ana", trecho: "Opinião " + filmes.length, idioma: "pt" }];
  });
  for (const id of ["123", "123", "456"]) {
    const r = await buscar("/api/filmes/" + id + "/avaliacoes");
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-store");
    const { avaliacoes } = await r.json();
    assert.equal(avaliacoes[0].trecho, "Opinião " + filmes.length);
  }
  assert.deepEqual(filmes, ["123","123","456"]);
  for (const caminho of ["/.env", "/.git/config", "/.dados/cinevibe.sqlite", "/servidor.js", "/tmdb.js"]) {
    assert.equal((await buscar(caminho)).status, 404);
  }
});

test("As opiniões são somente leitura e o histórico de comentários foi desativado", async t => {
  const buscar = await abrir(t, async () => { throw Error("Detalhe privado"); });
  for (const rota of ["comentarios", "comentarios/ao-vivo", "avaliacoes"]) {
    const caminho = "/api/filmes/123/" + rota;
    const r = await buscar(caminho, { method: "POST" });
    assert.equal(r.status, 405);
    assert.equal(r.headers.get("allow"), "GET, OPTIONS");
    if (rota !== "avaliacoes") assert.equal((await buscar(caminho)).status, 404);
  }
  assert.equal((await buscar("/api/filmes/0/avaliacoes")).status, 404);
  const erro = await buscar("/api/filmes/123/avaliacoes");
  assert.equal(erro.status, 502);
  assert.doesNotMatch(await erro.text(), /privado/);
});
