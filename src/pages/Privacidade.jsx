import { useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'

export default function Privacidade() {
  const { info } = useSite()
  useTitle('Privacidade')

  return (
    <div className="page-top empty prose">
      <h1>Privacidade</h1>
      <p>Para olhar a loja você não precisa informar nada. Só pedimos seus dados na hora da compra.</p>

      <h2>O que pedimos</h2>
      <p>
        Nome, e-mail, celular e CPF. Se for entrega, também o endereço. Usamos isso para cobrar, enviar o pedido e falar
        com você sobre ele.
      </p>

      <h2>Quem mais recebe</h2>
      <p>
        O Mercado Pago recebe os dados do pagamento, e é na página dele que você digita o cartão. A loja não vê o número.
        Quem faz a entrega recebe seu nome e endereço. O CEP é consultado no ViaCEP para preencher a rua, e as letras do
        site são carregadas do Google.
      </p>

      <h2>Por quanto tempo</h2>
      <p>Pedido que não foi pago é apagado depois de 30 dias, com os seus dados. Os pagos ficam guardados.</p>

      <h2>No seu aparelho</h2>
      <p>A sacola e o último pedido ficam salvos no seu navegador. Não usamos cookies de propaganda.</p>

      <h2>Ver, corrigir ou apagar</h2>
      <p>
        {info.email ? (
          <>
            Escreva para <a className="link-underline" href={`mailto:${info.email}`}>{info.email}</a>.
          </>
        ) : (
          'Fale com a loja.'
        )}{' '}
        Às vezes a lei obriga a guardar parte dos dados de uma venda. Se for o seu caso, a loja explica.
      </p>
    </div>
  )
}
