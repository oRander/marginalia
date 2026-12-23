# Marginália

Avalie os livros que você leu e gere uma imagem pronta para postar no story do Instagram.

###  [Abrir o Marginália](https://orander.github.io/marginalia/)

Funciona direto no navegador, no celular ou no computador, sem cadastro.

<p>
  <img src="docs/tela-inicial.png" alt="Tela inicial, com a busca e o contador de livros lidos no ano" height="440">
  &nbsp;&nbsp;
  <img src="docs/story.png" alt="Exemplo de story gerado, com capa, nota, resenha e selos" height="440">
  &nbsp;&nbsp;
  <img src="docs/retrospectiva.png" alt="Exemplo de retrospectiva do ano, com total de livros, favoritos, nota média e gênero mais lido" height="440">
</p>

## O que dá para fazer

- **Buscar o livro** pelo nome, com a capa, ou enviar uma foto da capa
- **Avaliar** com nota de meia em meia estrela, resenha curta, gênero e até 3 selos
- **Gerar a imagem** como story (1080 × 1920) ou post do feed (1080 × 1350), com quatro temas: Cereja, Azul-tinta, Sálvia e Noite
- **Marcar o livro que está lendo**, com a página atual, e compartilhar o progresso
- **Usar fotos no fundo do story e da retrospectiva**: de 1 a 4 fotos, com a avaliação em um cartão semitransparente por cima. As fotos não saem do aparelho
- **Gerar um story de citação**, com uma frase marcante do livro
- **Compartilhar** direto pelo celular ou baixar a imagem
- **Guardar as avaliações** em "Minhas leituras", para rever, editar ou gerar o story de novo. A data da leitura é opcional
- **Continuar de onde parou**: a avaliação que ainda não virou story fica salva como rascunho
- **Contar os livros lidos no ano**: o contador soma sozinho e também aceita ajuste manual. Se quiser, o número aparece no story ("14ª leitura de 2026")
- **Fazer a retrospectiva do ano**, com total de livros, nota média, gênero mais lido e favoritos
- **Montar a estante do ano**, uma imagem com as capas de tudo o que você avaliou
- **Definir uma meta de leitura** para o ano e acompanhar o progresso
- **Baixar e restaurar um backup** das leituras, com um lembrete quando fizer tempo do último
- **Instalar como aplicativo** na tela de início (PWA)

## Seus dados

O app não tem banco de dados nem login. As leituras, o livro que você está lendo, o seu @, o tema escolhido e o contador ficam salvos só no seu navegador, e somem se você limpar os dados dele. Para se proteger ou trocar de aparelho, use o backup em "Minhas leituras".

## Tecnologias

HTML, CSS e JavaScript puros, sem framework e sem etapa de build.

- **Canvas** para desenhar a imagem do story
- **iTunes Search API** e **Open Library** para buscar livros e capas
- **wsrv.nl** como alternativa para carregar capas que o navegador bloqueia na exportação
- **IndexedDB** para guardar as leituras no aparelho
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
| `index.html` | Estrutura das telas: buscar, avaliar, story e minhas leituras |
| `style.css` | Visual do app |
| `app.js` | Busca, avaliação, lendo agora, contador, retrospectiva, estante, backup e compartilhamento |
| `story.js` | Temas e desenho das imagens: avaliação, citação, lendo agora, retrospectiva e estante |
| `leituras.js` | Armazenamento das leituras no aparelho |
| `sw.js` | Cache e funcionamento como aplicativo |

## Autor

Feito por [oRander](https://github.com/oRander).
