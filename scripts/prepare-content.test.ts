import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { createHash } from 'node:crypto'

test('prepares content before rendering and stops on a broken image', (t) => {
  const directory = mkdtempSync(resolve(tmpdir(), 'prepare-content-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const root = resolve(import.meta.dirname, '..')
  const source = resolve(directory, 'source')
  cpSync(resolve(root, 'scripts'), resolve(directory, 'scripts'), { recursive: true })
  symlinkSync(resolve(root, 'node_modules'), resolve(directory, 'node_modules'), 'dir')
  for (const path of [
    'apps/web/app',
    'apps/web/public/audio',
    'source/posts',
    'source/posts/2026',
    'source/assets',
    'source/portfolio/example',
  ]) {
    mkdirSync(resolve(directory, path), { recursive: true })
  }
  writeFileSync(resolve(directory, 'package.json'), '{"type":"module"}')
  writeFileSync(
    resolve(source, 'site.yaml'),
    JSON.stringify({
      site: { name: 'Example', title: 'Example site', url: 'https://example.com' },
      profile: {
        displayName: 'Example',
        email: 'example@example.com',
        avatar: { url: '/assets/photo.png', alt: 'Example' },
      },
    }),
  )
  const note =
    '---\ntitle: Example\nimage: /assets/photo.png\ncreated_at: 2026-11-08\n---\n![[photo.png|640]]\n![Photo](/assets/photo.png)\n'
  writeFileSync(resolve(source, 'posts/example.md'), note)
  writeFileSync(resolve(directory, 'apps/web/public/audio/example.ogg'), 'new audio')
  writeFileSync(resolve(source, 'portfolio/example/README.md'), note)
  const links = '[[example|Article]] [[portfolio/example/README.md|Project]]'
  writeFileSync(resolve(source, 'posts/2026/linked.md'), links)
  execFileSync('magick', ['-size', '8x4', 'xc:blue', resolve(source, 'assets/photo.png')])
  const original = readFileSync(resolve(source, 'assets/photo.png'))

  const run = () =>
    spawnSync(process.execPath, ['--import', 'tsx', 'scripts/prepare-content.ts'], {
      cwd: directory,
      env: { ...process.env, CONTENT_DIR: source },
      encoding: 'utf8',
    })
  const result = run()
  assert.equal(result.status, 0, result.stderr)
  const audioHash = createHash('sha256').update('new audio').digest('hex')
  assert.match(
    readFileSync(resolve(directory, 'apps/web/content/post/example.md'), 'utf8'),
    new RegExp(`audio_version: ${audioHash}`),
  )
  assert.match(
    readFileSync(resolve(directory, 'apps/web/app/app.config.ts'), 'utf8'),
    /Example site/,
  )
  assert.equal(
    JSON.parse(readFileSync(resolve(directory, 'generated/site-config.json'), 'utf8')).site.name,
    'Example',
  )
  for (const path of ['post/example.md', 'portfolio/example/index.md']) {
    const content = readFileSync(resolve(directory, 'apps/web/content', path), 'utf8')
    assert.match(content, /date: 2026-11-08T00:00:00.000Z/)
    assert.match(content, /updated_at: 2026-11-08T00:00:00.000Z/)
    assert.match(
      content,
      /!\[photo.png\]\(<\/assets\/_optimized\/[a-f0-9]+\.webp>\)\{width="640"\}/,
    )
    assert.match(content, /!\[Photo\]\(\/assets\/_optimized\/[a-f0-9]+\.webp\)/)
    assert.match(content, /image: \/assets\/_optimized\/[a-f0-9]+\.webp/)
  }
  const config = JSON.parse(readFileSync(resolve(directory, 'generated/site-config.json'), 'utf8'))
  assert.match(config.profile.avatar.url, /^\/assets\/_optimized\/[a-f0-9]+\.webp$/)
  assert.equal(
    readFileSync(resolve(directory, 'apps/web/public', config.profile.avatar.url.slice(1)), {
      encoding: 'hex',
    }).slice(0, 8),
    '52494646',
  )
  assert.deepEqual(readFileSync(resolve(source, 'assets/photo.png')), original)
  assert.equal(readFileSync(resolve(source, 'posts/example.md'), 'utf8'), note)
  assert.equal(
    readFileSync(resolve(directory, 'apps/web/content/post/2026/linked.md'), 'utf8'),
    '[Article](</blog/example>) [Project](</portfolio/example>)',
  )
  assert.equal(readFileSync(resolve(source, 'posts/2026/linked.md'), 'utf8'), links)
  const cached = run()
  assert.equal(cached.status, 0, cached.stderr)
  assert.match(cached.stdout, /images: 0 converted, 1 cached/)

  writeFileSync(resolve(source, 'posts/2026/example.md'), 'Duplicate filename')
  const ambiguous = run()
  assert.notEqual(ambiguous.status, 0)
  assert.match(ambiguous.stderr, /Note link must match exactly one page: example/)
  writeFileSync(resolve(source, 'posts/2026/linked.md'), '[[posts/example.md|Exact path]]')
  const explicit = run()
  assert.equal(explicit.status, 0, explicit.stderr)
  assert.equal(
    readFileSync(resolve(directory, 'apps/web/content/post/2026/linked.md'), 'utf8'),
    '[Exact path](</blog/example>)',
  )

  writeFileSync(resolve(source, 'posts/example.md'), note.replaceAll('photo.png', 'missing.png'))
  const failure = run()
  assert.notEqual(failure.status, 0)
  assert.match(failure.stderr, /Image embed must match exactly one file/)
})
