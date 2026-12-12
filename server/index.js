import { createApp } from './app.js'
import { clientIpHeader, database, distDir, port, production, setupCode, trustProxy } from './config.js'
import { openDb } from './db.js'

const db = await openDb(database)
const app = createApp({
  db,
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
