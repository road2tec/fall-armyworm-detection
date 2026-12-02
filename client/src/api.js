const tok = () => { try { return localStorage.getItem('token') } catch { return null } }
export const hasToken = () => !!tok()
export const setToken = (t) => { try { t ? localStorage.setItem('token', t) : localStorage.removeItem('token') } catch {} }

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  if (tok()) headers.Authorization = 'Bearer ' + tok()
  if (body) headers['Content-Type'] = 'application/json'
  let res
  try { res = await fetch('/api' + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) }) }
  catch { throw new Error('network') }
  if (res.status === 401 && tok()) { setToken(null); location.href = '/login' }
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('json') ? await res.json() : res
  if (!res.ok) throw new Error(data.error || data.detail || 'default')
  return data
}
export async function blobUrl(path) {
  const res = await fetch('/api' + path, { headers: { Authorization: 'Bearer ' + tok() } })
  if (!res.ok) throw new Error('default')
  return URL.createObjectURL(await res.blob())
}
export async function download(path, filename) {
  const u = await blobUrl(path); const a = document.createElement('a'); a.href = u; a.download = filename; a.click()
}
