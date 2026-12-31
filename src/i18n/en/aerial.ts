/**
 * English copy for the place's images, all sources together (src/ui/aerial/): the satellites', IGN's photos of France and
 * the past releases of Esri's World Imagery, listed, along time and on a map.
 *
 * Product and agency names (IGN, BD ORTHO, PCRS, Esri, Wayback, Remonter le temps) are never translated. `day` takes ms
 * at UTC midnight. "Published" and "taken" are two different days for a Wayback release: never merge them.
 */
import { ns } from '../ns'
import { formatDate } from '../../../api/_lib/i18n/dates'

export default ns('aerial', {
  /** The images' section in the results, all sources together, and the viewer's label */
  title: 'All images',
  source: { sat: 'Satellites', ign: 'IGN, from planes', esri: 'Esri' },
  /** The viewer's filters by kind of image: a word each, a count follows */
  every: 'All',
  kind: { photo: 'Satellite', radar: 'Radar', weather: 'Weather', ign: 'IGN', esri: 'Esri' },
  /** The strip along time: its label, then its two scales */
  strip: 'Timeline',
  stripImages: 'All images',
  stripWeek: '7 days of passes',
  dialog: (place: string) => `Images of ${place}`,
  close: 'Close',
  escKey: 'Esc',
  map: 'Image. Arrow keys move every view, plus and minus zoom.',
  sources: 'Kind of image',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',

  hr: 'Ortho HR',
  hrSub: 'BD ORTHO, 20 cm a pixel',
  pcrs: 'PCRS',
  pcrsSub: 'Street-level photos, 5 cm a pixel',
  /** Dates of the two that carry none: the newest BD ORTHO, and the PCRS */
  latest: 'Latest',
  noDate: 'Undated',

  /** The label before 1, 2 and 4: how many images show side by side (their accessible names under it) */
  compare: 'Compare',
  nViews: (n: number) => (n === 1 ? '1 view' : `${n} views`),
  /** A view no image was found for */
  pickOne: 'Pick an image to compare',
  /** Over the list, with several views: where the next image picked goes */
  goesTo: (n: number) => `Pick an image for view ${n}, or press another view.`,

  /** Marking the images with rectangles: the button that opens the tools, one short word each, then the colours' names */
  annotate: 'Annotate',
  tools: { box: 'Rectangle', remove: 'Delete', undo: 'Undo', clear: 'Clear all' },
  color: 'Colour',
  colors: ['Orange', 'Yellow', 'Green', 'Blue', 'Pink', 'White'],

  /** The views and their rectangles as one picture: the button, while it works, and when it did not */
  png: 'Export PNG',
  pngBusy: 'Exporting…',
  pngFailed: 'The export failed. Try again.',
  /** While the layers are asked whether they have this place, then those that do not */
  asking: 'Checking which IGN photos exist here',
  noneHere: (names: string) => `Nothing here: ${names}.`,

  day: (ms: number) => formatDate('en', ms, 'UTC', { day: 'numeric', month: 'short', year: 'numeric' }),
  /** An Esri release is named by the day its photo was taken; this is the day it came out */
  published: (day: string) => `Published ${day}`,
  /** An older satellite photo, one every three years or so */
  archivePhoto: 'Satellite archive',
  takenUnknown: 'Esri does not say when it was taken',

  listing: 'Looking for the releases that differ here',
  listFailed: 'Esri’s archive did not answer.',
  noReleases: 'Esri’s archive has no photo of this place.',
  /** A satellite photo on its way: some take ten seconds and more */
  loading: 'Loading the image…',
  noPhoto: 'No photo here.',
  noAnswer: 'No photo here, or its service did not answer.',
  retry: 'Try again',

  /** The project this site comes from: the landing's foot and About's, a link; then the label of its row in About's credits */
  basedOn: 'Based on Watched, by Armaan Gupta',
  originalCode: 'Original code',
})
