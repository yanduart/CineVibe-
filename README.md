<h1 align="center">
  <a href="https://yanduart.github.io/CineVibe-/">
    <img src="docs/cinevibe.jpg" width="100%" alt="CineVibe — Descubra seu próximo filme">
  </a>
</h1>

<p align="center">
  <strong><a href="https://yanduart.github.io/CineVibe-/">▶ Abrir o CineVibe</a></strong>
  &nbsp; · &nbsp; <a href="https://yanduart.github.io/CineVibe-/#em-cartaz">Em cartaz</a>
  &nbsp; · &nbsp; <a href="https://yanduart.github.io/CineVibe-/#em-breve">Em breve</a>
  &nbsp; · &nbsp; <a href="https://yanduart.github.io/CineVibe-/#populares">Populares</a>
</p>

O **CineVibe** começou como um exercício de JavaScript para listar os filmes em cartaz no Brasil. Hoje, você pode comparar estreias, assistir aos trailers e ler o que o público achou de cada filme antes de escolher o que ver.

<p align="center">
  <a href="docs/computador.jpg"><img src="docs/computador.jpg" width="76%" alt="CineVibe no computador com Duna Parte Dois em destaque e os cartazes dos filmes em cartaz"></a>
  <a href="docs/celular.jpg"><img src="docs/celular.jpg" width="22.36%" alt="CineVibe no celular com Homem-Aranha Através do Aranhaverso em destaque"></a>
</p>

## Explore o catálogo

- **Encontre um filme.** Busque pelo título, filtre por gênero ou ordene a lista por nota, nome ou data de lançamento.
- **Assista ao trailer.** O player dá preferência às versões brasileiras dubladas e legendadas. Quando há mais de uma opção, você pode trocar de versão na própria ficha.
- **Leia as opiniões do público.** Cada ficha reúne até cinco trechos de avaliações do TMDB, com prioridade para textos em português e um link para a lista completa.
- **Guarde para depois.** Clique no marcador de um cartaz para salvar o filme em [Minha lista](https://yanduart.github.io/CineVibe-/#minha-lista). Os favoritos ficam no navegador do dispositivo.

## Por dentro do projeto

O catálogo e as opiniões são atualizados em ritmos diferentes. O **GitHub Actions** prepara uma nova seleção de filmes a cada seis horas. Já as opiniões são consultadas ao abrir uma ficha e a cada 30 segundos enquanto ela estiver visível.

| Parte do projeto | Como funciona |
| --- | --- |
| [Interface](script.js) | HTML, CSS e JavaScript adaptam a navegação ao celular e ao computador. O navegador salva os favoritos em `localStorage`. |
| [Catálogo](atualizar-catalogo.js) | Um script em Node.js consulta a API do TMDB, reúne as listas brasileiras e seleciona filmes com trailer. |
| [Trailers](modal_trailer/modal.js) | O player do YouTube carrega sob demanda e tenta outra versão quando recebe um erro de reprodução. |
| [Opiniões](comentarios.js) | A página mantém os últimos trechos disponíveis se a consulta falhar e interrompe as atualizações ao fechar a ficha. |
| [Publicação](.github/workflows/cinevibe.yml) | O GitHub Actions executa os testes antes de publicar os arquivos do site no GitHub Pages. |

## Como executar

Para explorar o catálogo, baixe o projeto, extraia a pasta e abra **`index.html`**. O navegador consulta a versão publicada e, se estiver sem conexão, usa a cópia local. Os trailers e os cartazes externos precisam de internet. Nesse modo, as opiniões vêm do catálogo salvo.

<details>
<summary><strong>Executar com Node.js e consultar opiniões atualizadas</strong></summary>

Use **Node.js 22.12 ou superior**. O servidor usa apenas módulos nativos do Node.js.

1. Clone o repositório e entre na pasta do projeto.

   ```sh
   git clone https://github.com/yanduart/CineVibe-.git
   cd CineVibe-
   ```

2. Copie [`.env.example`](.env.example) para `.env` e preencha `TMDB_TOKEN` com seu [token de leitura do TMDB](https://www.themoviedb.org/settings/api). Mantenha o arquivo `.env` fora do Git.
3. Execute `npm start` e abra [o CineVibe local](http://127.0.0.1:3210/). No Windows, também é possível iniciar o servidor com **Abrir CineVibe.cmd**.

| Comando | Função |
| --- | --- |
| `npm test` | Verifica o catálogo, a escolha de trailers, as avaliações e as rotas do servidor. |
| `node atualizar-catalogo.js` | Atualiza os arquivos `catalogo-local.js` e `catalogo-publico.json` com os dados do TMDB. |

</details>

<details>
<summary><strong>Configurar a publicação e o serviço de opiniões</strong></summary>

O [fluxo de publicação](.github/workflows/cinevibe.yml) roda a cada seis horas, a cada envio para `main` ou por acionamento manual. Configure `TMDB_TOKEN` como segredo do GitHub Actions e selecione **GitHub Actions** como origem do GitHub Pages.

O site publicado consulta `GET /api/filmes/{id}/avaliacoes` em um serviço separado, somente para leitura. O serviço pode reutilizar a resposta do mesmo filme por até 15 segundos. O servidor Node local oferece a mesma rota.

Para hospedar sua própria cópia, ajuste `URL_CATALOGO` e `API_AVALIACOES` em [`config.js`](config.js). Se usar o servidor Node para todas as consultas, defina `SERVIDOR` com a URL HTTPS terminada em `/api` e configure `SITE_ORIGIN` no servidor com a origem do site. Guarde o token somente no ambiente privado do servidor e no segredo do GitHub Actions.

</details>

## Créditos

<a href="https://www.themoviedb.org/"><img src="assets/tmdb.svg" width="94" alt="TMDB"></a>

O [The Movie Database (TMDB)](https://www.themoviedb.org/) fornece os dados dos filmes, os cartazes e as avaliações. A ficha de cada filme identifica os autores das avaliações.

> This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

[Diretrizes de atribuição](https://developer.themoviedb.org/docs/faq) · [Termos de uso da API](https://www.themoviedb.org/api-terms-of-use) · [Logos oficiais](https://www.themoviedb.org/about/logos-attribution)

Os trailers são reproduzidos pelo YouTube e podem ter restrições de região ou de incorporação. A fonte DM Sans é distribuída sob a [SIL Open Font License](assets/OFL.txt).
