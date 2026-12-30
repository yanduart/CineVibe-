const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { consultarTMDB, obterFilme, obterAvaliacoes } = require('./tmdb');

const env = path.join(__dirname, '.env');
if (fs.existsSync(env)) process.loadEnvFile(env);

// Somente os arquivos da interface são públicos. A chave do TMDB fica no servidor.
const paginas = new Set([
  'index.html', 'style.css', 'filmes-core.js', 'script.js', 'catalogo-local.js',
  'config.js', 'catalogo-publico.json', 'comentarios.js', 'sw.js', 'pwa.js', 'filmes_lacamentos/upcoming.html',
  'filmes_lacamentos/upcoming.js', 'filmes_lacamentos/upcoming.css',
  'modal_trailer/modal.js', 'modal_trailer/modal.css'
]);
const tipos = {
  '.json': 'application/json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
};

function arquivo(url, res) {
  const nome = url === '/' ? 'index.html' : url.slice(1);
  const imagem = /^(assets|favicons\/favicon3)\/[\w-]+\.(jpg|png|ico|svg|woff2|webmanifest)$/.test(nome);
  if (!paginas.has(nome) && !imagem) return responder(res, 404, { erro: 'Página não encontrada.' });
  fs.readFile(path.join(__dirname, nome), (erro, dados) => {
    if (erro) return responder(res, 404, { erro: 'Arquivo não encontrado.' });
    res.writeHead(200, {
      'Content-Type': tipos[path.extname(nome)],
      'Cache-Control': imagem ? 'public, max-age=86400' : 'no-cache'
    });
    res.end(dados);
  });
}

const cache = new Map();
const publicados = require('./catalogo-publico.json').filmes;
async function listarFilmes(destino, filtros) {
  const dados = await consultarTMDB(destino, filtros);
  const lista = dados.results.filter(f => !f.adult);
  const resultados = [];
  for (let i = 0; i < lista.length; i += 4) {
    const lote = await Promise.all(lista.slice(i, i + 4).map(async f => {
      const ficha = publicados[f.id] || await obterFilme(f.id).catch(() => null);
      return ficha?.videos.length ? { ...f, videos: ficha.videos } : null;
    }));
    resultados.push(...lote.filter(Boolean));
  }
  return { ...dados, results: resultados };
}
async function catalogo(tipo, params, res) {
  const pagina = Number(params.get('page') || 1);
  const texto = (params.get('query') || '').trim();
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > 500 || (tipo === 'busca' && (!texto || texto.length > 100))) {
    return responder(res, 400, { erro: 'Pesquisa inválida.' });
  }
  const genero = tipo.startsWith('genero/') && tipo.slice(7);
  const destino = genero ? 'discover/movie' : tipo === 'busca' ? 'search/movie' : 'movie/' + tipo;
  const filtros = { region: 'BR', page: pagina };
  if (genero) filtros.with_genres = genero;
  if (tipo === 'busca') filtros.query = texto;
  const chave = JSON.stringify([destino, filtros]);
  const salvo = cache.get(chave);
  if (salvo && salvo.ate > Date.now()) return responder(res, 200, salvo.dados);
  if (!process.env.TMDB_TOKEN) return responder(res, 503, { erro: 'Configure o TMDB.' });
  try {
    const dados = /^\d+$/.test(tipo) ? await obterFilme(tipo) : await listarFilmes(destino, filtros);
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(chave, { ate: Date.now() + 300000, dados });
    responder(res, 200, dados);
  } catch {
    if (salvo) return responder(res, 200, salvo.dados);
    responder(res, 502, { erro: 'O catálogo está indisponível no momento.' });
  }
}

function responder(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}

function criarServidor(buscarAvaliacoes = obterAvaliacoes) {
  return http.createServer(async (req, res) => {
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const { pathname, searchParams } = new URL(req.url, 'http://localhost');
      if (!pathname.startsWith('/api/')) return arquivo(pathname, res);

      // O site do GitHub Pages pode usar esta mesma API quando ela estiver hospedada.
      const origem = process.env.SITE_ORIGIN || 'https://yanduart.github.io';
      if (req.headers.origin === origem) {
        res.setHeader('Access-Control-Allow-Origin', origem);
        res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Vary', 'Origin');
      } else if (req.headers['sec-fetch-site'] === 'cross-site') {
        return responder(res, 403, { erro: 'Origem não permitida.' });
      }
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET, OPTIONS');
        return responder(res, 405, { erro: 'Somente leitura.' });
      }
      const filme = pathname.match(/^\/api\/filmes\/([1-9]\d{0,9})\/avaliacoes$/);
      if (filme) {
        try {
          const avaliacoes = await buscarAvaliacoes(filme[1]);
          return responder(res, 200, { avaliacoes });
        } catch {
          return responder(res, 502, { erro: 'Opiniões temporariamente indisponíveis.' });
        }
      }
      const lista = pathname.match(/^\/api\/catalogo\/(now_playing|upcoming|popular|busca|genero\/[1-9]\d{0,4}|[1-9]\d{0,9})$/);
      if (lista) return await catalogo(lista[1], searchParams, res);
      responder(res, 404, { erro: 'Endereço inválido.' });
    } catch (erro) {
      console.error(erro.message);
      if (!res.headersSent) responder(res, 500, { erro: 'Tente novamente em instantes.' });
      else res.end();
    }
  });
}

if (require.main === module) {
  const host = process.env.HOST || '127.0.0.1';
  const porta = Number(process.env.PORT || 3210);
  const endereco = 'http://127.0.0.1:' + porta + '/';
  function abrir() {
    if (process.argv.includes('--abrir') && process.platform === 'win32') {
      require('node:child_process').spawn('explorer.exe', [endereco], { detached: true, stdio: 'ignore' }).unref();
    }
  }
  criarServidor().on('error', erro => {
    if (erro.code !== 'EADDRINUSE') throw erro;
    console.log('A porta ' + porta + ' já está em uso.');
    abrir();
  }).listen(porta, host, () => {
    console.log('CineVibe em http://' + host + ':' + porta);
    abrir();
  });
}
module.exports = { criarServidor };
