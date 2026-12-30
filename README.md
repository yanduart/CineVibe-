# CineVibe

Catálogo de cinema em português com destaques, filmes em cartaz no Brasil, próximas estreias e opiniões do público por filme.

## Abrir o site com dois cliques

Abra `index.html` na pasta do projeto. Com internet, ele consulta o catálogo publicado no GitHub Pages. Sem conexão, usa a lista completa salva em `catalogo-local.js`. A página inicial mostra seis títulos por seção. Use **Ver todos** e **Carregar mais** para percorrer as listas. Alguns filmes aparecem em mais de uma categoria.

## Abrir com o servidor local no Windows

1. Instale o Node.js 22.12 ou superior.
2. Na primeira configuração, copie `.env.example` para `.env` e preencha `TMDB_TOKEN` com um token de leitura do TMDB. Se a pasta já contém o arquivo configurado, pule essa etapa.
3. Dê dois cliques em **Abrir CineVibe.cmd**. Mantenha a janela aberta enquanto usa o site.
4. Acesse [o CineVibe neste computador](http://127.0.0.1:3210/).

Pelo terminal, use `npm start` na raiz do projeto. O servidor usa apenas módulos do Node.js. Para executar os testes automatizados, use `npm test`.

## Usar o catálogo

- Em **Ver todos**, ordene os filmes e carregue mais títulos. A busca por nome mostra títulos com trailer.
- Use o marcador sobre o pôster para salvar um título em **Minha lista** no navegador.
- Abra o filme para ver a sinopse, os dados da produção, o trailer disponível ou o cartaz ampliado.
- Em **Opiniões do público**, leia até cinco avaliações do TMDB. No celular, use **Ver comentários** para ir direto à seção. O botão no fim abre todas as avaliações do filme no TMDB.

## Site público

[Abrir CineVibe](https://yanduart.github.io/CineVibe-/)

O fluxo em `.github/workflows/cinevibe.yml` atualiza o [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) a cada seis horas, a cada envio para `main` ou por acionamento manual. O token de leitura do TMDB fica no segredo de Actions `TMDB_TOKEN`. A atualização consulta as listas brasileiras, busca trailers, filtra títulos sem vídeo e reúne pequenos trechos das avaliações creditadas do TMDB em português ou, se necessário, em inglês. O site mantém a publicação anterior quando o processo falha.

O player prioriza trailers brasileiros dublados e legendados, permite selecionar outra versão dentro do site e tenta outro trailer do mesmo filme em caso de erro informado pelo YouTube. Restrições de região ou de incorporação podem afetar a disponibilidade. A página não redireciona o espectador para uma busca externa.

A seção **Opiniões do público** consulta o TMDB ao abrir o filme, quando a aba volta a ficar visível e a cada 30 segundos enquanto a ficha está em primeiro plano. A lista segue a ordem da API, com prioridade para português e complemento em inglês. Se o serviço ficar indisponível, o site mantém a última seleção recebida ou os trechos do catálogo.

Para atualizar os arquivos do catálogo localmente, use `node atualizar-catalogo.js`.

## Serviço de opiniões

A interface usa `GET /api/filmes/{id}/avaliacoes`. No GitHub Pages, `API_AVALIACOES` aponta para o serviço de leitura do CineVibe no Sites, que reutiliza a resposta por até 15 segundos para o mesmo filme. No computador, o próprio servidor Node faz a consulta. O CineVibe não recebe publicações de visitantes.

- Guarde `TMDB_TOKEN` somente nas configurações privadas do servidor e do GitHub Actions. Mantenha `.env` e qualquer pasta `.dados` fora da publicação.
- Para usar o servidor Node hospedado à parte, defina `SERVIDOR` em `config.js` com a URL HTTPS seguida de `/api` e `SITE_ORIGIN` no servidor com a origem do site.
- Ao abrir o HTML direto do disco, a busca e os filtros usam os filmes do catálogo e as opiniões vêm da mesma cópia. Os cartazes externos e os trailers dependem da rede. Para consultar as opiniões ao vivo, use o endereço publicado ou o servidor local.
- Créditos das imagens e dados de cinema para [The Movie Database](https://www.themoviedb.org/). This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. O [logo oficial do TMDB](https://www.themoviedb.org/about/logos-attribution) está em `assets/tmdb.svg`. A fonte DM Sans acompanha a licença em `assets/OFL.txt`.
