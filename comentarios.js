function mostrarAvaliacoes(filme) {
  const area = $("#avaliacoes");
  const lista = filme.avaliacoes || [];
  const url = `https://www.themoviedb.org/movie/${filme.id}/reviews`;
  const item = a => `<article class="comentario avaliacao">
    <div class="autor">
      <span aria-hidden="true">${escapar([...a.autor][0].toUpperCase())}</span>
      <b>${escapar(a.autor)}</b>${a.nota != null ? nota({ vote_average: Number(a.nota) }) : ""}
    </div>
    <p lang="${a.idioma === "en" ? "en" : "pt"}">${escapar(a.trecho)}</p>
    <a href="https://www.themoviedb.org/review/${encodeURIComponent(a.id)}" target="_blank" rel="noopener noreferrer">Ler no TMDB ↗</a>
  </article>`;
  area.innerHTML = `<h4>Opiniões do público <span>TMDB${lista[0]?.idioma === "en" ? " · Em inglês" : ""}</span></h4>
    ${lista.length ? lista.slice(0, 2).map(item).join("") : '<p class="nota-fonte">Nenhuma avaliação disponível para este filme.</p>'}
    ${lista.length > 2 ? `<details><summary>Mais opiniões</summary>${lista.slice(2).map(item).join("")}</details>` : ""}
    <a class="mais-opinioes" href="${url}" target="_blank" rel="noopener noreferrer">Ver avaliações no TMDB ↗</a>`;
}

// No GitHub Pages, cada filme pode ter uma conversa pública no repositório.
// O visitante confirma a publicação no próprio GitHub. O site só faz leituras.
let cacheConversas;
async function conversasPublicas(forcar) {
  if (!forcar && cacheConversas?.ate > Date.now()) return cacheConversas.dados;
  const res = await fetch("https://api.github.com/repos/yanduart/CineVibe-/issues?state=open&sort=updated&per_page=100");
  if (!res.ok) throw Error("Conversas indisponíveis");
  const dados = (await res.json()).filter(t => !t.pull_request && !t.locked);
  cacheConversas = { dados, ate: Date.now() + 90000 };
  return dados;
}

function abrirConversaPublica(id, area, signal) {
  const prefixo = `[CineVibe #${id}]`;
  const titulo = prefixo + " " + acervo.get(id).title;
  const base = "https://github.com/yanduart/CineVibe-/issues";
  area.innerHTML = `<h3 tabindex="-1">Comentários</h3>
    <div id="publicacoes" aria-live="polite"></div>
    <a id="comentarGit" class="botao vidro" href="${base}?q=${encodeURIComponent(titulo)}" target="_blank" rel="noopener">Ver no GitHub ↗</a>
    <p class="nota-fonte">Conversa pública do CineVibe. Para participar, entre no GitHub e confirme sua mensagem lá.</p>`;
  const feed = $("#publicacoes");
  const link = $("#comentarGit");
  let carregando = false;
  let anterior = 0;
  async function ler(forcar = false) {
    if (carregando || signal.aborted || document.hidden || Date.now() - anterior < 5000) return;
    carregando = true;
    anterior = Date.now();
    try {
      const todos = await conversasPublicas(forcar);
      if (signal.aborted) return;
      const topico = todos.find(t => t.title.startsWith(prefixo));
      if (!topico) {
        link.href = base + "/new?title=" + encodeURIComponent(titulo);
        link.textContent = "Comentar no GitHub ↗";
        return;
      }
      link.href = base + "/" + topico.number + "#new_comment_field";
      link.textContent = "Responder no GitHub ↗";
      let mensagens = [topico];
      if (topico.comments) {
        const res = await fetch(`https://api.github.com/repos/yanduart/CineVibe-/issues/${topico.number}/comments?per_page=100&page=${Math.ceil(topico.comments / 100)}`, { signal });
        if (!res.ok) throw Error("Comentários indisponíveis");
        mensagens.push(...await res.json());
      }
      if (signal.aborted) return;
      feed.innerHTML = mensagens.filter(m => m.body).slice(-8).reverse().map(m => `
        <article class="comentario"><b>${escapar(m.user?.login)}</b>
        <p>${escapar(m.body.slice(0, 600))}${m.body.length > 600 ? "…" : ""}</p></article>`).join("");
    } catch {
      if (!signal.aborted && !feed.children.length) feed.textContent = "Consulte a conversa diretamente no GitHub.";
    } finally { carregando = false; }
  }
  ler();
  window.addEventListener("focus", () => ler(true), { signal });
  const timer = setInterval(() => ler(true), 150000);
  signal.addEventListener("abort", () => clearInterval(timer), { once: true });
}

function abrirComentarios(filme, painel, signal) {
  painel.innerHTML = '<div id="conversa"></div><div id="avaliacoes" aria-live="polite"></div>';
  if (modoPages) return abrirConversaPublica(filme, $("#conversa"), signal);
  $("#conversa").innerHTML = `
    <div class="cabeca-discussao"><h3 tabindex="-1">Comentários <span id="total"></span></h3>
      <span id="conexao" role="status">Conectando</span>
    </div>
    <form id="comentar">
      <input name="nome" placeholder="Seu nome ou apelido" aria-label="Seu nome ou apelido" required maxlength="32" autocomplete="nickname">
      <textarea name="texto" placeholder="O que você achou do filme?" aria-label="Comentário" rows="3" maxlength="600" required></textarea>
      <div class="rodape-form">
        <label><input type="checkbox" name="spoiler"> Contém spoiler</label>
        <button class="botao principal" disabled>${icone("enviar")} Publicar</button>
      </div>
      <p role="alert" id="erroEnvio"></p>
    </form>
    <div id="comentarios" aria-live="polite" aria-relevant="additions"></div>
    <button id="antigos" hidden>Ver comentários anteriores</button>`;
  const form = $("#comentar");
  const autor = form.elements.nome;
  const texto = form.elements.texto;
  const spoiler = form.elements.spoiler;
  const enviar = form.querySelector("button");
  const erro = $("#erroEnvio");
  const estado = $("#conexao");
  const antigos = $("#antigos");
  const feed = $("#comentarios");
  const contador = $("#total");
  const caminho = "/filmes/" + filme + "/comentarios";
  const ids = new Set();
  let conectado = false;
  let enviando = false;
  let total = 0;
  let primeiro = Infinity;
  autor.value = lerLocal("cinevibe_nome", "");

  function mostrar(item, novo) {
    if (ids.has(item.id)) return;
    ids.add(item.id);
    primeiro = Math.min(primeiro, item.id);
    const bloco = document.createElement("article");
    bloco.className = "comentario";
    const data = new Date(item.enviado);
    const horario = data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    const mensagem = `<p>${escapar(item.texto)}</p>`;
    bloco.innerHTML = `<div class="autor">
      <span aria-hidden="true">${escapar([...item.nome][0].toUpperCase())}</span>
      <b>${escapar(item.nome)}</b><time datetime="${data.toISOString()}">${horario}</time></div>
      ${item.spoiler ? `<details><summary>Spoiler · Mostrar comentário</summary>${mensagem}</details>` : mensagem}`;
    feed.querySelector(".vazio")?.remove();
    if (novo) {
      contador.textContent = ++total;
      feed.prepend(bloco);
    } else feed.append(bloco);
  }

  function conexao(ativa) {
    conectado = ativa;
    enviar.disabled = !conectado || enviando;
    estado.classList.toggle("ao-vivo", ativa);
    estado.textContent = ativa ? "Ao vivo" : "Reconectando…";
    if (ativa) erro.textContent = "";
  }
  if (!window.EventSource || apenasPrevia) {
    estado.textContent = "Indisponível";
    erro.textContent = "Os comentários precisam do servidor do CineVibe.";
    return;
  }

  const canal = new EventSource(API + caminho + "/ao-vivo");
  signal.addEventListener("abort", () => canal.close(), { once: true });
  canal.addEventListener("historico", evento => {
    const dados = JSON.parse(evento.data);
    ids.clear();
    primeiro = Infinity;
    feed.replaceChildren();
    total = dados.total;
    contador.textContent = total;
    antigos.hidden = !dados.mais;
    dados.itens.forEach(item => mostrar(item, false));
    if (!total) feed.innerHTML = '<div class="vazio">Seja o primeiro a comentar no CineVibe.</div>';
    conexao(true);
  });
  canal.addEventListener("comentario", evento => mostrar(JSON.parse(evento.data), true));
  canal.onerror = () => {
    conexao(false);
    if (canal.readyState === EventSource.CLOSED) {
      estado.textContent = "Indisponível";
      erro.textContent = "Não foi possível conectar. Abra o filme novamente para tentar de novo.";
    }
  };

  antigos.onclick = async () => {
    antigos.disabled = true;
    try {
      const dados = await consultar(caminho + "?antes=" + primeiro, { signal });
      dados.itens.forEach(item => mostrar(item, false));
      antigos.hidden = !dados.mais;
    } catch { erro.textContent = "Não foi possível buscar os comentários anteriores."; }
    finally { antigos.disabled = false; }
  };

  form.onsubmit = async evento => {
    evento.preventDefault();
    if (!conectado || enviando) return;
    const dados = { nome: autor.value.trim(), texto: texto.value.trim(), spoiler: spoiler.checked };
    if (!dados.nome || !dados.texto) {
      erro.textContent = "Preencha o nome e o comentário.";
      return;
    }
    enviando = enviar.disabled = true;
    texto.readOnly = true;
    erro.textContent = "";
    try {
      const resposta = await fetch(API + caminho, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados), signal
      });
      const item = await resposta.json();
      if (!resposta.ok) {
        erro.textContent = item.erro;
        return;
      }
      mostrar(item, true);
      salvarLocal("cinevibe_nome", dados.nome);
      texto.value = "";
      spoiler.checked = false;
      texto.focus();
    } catch {
      erro.textContent = "Não foi possível publicar. Confira a conexão e tente de novo.";
    } finally {
      enviando = texto.readOnly = false;
      enviar.disabled = !conectado;
    }
  };
}
