/** Node requires `with { type: 'json' }` for JSON modules; the web app does not use that attribute. */
export async function load(url, context, nextLoad) {
  if (url.endsWith('.json')) {
    return nextLoad(url, { ...context, importAttributes: { type: 'json' } })
  }
  return nextLoad(url, context)
}
