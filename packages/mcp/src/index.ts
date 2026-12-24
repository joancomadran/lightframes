#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { installCanvasPolyfill } from './polyfill.ts'
import { createLightframesServer } from './server.ts'

installCanvasPolyfill()

serveStdio(() => createLightframesServer())
console.error('lightframes-mcp running on stdio')
