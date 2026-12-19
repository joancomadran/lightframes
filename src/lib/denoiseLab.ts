/*
 * Denoise lab (/lab/denoise): compares two open denoisers before one goes into the editor.
 * Shared by the page and its worker; no onnxruntime import here.
 *
 * nafnet — NAFNet-SIDD width32 (megvii-research, MIT). Trained on SIDD, real camera noise.
 *   ONNX from mlboydaisuke/NAFNet-SIDD-width32-OpenVINO (tf2onnx from the LiteRT export;
 *   fp32 weights despite the file name). Fixed input:
 *     serving_default_args_0           float32 [1, 3, 256, 256]  RGB 0–1
 *     serving_default_output_0_output  float32 [1, 3, 256, 256]
 *
 * scunet — SCUNet color_real_psnr (cszn, Apache-2.0). Blind real-world denoising,
 *   trained on synthetic realistic degradations. ONNX from Heliosoph/scunet-onnx,
 *   weights in a separate .data file. Any size divisible by 8:
 *     image     float32 [1, 3, H, W]  RGB 0–1
 *     denoised  float32 [1, 3, H, W]
 *
 * Both are pinned to a Hugging Face revision and checked against a SHA-256.
 */

export type LabModelId = 'nafnet' | 'scunet'
export type LabBackend = 'webgpu' | 'wasm'

export type LabFile = { url: string; sha256: string; bytes: number }

export type LabModel = {
  id: LabModelId
  name: string
  license: string
  licenseUrl: string
  sourceUrl: string
  trainedOn: string
  input: string
  output: string
  model: LabFile
  /** External weights, for exports that keep them beside the graph. */
  data?: LabFile & { path: string }
}

const NAFNET_REV = 'https://huggingface.co/mlboydaisuke/NAFNet-SIDD-width32-OpenVINO/resolve/ccea65867e9e54460335054c81eea25524edac4d'
const SCUNET_REV = 'https://huggingface.co/Heliosoph/scunet-onnx/resolve/6d11417ee2fbcc73783c502a238ac115097754fe'

export const LAB_MODELS: Record<LabModelId, LabModel> = {
  nafnet: {
    id: 'nafnet',
    name: 'NAFNet-SIDD width32',
    license: 'MIT',
    licenseUrl: 'https://github.com/megvii-research/NAFNet/blob/main/LICENSE',
    sourceUrl: 'https://github.com/megvii-research/NAFNet',
    trainedOn: 'SIDD: ruido real de cámara',
    input: 'serving_default_args_0',
    output: 'serving_default_output_0_output',
    model: {
      url: `${NAFNET_REV}/nafnet_sidd_width32_fp16.onnx`,
      sha256: 'a9ca266868fad47ce1d19ae2677809e8e69a3c131afbe54ba24c431fe0dc069a',
      bytes: 123_972_868,
    },
  },
  scunet: {
    id: 'scunet',
    name: 'SCUNet real PSNR',
    license: 'Apache-2.0',
    licenseUrl: 'https://github.com/cszn/SCUNet/blob/main/LICENSE',
    sourceUrl: 'https://github.com/cszn/SCUNet',
    trainedOn: 'Degradaciones sintéticas realistas, a ciegas',
    input: 'image',
    output: 'denoised',
    model: {
      url: `${SCUNET_REV}/scunet_color_real_psnr.onnx`,
      sha256: '231be201ab413dbc999d7951caa9844846b93a12a40a41e037d6b5888ed4e88c',
      bytes: 3_798_678,
    },
    data: {
      path: 'scunet_color_real_psnr.onnx.data',
      url: `${SCUNET_REV}/scunet_color_real_psnr.onnx.data`,
      sha256: '98825ea1210b641c71e5f052f582c70c49fd44b35387ebe2c034268c17df3feb',
      bytes: 73_138_176,
    },
  },
}

/** Both models see the same 256 px tiles, so their timings compare like for like. */
export const LAB_TILE = 256
/**
 * Tiles for phones (SCUNet only: NAFNet's input is fixed at 256). Measured with ONNX Runtime
 * WASM, the page's worker peaks near 1.2 GB on 256 px tiles and near 0.7 GB on 128 px ones,
 * at about a third more time per photo for the larger overlap.
 */
export const LAB_TILE_SMALL = 128
/** Overlap kept out of each tile's result, so tile edges never show as seams. */
export const LAB_PAD = 16

/** Tile origins along one axis: every TILE − 2·PAD, the last one flush with the end. */
export function labTileStarts(length: number, tile = LAB_TILE, pad = LAB_PAD): number[] {
  if (length <= tile) return [0]
  const starts: number[] = []
  for (let pos = 0; pos + tile < length; pos += tile - 2 * pad) starts.push(pos)
  starts.push(length - tile)
  return starts
}

export type LabRequest =
  | { kind: 'load'; model: LabModelId; backend: LabBackend }
  | {
      kind: 'run'
      id: number
      model: LabModelId
      backend: LabBackend
      /** Interleaved RGBA; alpha is copied through. */
      rgba: Uint8ClampedArray<ArrayBuffer>
      width: number
      height: number
      /** Tile side, a multiple of 8. Defaults to LAB_TILE. */
      tile?: number
    }

export type LabReply =
  | { kind: 'progress'; model: LabModelId; loaded: number; total: number }
  /** Where the worker is. The page stores it, so a crash shows the last step after the reload. */
  | { kind: 'trace'; model: LabModelId; step: string }
  | { kind: 'ready'; model: LabModelId; backend: LabBackend; loadMs: number }
  | { kind: 'step'; id: number; done: number; total: number }
  | {
      kind: 'result'
      id: number
      model: LabModelId
      backend: LabBackend
      data: Uint8ClampedArray<ArrayBuffer>
      ms: number
      tiles: number
    }
  | { kind: 'error'; id: number | null; model: LabModelId; message: string }
