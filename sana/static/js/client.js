let token
export async function api(path, method='GET', data={}) {
  const options = {method}
  if (method !== 'GET') {
    options.headers = {'Content-Type':'application/json','X-CSRF-Token':token}
    options.body = JSON.stringify(data)
  }
  const result = await fetch('/api/'+path, options)
  const json = await result.json()
  if (!result.ok) throw new Error(json.error)
  if (json.csrf) token = json.csrf
  return json
}
