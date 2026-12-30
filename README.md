# CineVibe

Catálogo de cinema em português com destaques, filmes em cartaz no Brasil, próximas estreias e comentários em tempo real por filme.

## Abrir no Windows

1. Instale o Node.js 22.12 ou superior com suporte ao módulo `node:sqlite`.
2. Na primeira configuração, copie `.env.example` para `.env` e preencha `TMDB_TOKEN` com um token de leitura do TMDB. Se a pasta já contém o arquivo configurado, pule essa etapa.
3. Dê dois cliques em **Abrir CineVibe.cmd**. Mantenha a janela aberta enquanto usa o site.
4. Acesse [o CineVibe neste computador](http://127.0.0.1:3210/).

Pelo terminal, use `npm start` na raiz do projeto. O servidor usa apenas módulos do Node.js. Para executar os testes automatizados, use `npm test`.

## Usar o catálogo

- Em **Ver todos**, ordene os filmes e carregue mais títulos. A busca por nome consulta todo o catálogo.
- Use o marcador sobre o pôster para salvar um título em **Minha lista** no navegador.
- Abra o filme para ver a sinopse, os dados da produção, o trailer disponível ou o cartaz ampliado.
- Em **Comentários**, digite um apelido e a mensagem. Se revelar a história, marque **Contém spoiler**. Os outros leitores podem revelar o texto clicando no aviso.
- Para testar a conversa, abra o mesmo filme em duas janelas. O indicador **Ao vivo** sinaliza uma conexão com o servidor. O histórico é salvo no SQLite.

## Como publicar a versão completa

O endereço público original é [yanduart.github.io/CineVibe-](https://yanduart.github.io/CineVibe-/). O [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) serve os arquivos estáticos. A atualização do catálogo e a conversa entre visitantes usam o servidor Node.js.

A forma mais simples de publicar tudo junto é hospedar o repositório em um serviço Node.js com HTTPS, conexões SSE e disco persistente. Use `npm start`, `HOST=0.0.0.0`, a porta fornecida pelo serviço, `TMDB_TOKEN` nas variáveis privadas e `CINEVIBE_DATA` no diretório persistente. Use uma única instância para que todos os espectadores recebam os mesmos eventos. Preserve o banco ao trocar de versão.

Para manter também a interface no GitHub Pages, defina `SERVIDOR` em `config.js` com o endereço HTTPS do servidor seguido de `/api`. No servidor, `SITE_ORIGIN` aceita a origem do site e assume `https://yanduart.github.io`. Publique somente os arquivos públicos e mantenha o encaminhamento dos eventos sem buffer. Sem servidor, o site mostra uma prévia local, com datas que podem estar desatualizadas.

### Operação

- A pasta `.dados` contém o banco por padrão. Faça cópias de segurança e mantenha tanto ela quanto `.env` fora da publicação. O servidor local serve apenas arquivos públicos especificados em `servidor.js`.
- Os apelidos são livres. As mensagens são visíveis a quem abrir o mesmo filme. Há limites de tamanho e de frequência por IP, sem cadastro ou moderação automática. Atrás de proxy, configure limites por visitante na infraestrutura. Antes de abrir ao público, defina uma rotina de moderação.
- O catálogo do TMDB é consultado em português com cache de cinco minutos. Os vídeos disponíveis são reproduzidos pelo YouTube. O modo offline mantém os arquivos da interface já visitados e exclui as consultas da API e as mensagens.
- Créditos das imagens e dados de cinema para [The Movie Database](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB. A fonte DM Sans acompanha a licença em `assets/OFL.txt`.
