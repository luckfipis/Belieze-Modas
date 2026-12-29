import { createApp } from './app.js'
import {
  clientIpHeader, database, distDir, mercadoPagoToken, port, production, setupCode, siteUrl, trustProxy,
} from './config.js'
import { openDb } from './db.js'
import { createMercadoPago } from './mercadopago.js'
import { deleteUnpaid } from './orders.js'

const db = await openDb(database)
const payments = createMercadoPago({ token: mercadoPagoToken, siteUrl })
const app = createApp({
  db,
  payments,
  secure: production,
  setupCode,
  requireSetupCode: production,
  trustProxy,
  clientIpHeader,
  siteUrl,
  distDir,
})

// Fora de produção o servidor só atende este computador.
const server = app.listen(port, production ? undefined : '127.0.0.1', (err) => {
  if (err) throw err
  console.log(`Servidor da Belieze na porta ${port}`)
  if (!payments) console.log('Sem a chave do Mercado Pago (MP_ACCESS_TOKEN), a loja não recebe pagamentos.')
})

const cleanUp = () => deleteUnpaid(db).catch((err) => console.error(err))
cleanUp()
setInterval(cleanUp, 24 * 60 * 60 * 1000).unref()

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(async () => {
      await db.close()
      process.exit(0)
    })
    // Ao atualizar o site, dá tempo de terminar uma foto ou publicação em andamento.
    setTimeout(() => server.closeAllConnections(), production ? 10_000 : 0).unref()
  })
}
