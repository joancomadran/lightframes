import { register } from 'node:module'

register('../../../scripts/ts-resolve-hook.mjs', import.meta.url)
register('./json-import-hook.mjs', import.meta.url)
