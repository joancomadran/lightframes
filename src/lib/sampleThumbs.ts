/**
 * Small WebP thumbnails of the demo photos in public/samples/thumbs (uncropped, a few KB each).
 * The empty state shows these; opening a sample still fetches the full JPEG.
 * Regenerate with `node scripts/build-sample-thumbs.mjs` when a sample changes.
 */
export function sampleThumb(file: string): string {
  return `/samples/thumbs/${file.replace(/\.jpg$/, '.webp')}`
}
