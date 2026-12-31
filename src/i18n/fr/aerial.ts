/**
 * French copy for the aerial photos (see src/i18n/en/aerial.ts for where each message shows). Buttons are infinitives,
 * a failure is stated and never blamed on the reader, and « PCRS » stays the acronym French readers know.
 */
import type en from '../en/aerial'
import { formatDate } from '../../../api/_lib/i18n/dates'

const aerial: typeof en = {
  title: 'Photos aériennes',
  subIgn: 'IGN depuis 1950, Esri depuis 2014',
  subWorld: 'Esri Wayback, depuis 2014',
  dialog: (place: string) => `Photos aériennes\u00a0: ${place}`,
  close: 'Fermer',
  escKey: 'Échap',
  map: 'Photo aérienne. Les flèches déplacent toutes les vues, plus et moins changent le zoom.',
  sources: 'Source',
  zoomIn: 'Zoom avant',
  zoomOut: 'Zoom arrière',

  hr: 'Ortho HR',
  hrSub: 'BD ORTHO, 20\u00a0cm par pixel',
  pcrs: 'PCRS',
  pcrsSub: 'Plan de corps de rue, 5\u00a0cm par pixel',
  historic: 'Remonter le temps',
  byYear: 'Année par année',
  noteIgn: 'La liste montre les photos qui existent à cet endroit. L’IGN photographie une partie de la France chaque année.',

  views: 'Vues',
  nViews: (n: number) => (n === 1 ? '1 vue' : `${n} vues`),
  goesTo: (n: number) => `Choisissez une photo pour la vue ${n}, ou touchez une autre vue.`,
  asking: 'Recherche des photos disponibles ici',
  noneHere: (names: string) => `Rien ici\u00a0: ${names}.`,

  day: (ms: number) => formatDate('fr', ms, 'UTC', { day: 'numeric', month: 'short', year: 'numeric' }),
  taken: (day: string) => `Photo prise le ${day}`,
  takenUnknown: 'Date de prise de vue non précisée par Esri',
  noteWayback: 'Seules les versions dont la photo a changé ici. Chacune porte sa date de publication par Esri, parfois postérieure de plusieurs années à la prise de vue.',

  listing: 'Recherche des versions différentes ici',
  listFailed: 'Les archives d’Esri n’ont pas répondu.',
  noReleases: 'Les archives d’Esri n’ont aucune photo de ce lieu.',
  noPhoto: 'Cette couche n’a pas de photo ici.',
  noAnswer: 'Cette couche n’a pas de photo ici, ou son service n’a pas répondu.',
  retry: 'Réessayer',

  basedOn: 'D’après Watched, d’Armaan Gupta',
  originalCode: 'Code d’origine',
}

export default aerial
