// Impide que una previsualización abierta con otra configuración contacte con servicios externos.
export async function localOnly(context, port) {
  // Supabase usa fetch. No usar context.route: interfiere con la caché offline de WebKit.
  await context.addInitScript((origin) => {
    const request = window.fetch.bind(window)
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      if (url.origin !== origin)
        return Promise.reject(new Error('Solo se permite el servidor local'))
      return request(input, init)
    }
  }, `http://localhost:${port}`)
}
