# Belieze

Loja Belieze (moda feminina), feita em React + Vite, com servidor Node e PostgreSQL, com visual editorial em preto e branco: foto grande, pouco texto e o logo em serifa.

## Rodando localmente

```bash
npm install
npm run dev
```

## O que já tem

- Home com foto de campanha em tela cheia, mais procurados e abas
- Catálogo com filtro por aba e três tamanhos de visualização
- Busca por nome, aba ou descrição, com ou sem acento
- Página de produto com escolha de tamanho e sugestões
- Sacola com tamanho e quantidade, salva no navegador (`localStorage`)
- Painel para a dona da loja editar foto principal, peças, abas do menu, ofertas e textos

## Painel

Em `/admin`. Na primeira vez, o painel pede para criar o e-mail e a senha de acesso. Tudo tem prévia antes de publicar.

- **Foto principal:** a foto, o texto por cima dela e para onde o botão leva
- **Peças:** fotos, nome, preço, aba, descrição, tamanhos, esgotados, esconder e "Mais procurados"
- **Abas:** criar, renomear, ordenar, esconder (as peças da aba somem junto) e apagar
- **Ofertas:** "3 peças = 25% OFF", com quantidade, porcentagem e peças escolhidas no painel. O desconto entra sozinho na sacola, e a foto principal pode anunciar a oferta com o texto sempre igual à regra
- **Textos:** frase da home e avisos de troca e pagamento
- **Histórico:** traz de volta a foto, os textos, as peças ou as ofertas de uma versão anterior, cada parte separada

O painel marca tamanho esgotado, mas não conta quantidade em estoque. Se duas pessoas editarem ao mesmo tempo, vale quem publicar por último; a outra versão fica no histórico.

Os descontos não somam: cada peça entra em uma oferta só, começando pela de maior desconto. A conta está em `shared/offers.js`, e o pagamento deve refazê-la no servidor.

Esqueceu a senha? No seu computador, com o servidor parado, rode `npm run redefinir-acesso` e crie um acesso novo no painel. Nada do site se perde.

## Servidor

Node + Express, em `server/`. Textos, fotos e acesso ficam no PostgreSQL, então o backup do banco é o backup de tudo.

- **No seu computador:** `npm run dev` sobe a loja e o servidor, com um PostgreSQL embutido na pasta `data/`. Não precisa instalar banco.
- **Na hospedagem:** o caminho pronto é o Render, com a receita em `render.yaml` e o passo a passo em [HOSPEDAGEM.md](HOSPEDAGEM.md). Em outra hospedagem, configure as variáveis de `.env.example`, instale com `npm ci --include=dev`, rode `npm run build` e depois `npm start`. O mesmo servidor entrega a loja, o painel e a API. Precisa de HTTPS, senão o login não funciona.
- **Testes:** `npm test`

O GitHub Pages não roda servidor, então não serve para esta versão.

## Produtos e fotos

São cadastrados no painel e ficam no banco, com o preço em centavos. Fotos em pé (2:3) encaixam sem corte. Sem foto, a loja mostra um desenho da peça. O catálogo de exemplo, usado até a primeira publicação, está em `shared/catalog.js`.

## O que falta pra virar loja de verdade

1. **Pagamento** — integração com Mercado Pago (ou outro gateway); o botão de checkout em `src/pages/Carrinho.jsx` já está marcado como o ponto de entrada
2. **Peças reais** — as 8 atuais são exemplos, sem foto
3. **Google Analytics** — adicionar o script de rastreamento quando o site for para produção
