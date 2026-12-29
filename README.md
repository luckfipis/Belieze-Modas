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
- Compra com PIX e cartão pelo Mercado Pago, com entrega ou retirada, e página para a cliente acompanhar o pedido
- Painel para a dona da loja ver os pedidos e editar foto principal, peças, abas do menu, ofertas, entrega e textos

## Painel

Em `/admin`. Na primeira vez, o painel pede para criar o e-mail e a senha de acesso. Tudo tem prévia antes de publicar.

- **Pedidos:** o que separar, para onde enviar, contato da cliente e código de rastreio. Só entra em “Para enviar” o que já foi pago
- **Foto principal:** a foto, o texto por cima dela e para onde o botão leva
- **Peças:** fotos, nome, preço, aba, descrição, tamanhos, esgotados, esconder e "Mais procurados"
- **Abas:** criar, renomear, ordenar, esconder (as peças da aba somem junto) e apagar
- **Ofertas:** "3 peças = 25% OFF", com quantidade, porcentagem e peças escolhidas no painel. O desconto entra sozinho na sacola, e a foto principal pode anunciar a oferta com o texto sempre igual à regra
- **Entrega:** valor único para o Brasil todo, entrega grátis a partir de um valor, prazo e retirada na loja. Enquanto nada estiver marcado, ninguém consegue comprar
- **Textos:** frase da home, avisos de troca e pagamento, e os dados da loja no fim da página (empresa, CNPJ, endereço, e-mail e WhatsApp)
- **Histórico:** traz de volta a foto, os textos, as peças ou as ofertas de uma versão anterior, cada parte separada

O painel marca tamanho esgotado, mas não conta quantidade em estoque. Se duas pessoas editarem ao mesmo tempo, vale quem publicar por último; a outra versão fica no histórico.

Os descontos não somam: cada peça entra em uma oferta só, começando pela de maior desconto. A conta está em `shared/offers.js`, e o servidor a refaz antes de cobrar.

Esqueceu a senha? No seu computador, com o servidor parado, rode `npm run redefinir-acesso` e crie um acesso novo no painel. Nada do site se perde.

## Servidor

Node + Express, em `server/`. Textos, fotos e acesso ficam no PostgreSQL, então o backup do banco é o backup de tudo.

- **No seu computador:** `npm run dev` sobe a loja e o servidor, com um PostgreSQL embutido na pasta `data/`. Não precisa instalar banco.
- **Na hospedagem:** o caminho pronto é o Render, com a receita em `render.yaml` e o passo a passo em [HOSPEDAGEM.md](HOSPEDAGEM.md). Em outra hospedagem, configure as variáveis de `.env.example`, instale com `npm ci --include=dev`, rode `npm run build` e depois `npm start`. O mesmo servidor entrega a loja, o painel e a API. Precisa de HTTPS, senão o login não funciona.
- **Testes:** `npm test`

O GitHub Pages não roda servidor, então não serve para esta versão.

Cada peça, aba e oferta tem endereço próprio (`/produto/1`), e o servidor já entrega a página com o nome, a descrição e a foto dela para o WhatsApp e o Google. Página nova na loja precisa entrar também em `server/pages.js`, senão responde como não encontrada.

## Pagamento

A cliente paga na página do Mercado Pago (Checkout Pro), então nenhum dado de cartão passa pela loja. Precisa só da variável `MP_ACCESS_TOKEN`; como conseguir está em [HOSPEDAGEM.md](HOSPEDAGEM.md).

- O servidor calcula o total com os preços publicados e ignora o que vier do navegador.
- O aviso do Mercado Pago só diz qual pagamento olhar. A situação e o valor são lidos direto da API deles, e um pagamento menor que o total não libera o pedido.
- Se o aviso se perder, a página do pedido e o painel perguntam ao Mercado Pago.
- O link de pagamento vale um dia. Pedido não pago é apagado depois de 30 dias, com os dados da cliente.
- Boleto fica de fora, porque leva dias para cair.

As regras estão em `shared/checkout.js`, `server/orders.js` e `server/mercadopago.js`. No seu computador, o Mercado Pago não consegue avisar a loja nem trazer a cliente de volta sozinho: depois de pagar, abra a página do pedido.

## Segurança

- **Painel:** senha fraca é recusada, e trocar a senha tira os outros aparelhos. Dez erros por visitante, ou 50 somando todos, travam o login por 15 minutos; o aparelho em que a dona já entrou não conta nos 50.
- **Página:** só roda os scripts da própria loja. Se um serviço novo for usado (Google Analytics, por exemplo), o endereço dele precisa entrar em `server/security.js`, senão o navegador bloqueia.
- **Visitantes:** recebem só o que está à venda. Peça escondida, oferta pausada e foto não publicada ficam no painel.
- **Outros sites:** não conseguem mandar nada para cá com a sessão da dona.
- `server/security.test.js` repete os ataques que já funcionaram um dia. Rode `npm test` e `npm audit` antes de cada atualização.

## Produtos e fotos

São cadastrados no painel e ficam no banco, com o preço em centavos. Fotos em pé (2:3) encaixam sem corte. Sem foto, a loja mostra um desenho da peça. O catálogo de exemplo, usado até a primeira publicação, está em `shared/catalog.js`.

## O que falta pra virar loja de verdade

1. **Dados da loja** — preencher empresa, CNPJ, endereço e e-mail em Textos. O Decreto 7.962/2013 exige isso de quem vende pela internet
2. **Chave do Mercado Pago** — colocar a da dona da loja e fazer uma compra de teste
3. **Peças reais** — as 8 atuais são exemplos, sem foto
4. **Frete por CEP** — hoje a entrega tem um valor só para o Brasil todo
5. **Google Analytics** — adicionar o script de rastreamento quando o site for para produção
