const { DatabaseSync } = require('node:sqlite');

function iniciarComentarios(arquivo) {
  const db = new DatabaseSync(arquivo);
  db.exec(`
    CREATE TABLE IF NOT EXISTS comentarios (
      id INTEGER PRIMARY KEY,
      filme INTEGER NOT NULL,
      nome TEXT NOT NULL,
      texto TEXT NOT NULL,
      spoiler INTEGER NOT NULL,
      enviado INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS por_filme ON comentarios(filme, id);
  `);
  const inserir = db.prepare('INSERT INTO comentarios (filme,nome,texto,spoiler,enviado) VALUES (?,?,?,?,?) RETURNING *');
  const ler = db.prepare('SELECT * FROM comentarios WHERE filme = ? AND id < ? ORDER BY id DESC LIMIT 31');
  const contar = db.prepare('SELECT COUNT(*) AS total FROM comentarios WHERE filme = ?');
  const salas = new Map();
  const envios = new Map();

  function historico(filme, antes = Number.MAX_SAFE_INTEGER) {
    const itens = ler.all(filme, antes);
    return { itens: itens.slice(0, 30), mais: itens.length > 30, total: contar.get(filme).total };
  }

  function transmitir(res, evento, dados) {
    res.write('event: ' + evento + '\ndata: ' + JSON.stringify(dados) + '\n\n');
    if (res.writableLength > 256 * 1024) res.destroy();
  }

  function conectar(filme, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no'
    });
    const sala = salas.get(filme) || new Set();
    sala.add(res);
    salas.set(filme, sala);
    res.on('close', () => {
      sala.delete(res);
      if (!sala.size) salas.delete(filme);
    });
    // A cada reconexão, o histórico recompõe as mensagens perdidas.
    transmitir(res, 'historico', historico(filme));
  }

  async function publicar(filme, req, res) {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
      return responder(res, 403, { erro: 'Abra o CineVibe para comentar.' });
    }
    let corpo = '';
    req.setEncoding('utf8');
    for await (const parte of req) {
      corpo += parte;
      if (corpo.length > 8192) return responder(res, 413, { erro: 'Mensagem muito longa.' });
    }
    let dados;
    try { dados = JSON.parse(corpo); } catch { dados = null; }
    const nome = typeof dados?.nome === 'string' ? dados.nome.trim().replace(/\s+/g, ' ') : '';
    const texto = typeof dados?.texto === 'string' ? dados.texto.trim() : '';
    if (!nome || nome.length > 32 || !texto || texto.length > 600) {
      return responder(res, 400, { erro: 'Informe seu nome e escreva até 600 caracteres.' });
    }

    const ip = req.socket.remoteAddress;
    const agora = Date.now();
    const recentes = (envios.get(ip) || []).filter(t => agora - t < 60000);
    if (recentes.length >= 10) return responder(res, 429, { erro: 'Espere um minuto para enviar outro comentário.' });
    envios.set(ip, [...recentes, agora]);

    const item = inserir.get(filme, nome, texto, Number(dados.spoiler === true), agora);
    for (const cliente of salas.get(filme) || []) transmitir(cliente, 'comentario', item);
    responder(res, 201, item);
  }

  const pulso = setInterval(() => {
    for (const sala of salas.values()) for (const cliente of sala) cliente.write(': conectado\n\n');
    for (const [ip, tempos] of envios) if (Date.now() - tempos.at(-1) > 60000) envios.delete(ip);
  }, 20000);
  pulso.unref();

  function fechar() {
    clearInterval(pulso);
    for (const sala of salas.values()) for (const cliente of sala) cliente.end();
    db.close();
  }
  return { conectar, publicar, historico, fechar };
}

function responder(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}

module.exports = { iniciarComentarios, responder };
