/**
 * Where the site's own files live: '/' on a host of its own, '/satellites-ign/' on GitHub Pages, which serves a project
 * under its repository's name (`vite build --base`, .github/workflows/pages.yml). Every path the code writes itself goes
 * through here; Vite only rewrites the ones it can see in index.html and in imports.
 *
 * `?.`: some of these modules are also read by scripts under Node, where Vite has not set `env`.
 */
export const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'

/** The site's address without its closing slash, which is what a link is built on (`${siteUrl()}/?q=…`). */
export const siteUrl = (origin: string = (globalThis as { location?: { origin: string } }).location?.origin ?? '', base = BASE) => (origin + base).replace(/\/$/, '')
