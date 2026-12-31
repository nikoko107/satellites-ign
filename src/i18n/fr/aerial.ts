/**
 * French copy for the place's images (see src/i18n/en/aerial.ts for where each message shows). Buttons are infinitives,
 * a failure is stated and never blamed on the reader, and « PCRS » stays the acronym French readers know.
 */
import type en from '../en/aerial'
import { formatDate } from '../../../api/_lib/i18n/dates'

const aerial: typeof en = {
  title: 'Toutes les images',
  source: { sat: 'Satellites', ign: 'IGN, par avion', esri: 'Esri' },
  every: 'Tout',
  kind: { photo: 'Satellite', radar: 'Radar', weather: 'Météo', ign: 'IGN', esri: 'Esri' },
  strip: 'Frise chronologique',
  stripImages: 'Toutes les images',
  stripWeek: 'Passages sur 7 jours',
  dialog: (place: string) => `Images\u00a0: ${place}`,
  close: 'Fermer',
  escKey: 'Échap',
  map: 'Image. Les flèches déplacent toutes les vues, plus et moins changent le zoom.',
  sources: 'Type d’image',
  zoomIn: 'Zoom avant',
  zoomOut: 'Zoom arrière',

  hr: 'Ortho HR',
  hrSub: 'BD ORTHO, 20\u00a0cm par pixel',
  pcrs: 'PCRS',
  pcrsSub: 'Plan de corps de rue, 5\u00a0cm par pixel',
  latest: 'La plus récente',
  noDate: 'Sans date',

  compare: 'Comparer',
  nViews: (n: number) => (n === 1 ? '1 vue' : `${n} vues`),
  pickOne: 'Choisissez une image à comparer',
  goesTo: (n: number) => `Choisissez une image pour la vue ${n}, ou touchez une autre vue.`,

  annotate: 'Annoter',
  tools: { box: 'Rectangle', remove: 'Supprimer', undo: 'Annuler', clear: 'Tout effacer' },
  color: 'Couleur',
  colors: ['Orange', 'Jaune', 'Vert', 'Bleu', 'Rose', 'Blanc'],

  png: 'Exporter en PNG',
  pngBusy: 'Export en cours…',
  pngFailed: 'L’export a échoué. Réessayez.',
  asking: 'Recherche des photos IGN disponibles ici',
  noneHere: (names: string) => `Rien ici\u00a0: ${names}.`,

  day: (ms: number) => formatDate('fr', ms, 'UTC', { day: 'numeric', month: 'short', year: 'numeric' }),
  published: (day: string) => `Publiée le ${day}`,
  archivePhoto: 'Archives satellite',
  takenUnknown: 'Date de prise de vue non précisée par Esri',

  listing: 'Recherche des versions différentes ici',
  listFailed: 'Les archives d’Esri n’ont pas répondu.',
  noReleases: 'Les archives d’Esri n’ont aucune photo de ce lieu.',
  loading: 'Chargement de l’image…',
  noPhoto: 'Pas de photo ici.',
  noAnswer: 'Pas de photo ici, ou son service n’a pas répondu.',
  retry: 'Réessayer',

  basedOn: 'D’après Watched, d’Armaan Gupta',
  originalCode: 'Code d’origine',
}

export default aerial
