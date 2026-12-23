// Writes the exported files' names into dist/sw.js (public/sw.js is the source). Part of `export:web`:
// a new export is a new list, which is how browsers notice there is a new version to fetch.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'dist')
const SKIP = new Set(['/sw.js', '/metadata.json'])
const paths = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => `/${join(e.parentPath, e.name).slice(dist.length + 1).split('\\').join('/')}`)
  .filter((p) => !SKIP.has(p) && !p.endsWith('.map'))
  .sort()

const isCore = (p) => p === '/index.html' || /\.(js|css|ttf|woff2?)$/.test(p)
const files = { core: paths.filter(isCore), rest: paths.filter((p) => !isCore(p)) }
if (!files.core.includes('/index.html') || files.core.length < 5) throw new Error('dist/ does not look like a web export')

const hash = createHash('sha256')
const source = readFileSync(join(dist, 'sw.js'), 'utf8')
hash.update(source)
for (const p of paths) hash.update(p).update(readFileSync(join(dist, p)))
const version = hash.digest('hex').slice(0, 12)

const fill = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`public/sw.js no longer has: ${from}`)
  return text.replace(from, () => to)
}
let out = fill(source, "const VERSION = 'dev'", `const VERSION = '${version}'`)
out = fill(out, 'const FILES = { core: [], rest: [] }', `const FILES = ${JSON.stringify(files)}`)
writeFileSync(join(dist, 'sw.js'), out)
console.log(`service worker ${version}: ${files.core.length} core files, ${files.rest.length} pictures`)
