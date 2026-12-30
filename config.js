// Se o servidor Node estiver hospedado à parte, use sua URL HTTPS com /api no final.
const SERVIDOR = "";
const API = SERVIDOR || "./api";
const modoPages = !SERVIDOR && location.hostname.endsWith(".github.io");
const apenasPrevia = location.protocol === "file:" || modoPages;
