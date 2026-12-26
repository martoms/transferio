import { realpath, mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { isAbsolute, relative, resolve } from 'node:path'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
// The directory is emptied by Vite: constrain even symlinked paths to this module's build tree.
const allowed = resolve('android/app/build')
const out = resolve(process.argv[2] ?? 'android/app/build/generated/transferio-web')
const inside = (parent, child) => {
  const diff = relative(parent, child)
  return diff.length > 0 && !diff.startsWith('..') && !isAbsolute(diff)
}
if (!inside(allowed, out))
  throw new Error('Expected a generated asset directory under android/app/build.')
await mkdir(out, { recursive: true })
if (!inside(await realpath(allowed), await realpath(out)))
  throw new Error('Unexpected linked asset directory.')
await build({
  mode: 'android-bundle',
  plugins: [
    {
      name: 'bundled-android-save',
      transformIndexHtml: {
        order: 'pre',
        handler: (html, ctx) =>
          ctx.filename.endsWith('index.html')
            ? html.replace(
                '</head>',
                '<script type="module" src="/src/files/android-download.ts"></script></head>'
              )
            : html,
      },
    },
  ],
  build: {
    outDir: out,
    emptyOutDir: true,
    license: { fileName: 'third-party-licenses.md' },
    rolldownOptions: { input: ['index.html', 'android-home.html'] },
  },
})
await copyFile('LICENSE', resolve(out, 'LICENSE.txt'))
await copyFile('node_modules/@fontsource-variable/inter/LICENSE', resolve(out, 'INTER-LICENSE.txt'))
