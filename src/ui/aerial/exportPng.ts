/**
 * The comparison on screen as one PNG: each view's picture as it stands, its name and date, the reader's rectangles
 * without their handles, and under them the place and the credits every source asks for.
 *
 * It is drawn from the pictures already on the page, at twice the screen's size, so nothing is fetched and nothing
 * leaves the browser. Every picture is asked for with CORS, or the canvas could not be read back.
 */
import type { MapView } from '@/imagery/aerial'
import { COLORS, shapeOn, type Box } from './notes'

const SCALE = 2
/** Pictures still on their way are waited for this long at most, ms */
const WAIT_MS = 25_000
const PAD = 12
const LINE = 18

export interface PngView {
  /** The view's element, which holds its map */
  el: HTMLElement
  /** Its image's id: each has its own rectangles' places */
  image: string
  title: string
  sub?: string
}
export interface PngInput {
  views: readonly PngView[]
  view: MapView
  boxes: readonly Box[]
  /** "Survol · Niort · 46.3237, -0.4588" */
  caption: string
  credits: readonly string[]
}

/** Break `text` at its spaces so that no line is wider than `max`. */
export function wrap(text: string, max: number, widthOf: (s: string) => number): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && widthOf(longer) <= max) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

async function settled(views: readonly PngView[]): Promise<void> {
  const until = Date.now() + WAIT_MS
  const waiting = () => views.some(({ el }) => el.hasAttribute('data-loading') || [...el.querySelectorAll('img')].some((i) => !i.complete))
  // Two quiet looks in a row: a picture that ends can bring the next one (a failed tile is asked for again).
  for (let quiet = 0; quiet < 2 && Date.now() < until; quiet = waiting() ? 0 : quiet + 1) await new Promise((done) => setTimeout(done, 100))
}

export async function comparisonPng({ views, view, boxes, caption, credits }: PngInput): Promise<Blob> {
  await settled(views)
  const frames = views.map((v) => ({ ...v, box: v.el.getBoundingClientRect() }))
  const left = Math.min(...frames.map((f) => f.box.left))
  const top = Math.min(...frames.map((f) => f.box.top))
  const width = Math.max(...frames.map((f) => f.box.right)) - left
  const height = Math.max(...frames.map((f) => f.box.bottom)) - top

  const css = getComputedStyle(document.documentElement)
  const [ink, bone, dim] = ['--ink-0', '--bone', '--bone-2'].map((v) => css.getPropertyValue(v))
  const sans = css.getPropertyValue('--font-sans')
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  if (!g) throw new Error('No canvas')
  const fonts = { strong: `600 13px ${sans}`, plain: `400 13px ${sans}`, small: `400 11px ${sans}` }
  g.font = fonts.small
  const small = wrap(credits.join(' · '), width - 2 * PAD, (s) => g.measureText(s).width)
  const foot = PAD * 2 + LINE + small.length * (LINE - 3)

  // Setting the size clears the context: everything is set again after it.
  canvas.width = Math.round(width * SCALE)
  canvas.height = Math.round((height + foot) * SCALE)
  g.scale(SCALE, SCALE)
  g.fillStyle = ink
  g.fillRect(0, 0, width, height + foot)
  g.textBaseline = 'middle'

  const k = 256 * 2 ** view.z
  for (const { el, image, title, sub, box: frame } of frames) {
    const { width: w, height: h } = frame
    g.save()
    g.translate(frame.left - left, frame.top - top)
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    for (const img of el.querySelectorAll('img')) {
      if (!img.complete || !img.naturalWidth) continue
      const at = getComputedStyle(img)
      if (at.visibility === 'hidden') continue
      const [iw, ih] = [parseFloat(at.width), parseFloat(at.height)]
      const m = new DOMMatrix(at.transform)
      g.save()
      // CSS turns a picture about its centre.
      g.translate(iw / 2, ih / 2)
      g.transform(m.a, m.b, m.c, m.d, m.e, m.f)
      g.drawImage(img, -iw / 2, -ih / 2, iw, ih)
      g.restore()
    }
    for (const box of boxes) {
      const b = shapeOn(box, image)
      const [bw, bh] = [b.w * k, b.h * k]
      g.save()
      g.translate((b.c[0] - view.x) * k + w / 2, (b.c[1] - view.y) * k + h / 2)
      g.rotate((b.turn * Math.PI) / 180)
      g.globalAlpha = 0.6
      g.strokeStyle = ink
      g.lineWidth = 5.5
      g.strokeRect(-bw / 2, -bh / 2, bw, bh)
      g.globalAlpha = 0.14
      g.fillStyle = COLORS[box.color]
      g.fillRect(-bw / 2, -bh / 2, bw, bh)
      g.globalAlpha = 1
      g.strokeStyle = COLORS[box.color]
      g.lineWidth = 2.5
      g.strokeRect(-bw / 2, -bh / 2, bw, bh)
      g.restore()
    }
    g.font = fonts.plain
    const lines = [...wrap(title, w - 2 * PAD, (s) => g.measureText(s).width * 1.06).map((text) => ({ text, font: fonts.strong, color: bone })), ...(sub ? wrap(sub, w - 2 * PAD, (s) => g.measureText(s).width).map((text) => ({ text, font: fonts.plain, color: dim })) : [])]
    if (title) {
      const widest = Math.max(...lines.map((l) => ((g.font = l.font), g.measureText(l.text).width)))
      g.globalAlpha = 0.82
      g.fillStyle = ink
      g.fillRect(0, 0, Math.min(w, widest + 2 * PAD), lines.length * LINE + PAD)
      g.globalAlpha = 1
      lines.forEach((l, i) => {
        g.font = l.font
        g.fillStyle = l.color
        g.fillText(l.text, PAD, PAD / 2 + LINE * (i + 0.5))
      })
    }
    g.restore()
  }

  g.font = fonts.strong
  g.fillStyle = bone
  g.fillText(caption, PAD, height + PAD + LINE / 2, width - 2 * PAD)
  g.font = fonts.small
  g.fillStyle = dim
  small.forEach((text, i) => g.fillText(text, PAD, height + PAD + LINE + 4 + (LINE - 3) * (i + 0.5)))
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No PNG'))), 'image/png'))
}

export function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
