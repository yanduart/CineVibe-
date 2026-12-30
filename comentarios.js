function mostrarAvaliacoes(filme) {
  const area = $("#avaliacoes");
  const lista = (filme.avaliacoes || []).slice(0, 5);
  const url = `https://www.themoviedb.org/movie/${filme.id}/reviews`;
  const item = a => `<article class="comentario avaliacao">
    <div class="autor">
      <span aria-hidden="true">${escapar([...a.autor][0].toUpperCase())}</span>
      <b>${escapar(a.autor)}</b>${a.nota != null ? nota({ vote_average: Number(a.nota) }) : ""}
    </div>
    ${a.idioma === "en" ? '<small class="idioma-opiniao">Em inglês</small>' : ""}
    <p lang="${a.idioma === "en" ? "en" : "pt"}">${escapar(a.trecho)}</p>
  </article>`;
  area.innerHTML = `<h4>Opiniões do público <span>TMDB</span></h4>
    ${lista.length ? lista.map(item).join("") : '<p class="nota-fonte">Nenhuma avaliação disponível para este filme.</p>'}
    <a class="botao vidro mais-opinioes" href="${url}" target="_blank" rel="noopener noreferrer">Ver avaliações no TMDB</a>`;
}

function abrirComentarios(filme, painel, signal) {
  painel.innerHTML = '<div id="conversa"></div><div id="avaliacoes" aria-live="polite"></div>';
  if (modoPages) return;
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
