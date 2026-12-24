import { createCanvas, ImageData as NapiImageData } from '@napi-rs/canvas'

/**
 * The web engine draws through `document.createElement('canvas')` and `ImageData`.
 * Node has neither, so this installs the same APIs from @napi-rs/canvas.
 */
export function installCanvasPolyfill(): void {
  const g = globalThis as typeof globalThis & {
    ImageData?: typeof ImageData
    document?: Document
  }

  if (typeof g.ImageData !== 'function') {
    g.ImageData = NapiImageData as unknown as typeof ImageData
  }

  if (typeof g.document === 'undefined') {
    g.document = {
      createElement(tag: string) {
        if (tag !== 'canvas') {
          throw new Error(`Lightframes MCP only polyfills canvas elements, not <${tag}>`)
        }
        return createCanvas(1, 1) as unknown as HTMLCanvasElement
      },
    } as unknown as Document
  }
}

export function createRasterCanvas(width: number, height: number) {
  return createCanvas(Math.max(1, width), Math.max(1, height))
}
