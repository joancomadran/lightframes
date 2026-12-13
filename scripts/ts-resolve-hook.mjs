/**
 * Resolve extensionless imports in src/*.ts when the result stills script
 * loads the editor's own modules under node --experimental-strip-types.
 * Relative `.js` imports in api/ (the name Vercel's compiled output uses) fall back to the `.ts` source.
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && specifier.endsWith('.js')) {
    try {
      return await nextResolve(specifier, context)
    } catch {
      return nextResolve(`${specifier.slice(0, -3)}.ts`, context)
    }
  }
  if ((specifier.startsWith('.') || specifier.startsWith('/')) && !/\.(?:js|mjs|cjs|ts|json|node|wasm)$/.test(specifier)) {
    try {
      return await nextResolve(`${specifier}.ts`, context)
    } catch {
      return nextResolve(`${specifier}.js`, context)
    }
  }
  return nextResolve(specifier, context)
}
