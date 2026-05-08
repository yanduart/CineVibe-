// ===== MODAL =====
const modal = document.getElementById("modal");
const modalCorpo = document.getElementById("modalCorpo");
const modalFechar = document.getElementById("modalFechar");

// Fechar ao clicar no X
modalFechar.addEventListener("click", fecharModal);

// Fechar ao clicar fora do conteúdo
modal.addEventListener("click", (e) => {
  if (e.target === modal) fecharModal();
});

// Fechar com tecla ESC
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") fecharModal();
});

function fecharModal() {
  modal.classList.remove("ativo");
  modalCorpo.innerHTML = ""; // limpa pra parar o vídeo
  document.body.style.overflow = ""; // libera scroll da página
}

async function abrirModal(idFilme) {
  modal.classList.add("ativo");
  document.body.style.overflow = "hidden"; // trava scroll do fundo
  modalCorpo.innerHTML = `<p style="padding:24px;">Carregando...</p>`;

  try {
    // Busca detalhes e vídeos em paralelo (mais rápido)
    const [detalhes, videos] = await Promise.all([
      fetch(`https://api.themoviedb.org/3/movie/${idFilme}?language=pt-BR`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(r => r.json()),
      fetch(`https://api.themoviedb.org/3/movie/${idFilme}/videos?language=pt-BR`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(r => r.json())
    ]);

    // Procura o trailer do YouTube (tenta PT-BR; se nao tiver, busca em EN)
    let trailer = videos.results.find(
      v => v.site === "YouTube" && v.type === "Trailer"
    );

    // Se nao achou em PT-BR, busca em ingles
    if (!trailer) {
      const videosEN = await fetch(
        `https://api.themoviedb.org/3/movie/${idFilme}/videos`,
        { headers: { Authorization: `Bearer ${token}` } }
      ).then(r => r.json());
      trailer = videosEN.results.find(
        v => v.site === "YouTube" && v.type === "Trailer"
      );
    }

    renderizarModal(detalhes, trailer);
  } catch (e) {
    modalCorpo.innerHTML = `<p style="padding:24px;">Erro ao carregar detalhes.</p>`;
    console.error(e);
  }
}

function renderizarModal(filme, trailer) {
  const backdrop = filme.backdrop_path
    ? `<div class="modal-backdrop" style="background-image:url('https://image.tmdb.org/t/p/w780${filme.backdrop_path}')"></div>`
    : "";

  const generos = filme.genres.map(g => g.name).join(", ") || "—";
  const duracao = filme.runtime ? `${filme.runtime} min` : "—";
  const nota = filme.vote_average ? filme.vote_average.toFixed(1) : "N/A";
  const orcamento = filme.budget
    ? "$ " + filme.budget.toLocaleString("en-US")
    : "Não informado";
  const bilheteria = filme.revenue
    ? "$ " + filme.revenue.toLocaleString("en-US")
    : "Não informado";

  const trailerHTML = trailer
    ? `<div class="modal-trailer">
         <h3>🎬 Trailer</h3>
         <iframe 
           src="https://www.youtube.com/embed/${trailer.key}" 
           allowfullscreen>
         </iframe>
       </div>`
    : `<div class="modal-sem-trailer">Trailer não disponível</div>`;

  modalCorpo.innerHTML = `
    ${backdrop}
    <div class="modal-corpo-texto">
      <h2>${filme.title}</h2>
      ${filme.tagline ? `<p class="modal-tagline">"${filme.tagline}"</p>` : ""}
      
      <div class="modal-info">
        <span>⭐ ${nota}</span>
        <span>⏱ ${duracao}</span>
        <span>🎭 ${generos}</span>
      </div>

      <p><strong>Sinopse:</strong> ${filme.overview || "Não disponível."}</p>
      <p><strong>Orçamento:</strong> ${orcamento}</p>
      <p><strong>Bilheteria:</strong> ${bilheteria}</p>

      ${trailerHTML}
    </div>
  `;
}