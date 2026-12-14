import { build } from 'esbuild'
import { cp, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
await mkdir('dist', { recursive: true })
await Promise.all([
  build({
    entryPoints: ['src/app.js'],
    bundle: true,
    format: 'iife',
    minify: true,
    legalComments: 'eof',
    outfile: 'dist/groveform.js',
  }),
  cp('assets', 'dist/assets', { recursive: true }),
  copyFile(
    'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
    'dist/dm-sans.woff2',
  ),
  ...['index.html', 'style.css'].map((file) => copyFile('src/' + file, 'dist/' + file)),
])
const licenses = await Promise.all(
  ['three', 'lucide', 'fflate', '@fontsource-variable/dm-sans'].map(
    async (name) => name + '\n\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
)
licenses.push(
  'Bark Brown 02, Poly Haven, CC0 1.0\nhttps://polyhaven.com/a/bark_brown_02\nhttps://creativecommons.org/publicdomain/zero/1.0/',
)
await writeFile('dist/THIRD-PARTY.txt', licenses.join('\n\n--------------------------------\n\n'))
console.log('Groveform built in dist')
