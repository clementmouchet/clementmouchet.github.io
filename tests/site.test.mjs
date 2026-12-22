import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const html = readFileSync('index.html', 'utf8')

// Keep checks independent of the order and wrapping of HTML attributes.
function tags(name, markup = html) {
  const pattern = new RegExp(`<${name}\\b([^>]*)>`, 'g')
  return Array.from(markup.matchAll(pattern), ([, attributes]) => {
    const pairs = attributes.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)
    return Object.fromEntries(Array.from(pairs, ([, key, , value]) => [key, value]))
  })
}

const links = tags('link')
function link(rel, as) {
  const match = links.find(tag => tag.rel === rel && (!as || tag.as === as))
  assert.ok(match?.href, `Missing ${rel} link`)
  return match.href
}

const canonical = new URL(link('canonical'))
const meta = Object.fromEntries(tags('meta').map(tag => [tag.property ?? tag.name, tag.content]))

function localFile(url) {
  const resolved = new URL(url, canonical)
  assert.equal(resolved.origin, canonical.origin)
  return readFileSync('.' + resolved.pathname)
}

function pngSize(url) {
  const png = localFile(url)
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
  return png.readUInt32BE(16) + 'x' + png.readUInt32BE(20)
}

test('crawlers see the same public profile and canonical URL', () => {
  const schema = JSON.parse(html.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/)[1])
  const profile = schema['@graph'].find(item => item['@type'] === 'ProfilePage')
  assert.equal(canonical.protocol, 'https:')
  assert.equal(profile.url, canonical.href)
  assert.equal(meta['og:url'], canonical.href)
  assert.ok(localFile('sitemap.xml').includes('<loc>' + canonical.href + '</loc>'))
  assert.ok(localFile('robots.txt').includes(new URL('sitemap.xml', canonical).href))
  const contacts = tags('a').map(tag => tag.href)
  for (const url of profile.mainEntity.sameAs) assert.ok(contacts.includes(url))
})

test('social cards share one absolute image URL with matching dimensions', () => {
  const url = new URL(meta['og:image'])
  assert.equal(meta['twitter:image'], url.href)
  assert.equal(meta['twitter:card'], 'summary_large_image')
  assert.equal(pngSize(url), meta['og:image:width'] + 'x' + meta['og:image:height'])
})

test('site assets exist and manifest icons have their advertised sizes', () => {
  for (const tag of [...links, ...tags('img'), ...tags('script'), ...tags('use')]) {
    const path = tag.src ?? tag.href
    if (path && !path.startsWith('https:')) assert.ok(localFile(path).length)
  }
  const manifest = JSON.parse(localFile(link('manifest')))
  assert.equal(new URL(manifest.start_url, canonical).href, canonical.href)
  for (const icon of manifest.icons) assert.equal(pngSize(icon.src), icon.sizes)
})

test('the stylesheet loads the same font that the page preloads', () => {
  const stylesheet = new URL(link('stylesheet'), canonical)
  const preload = new URL(link('preload', 'font'), canonical)
  const font = localFile(stylesheet).toString().match(/src:\s*url\(\s*["']?([^"')\s]+)/)[1]
  assert.equal(new URL(font, stylesheet).href, preload.href)
})

test('external SVG icons have matching IDs and no nested mask references', () => {
  for (const { href } of tags('use')) {
    const [file, id] = href.split('#')
    const svg = localFile(file).toString()
    const [root] = tags('svg', svg)
    assert.ok(id && root?.id === id, `Missing root ID in ${href}`)
    // Safari can lose local mask references when loading an icon through external <use>.
    assert.doesNotMatch(svg, /\bmask\s*=\s*["']url\(#/, `Nested mask in ${href}`)
  }
})
