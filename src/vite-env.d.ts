/// <reference types="vite/client" />

declare const __LIGHTFRAMES_BUILD_ID__: string
declare const __LIGHTFRAMES_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_ADS_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
