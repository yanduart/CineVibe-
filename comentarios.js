function abrirOpinioes(filme, painel, signal) {
  const url = `https://www.themoviedb.org/movie/${filme.id}/reviews`;
  painel.innerHTML = `
    <header class="cabeca-discussao">
      <h3 tabindex="-1">Opiniões do público</h3>
      <div class="fonte"><b>TMDB</b><span id="atualizacao"></span></div>
    </header>
    <div id="avaliacoes" aria-live="polite"></div>
    <a class="botao vidro mais-opinioes" href="${url}" target="_blank" rel="noopener noreferrer">Ver avaliações no TMDB</a>`;
  const area = painel.querySelector("#avaliacoes");
  const estado = painel.querySelector("#atualizacao");
  const endereco = (modoPages ? API_AVALIACOES : API) + "/filmes/" + filme.id + "/avaliacoes";
  let atualizadas = false;
  let emCurso = false;
  let timer;
  let anterior;

  function mostrar(lista) {
    const itens = lista.slice(0, 5);
    const chave = JSON.stringify(itens);
    if (chave === anterior) return;
    anterior = chave;
    area.innerHTML = itens.map(a => `<article class="comentario avaliacao">
      <div class="autor">
        <span aria-hidden="true">${escapar([...a.autor][0]?.toUpperCase())}</span>
        <b>${escapar(a.autor)}</b>
        ${a.nota != null ? nota({ vote_average: Number(a.nota) }) : ""}
      </div>
      ${a.idioma === "en" ? '<small class="idioma-opiniao">Em inglês</small>' : ""}
      <p lang="${a.idioma === "en" ? "en" : "pt"}">${escapar(a.trecho)}</p>
    </article>`).join("") || '<p class="nota-fonte">Ainda não há avaliações disponíveis para este filme.</p>';
  }

  // A ficha pode chegar depois da consulta direta. Preserve sempre a resposta mais recente.
  function usarCatalogo(lista) {
    if (!atualizadas && Array.isArray(lista)) mostrar(lista);
  }

  async function atualizar() {
    if (signal.aborted || document.hidden || emCurso) return;
    emCurso = true;
    clearTimeout(timer);
    try {
      const resposta = await fetch(endereco, {
        cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(13000)])
      });
      if (!resposta.ok) throw Error("Opiniões indisponíveis");
      const { avaliacoes } = await resposta.json();
      if (signal.aborted) return;
      mostrar(avaliacoes);
      atualizadas = true;
      const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      estado.textContent = "Atualizado às " + hora;
      estado.classList.add("atual");
    } catch {
      if (signal.aborted) return;
      estado.classList.remove("atual");
      if (!atualizadas) estado.textContent = "Catálogo";
      if (!area.childElementCount) area.innerHTML = '<p class="nota-fonte">As opiniões estão indisponíveis no momento.</p>';
    } finally {
      emCurso = false;
      if (!signal.aborted) timer = setTimeout(atualizar, 30000);
    }
  }

  usarCatalogo(filme.avaliacoes);
  if (location.protocol !== "file:") {
    estado.textContent = "Atualizando…";
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    document.addEventListener("visibilitychange", atualizar, { signal });
    atualizar();
  } else if (!area.childElementCount) {
    area.textContent = "Abra o site online para ver as opiniões.";
  }
  return usarCatalogo;
}
