// Esqueceu a senha? Apaga o acesso atual; o próximo a abrir o painel cria um novo.
// Fotos, textos e histórico continuam no lugar.
import { database } from './config.js'
import { openDb } from './db.js'

const db = await openDb(database)
await db.query('DELETE FROM admins')
await db.close()
console.log('Acesso apagado. Abra o painel para criar um novo.')
