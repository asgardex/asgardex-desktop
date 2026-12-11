import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fixupPluginRules } from '@eslint/compat'
import { FlatCompat } from '@eslint/eslintrc'
import js from '@eslint/js'
import tsParser from '@typescript-eslint/parser'
import _import from 'eslint-plugin-import'
import jsxA11Y from 'eslint-plugin-jsx-a11y'
import prettier from 'eslint-plugin-prettier'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import security from 'eslint-plugin-security'
import unusedImports from 'eslint-plugin-unused-imports'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all
})

const IPC_GUARD_MESSAGE =
  'Register IPC handlers through appIpcMain (createAppIpcMain in src/main/api/url.ts) so the sender is checked.'

export default [
  {
    ignores: [
      'node_modules',
      'build',
      'coverage',
      'release',
      '**/.DS_Store',
      '**/npm-debug.log*',
      '**/yarn-debug.log*',
      '**/yarn-error.log*',
      'src/renderer/types/generated'
    ]
  },
  ...compat.extends(
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:security/recommended-legacy',
    'plugin:prettier/recommended'
  ),
  _import.flatConfigs.recommended,
  {
    plugins: {
      react,
      'react-hooks': fixupPluginRules(reactHooks),
      prettier,
      'unused-imports': unusedImports,
      security,
      'jsx-a11y': jsxA11Y
    },

    languageOptions: {
      globals: {
        $COMMIT_HASH: 'readonly',
        $IS_DEV: 'readonly',
        $LOG_LEVEL: 'readonly',
        $VERSION: 'readonly'
      },

      parser: tsParser,
      ecmaVersion: 2018,
      sourceType: 'module',

      parserOptions: {
        ecmaFeatures: {
          jsx: true
        }
      }
    },

    settings: {
      'import/resolver': {
        typescript: {}
      },
      react: {
        version: 'detect'
      }
    },

    rules: {
      'react/display-name': 'off',
      'react/prop-types': 'off',
      'react/react-in-jsx-scope': 'off',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'no-undef': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',

      '@typescript-eslint/no-use-before-define': [
        'warn',
        {
          functions: false,
          variables: false,
          typedefs: false
        }
      ],

      '@typescript-eslint/camelcase': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/ban-types': 'off',
      '@typescript-eslint/ban-ts-ignore': 'off',

      '@typescript-eslint/no-unused-expressions': [
        'error',
        {
          allowTernary: true
        }
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          caughtErrorsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          argsIgnorePattern: '^_'
        }
      ],

      '@typescript-eslint/no-var-requires': 'off',
      'security/detect-object-injection': 'off',
      'import/no-anonymous-default-export': 'off',

      'import/newline-after-import': [
        'error',
        {
          count: 1
        }
      ],

      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'parent'],

          pathGroups: [
            {
              pattern: 'react',
              group: 'external',
              position: 'before'
            }
          ],

          pathGroupsExcludedImportTypes: ['react'],
          'newlines-between': 'ignore',

          alphabetize: {
            order: 'asc',
            caseInsensitive: true
          }
        }
      ],

      'unused-imports/no-unused-imports': 'error',

      'unused-imports/no-unused-vars': [
        'warn',
        {
          caughtErrorsIgnorePattern: '^_',
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_'
        }
      ],

      'no-console': 'warn'
    }
  },
  {
    files: ['**/mock/**', '**/helpers/logger.ts', 'src/main/**', 'scripts/**'],
    rules: { 'no-console': 'off' }
  },
  {
    // Node build scripts and the Electron main-process Ledger transport load
    // CommonJS-only modules via require() by design. typescript-eslint v8
    // enables no-require-imports in its recommended set; allow it here.
    files: ['scripts/**', 'src/main/api/ledger/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' }
  },
  {
    // Every IPC handler must go through the sender check in src/main/api/url.ts
    // (createAppIpcMain). Only that module may touch Electron's raw ipcMain.
    files: ['src/main/**/*.ts'],
    ignores: ['src/main/api/url.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'electron',
              importNames: ['ipcMain'],
              message: IPC_GUARD_MESSAGE
            }
          ]
        }
      ],
      // The import rule above only sees `import { ipcMain }`. These close the other ways in:
      // default/namespace member access, require(), import(), and the per-WebContents /
      // per-frame `.ipc` channels (src/main/ipcGuard.lint.test.ts covers each one).
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name='ipcMain'], MemberExpression[property.value='ipcMain']",
          message: IPC_GUARD_MESSAGE
        },
        {
          selector: "ObjectPattern > Property[key.name='ipcMain']",
          message: IPC_GUARD_MESSAGE
        },
        {
          selector: "CallExpression[callee.name='require'][arguments.0.value='electron']",
          message: `Use a static import from 'electron'. ${IPC_GUARD_MESSAGE}`
        },
        {
          selector: "ImportExpression[source.value='electron']",
          message: `Use a static import from 'electron'. ${IPC_GUARD_MESSAGE}`
        },
        {
          selector:
            "MemberExpression[object.type='MemberExpression'][object.property.name='ipc'][property.name=/^(handle|handleOnce|on|once|addListener|prependListener|prependOnceListener)$/]",
          message: `WebContents/WebFrameMain .ipc handlers skip the sender check. ${IPC_GUARD_MESSAGE}`
        }
      ]
    }
  }
]
