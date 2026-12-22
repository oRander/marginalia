# Marginália

Avalie os livros que você leu e gere uma imagem pronta para postar no story do Instagram.

### 👉 [Abrir o Marginália](https://orander.github.io/marginalia/)

Funciona direto no navegador, no celular ou no computador, sem cadastro.

<p>
  <img src="docs/tela-inicial.png" alt="Tela inicial, com a busca e o contador de livros lidos no ano" height="480">
  &nbsp;&nbsp;
  <img src="docs/story.png" alt="Exemplo de story gerado, com capa, nota, resenha e selos" height="480">
</p>

## O que dá para fazer

- **Buscar o livro** pelo nome, com a capa, ou enviar uma foto da capa
- **Avaliar** com nota de meia em meia estrela, resenha curta, gênero e até 3 selos
- **Gerar o story** em 1080 × 1920, com quatro temas: Cereja, Azul-tinta, Sálvia e Noite
- **Compartilhar** direto pelo celular ou baixar a imagem
- **Contar os livros lidos no ano** e, se quiser, mostrar o número no story ("14ª leitura de 2026")
- **Instalar como aplicativo** na tela de início (PWA)

## Seus dados

O app não tem banco de dados nem login. O seu @, o tema escolhido e o contador ficam salvos só no seu navegador. Por isso, eles não passam de um aparelho para outro e somem se você limpar os dados do navegador.

## Tecnologias

HTML, CSS e JavaScript puros, sem framework e sem etapa de build.

- **Canvas** para desenhar a imagem do story
- **iTunes Search API** e **Open Library** para buscar livros e capas
- **wsrv.nl** como alternativa para carregar capas que o navegador bloqueia na exportação
- **Service worker** e manifesto para instalar o app
- **GitHub Pages** para a hospedagem

## Rodar no seu computador

```bash
git clone https://github.com/oRander/marginalia.git
cd marginalia
python -m http.server 8000
```

Depois, abra http://localhost:8000 no navegador.

## Arquivos

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Estrutura das três telas: buscar, avaliar e story |
| `style.css` | Visual do app |
| `app.js` | Busca, avaliação, contador e compartilhamento |
| `story.js` | Temas e desenho da imagem do story |
| `sw.js` | Cache e funcionamento como aplicativo |

## Autor

Feito por [oRander](https://github.com/oRander).
