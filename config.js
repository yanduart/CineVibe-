// No GitHub Pages, informe a URL pública completa, incluindo o caminho /api e sem a barra final.
const SERVIDOR = "";
const API = SERVIDOR || "./api";
const apenasPrevia = location.protocol === "file:" || (!SERVIDOR && location.hostname.endsWith(".github.io"));
