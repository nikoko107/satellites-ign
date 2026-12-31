import { afterEach, expect, it, vi } from 'vitest'
import { siteUrl } from './base'
import { homePath, opensOnResults } from './placePage'

afterEach(() => void vi.doUnmock('./base'))

it('changes nothing on a host of its own', () => {
  expect(siteUrl('https://a.b')).toBe('https://a.b')
  expect(opensOnResults('/', '?q=1,2')).toBe(true)
  expect(homePath('/place/paris')).toBe('/')
})

it('keeps links and addresses under the folder GitHub Pages serves', async () => {
  expect(siteUrl('https://a.github.io', '/satellites-ign/')).toBe('https://a.github.io/satellites-ign')
  // Vite writes BASE_URL into the module, so the folder is given in its place.
  vi.doMock('./base', () => ({ BASE: '/satellites-ign/' }))
  vi.resetModules()
  const page = await import('./placePage')
  expect(page.opensOnResults('/satellites-ign/', '?q=1,2')).toBe(true)
  expect(page.homePath('/satellites-ign/')).toBe('/satellites-ign/')
  expect(page.homePath('/place/paris')).toBe('/satellites-ign/')
})
