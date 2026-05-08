// ========================================
// LÓGICA COMPARTILHADA — usada pelas 2 páginas
// ========================================

const token = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiIyNGI2MDRhOGRkMmRkOWY5OGIwNDdkYzRmNWRlYTMwNyIsIm5iZiI6MTc3NzU1OTUzMS41NjQ5OTk4LCJzdWIiOiI2OWYzNjdlYjZkNDY1NTZkOGViNzIxN2YiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.7npxWyEU6UXnx4APUvFFLrAUtpMmatya1bbelWCNzKY";

const generos = {
  28: "Ação", 12: "Aventura", 16: "Animação", 35: "Comédia",
  80: "Crime", 99: "Documentário", 18: "Drama", 10751: "Família",
  14: "Fantasia", 36: "História", 27: "Terror", 10402: "Música",
  9648: "Mistério", 10749: "Romance", 878: "Ficção Científica",
  10770: "Cinema TV", 53: "Thriller", 10752: "Guerra", 37: "Faroeste"
};

// ===== FAVORITOS (localStorage) =====
const CHAVE_FAVORITOS = "cinevibe_favoritos";

function getFavoritos() {
  const dados = localStorage.getItem(CHAVE_FAVORITOS);
  return dados ? JSON.parse(dados) : [];
}

function salvarFavoritos(ids) {
  localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify(ids));
}

function ehFavorito(id) {
  return getFavoritos().includes(id);
}

function toggleFavorito(id) {
  let favoritos = getFavoritos();
  if (favoritos.includes(id)) {
    favoritos = favoritos.filter(fid => fid !== id);
  } else {
    favoritos.push(id);
  }
  salvarFavoritos(favoritos);
}

let todosFilmes = [];
let configAtual = {};

// ---------- RENDERIZAÇÃO DOS CARDS ----------
function exibirFilmes(filmes) {
  const lista = document.getElementById("listaFilmes");
    // Coloca favoritos no topo, mantendo a ordem relativa
  filmes = [...filmes].sort((a, b) => {
    const favA = ehFavorito(a.id) ? 1 : 0;
    const favB = ehFavorito(b.id) ? 1 : 0;
    return favB - favA;
  });
  lista.innerHTML = "";

  if (filmes.length === 0) {
    lista.innerHTML = `<div class="sem-resultado">Nenhum filme encontrado.</div>`;
    return;
  }

  filmes.forEach(filme => {
    const div = document.createElement("div");
    div.classList.add("filme");

    const poster = filme.poster_path
      ? `<img src="https://image.tmdb.org/t/p/w185${filme.poster_path}" alt="Poster de ${filme.title}">`
      : `<div class="sem-poster">Sem imagem disponível</div>`;

    const dataFormatada = filme.release_date
      ? filme.release_date.split("-").reverse().join("/")
      : "Data desconhecida";

    const nomeGeneros = filme.genre_ids
      .map(id => generos[id] || "Outro")
      .join(", ");

    // Nota muda conforme o modo da página
    let nota;
    if (configAtual.modoLancamento && filme.vote_average === 0) {
      nota = "🎬 Aguardando estreia";
    } else {
      nota = filme.vote_average > 0
        ? `⭐ ${filme.vote_average.toFixed(1)}`
        : "N/A";
    }
    
        // Contador de dias até a estreia (só aparece em lançamentos)
    let diasRestantes = "";
    if (configAtual.modoLancamento && filme.release_date) {
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const estreia = new Date(filme.release_date + "T00:00:00");
      const dias = Math.ceil((estreia - hoje) / (1000 * 60 * 60 * 24));

      if (dias > 0) {
        diasRestantes = `<p class="countdown">🎯 Estreia em ${dias} dia${dias > 1 ? 's' : ''}</p>`;
      } else if (dias === 0) {
        diasRestantes = `<p class="countdown estreia-hoje">🔥 Estreia HOJE!</p>`;
      }
    }

        const favoritado = ehFavorito(filme.id);
    const botaoFavorito = `
      <button class="btn-favorito ${favoritado ? 'ativo' : ''}" data-id="${filme.id}">
        ${favoritado ? '❤️' : '🤍'}
      </button>
    `;

    div.innerHTML = `
      <div class="poster-wrapper">
        ${poster}
        ${botaoFavorito}
      </div>
      <h2>${filme.title}</h2>
      ${diasRestantes}
      <p class="nota">${nota}</p>
      <p><strong>Lançamento:</strong> ${dataFormatada}</p>
      <p class="generos">${nomeGeneros}</p>
      <p>${filme.overview || "Sinopse não disponível."}</p>
    `;

    lista.appendChild(div);
        // Clique no coração → favorita/desfavorita (não abre modal)
    const btnFav = div.querySelector(".btn-favorito");
    btnFav.addEventListener("click", (e) => {
      e.stopPropagation();  // não propaga pro card
      toggleFavorito(filme.id);
      exibirFilmes(todosFilmes);  // re-renderiza com a nova ordem
    });

    // Clique no card → abre modal
    div.addEventListener("click", () => abrirModal(filme.id));
  });
}

// ---------- BUSCA NA API ----------
function carregarFilmes() {
  fetch(configAtual.url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json;charset=utf-8"
    }
  })
    .then(response => response.json())
    .then(data => {
  document.getElementById("mensagem").style.display = "none";
  todosFilmes = data.results;

  // Ordena por data de estreia só em modo lançamento (mais próximos primeiro)
  if (configAtual.modoLancamento) {
    todosFilmes.sort((a, b) =>
      new Date(a.release_date) - new Date(b.release_date)
    );
  }

  exibirFilmes(todosFilmes);
})
    .catch(error => {
      const mensagem = document.getElementById("mensagem");
      mensagem.textContent = "Erro ao carregar os filmes. Tente novamente.";
      console.error("Erro ao buscar filmes:", error);
    });
}

// ---------- FILTRO DE PESQUISA ----------
function configurarBusca() {
  const inputBusca = document.getElementById("inputBusca");
  const btnLimpar = document.getElementById("btnLimpar");

  inputBusca.addEventListener("input", () => {
    btnLimpar.style.display = inputBusca.value ? "block" : "none";

    const termo = inputBusca.value.toLowerCase().trim();
    const filtrados = todosFilmes.filter(filme =>
      filme.title.toLowerCase().includes(termo)
    );
    exibirFilmes(filtrados);
  });

  btnLimpar.addEventListener("click", () => {
    inputBusca.value = "";
    btnLimpar.style.display = "none";
    exibirFilmes(todosFilmes);
    inputBusca.focus();
  });
}

// ---------- FUNÇÃO DE INÍCIO (chamada pelas páginas) ----------
function iniciarApp(config) {
  configAtual = config;
  carregarFilmes();
  configurarBusca();
}