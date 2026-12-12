import { canDeliver, DELIVERY_FIELDS } from '../../shared/checkout.js'
import Field from './Field'
import PriceField from './PriceField'

export default function DeliveryForm({ delivery, edit }) {
  const { ship, price, freeFrom, days, pickup, pickupInfo } = delivery

  return (
    <section>
      <h1>Entrega</h1>
      <p>Marque como a cliente pode receber as peças. Pode marcar as duas.</p>
      {!canDeliver(delivery) && <p className="adm-notice">Enquanto nada estiver marcado, ninguém consegue comprar no site.</p>}

      <h2>Entrega em casa</h2>
      <label className="adm-check">
        <input type="checkbox" checked={ship} onChange={(e) => edit({ ship: e.target.checked })} />
        Entregar no endereço da cliente
      </label>
      {ship && (
        <>
          <PriceField
            label="Valor da entrega"
            hint="O mesmo valor para o Brasil todo. Vazio = entrega grátis."
            value={price}
            onChange={(value) => edit({ price: value })}
          />
          <PriceField
            label="Grátis a partir de"
            hint="Compras deste valor para cima não pagam entrega. Vazio = sempre cobra."
            value={freeFrom}
            onChange={(value) => edit({ freeFrom: value })}
          />
          <Field field={DELIVERY_FIELDS.days} value={days} onChange={(value) => edit({ days: value })} />
          <p className="adm-hint">Exemplo: “Chega em 5 a 10 dias úteis.”</p>
        </>
      )}

      <h2>Retirada</h2>
      <label className="adm-check">
        <input type="checkbox" checked={pickup} onChange={(e) => edit({ pickup: e.target.checked })} />
        Retirar na loja, sem custo
      </label>
      {pickup && (
        <Field field={DELIVERY_FIELDS.pickupInfo} value={pickupInfo} onChange={(value) => edit({ pickupInfo: value })} />
      )}
    </section>
  )
}
