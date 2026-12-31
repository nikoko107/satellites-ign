/**
 * English copy for the aerial photos (src/ui/aerial/, and their row in the results): IGN's photos of France and the
 * past releases of Esri's World Imagery, on a map.
 *
 * Product and agency names (IGN, BD ORTHO, PCRS, Esri, Wayback, Remonter le temps) are never translated. `day` takes ms
 * at UTC midnight. "Published" and "taken" are two different days for a Wayback release: never merge them.
 */
import { ns } from '../ns'
import { formatDate } from '../../../api/_lib/i18n/dates'

export default ns('aerial', {
  /** The row in the results, and the bar's label */
  title: 'Aerial photos',
  /** The row's second line, in France and elsewhere */
  subIgn: 'IGN since 1950, Esri since 2014',
  subWorld: 'Esri Wayback, since 2014',
  dialog: (place: string) => `Aerial photos of ${place}`,
  close: 'Close',
  escKey: 'Esc',
  map: 'Aerial photo. Arrow keys move every view, plus and minus zoom.',
  sources: 'Source',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',

  hr: 'Ortho HR',
  hrSub: 'BD ORTHO, 20 cm a pixel',
  pcrs: 'PCRS',
  pcrsSub: 'Street-level photos, 5 cm a pixel',
  /** The headings over the periods ("1950–1965") and over the years ("2024") */
  historic: 'Remonter le temps',
  byYear: 'Year by year',
  noteIgn: 'Listed: the photos that exist at this place. IGN photographs part of France each year.',

  /** How many photos show side by side: the label, then each button's accessible name (it shows the number) */
  views: 'Views',
  nViews: (n: number) => (n === 1 ? '1 view' : `${n} views`),
  /** Over the list, with several views: where the next photo picked goes */
  goesTo: (n: number) => `Pick a photo for view ${n}, or press another view.`,
  /** While the layers are asked whether they have this place, then those that do not */
  asking: 'Checking which photos exist here',
  noneHere: (names: string) => `Nothing here: ${names}.`,

  day: (ms: number) => formatDate('en', ms, 'UTC', { day: 'numeric', month: 'short', year: 'numeric' }),
  taken: (day: string) => `Photo taken ${day}`,
  takenUnknown: 'Esri does not say when the photo was taken',
  noteWayback: 'Only the releases whose photo changed here. Each is named by the day Esri published it, which can be years after the photo was taken.',

  listing: 'Looking for the releases that differ here',
  listFailed: 'Esri’s archive did not answer.',
  noReleases: 'Esri’s archive has no photo of this place.',
  noPhoto: 'This layer has no photo here.',
  noAnswer: 'This layer has no photo here, or its service did not answer.',
  retry: 'Try again',

  /** The project this site comes from: the landing's foot and About's, a link; then the label of its row in About's credits */
  basedOn: 'Based on Watched, by Armaan Gupta',
  originalCode: 'Original code',
})
