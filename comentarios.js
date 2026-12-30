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
  $("#conversa").innerHTML = `
    <div class="cabeca-discussao"><h3 tabindex="-1">Comentários <span id="total"></span></h3>
      <span id="conexao" role="status">Conectando</span>
    </div>
    <form id="comentar">
      <input name="nome" placeholder="Seu apelido" aria-label="Seu apelido" required maxlength="32" autocomplete="nickname">
      <textarea name="texto" placeholder="Escreva seu comentário…" aria-label="Comentário" rows="3" maxlength="600" required></textarea>
      <div class="rodape-form">
        <label><input type="checkbox" name="spoiler"> Contém spoiler</label>
        <button class="botao principal" disabled>${icone("enviar")} Publicar</button>
      </div>
      <p class="aviso-publicacao">Seu apelido e comentário ficarão públicos no CineVibe.</p>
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
  const endereco = (modoPages ? API_COMENTARIOS : API) + "/filmes/" + filme + "/comentarios";
  let ultimo = 0;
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
    bloco.dataset.id = item.id;
    if (novo) {
      contador.textContent = ++total;
      const proximo = [...feed.children].find(el => Number(el.dataset.id) < item.id);
      feed.insertBefore(bloco, proximo || null);
    } else feed.append(bloco);
  }

  function conexao(ativa) {
    conectado = ativa;
    enviar.disabled = !conectado || enviando;
    estado.classList.toggle("ao-vivo", ativa);
    estado.textContent = ativa ? "Ao vivo" : "Reconectando…";
    if (ativa) erro.textContent = "";
  }
  function carregarHistorico(dados) {
    ids.clear();
    primeiro = Infinity;
    ultimo = dados.itens[0]?.id || 0;
    feed.replaceChildren();
    total = dados.total;
    contador.textContent = total;
    antigos.hidden = !dados.mais;
    dados.itens.forEach(item => mostrar(item, false));
    if (!total) feed.innerHTML = '<div class="vazio">Seja o primeiro a comentar no CineVibe.</div>';
    conexao(true);
  }

  async function receber(consulta = "") {
    const resposta = await fetch(endereco + consulta, { signal, cache: "no-store" });
    if (!resposta.ok) throw Error("Conversa indisponível");
    return resposta.json();
  }

  if (modoPages) {
    // Consulta somente mensagens novas, enquanto o filme estiver aberto.
    let iniciada = false;
    let ocupada = false;
    let timer;
    async function atualizar() {
      if (signal.aborted || ocupada || document.hidden) return;
      ocupada = true;
      clearTimeout(timer);
      try {
        const dados = await receber(iniciada ? "?depois=" + ultimo : "");
        if (signal.aborted) return;
        if (!iniciada || dados.mais) {
          carregarHistorico(dados);
          iniciada = true;
        } else {
          if (dados.itens.length) ultimo = dados.itens[0].id;
          dados.itens.reverse().forEach(item => mostrar(item, true));
          if (dados.total != null) {
            total = Math.max(dados.total, ids.size);
            contador.textContent = total;
          }
          if (!conectado) conexao(true);
        }
      } catch {
        if (!signal.aborted) {
          conexao(false);
          erro.textContent = "Não foi possível conectar agora. Vamos tentar de novo.";
        }
      } finally {
        ocupada = false;
        if (!signal.aborted) timer = setTimeout(atualizar, conectado ? 4000 : 10000);
      }
    }
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    document.addEventListener("visibilitychange", atualizar, { signal });
    atualizar();
  } else if (window.EventSource && !apenasPrevia) {
    const canal = new EventSource(endereco + "/ao-vivo");
    signal.addEventListener("abort", () => canal.close(), { once: true });
    canal.addEventListener("historico", evento => carregarHistorico(JSON.parse(evento.data)));
    canal.addEventListener("comentario", evento => mostrar(JSON.parse(evento.data), true));
    canal.onerror = () => {
      conexao(false);
      if (canal.readyState === EventSource.CLOSED) {
        estado.textContent = "Indisponível";
        erro.textContent = "Não foi possível conectar. Abra o filme novamente para tentar de novo.";
      }
    };
  } else {
    estado.textContent = "Indisponível";
    erro.textContent = "Abra a versão online do CineVibe para comentar.";
    return;
  }

  antigos.onclick = async () => {
    antigos.disabled = true;
    try {
      const dados = await receber("?antes=" + primeiro);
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
      const resposta = await fetch(endereco, {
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
