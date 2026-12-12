// Pedidos da loja ao servidor. Toda falha vira um Error com uma frase pronta para mostrar na tela.
export async function shopApi(method, path, body) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new Error('Sem conexão. Confira a internet e tente de novo.')
  }
  const data = await res.json().catch(() => null)
  if (res.ok && data) return data
  const error = new Error(data?.error ?? 'A loja não respondeu. Tente de novo em instantes.')
  return Promise.reject(Object.assign(error, { status: res.status, field: data?.field, reload: data?.reload }))
}
