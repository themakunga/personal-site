import {
  cpSync,
  rmSync,
  readdirSync,
  renameSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { resolve, dirname, relative, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { prepareMarkdown } from './prepare-markdown.js'
import { optimizeImages, rewriteAssetUrls } from './optimize-images.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const contentDir = process.env.CONTENT_DIR ?? resolve(root, '../personal-content')
const webDir = resolve(root, 'apps/web')

const cp = (src: string, dst: string) => {
  if (!existsSync(src)) return
  rmSync(dst, { recursive: true, force: true })
  cpSync(src, dst, { recursive: true, filter: (s) => !s.includes('/.git') })
}

// 1. Posts: personal-content/posts/ → apps/web/content/post/
cp(resolve(contentDir, 'posts'), resolve(webDir, 'content/post'))
console.log('✓ posts imported')

// 2. Portfolio: personal-content/portfolio/ → apps/web/content/portfolio/
const portfolioDst = resolve(webDir, 'content/portfolio')
cp(resolve(contentDir, 'portfolio'), portfolioDst)
// Rename README.md → index.md in each project folder
if (existsSync(portfolioDst)) {
  for (const entry of readdirSync(portfolioDst, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const readme = resolve(portfolioDst, entry.name, 'README.md')
    const index = resolve(portfolioDst, entry.name, 'index.md')
    if (existsSync(readme)) renameSync(readme, index)
  }
}
console.log('✓ portfolio imported')

// 3. Assets: personal-content/assets/ → apps/web/public/assets/
cp(resolve(contentDir, 'assets'), resolve(webDir, 'public/assets'))
console.log('✓ assets imported')
const imageUrls = optimizeImages(resolve(webDir, 'public/assets'), resolve(root, '.cache/images'))

// Normalize only the generated copies; keep the Obsidian vault unchanged.
const assetsDir = resolve(contentDir, 'assets')
const assets = existsSync(assetsDir)
  ? readdirSync(assetsDir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        relative(assetsDir, resolve(entry.parentPath, entry.name)).replaceAll('\\', '/'),
      )
  : []
const notes = ['posts', 'portfolio'].flatMap((section) => {
  const directory = resolve(contentDir, section)
  if (!existsSync(directory)) return []
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => {
      const path = relative(contentDir, resolve(entry.parentPath, entry.name)).replaceAll('\\', '/')
      const generated = path
        .replace(/^posts\//, 'post/')
        .replace(/^(portfolio\/[^/]+)\/README\.md$/, '$1/index.md')
      // shortcut: content filenames use URL slugs; revisit if Nuxt path conventions change.
      const url =
        '/' +
        generated
          .replace(/^post\//, 'blog/')
          .replace(/\.md$/, '')
          .replace(/\/index$/, '')
          .toLowerCase()
      return { path, generated, url }
    })
})
const noteUrls = new Map<string, string | null>()
for (const { path, url } of notes) {
  const stem = path.replace(/\.md$/, '')
  for (const key of [stem, basename(stem)]) {
    noteUrls.set(key, noteUrls.has(key) && noteUrls.get(key) !== url ? null : url)
  }
}
for (const { generated } of notes) {
  const path = resolve(webDir, 'content', generated)
  try {
    let markdown = prepareMarkdown(readFileSync(path, 'utf8'), assets, imageUrls, noteUrls)
    if (generated.startsWith('post/')) {
      const audio = resolve(webDir, 'public/audio', generated.slice(5).replace(/\.md$/, '.ogg'))
      if (existsSync(audio)) {
        const hash = createHash('sha256').update(readFileSync(audio)).digest('hex')
        markdown = markdown.replace(/^---\r?\n/, (header) => `${header}audio_version: ${hash}\n`)
      }
    }
    writeFileSync(path, markdown)
  } catch (error) {
    throw new Error(`Failed to import ${path}`, { cause: error })
  }
}
console.log('✓ Obsidian images, links and dates normalized')

for (const path of [
  resolve(webDir, 'app/app.config.ts'),
  resolve(root, 'generated/site-config.json'),
]) {
  if (existsSync(path)) writeFileSync(path, rewriteAssetUrls(readFileSync(path, 'utf8'), imageUrls))
}
