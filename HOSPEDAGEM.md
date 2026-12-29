# Colocar a loja no ar

A loja vai para o [Render](https://render.com), que cuida do servidor, do banco de dados e do HTTPS. O arquivo `render.yaml` já diz ao Render o que criar.

## Loja de teste, de graça

Para a dona experimentar o painel antes de contratar. Usa o arquivo `render-teste.yaml`, só com planos grátis.

1. Crie uma conta no [Render](https://dashboard.render.com/register). Para o teste, pode ser a sua.
2. Clique em **New > Blueprint** e conecte o GitHub. Dê acesso só ao repositório da loja.
3. No campo **Blueprint Path**, escreva `render-teste.yaml`. Sem isso, o Render usa a receita paga.
4. Confira se aparecem `belieze-teste` e `belieze-teste-banco`, os dois no plano **Free**, e confirme. A primeira montagem leva alguns minutos.
5. Abra `belieze-teste`, entre em **Environment** e copie o valor de `SETUP_CODE`.
6. Abra o endereço da loja com `/admin` no final, cole o código e crie o acesso. Faça isso logo, junto com a dona.

O que muda no plano grátis:

- O site dorme depois de 15 minutos sem visita e leva cerca de um minuto para acordar.
- O banco para em 30 dias. Quatorze dias depois, é apagado com tudo o que foi cadastrado.
- Sem a chave do Mercado Pago, ninguém consegue comprar.
- Não tem **Shell**, então não dá para redefinir a senha. Se ela for esquecida, apague a loja de teste e crie outra.

O endereço fica aberto na internet: não cadastre dados reais de clientes. Terminado o teste, apague `belieze-teste` e `belieze-teste-banco` e siga o resto deste guia para a loja de verdade.

## Quanto custa

Preços vistos em 12/12/2026. Confira em [render.com/pricing](https://render.com/pricing) antes de contratar.

| Item | Por mês |
| --- | --- |
| Servidor (512 MB) | US$ 7 |
| Banco de dados (256 MB) | US$ 6 |
| Espaço do banco (1 GB) | US$ 0,30 |
| **Total** | **cerca de US$ 13,30, mais impostos** |

- O plano inclui 5 GB de tráfego por mês. Passando disso, são US$ 0,15 por GB.
- As fotos ficam no banco. Se 1 GB não bastar, dá para aumentar o espaço, mas não diminuir.
- O plano grátis não serve para a loja: o site dorme depois de 15 minutos sem visita, e o banco vence em 30 dias e depois é apagado.

## Antes de começar

Crie a conta no Render **no nome e com o cartão da dona da loja**. Assim o site e os dados já nascem dela, e você não fica pagando a conta.

## Mercado Pago

A conta também precisa ser **da dona da loja**, porque é nela que o dinheiro cai. O Mercado Pago cobra uma taxa por venda; confira a atual na conta dela.

1. Entre no [painel de desenvolvedores](https://www.mercadopago.com.br/developers/panel/app) com a conta da dona e crie uma aplicação. Escolha pagamentos online e **Checkout Pro**.
2. Ative as **credenciais de produção** e copie o **Access Token**.
3. Cole só no Render, no campo `MP_ACCESS_TOKEN`. Essa chave mexe no dinheiro da loja: não mande por mensagem nem coloque no GitHub.

Se ainda não tiver a chave, escreva `depois` nesse campo. A loja abre normalmente, só não vende. Quando tiver, troque em **Environment** e salve.

## Passo a passo

1. No Render, clique em **New > Blueprint** e conecte o GitHub. Dê acesso só ao repositório da loja.
2. Escolha o repositório. O Render lê o `render.yaml` e mostra o que vai criar: `belieze` (a loja) e `belieze-banco`.
3. Preencha o `MP_ACCESS_TOKEN`, confira os valores e confirme. A primeira montagem leva alguns minutos.
4. Abra o serviço `belieze`, entre em **Environment** e copie o valor de `SETUP_CODE`.
5. Abra o endereço da loja com `/admin` no final. Cole o código e crie o e-mail e a senha da dona.

Faça o passo 5 logo. O código só vale enquanto não existe nenhum acesso criado.

## Endereço próprio (.com.br)

1. Registre o endereço no [registro.br](https://registro.br), em nome da dona.
2. No serviço `belieze`, abra **Settings > Custom Domains** e adicione o endereço.
3. O Render mostra o que preencher no DNS. Copie para o DNS do registro.br. O HTTPS é criado sozinho quando o DNS estiver certo.
4. Em **Environment**, adicione `SITE_URL` com o endereço novo, por exemplo `https://www.belieze.com.br`. É para lá que a cliente volta depois de pagar.

## Conferir depois de publicar

- A loja abre no celular e no computador
- A dona entra no painel, troca a foto principal e publica
- A foto nova aparece na loja em outro aparelho
- No painel, a aba **Entrega** está preenchida e publicada
- Uma compra de verdade, de valor baixo, aparece em **Pedidos** como paga. Depois devolva o dinheiro pelo aplicativo do Mercado Pago e veja se o pedido muda para “Dinheiro devolvido”
- A foto continua lá depois de **Manual Deploy > Restart service**

## Proteger as contas

O site está protegido, mas quem entra nestas contas passa por cima dele. Ative a **verificação em duas etapas** em todas:

- GitHub: quem mexe no código muda o site
- Render: guarda os dados das clientes e a chave do pagamento
- Mercado Pago: é onde está o dinheiro
- E-mail da dona: recupera a senha de todas as outras
- registro.br: controla o endereço da loja

Se a chave do Mercado Pago vazar, gere outra no painel de desenvolvedores e troque no Render. Se o celular da dona sumir, troque a senha do painel em **Senha**.

## No dia a dia

- **Atualizar o site:** tudo que entra na `main` do GitHub vai para o ar sozinho.
- **Cópia de segurança:** o Render permite voltar o banco para qualquer momento dos últimos 3 dias. Uma vez por mês, baixe também uma cópia na aba **Recovery** do banco.
- **Esqueceu a senha:** na aba **Shell** do serviço, rode `npm run redefinir-acesso`. Depois abra `/admin` e crie o acesso de novo com o `SETUP_CODE`.
- **Site fora do ar:** veja o motivo na aba **Logs**.
