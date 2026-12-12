import { createApp } from './app.js'
import {
  clientIpHeader, database, distDir, mercadoPagoToken, port, production, setupCode, siteUrl, trustProxy,
} from './config.js'
import { openDb } from './db.js'
import { createMercadoPago } from './mercadopago.js'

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
  distDir,
})

// Fora de produção o servidor só atende este computador.
const server = app.listen(port, production ? undefined : '127.0.0.1', (err) => {
  if (err) throw err
  console.log(`Servidor da Belieze na porta ${port}`)
  if (!payments) console.log('Sem a chave do Mercado Pago (MP_ACCESS_TOKEN), a loja não recebe pagamentos.')
})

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
