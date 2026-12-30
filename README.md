# CineVibe

Catálogo de cinema em português com destaques, filmes em cartaz no Brasil, próximas estreias e comentários em tempo real por filme.

## Abrir no Windows

1. Instale o Node.js 22.12 ou superior com suporte ao módulo `node:sqlite`.
2. Na primeira configuração, copie `.env.example` para `.env` e preencha `TMDB_TOKEN` com um token de leitura do TMDB. Se a pasta já contém o arquivo configurado, pule essa etapa.
3. Dê dois cliques em **Abrir CineVibe.cmd**. Mantenha a janela aberta enquanto usa o site.
4. Acesse [o CineVibe neste computador](http://127.0.0.1:3210/).

Pelo terminal, use `npm start` na raiz do projeto. O servidor usa apenas módulos do Node.js. Para executar os testes automatizados, use `npm test`.

## Usar o catálogo

- Em **Ver todos**, ordene os filmes e carregue mais títulos. A busca por nome mostra títulos com trailer.
- Use o marcador sobre o pôster para salvar um título em **Minha lista** no navegador.
- Abra o filme para ver a sinopse, os dados da produção, o trailer disponível ou o cartaz ampliado.
- Em **Comentários**, digite um apelido e a mensagem. Todo visitante pode ler as publicações feitas no site. Não envie dados pessoais. Se revelar a história, marque **Contém spoiler**. Os outros leitores podem revelar o texto clicando no aviso.
- Para testar a conversa, abra o mesmo filme em duas janelas. O indicador **Ao vivo** sinaliza uma conexão com o servidor. O histórico é salvo no SQLite.

## Site público

[Abrir CineVibe](https://yanduart.github.io/CineVibe-/)

O fluxo em `.github/workflows/cinevibe.yml` atualiza o [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) a cada seis horas, a cada envio para `main` ou por acionamento manual. O token de leitura do TMDB fica no segredo de Actions `TMDB_TOKEN`. A atualização consulta as listas brasileiras, busca trailers, filtra títulos sem vídeo e reúne pequenos trechos das avaliações creditadas do TMDB em português ou, se necessário, em inglês. O site mantém a publicação anterior quando o processo falha.

O player prioriza trailers brasileiros dublados e legendados, permite selecionar outra versão dentro do site e tenta outro trailer do mesmo filme em caso de erro informado pelo YouTube. Restrições de região ou de incorporação podem afetar a disponibilidade. A página não redireciona o espectador para uma busca externa.

A seção **Opiniões do público** mostra até cinco trechos, primeiro em português e depois em inglês, com um único botão para a lista de avaliações do TMDB.

Para atualizar os arquivos do catálogo localmente, use `node atualizar-catalogo.js`.

## Servidor de comentários em tempo real

No GitHub Pages, o formulário envia o texto ao serviço público do CineVibe configurado em `API_COMENTARIOS`. O serviço roda no Sites com banco D1 e separa as mensagens pelo identificador do filme. A conversa é atualizada a cada quatro segundos enquanto a aba está visível. A API pública do TMDB permite consultar avaliações textuais. As mensagens do CineVibe não são enviadas ao TMDB. O servidor Node local usa SQLite separado e atualizações via SSE.

A forma mais simples de publicar tudo junto é hospedar o repositório em um serviço Node.js com HTTPS, conexões SSE e disco persistente. Use `npm start`, `HOST=0.0.0.0`, a porta fornecida pelo serviço, `TMDB_TOKEN` nas variáveis privadas e `CINEVIBE_DATA` no diretório persistente. Use uma única instância para que todos os espectadores recebam os mesmos eventos. Preserve o banco ao trocar de versão.

Para manter também a interface no GitHub Pages, defina `SERVIDOR` em `config.js` com o endereço HTTPS do servidor seguido de `/api`. No servidor, `SITE_ORIGIN` aceita a origem do site e assume `https://yanduart.github.io`. Publique somente os arquivos públicos e mantenha o encaminhamento dos eventos sem buffer. Ao abrir o arquivo HTML direto do disco, só a prévia local fica disponível.

### Operação

- A pasta `.dados` contém o banco por padrão. Faça cópias de segurança e mantenha tanto ela quanto `.env` fora da publicação. O servidor local serve apenas arquivos públicos especificados em `servidor.js`.
- Os apelidos são livres. As mensagens são visíveis a quem abrir o mesmo filme. Há limites de tamanho e de frequência por IP, sem cadastro ou moderação automática. Atrás de proxy, configure limites por visitante na infraestrutura. Antes de abrir ao público, defina uma rotina de moderação.
- O catálogo do TMDB é consultado em português com cache de cinco minutos. Os vídeos disponíveis são reproduzidos pelo YouTube. O modo offline mantém os arquivos da interface já visitados e exclui as consultas da API e as mensagens.
- Créditos das imagens e dados de cinema para [The Movie Database](https://www.themoviedb.org/). This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. O [logo oficial do TMDB](https://www.themoviedb.org/about/logos-attribution) está em `assets/tmdb.svg`. A fonte DM Sans acompanha a licença em `assets/OFL.txt`.
