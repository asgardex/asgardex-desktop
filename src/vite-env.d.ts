declare module '*.svg?url' {
  const src: string
  export default src
}
declare module '*.svg?react' {
  import * as React from 'react'

  const ReactComponent: React.FunctionComponent<React.SVGProps<SVGSVGElement>>
  export { ReactComponent }
  export default ReactComponent
}

declare module '*.svg' {
  const src: string
  export default src
}

declare module '*.png' {
  const src: string
  export default src
}

declare const $COMMIT_HASH: string
declare const $VERSION: string
declare const $IS_DEV: boolean
/** Renderer CSP plus dev-server additions, sent report-only in dev (electron.vite.config.mjs). */
declare const $RENDERER_DEV_CSP: string
declare const $LOG_LEVEL: string

interface ImportMetaEnv {
  [key: `VITE_${string}`]: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
