// Se o servidor Node estiver hospedado à parte, use sua URL HTTPS com /api no final.
const SERVIDOR = "";
const API = SERVIDOR || "./api";
const API_AVALIACOES = "https://cinevibe-yanduart-comentarios.stoutcatfish258.chatgpt.site/api";
const modoPages = !SERVIDOR && location.hostname.endsWith(".github.io");
const arquivoLocal = location.protocol === "file:";
const URL_CATALOGO = "https://yanduart.github.io/CineVibe-/catalogo-publico.json";
