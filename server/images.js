import sharp from 'sharp'

const FORMATS = ['jpeg', 'png', 'webp']

let queue = Promise.resolve()

// Uma foto por vez: várias fotos grandes juntas estouram a memória de uma hospedagem pequena.
export function prepareImage(input) {
  const result = queue.then(() => convert(input))
  queue = result.catch(() => {})
  return result
}

// Recebe a foto como saiu do celular e devolve uma versão leve, na posição certa
// e sem os dados de localização que o aparelho grava no arquivo.
async function convert(input) {
  const { format } = await sharp(input).metadata()
  if (!FORMATS.includes(format)) throw new Error(`Formato não aceito: ${format}`)

  const data = await sharp(input, { autoOrient: true, limitInputPixels: 100_000_000 })
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer()

  const small = await sharp(data).resize({ width: 800, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer()

  return { data, small, tone: await toneFor(data) }
}

// O logo fica por cima do topo da foto: topo claro pede logo escuro e vice-versa.
async function toneFor(data) {
  const { width, height } = await sharp(data).metadata()
  const top = await sharp(data)
    .extract({ left: 0, top: 0, width, height: Math.max(1, Math.round(height * 0.15)) })
    .flatten({ background: '#fff' })
    .greyscale()
    .toBuffer()
  const { channels } = await sharp(top).stats()
  return channels[0].mean > 110 ? 'dark' : 'light'
}
