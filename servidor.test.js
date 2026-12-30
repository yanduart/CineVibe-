const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, unlinkSync, rmdirSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { once } = require("node:events");
const { criarServidor } = require("./servidor");

async function abrir(teste, pasta) {
  const app = criarServidor(pasta).listen(0, "127.0.0.1");
  await once(app, "listening");
  const host = "http://127.0.0.1:" + app.address().port;
  const fechar = async () => {
    if (!app.listening) return;
    app.closeAllConnections();
    await new Promise(resolve => app.close(resolve));
  };
  teste.after(fechar);
  const consultar = (id, complemento = "", opcoes) =>
    fetch(host + "/api/filmes/" + id + "/comentarios" + complemento, opcoes);
  const enviar = (id, dados) => consultar(id, "", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados)
  });
  async function ouvir(id) {
    const resposta = await consultar(id, "/ao-vivo", { signal: AbortSignal.timeout(5000) });
    assert.match(resposta.headers.get("content-type"), /text\/event-stream/);
    const leitor = resposta.body.pipeThrough(new TextDecoderStream()).getReader();
    let fila = "";
    return async () => {
      while (!fila.includes("\n\n")) {
        const { value, done } = await leitor.read();
        assert.equal(done, false);
        fila += value;
      }
      const fim = fila.indexOf("\n\n");
      const evento = fila.slice(0, fim);
      fila = fila.slice(fim + 2);
      return JSON.parse(evento.split("data: ")[1]);
    };
  }
  return { host, enviar, consultar, ouvir, fechar };
}

test("Dois espectadores recebem a mesma mensagem e outro filme tem histórico próprio", async t => {
  const pasta = mkdtempSync(join(tmpdir(), "cinevibe-test-"));
  const app = await abrir(t, pasta);
  const ana = await app.ouvir(123);
  const joao = await app.ouvir(123);
  const outro = await app.ouvir(987);
  for (const stream of [ana, joao, outro]) assert.equal((await stream()).total, 0);
  const resposta = await app.enviar(123, { nome: " Ana ", texto: "Um filme incrível!", spoiler: true });
  assert.equal(resposta.status, 201);
  const item = await resposta.json();
  assert.equal(item.spoiler, 1);
  assert.equal(item.nome, "Ana");
  assert.deepEqual(await ana(), item);
  assert.deepEqual(await joao(), item);
  await app.enviar(987, { nome: "Leo", texto: "Outro filme" });
  assert.equal((await outro()).filme, 987);
  const reconexao = await app.ouvir(123);
  assert.deepEqual((await reconexao()).itens, [item]);
  await app.fechar();
  const reiniciado = await abrir(t, pasta);
  const historico = await (await reiniciado.consultar(123)).json();
  assert.deepEqual(historico.itens, [item]);
  await reiniciado.fechar();
  unlinkSync(join(pasta, "cinevibe.sqlite"));
  rmdirSync(pasta);
});

test("O servidor valida os comentários, limita a frequência e mantém dados privados fora do site", async t => {
  const pasta = mkdtempSync(join(tmpdir(), "cinevibe-test-"));
  const app = await abrir(t, pasta);
  for (const url of ["/.env", "/.git/config", "/.dados/cinevibe.sqlite", "/servidor.js"]) {
    assert.equal((await fetch(app.host + url)).status, 404);
  }
  for (const texto of [" ", null, "x".repeat(601)]) {
    assert.equal((await app.enviar(1, { nome: "A", texto })).status, 400);
  }
  for (let i = 0; i < 10; i++) {
    assert.equal((await app.enviar(1, { nome: "A", texto: String(i) })).status, 201);
  }
  assert.equal((await app.enviar(1, { nome: "A", texto: "extra" })).status, 429);
  const anteriores = await (await app.consultar(1, "?antes=4")).json();
  assert.deepEqual(anteriores.itens.map(item => item.id), [3,2,1]);
  await app.fechar();
  unlinkSync(join(pasta, "cinevibe.sqlite"));
  rmdirSync(pasta);
});
