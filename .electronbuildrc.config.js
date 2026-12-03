module.exports = {
  // Reverse-DNS id for Flathub verification under asgardex.com
  // (token: https://asgardex.com/.well-known/org.flathub.VerifiedApps.txt)
  appId: 'com.asgardex.Asgardex',
  productName: 'ASGARDEX',
  copyright: 'Copyright © 2025 ${author}',

  files: [
    'resources/icon.png',
    'src/renderer/assets/svg/coin-*.svg',
    'build/main/**/*',
    'build/renderer/**/*',
    'build/preload/**/*',
    'node_modules/**/*',
    'package.json'
  ],
  afterSign: 'scripts/notarize.js',
  directories: {
    buildResources: 'resources',
    output: 'release'
  },
  mac: {
    artifactName: '${productName}-${version}-${os}-${env.OS_VERSION_SUFFIX}.${ext}',
    target: ['dmg'],
    category: 'public.app-category.finance',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'resources/mac/entitlements.mac.plist',
    entitlementsInherit: 'resources/mac/entitlements.mac.plist',
    notarize: false // Explicitly disable built-in notarization (we use afterSign instead)
  },
  dmg: {
    contents: [
      {
        x: 130,
        y: 220
      },
      {
        x: 410,
        y: 220,
        type: 'link',
        path: '/Applications'
      }
    ]
  },
  win: {
    artifactName: '${productName}-${version}-${os}.${ext}',
    target: [
      {
        target: 'nsis',
        arch: ['x64']
      }
    ]
  },
  // Keep Windows uninstall/upgrade identity after appId rename for Flathub
  // (org.thorchain.asgardex → com.asgardex.Asgardex). electron-builder defaults
  // APP_GUID to UUID.v5(appId, NSIS namespace); pin the pre-rename value so NSIS
  // replaces the existing install instead of installing side-by-side.
  // UUID.v5("org.thorchain.asgardex", "50e065bc-3134-11e6-9bab-38c9862bdaf3")
  nsis: {
    guid: '5bcaf717-02bc-561e-bd5c-5ecf0e404bb5'
  },
  linux: {
    artifactName: '${productName}-${version}-${os}.${ext}',
    category: 'Finance',
    packageCategory: 'wallet',
    target: [
      {
        target: 'deb',
        arch: ['x64']
      },
      {
        target: 'AppImage',
        arch: ['x64']
      },
      {
        target: 'flatpak',
        arch: ['x64']
      }
    ],
    // electron-builder 26: `[Desktop Entry]` keys go under `desktop.entry`.
    desktop: {
      entry: {
        Comment: 'ASGARDEX',
        Icon: 'asgardex',
        Name: 'ASGARDEX',
        StartupNotify: 'true',
        Terminal: 'false',
        Type: 'Application',
        Categories: 'Finance'
      }
    }
  },
  flatpak: {
    // Reverse-DNS app id (matches appId). Used as the Flatpak ref.
    // `license` is a path to the license file, not an SPDX identifier.
    license: 'LICENSE',
    // Pin runtime/base to a current, supported freedesktop release.
    // org.electronjs.Electron2.BaseApp ships matching branches.
    runtimeVersion: '24.08',
    baseVersion: '24.08',
    finishArgs: [
      // Display: match Flatpak Electron sample / electron-builder defaults.
      // Electron 38+ runs natively on Wayland when a Wayland socket is present;
      // x11 stays granted so XWayland/X11 sessions keep working.
      '--socket=wayland',
      '--socket=x11',
      '--share=ipc',
      // GPU / OpenGL
      '--device=dri',
      // Audio
      '--socket=pulseaudio',
      // Network access (RPC, Midgard, etc.)
      '--share=network',
      // System notifications
      '--talk-name=org.freedesktop.Notifications',
      // Hardware wallet (Ledger) USB access via host udev/USB devices
      '--device=all',
      // Read-only access to the native (.deb/AppImage) config dir so the
      // first-run migration can import existing keystores into the sandbox.
      // Use the LITERAL host path, not the `xdg-config` token: the token
      // bind-mounts onto the app's own per-app config dir (so `:ro` would make
      // the whole data dir read-only), whereas the literal path mounts the host
      // dir separately, keeping the app's sandbox data writable.
      // The app's own data lives in the per-app sandbox dir (no grant needed);
      // export/import of keystore files goes through the FileChooser portal.
      // Note: case-sensitive — must match app.name (`ASGARDEX`).
      '--filesystem=~/.config/ASGARDEX:ro',
      // One-time migration from the previous Flatpak id (org.thorchain.asgardex).
      '--filesystem=~/.var/app/org.thorchain.asgardex/config/ASGARDEX:ro',
      // Vultisig SDK default store (native deb/AppImage). RO import only —
      // live Flatpak vaults go under app config (APP_DATA_DIR/vultisig).
      '--filesystem=~/.vultisig:ro'
    ]
  },
  publish: {
    provider: 'github',
    owner: 'asgardex',
    repo: 'asgardex-desktop',
    private: false
  }
}
