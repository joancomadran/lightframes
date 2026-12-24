/** Shown in the README, server instructions, and the first tool result of each session. */
export const PRIVACY_WARNING =
  'Lightframes MCP edits photos on this computer. Originals and exports stay on disk. ' +
  'Preview images are returned to the connected AI client and may be sent to that provider ' +
  '(for example Anthropic or Cursor). Set LIGHTFRAMES_MCP_NO_PREVIEW=1 to disable previews ' +
  'and work from stats only. This server makes no network requests and has no telemetry.'

export const SERVER_DESCRIPTION =
  'Edit local JPEG, PNG and WebP photos with the Lightframes engine. ' + PRIVACY_WARNING

export function previewsDisabled(): boolean {
  const value = process.env.LIGHTFRAMES_MCP_NO_PREVIEW
  return value === '1' || value === 'true' || value === 'TRUE'
}
