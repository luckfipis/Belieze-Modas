import { randomBytes } from 'node:crypto'

// Diz ao navegador de onde a página pode carregar coisas. Se alguém conseguir colocar
// um script no site, ele não roda: só roda o que é nosso ou tem o código desta resposta.
const csp = (nonce) =>
  [
    "default-src 'self'",
    `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ''}`,
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://viacep.com.br", // busca de endereço pelo CEP
    "frame-ancestors 'self'", // a prévia do painel abre a loja em um quadro
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ')

export function protectHeaders(secure) {
  return (req, res, next) => {
    res.set({
      'Content-Security-Policy': csp(),
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'same-origin', // o endereço do pedido não vai para outros sites
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      ...(secure && { 'Strict-Transport-Security': 'max-age=31536000' }),
    })
    next()
  }
}

// Libera um único script dentro da página. Devolve o código que vai nele.
export function allowInlineScript(res) {
  const nonce = randomBytes(16).toString('base64')
  res.set('Content-Security-Policy', csp(nonce))
  return nonce
}

// Outro site não pode mandar nada para cá usando a sessão da dona da loja.
export function refuseOtherSites(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next()
  const { origin, host } = req.headers
  const other = origin !== undefined && (!URL.canParse(origin) || new URL(origin).host !== host)
  if (other || req.headers['sec-fetch-site'] === 'cross-site') {
    return res.status(403).json({ error: 'Pedido recusado. Abra a loja direto pelo endereço dela.' })
  }
  next()
}

// Caracteres que não aparecem na tela: o nulo derruba o banco, e os de direção embaralham
// um texto para enganar quem lê. Vale para todo texto que chega ao servidor.
const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​‎‏‪-‮⁦-⁩﻿]/g
export const cleanJson = (key, value) => (typeof value === 'string' ? value.toWellFormed().replace(INVISIBLE, '') : value)

export const MIN_PASSWORD = 10
const COMMON = ['', 'senha', 'password', 'admin', 'administrador', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'abc', 'abcdefghij', 'iloveyou', 'teamo', 'brasil', 'belieze', 'loja', 'lojabelieze', 'belieze loja', 'mudar', 'teste', 'flamengo', 'corinthians', 'deus', 'deusefiel', 'jesus']

// Devolve a frase com o problema, ou null se a senha serve.
export function passwordProblem(password, email) {
  if (password.length < MIN_PASSWORD) return `A senha precisa ter pelo menos ${MIN_PASSWORD} letras ou números.`
  if (password.length > 200) return 'A senha pode ter no máximo 200 letras.'
  const lower = password.toLowerCase()
  // "Belieze2026!" vira "belieze": palavra comum com números no fim é a primeira coisa que tentam.
  const word = lower.replace(/^[^a-z]+|[^a-z]+$/g, '')
  const [user] = email.toLowerCase().split('@')
  if (COMMON.includes(word) || word === user || lower === email.toLowerCase() || new Set(lower).size < 5) {
    return 'Essa senha é fácil de adivinhar. Junte três ou quatro palavras sem ligação entre elas.'
  }
  return null
}
