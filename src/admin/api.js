// Toda falha vira um Error com uma frase pronta para mostrar na tela.
export async function api(method, path, body) {
  const isFile = body instanceof Blob
  let res
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      headers: body ? { 'Content-Type': isFile ? body.type : 'application/json' } : undefined,
      body: isFile || !body ? body : JSON.stringify(body),
    })
  } catch {
    throw new Error('Sem conexão com o site. Confira a internet e tente de novo.')
  }
  if (res.status === 204) return null

  const data = await res.json().catch(() => null)
  if (res.ok && data) return data
  const error = new Error(data?.error ?? 'O site não respondeu. Tente de novo em instantes.')
  error.status = res.status
  throw error
}
