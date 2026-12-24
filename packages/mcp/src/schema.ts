import * as z from 'zod/v4'
import { EDIT_SLIDERS } from '../../../src/types/edits.ts'

const sliderFields = Object.fromEntries(
  EDIT_SLIDERS.map((slider) => [
    slider.key,
    z
      .number()
      .min(slider.min)
      .max(slider.max)
      .optional()
      .describe(`${slider.label}: ${slider.min} to ${slider.max}, step ${slider.step}`),
  ]),
)

export const imageRefSchema = {
  image: z
    .string()
    .optional()
    .describe('Open image id (img_1) or path. Defaults to the active image.'),
}

export const openImageSchema = z.object({
  path: z.string().describe('Absolute or relative path to a JPEG, PNG or WebP file, or a folder of them.'),
})

export const applyAdjustmentsSchema = z.object({
  ...imageRefSchema,
  ...sliderFields,
  rotate: z
    .union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
    .optional()
    .describe('Clockwise rotation in 90 degree steps.'),
})

export const applyPresetSchema = z.object({
  ...imageRefSchema,
  id: z
    .string()
    .optional()
    .describe('Built-in id or name, for example builtin:vintage, vintage, freepack:coastal-mist.'),
  path: z.string().optional().describe('Path to a user .xmp or .cube preset file.'),
  intensity: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe('Preset strength from 0 to 100. Default 100.'),
  reset: z
    .boolean()
    .optional()
    .describe(
      'If true, clear current slider and look edits before applying the preset. Default false: stack the preset on the current edits so auto_edit corrections stay.',
    ),
})

export const batchApplySchema = z.object({
  images: z
    .array(z.string())
    .optional()
    .describe('Open image ids or file paths. Defaults to every open image.'),
  adjustments: applyAdjustmentsSchema.omit({ image: true }).optional(),
  preset: applyPresetSchema.omit({ image: true }).optional(),
  auto_edit: z.boolean().optional().describe('Run heuristic auto tone and white balance on each image.'),
})

export const exportSchema = z.object({
  ...imageRefSchema,
  path: z.string().describe('Destination file path. Parent folders are created if needed.'),
  format: z.enum(['jpeg', 'png', 'webp']).optional().describe('Output format. Default jpeg.'),
  quality: z
    .number()
    .min(1)
    .max(100)
    .optional()
    .describe('JPEG/WebP quality from 1 to 100. Default 92. Ignored for PNG.'),
})

export const previewSchema = z.object({
  ...imageRefSchema,
})

export const statsSchema = z.object({
  ...imageRefSchema,
})

export const autoEditSchema = z.object({
  ...imageRefSchema,
})

export const undoSchema = z.object({
  ...imageRefSchema,
})
