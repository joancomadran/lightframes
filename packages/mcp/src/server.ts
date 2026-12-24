import { McpServer } from '@modelcontextprotocol/server'
import { PRIVACY_WARNING, SERVER_DESCRIPTION, previewsDisabled } from './privacy.ts'
import {
  applyAdjustmentsSchema,
  applyPresetSchema,
  autoEditSchema,
  batchApplySchema,
  exportSchema,
  openImageSchema,
  previewSchema,
  statsSchema,
  undoSchema,
} from './schema.ts'
import { LightframesTools } from './tools.ts'

export function createLightframesServer(tools = new LightframesTools()): McpServer {
  const previewNote = previewsDisabled()
    ? ' Previews are disabled (LIGHTFRAMES_MCP_NO_PREVIEW); use get_stats.'
    : ' Call preview to see a ~512 px JPEG; that image is sent to the AI provider.'

  const server = new McpServer(
    {
      name: 'lightframes-mcp',
      version: '0.1.0',
      description: SERVER_DESCRIPTION,
    },
    {
      instructions:
        `${PRIVACY_WARNING}${previewNote} ` +
        'Open a JPEG, PNG or WebP with open_image. RAW and HEIC are not supported yet. ' +
        'Use get_stats, auto_edit, apply_adjustments, apply_preset, undo, batch_apply and export. ' +
        'apply_preset stacks on the current edits by default, so auto_edit then a preset keeps the auto corrections. Pass reset true to start from default sliders first. ' +
        'Edits stay in memory until export writes a new file. Originals are never overwritten unless export path equals the source.',
    },
  )

  server.registerTool(
    'open_image',
    {
      description: 'Open a JPEG, PNG or WebP file, or every supported image in a folder. RAW and HEIC return a clear error.',
      inputSchema: openImageSchema,
    },
    async ({ path }) => tools.openImage(path),
  )

  server.registerTool(
    'get_stats',
    {
      description:
        'Histogram, clipping, mean luminance and EXIF without GPS for the current edit. Safe to use when previews are disabled.',
      inputSchema: statsSchema,
    },
    async ({ image }) => tools.getStats(image),
  )

  server.registerTool(
    'preview',
    {
      description: previewsDisabled()
        ? 'Disabled: LIGHTFRAMES_MCP_NO_PREVIEW is set. Use get_stats. Preview images would be sent to the AI provider.'
        : 'Return a JPEG preview of about 512 px on the long edge. The image is sent to the AI client and may leave this computer.',
      inputSchema: previewSchema,
    },
    async ({ image }) => tools.preview(image),
  )

  server.registerTool(
    'auto_edit',
    {
      description: 'Apply Lightframes heuristic auto white balance, then auto tone, to the open image.',
      inputSchema: autoEditSchema,
    },
    async ({ image }) => tools.autoEdit(image),
  )

  server.registerTool(
    'apply_adjustments',
    {
      description:
        'Apply a partial set of Lightframes basic sliders. Names and ranges match EDIT_SLIDERS in the web editor.',
      inputSchema: applyAdjustmentsSchema,
    },
    async (args) => tools.applyAdjustments(args as Record<string, unknown>),
  )

  server.registerTool(
    'apply_preset',
    {
      description:
        'Apply a built-in filter, a CC0 look, or a user .xmp / .cube file. intensity is 0–100 (default 100). Stacks on the current edits unless reset is true.',
      inputSchema: applyPresetSchema,
    },
    async (args) => tools.applyPreset(args),
  )

  server.registerTool(
    'list_presets',
    {
      description: 'List the 25 built-in filters and 8 CC0 looks shipped with Lightframes.',
      inputSchema: {},
    },
    async () => tools.listPresets(),
  )

  server.registerTool(
    'undo',
    {
      description: 'Undo the last edit on an open image.',
      inputSchema: undoSchema,
    },
    async ({ image }) => tools.undo(image),
  )

  server.registerTool(
    'batch_apply',
    {
      description: 'Apply the same auto edit, adjustments and/or preset to many images.',
      inputSchema: batchApplySchema,
    },
    async (args) => tools.batchApply(args),
  )

  server.registerTool(
    'export',
    {
      description: 'Develop the current edit at full resolution and write JPEG, PNG or WebP to a path.',
      inputSchema: exportSchema,
    },
    async (args) => tools.exportImage(args),
  )

  return server
}
