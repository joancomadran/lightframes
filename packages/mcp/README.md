# lightframes-mcp

Local [MCP](https://modelcontextprotocol.io) server for [Lightframes](https://www.lightframes.si). Claude Desktop, Cursor, and other MCP hosts can open photos on this computer and edit them with the same develop engine as the web app.

The npm package is **not published**. Run it from this repository, or install a Claude Desktop `.mcpb` bundle built from `packages/mcp`.

## Privacy

Originals and exports stay on this computer. The server makes no network requests and has no telemetry.

**Preview images are different.** The `preview` tool returns a small JPEG to the MCP client. That client (Claude Desktop, Cursor, or another host) may send the preview to its AI provider, for example Anthropic. Do not treat a preview as staying only on disk.

Set `LIGHTFRAMES_MCP_NO_PREVIEW=1` to disable `preview`. The model can still use `get_stats` (histogram, clipping, mean luminance, EXIF without GPS).

This warning is also in the server instructions and in the first tool result of each session.

## What v1 can do

- Open JPEG, PNG and WebP files, or a folder of them
- Read stats, apply heuristic auto tone and white balance, sliders, built-in filters, CC0 looks, and user `.xmp` / `.cube` presets
- Undo, batch-apply, and export full-resolution JPEG, PNG or WebP

RAW and HEIC return a clear “not supported yet” error. There is no AI upscale or denoise.

## Run from this repo

Node.js 20 or later.

```bash
cd packages/mcp
npm install
npm run build
node dist/index.js
```

The process speaks MCP over stdio. Hosts launch it; they do not need a terminal session left open.

### Cursor

In Cursor Settings → MCP, add a server, or put this in `.cursor/mcp.json` (use the absolute path on your machine):

```json
{
  "mcpServers": {
    "lightframes": {
      "command": "node",
      "args": ["/absolute/path/to/lightframes/packages/mcp/dist/index.js"]
    }
  }
}
```

To turn previews off:

```json
{
  "mcpServers": {
    "lightframes": {
      "command": "node",
      "args": ["/absolute/path/to/lightframes/packages/mcp/dist/index.js"],
      "env": { "LIGHTFRAMES_MCP_NO_PREVIEW": "1" }
    }
  }
}
```

### Claude Desktop (`claude_desktop_config.json`)

macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`  
Windows: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "lightframes": {
      "command": "node",
      "args": ["/absolute/path/to/lightframes/packages/mcp/dist/index.js"]
    }
  }
}
```

Restart Claude Desktop after saving.

### Claude Desktop `.mcpb` bundle

Build the bundles (macOS arm64 and Windows x64):

```bash
cd packages/mcp
npm install
npm run pack:mcpb
```

That writes:

- `packages/mcp/dist-mcpb/lightframes-mcp-darwin-arm64.mcpb`
- `packages/mcp/dist-mcpb/lightframes-mcp-win32-x64.mcpb`

Install by double-clicking the `.mcpb` file, dropping it on the Claude Desktop window, or using Settings → Extensions → Advanced settings → Install Extension. Pick the file that matches the computer: Apple Silicon Mac, or Windows x64.

The bundle vendors `sharp` and `@napi-rs/canvas` for that platform. Linux users should run `node dist/index.js` from this package; a Linux `.mcpb` is not produced here.

## Tools

| Tool | Role |
| --- | --- |
| `open_image` | Open a file or folder |
| `get_stats` | Histogram, clipping, mean luminance, EXIF without GPS |
| `preview` | ~512 px JPEG as MCP image content |
| `auto_edit` | Heuristic auto white balance, then auto tone |
| `apply_adjustments` | Partial basic `EditParams` (see the tool schema for names and ranges) |
| `apply_preset` | Built-in filter, CC0 look, or `.xmp` / `.cube` path, with intensity 0–100. Stacks on the current edits by default. Pass `reset: true` to clear sliders first, matching the web editor. |
| `list_presets` | Built-in and CC0 preset ids |
| `undo` | Undo the last edit on an image |
| `batch_apply` | Same edit on many images |
| `export` | Full-resolution JPEG, PNG or WebP to a path |

Session state is in memory for the life of the server process.

`apply_preset` adds the preset’s slider, HSL and grading offsets onto the current edits, then applies intensity. That way `auto_edit` followed by a look keeps the auto corrections. The web editor replaces the look instead; pass `reset: true` for that behavior. Rotate, crop and retouch stay as they are either way.

## Develop

```bash
npm run check
npm test
```

`npm test` builds the server, then runs adapter tests, tool tests, and an end-to-end stdio session.
