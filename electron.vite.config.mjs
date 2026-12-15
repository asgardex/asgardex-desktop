import path from 'path'

import inject from '@rollup/plugin-inject'
import typescript from '@rollup/plugin-typescript'
import react from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin, loadEnv } from 'electron-vite'
import simpleGit from 'simple-git'
import svgr from 'vite-plugin-svgr'
import wasm from 'vite-plugin-wasm'

import pkg from './package.json'

const git = simpleGit()

/**
 * Content Security Policy for the renderer: what the app page may load and run.
 * Production gets it as a <meta> tag (the page is a file:// URL, which has no response
 * headers to carry one) and it is enforced. Dev gets it plus DEV_CSP_EXTRA as a
 * Content-Security-Policy-Report-Only header (src/main/electron.ts): violations are only
 * logged in the DevTools console, nothing is blocked.
 */
const CSP = {
  'default-src': ["'none'"],
  // Bundled modules only; WebAssembly (Cardano, XRP mpt, hash-wasm) needs wasm-unsafe-eval. No eval, no remote script.
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  // Inline styles: lightweight-charts injects the TradingView attribution logo's <style>.
  'style-src': ["'self'", "'unsafe-inline'"],
  // Token, pool and provider logos come from many https hosts.
  'img-src': ["'self'", 'data:', 'https:'],
  'font-src': ["'self'", 'data:'],
  // Users point the app at their own nodes and RPCs, often plain http(s) on a LAN address
  // (e.g. http://192.168.x.x), so no host list and no https-only rule. 'self' covers the
  // local .wasm fetches.
  'connect-src': ["'self'", 'https:', 'wss:', 'http:', 'ws:'],
  'worker-src': ["'none'"],
  'frame-src': ["'none'"],
  'media-src': ["'none'"],
  'manifest-src': ["'none'"],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"]
}

/** What the Vite dev server and HMR add on top of CSP. */
const DEV_CSP_EXTRA = (port) => ({
  // React Refresh injects an inline module preamble.
  'script-src': ["'unsafe-inline'", `http://localhost:${port}`],
  'img-src': ['blob:', `http://localhost:${port}`],
  'connect-src': [`ws://localhost:${port}`],
  'worker-src': ['blob:']
})

const toCsp = (directives) =>
  Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ')

const withExtra = (base, extra) =>
  Object.fromEntries(
    Object.entries(base).map(([name, sources]) => {
      const added = extra[name] ?? []
      const kept = added.length ? sources.filter((s) => s !== "'none'") : sources
      return [name, [...kept, ...added]]
    })
  )

/**
 * Production builds only: add the CSP <meta> straight after <meta charset>, before any
 * script or stylesheet, so it covers all of them. (Charset stays first: it must sit in
 * the first 1024 bytes of the page.)
 */
const CHARSET_META = '<meta charset="utf-8" />'
const cspMetaPlugin = () => ({
  name: 'asgardex-csp-meta',
  apply: 'build',
  transformIndexHtml: (html) => {
    if (!html.includes(CHARSET_META)) throw new Error(`asgardex-csp-meta: ${CHARSET_META} not found in index.html`)
    return html.replace(
      CHARSET_META,
      `${CHARSET_META}\n    <meta http-equiv="Content-Security-Policy" content="${toCsp(CSP)}" />`
    )
  }
})

export default defineConfig(async ({ mode }) => {
  const commitHash = (await git.revparse(['--short', 'HEAD'])).trim()
  // VITE_PORT (.env or shell) is the one setting for the dev port: the dev server listens
  // on it and the main process (`PORT` in src/main/electron.ts) loads the window from it.
  const devPort = Number(loadEnv(mode).VITE_PORT) || 3000
  return {
    main: {
      build: {
        sourcemap: mode === 'development',
        outDir: 'build/main',
        lib: { entry: 'src/main/electron.ts' }
      },
      resolve: {
        extensions: ['.ts', '.js']
      },
      plugins: [
        typescript({ tsconfig: './tsconfig.main.json', outDir: 'build/main' }),
        externalizeDepsPlugin({
          include: ['@ledgerhq/hw-transport-node-hid-singleton', '@ledgerhq/hw-transport', 'node-hid', 'usb'],
          // ESM-only packages: bundle them so the CommonJS main build never require()s ESM.
          exclude: ['electron-debug', 'electron-is-dev']
        })
      ],
      define: {
        $COMMIT_HASH: JSON.stringify(commitHash || 'dev'),
        $VERSION: JSON.stringify(pkg.version),
        $IS_DEV: JSON.stringify(process.env.NODE_ENV !== 'production'),
        $RENDERER_DEV_CSP: JSON.stringify(toCsp(withExtra(CSP, DEV_CSP_EXTRA(devPort))))
      }
    },

    preload: {
      build: {
        lib: { entry: 'src/main/preload.ts' },
        outDir: 'build/preload',
        sourcemap: mode === 'development'
      },
      plugins: [externalizeDepsPlugin()],
      resolve: {
        extensions: ['.ts', '.js']
      }
    },

    renderer: {
      input: 'src/renderer/index.html',
      assetsInclude: ['**/*.wasm'],
      build: {
        sourcemap: mode === 'development',
        outDir: 'build/renderer',
        rollupOptions: {
          output: {
            manualChunks: {
              vendor: ['react', 'react-dom', 'react-router-dom'],
              crypto: ['crypto-browserify', 'stream-browserify', 'readable-stream']
            }
          },
          plugins: [
            inject({
              Buffer: ['buffer', 'Buffer']
            })
          ]
        },
        commonjsOptions: {
          transformMixedEsModules: true,
          include: [/node_modules/, /@xchainjs\/zcash-js/]
        }
      },
      resolve: {
        // NOTE: `crypto-browserify` and its deps `pbkdf2` / `browserify-sign` are
        // version-pinned in package.json → resolutions. Newer releases pull a
        // readable-stream 2.x build that crashes this renderer bundle at runtime
        // ("Cannot read properties of undefined (reading 'slice')"). `yarn build`
        // passes regardless, so launch `yarn dev` and confirm the app loads before
        // bumping these. See PR #1082.
        alias: {
          process: 'process/browser',
          stream: 'stream-browserify',
          crypto: 'crypto-browserify',
          assert: 'assert',
          path: path.resolve(__dirname, 'empty.js'),
          url: path.resolve(__dirname, 'empty.js'),
          https: path.resolve(__dirname, 'empty.js'),
          http: path.resolve(__dirname, 'empty.js'),
          zlib: path.resolve(__dirname, 'empty.js'),
          fs: path.resolve(__dirname, 'empty.js')
        }
      },
      optimizeDeps: {
        include: [
          'process',
          'buffer',
          'assert',
          '@xchainjs/zcash-js',
          // The swap screen loads the aggregator lazily. Pre-bundle it so the first
          // quote does not re-optimize deps and reload the page.
          '@xchainjs/xchain-aggregator'
        ],
        esbuildOptions: {
          inject: ['./src/shims/buffer-shim.js']
        }
      },
      plugins: [cspMetaPlugin(), wasm(), react(), svgr(), typescript({ outDir: 'build/renderer' })],
      define: {
        'process.env': {}, // TODO: Fix from xchain
        global: 'globalThis',
        $COMMIT_HASH: JSON.stringify(commitHash || 'dev'),
        $VERSION: JSON.stringify(pkg.version),
        $IS_DEV: JSON.stringify(process.env.NODE_ENV !== 'production'),
        $LOG_LEVEL: JSON.stringify(process.env.VITE_LOG_LEVEL || '')
      },
      server: {
        port: devPort,
        // Fail if the port is taken instead of moving to the next one, which would leave
        // Electron loading whatever else is listening on VITE_PORT.
        strictPort: true,
        host: true,
        watch: {
          ignored: ['**/.trunk/**', '**/docs/**', '**/logs/**']
        }
      }
    }
  }
})
