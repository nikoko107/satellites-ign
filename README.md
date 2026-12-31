<p align="center">
  <a href="https://nikoko107.github.io/satellites-ign/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/brand/wordmark.svg">
      <img src="public/brand/wordmark-ink.svg" alt="Survol." width="170">
    </picture>
  </a>
</p>

<p align="center">
  Choisissez un lieu, n'importe où sur Terre. Survol montre les satellites qui l'ont survolé ces 7 derniers jours, les
  images qu'ils ont réellement prises, et les photos aériennes du lieu : IGN depuis 1950 en France, Esri Wayback depuis
  2014 partout.<br>
  Gratuit, sans inscription. Tout se passe dans votre navigateur.
</p>

<p align="center">
  <a href="https://nikoko107.github.io/satellites-ign/"><b>nikoko107.github.io/satellites-ign</b></a>
</p>

> Survol est une copie modifiée de [Watched](https://github.com/dev-Armaan/satellites), d'Armaan Gupta (licence MIT).
> Ce n'est pas le site officiel, qui est [www.watched.earth](https://www.watched.earth).

<p align="center">
  <img src="docs/readme/accueil.jpg" width="100%" alt="La page d'accueil de Survol : le titre « Votre lieu, vu du ciel et de l'espace. », le champ de recherche et des exemples de lieux à gauche ; à droite, le globe entouré d'environ 17 000 satellites.">
</p>

## Toutes les images d'un lieu

Les photos satellite de la semaine et depuis les années 1980, les photos aériennes de l'IGN depuis 1950 et les archives
d'Esri depuis 2014 sont réunies dans la fenêtre du lieu, et rangées par date sur une même frise.

<p align="center">
  <img src="docs/readme/images.jpg" width="100%" alt="Les résultats pour Vannes : le globe centré sur la Bretagne, la fenêtre du lieu à droite avec la dernière vue dégagée, et en bas la frise de toutes les images, qui commence par la photo IGN de 1950–1965.">
  <br>
  <sub>Vannes : 68 images, de 1950 à cette semaine.</sub>
</p>

| Source | Où | Images | Date affichée |
|:--|:--|:--|:--|
| **Satellites** | Partout | Sentinel, Landsat, radar et météo de la semaine, et une vue dégagée tous les trois ans environ depuis les années 1980 | Le jour de la prise de vue |
| **IGN** | France et outre-mer | Ortho HR (BD ORTHO, 20 cm), PCRS (5 cm) là où une collectivité l'a publié, mosaïques de *Remonter le temps* par période depuis 1950, et par année de 2000 à 2024 | La période ou l'année. L'ortho HR et le PCRS n'indiquent pas la leur |
| **Esri Wayback** | Partout | Les versions où la photo de ce lieu a changé, depuis 2014 | Le jour de la prise de vue quand Esri l'indique, sinon celui de la publication |

Seules les images qui existent à cet endroit sont proposées : l'IGN photographie une partie de la France chaque année.
Sur la frise, elles se suivent dans l'ordre, sans échelle de temps ; un second onglet montre les passages des 7 derniers
jours. Les photos aériennes ne sont jamais comptées parmi les images satellite de la semaine.

<p align="center">
  <img src="docs/readme/sources.jpg" width="45%" alt="La liste « Toutes les images » de Vannes, en trois rangées : 40 images satellite, 16 de l'IGN, dont l'ortho HR et le PCRS, et 12 d'Esri.">
</p>

### Le PCRS et l'ortho HR de l'IGN

<p align="center">
  <img src="docs/readme/pcrs.jpg" width="100%" alt="Le PCRS seul, à 5 cm par pixel : l'hôtel de ville de Vannes, sa place, les voitures et le marquage au sol. À droite, la liste filtrée sur l'IGN.">
  <br>
  <sub>Le PCRS, à 5 cm par pixel : on distingue les voitures et le marquage au sol.</sub>
</p>

### Les archives d'Esri Wayback

<p align="center">
  <img src="docs/readme/esri.jpg" width="100%" alt="Deux images Esri du centre de Vannes côte à côte : le 22 octobre 2011 et le 14 avril 2022. La place de l'hôtel de ville a été réaménagée entre les deux.">
  <br>
  <sub>La même place le 22 octobre 2011 et le 14 avril 2022.</sub>
</p>

## Comparer

Touchez une image pour la voir seule, ou affichez-en deux ou quatre côte à côte, quelle que soit leur source. Toutes les
vues se déplacent et zooment ensemble. La liste se filtre par type : satellite, radar, météo, IGN, Esri.

<p align="center">
  <img src="docs/readme/comparaison.jpg" width="100%" alt="Quatre vues synchronisées du centre de Vannes : le PCRS, la photo IGN de 1950–1965, l'ortho HR et l'image Esri du 14 avril 2022.">
  <br>
  <sub>Quatre sources sur la même zone : PCRS, IGN 1950–1965, ortho HR et Esri.</sub>
</p>

<p align="center">
  <img src="docs/readme/satellites.jpg" width="100%" alt="Deux images satellite de Vannes côte à côte, avec le filtre Satellite : Landsat 5 le 12 juin 1986 et Sentinel-2A le 23 novembre 2026.">
  <br>
  <sub>Le filtre « Satellite » : Landsat 5 en 1986, Sentinel-2A en 2026.</sub>
</p>

Une photo satellite a au mieux des pixels de 10 m, une photo aérienne de 20 cm : les mettre côte à côte dézoome jusqu'à
ce que les deux soient lisibles. [`src/ui/aerial/`](src/ui/aerial/), [`src/imagery/aerial.ts`](src/imagery/aerial.ts)

## Annoter et exporter

De petits rectangles de six couleurs, que l'on déplace, redimensionne et oriente à la main. Un rectangle tracé apparaît
dans toutes les vues ; sa position, sa taille et son orientation se règlent ensuite séparément sur chaque image, pour
compenser les écarts de géoréférencement entre les sources. Ils restent dans votre navigateur, lieu par lieu, et ne sont
jamais envoyés.

<p align="center">
  <img src="docs/readme/rectangles.jpg" width="100%" alt="Trois rectangles, orange, bleu et jaune, sur l'ortho HR et sur la photo IGN de 1950–1965. Ils encadrent les mêmes bâtiments dans les deux vues. En bas, la barre d'annotation avec ses six couleurs.">
  <br>
  <sub>Les mêmes bâtiments repérés sur l'ortho HR et sur la photo de 1950–1965, chaque rectangle recalé dans la seconde.</sub>
</p>

*Exporter en PNG* enregistre les vues, leurs noms et leurs dates, les rectangles et les crédits en une seule image.

<p align="center">
  <img src="docs/readme/export.jpg" width="80%" alt="L'image exportée : les deux vues et leurs rectangles, et en bas le nom du lieu, ses coordonnées et le crédit de l'IGN.">
  <br>
  <sub>L'image obtenue.</sub>
</p>

## Suivre les satellites

- **Les passages.** Votre navigateur recalcule les orbites de la semaine pour environ 500 satellites d'imagerie, météo,
  radar ou habités, et note chaque moment où l'un d'eux pouvait voir votre lieu.
- **Les images.** Il cherche dans les archives Sentinel-2, Landsat, et radar Sentinel-1 et NISAR, et dans l'imagerie
  météo de la NASA et d'EUMETSAT, relie chaque image au passage qui l'a prise et vérifie si votre lieu était sous les nuages.
- **Revoir un passage.** Le satellite suit sa vraie trajectoire pendant que sa fauchée balaie le lieu, puis la photo se
  révèle ligne par ligne dans le sens du vol, comme l'appareil l'a enregistrée.
- **Le time-lapse.** Une vue dégagée tous les trois ans environ depuis les années 1980 (Landsat, puis Sentinel-2, plus
  net), ou une par an depuis 2015 : toujours le même carré, en boucle, à enregistrer en vidéo.
- **Le partage.** Un lien rouvre le lieu ou le passage.

<p align="center">
  <img src="docs/readme/reveal.webp" width="49%" alt="Un passage rejoué : une ligne orange avance le long de la trajectoire et dévoile ligne par ligne une photo Sentinel-2C de Palm Jumeirah.">
  <img src="docs/readme/timelapse.webp" width="49%" alt="Time-lapse de la nouvelle capitale administrative de l'Égypte de 2015 à 2026 : un désert traversé par une route devient une ville, une image Sentinel-2 dégagée par an.">
  <br>
  <sub>Un passage rejoué, et onze ans de la nouvelle capitale de l'Égypte (animations du projet d'origine, Watched).</sub>
</p>

### Ce que veut dire « observé »

Chaque passage reçoit l'une de quatre mentions. Seule la première s'accompagne d'une image.

| | Mention | Sens |
|:--|:--|:--|
| ◆ | **Observé** | Une vraie image de ce lieu, prise lors de ce passage, se trouve dans une archive publique. |
| ◇ | **Probablement observé** | Un appareil toujours allumé (Sentinel-2, Landsat, météo polaire) couvrait le lieu, mais aucune image n'en a été publiée. |
| □ | **Aurait pu viser ici** | Un appareil orientable ou commercial était à portée. Son opérateur ne dit pas s'il a regardé. |
| + | **Survolé** | A traversé votre ciel sans appareil connu en train d'enregistrer : l'ISS, Tiangong, un passage au-dessus de l'océan. |

Les satellites météo géostationnaires ne passent jamais : ils observent toute la semaine. Leurs images sont donc
comptées, mais pas eux. Le site dit *observé*, jamais *photographié*. Les règles exactes de chaque mention et de chaque
nombre sont dans [`docs/ACCURACY.md`](docs/ACCURACY.md).

**Ce que Survol ne peut pas voir.** Les photos satellite ont au mieux des pixels de 10 m : on n'y distingue personne. Les
satellites commerciaux qui voient jusqu'à 30 cm ne publient pas où ils ont visé, et la plupart des satellites militaires
ne figurent pas dans les catalogues publics. Les orbites publiques dérivent d'environ un kilomètre, donc l'heure d'un
passage peut être fausse de quelques secondes. Les archives publient des heures ou des jours après la prise de vue : les
passages les plus récents peuvent ne pas encore avoir d'image.

## Comment ça marche

<p align="center">
  <picture>
    <source media="(max-width: 544px) and (prefers-color-scheme: dark)" srcset="docs/readme/pipeline-dark-narrow.svg">
    <source media="(max-width: 544px)" srcset="docs/readme/pipeline-light-narrow.svg">
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/pipeline-dark.svg">
    <img src="docs/readme/pipeline-light.svg" width="100%" alt="Schéma, en anglais, des étapes d'une recherche. Dans le navigateur : 01 le lieu, 02 les passages (SGP4 sur 7 jours, dans des Web Workers), 03 les photos (recherche dans les archives, reliées aux passages), 04 les pixels (tons de la photo et nuages sur le lieu), 05 le partage. En face de chaque étape, le service utilisé : la liste de villes GeoNames intégrée, avec Photon en secours ; les orbites CelesTrak toutes les 6 heures par GitHub Actions ; les archives (Planetary Computer, Element 84, NASA GIBS) ; Planetary Computer pour les découpes et leur masque de nuages ; Cloudflare pour la carte de partage, et Supabase pour le lien.">
  </picture>
  <br>
  <sub>Schéma du projet d'origine, sans l'IGN ni Esri. Sa dernière étape, la carte de partage, n'existe pas sur cette copie.</sub>
</p>

TypeScript, React 19, three.js avec React Three Fiber, zustand et Vite. La recherche des passages et les tons des photos
sont calculés dans des Web Workers, dans votre navigateur ; les tuiles de l'IGN et d'Esri viennent directement de leurs
services, sans clé. Cette copie est hébergée sur GitHub Pages, sans serveur : elle se passe des cartes de partage, des
images Meteosat et de la bande à 15 m de Landsat. Déployé avec un serveur, le projet y ajoute quelques petites fonctions
sur un Cloudflare Worker, le cache d'une heure des dernières images Meteosat d'EUMETSAT et une base Supabase facultative.

### Une recherche qui ne rate aucun passage

Soit *θ* l'angle, au centre de la Terre, entre le satellite et le lieu, et *θ*<sub>champ</sub> le plus grand *θ* pour
lequel le lieu est visible. *θ* ne peut pas varier plus vite que la vitesse angulaire maximale de l'orbite ajoutée à la
rotation de la Terre. La recherche avance donc par pas de |*θ* − *θ*<sub>champ</sub>| / *ω*<sub>max</sub> (de 5 s à
30 min) et retient chaque intervalle où *θ* pourrait atteindre le champ : aucun passage ne tombe entre deux points. Une
recherche par section dorée fixe ensuite le point le plus proche à ±0,1 s.

Face à un calcul exhaustif seconde par seconde sur 22 cas difficiles (les deux pôles, l'antiméridien, Null Island, des
fauchées de 32 km), elle ne rate rien, et le plus grand écart est de 0,65 s. Une semaine pour tous les satellites suivis
prend 1,3 s sur un seul fil d'exécution. [`src/engine/passes.ts`](src/engine/passes.ts)

### 17 000 satellites sur la carte graphique

Le globe dessine tous les objets actifs du catalogue. Un vertex shader résout l'équation de Kepler pour chacun, à chaque
image, à partir d'éléments moyens et des dérives J2 et J4 de SGP4 : environ 17 km d'erreur médiane en orbite basse, soit
un pixel ou deux à l'échelle du globe. La recherche des passages utilise toujours SGP4 complet. La direction du Soleil est
calculée à environ 0,01° près : le terminateur, les reflets sur l'océan et les lumières des villes sont à leur vraie place.
[`src/engine/elements.ts`](src/engine/elements.ts)

### L'heure d'archive n'est pas l'heure du passage

L'heure d'une scène Sentinel-2 marque le début de la bande enregistrée, jusqu'à 7 minutes avant que le satellite
n'atteigne votre lieu. Une image est reliée au passage du même satellite dont le point le plus proche tombe entre
10 minutes avant et 60 minutes après cette heure, et le site affiche toujours l'heure prédite du passage.
[`src/engine/match.ts`](src/engine/match.ts)

### Toutes les images satellite sur une même grille

Chaque découpe suit la grille UTM du lieu, en pixels entiers du satellite (10 m pour Sentinel, 30 m pour Landsat). Les
pixels de l'archive sont donc copiés, pas déformés, et les images d'un même lieu se superposent exactement, sans étape de
recalage. C'est ce qui permet au time-lapse de dérouler onze ans, depuis une même tuile et une même orbite, sans trembler.
[`src/imagery/timelapse.ts`](src/imagery/timelapse.ts)

### Un serveur qui ne sait faire que quatre choses

Dans le projet d'origine : les cartes de partage, les pages de partage, le relais des événements et la bande à 15 m de
Landsat. Dans Supabase, la sécurité par ligne est active, tous les droits sur les tables sont retirés, la clé publique ne
peut appeler que quelques fonctions Postgres limitées en débit, et pg_cron agrège et purge les événements toutes les heures.

Pour aller plus loin, en anglais : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) et, pour le système visuel,
[`docs/DESIGN.md`](docs/DESIGN.md).

## Vie privée

- **Volontairement approximatif.** Une recherche est enregistrée sous la forme d'une cellule de 10 km ; un partage, comme
  un point arrondi à environ 1 km. Jamais de coordonnées exactes, d'adresse IP ni de référent complet.
- **De courte durée.** Les événements et les visites bruts sont supprimés après environ 48 heures (plus tôt les jours
  chargés) ; seuls restent des totaux. Une visite est liée à un identifiant aléatoire qui vit le temps de l'onglet.
- **Surtout hors ligne.** Les noms de lieux viennent d'une liste livrée avec le site : la plupart des recherches ne
  quittent pas votre navigateur.

Le détail, y compris les services qui voient le lieu que vous cherchez, est dans [`docs/PRIVACY.md`](docs/PRIVACY.md)
(en anglais).

## Le lancer chez vous

Node 22.12+, 24 ou 26+.

```bash
git clone https://github.com/nikoko107/satellites-ign.git
cd satellites-ign
npm install
npm run dev
```

Tout le site est alors sur `http://localhost:5173`, sans configuration. L'enregistrement des recherches et les liens de
partage courts demandent un projet Supabase : copiez `.env.example` vers `.env.local` et renseignez `VITE_SUPABASE_URL`
et `VITE_SUPABASE_PUBLISHABLE_KEY` (la clé publiable, jamais une clé secrète : les variables `VITE_` sont envoyées à tous
les navigateurs).

```bash
npm test                  # moteur, imagerie et interface (Vitest)
npm run test:backend      # les fonctions serveur et le Worker
npm run typecheck
npm run build             # le site, /admin et les pages de lieux, dans dist/
npm run dev:worker        # après un build : le Cloudflare Worker, en local

npm run data:celestrak    # met à jour les orbites (CelesTrak demande 2 h entre deux téléchargements)
```

| Adresse | |
|:--|:--|
| `/?q=lat,lon&n=nom` | Ouvre un lieu. Ajoutez `&p=<id du passage>` pour un passage, `&tl=long` pour son time-lapse depuis les années 1980, ou `&tl=1` pour celui depuis 2015. |
| `/place/<slug>` | La page d'un lieu connu (`/place` en donne la liste). Fichiers construits : `npm run dev:worker`, pas `npm run dev`. |
| `/?debug=gl` | Diagnostic WebGL. |
| `/?sandbox=<nom>` | Pages de développement : `engine`, `backend`, `globe`, `imagery`, `results`, `shell`. |
| `/admin.html?mock=1` | La page de statistiques avec des données d'exemple. |

## L'héberger

Cette copie est publiée par [`.github/workflows/pages.yml`](.github/workflows/pages.yml) : sur un fork, choisissez
**Settings > Pages > Source: GitHub Actions**, et chaque envoi sur `main` met le site en ligne.

Un fork tourne aussi sur Cloudflare Workers, sans base de données : déployez-le et activez GitHub Actions pour que les
orbites se mettent à jour. Supabase (partages, statistiques) est facultatif. Pas à pas, en anglais :
[`docs/SELF-HOSTING.md`](docs/SELF-HOSTING.md).

<details>
<summary><b>Organisation du code</b></summary>

```
src/
  engine/       catalogue, profils des satellites, SGP4, recherche des passages et workers,
                liaison aux images, météo, radar et géostationnaires, éléments GPU, bilan
  imagery/      recherche STAC et GIBS, découpes, worker des pixels, nuages sur le lieu,
                rendu radar, time-lapse, noms de lieux, tuiles IGN et Esri
  globe/        la scène three.js : Terre, atmosphère, nuages, satellites, fauchée, caméra
  ui/           système visuel, accueil, résultats, toutes les images et leur comparaison,
                annotations et export PNG, partage, time-lapse, À propos
  app/          contrôleur des phases, écran de démarrage, télémétrie
  seo/          les pages de lieux, leur liste, le plan du site : ce que lisent les moteurs
  admin/        la page de statistiques /admin
api/            carte de partage, page de partage, relais des événements, bande Landsat
worker/         le Cloudflare Worker : les routes, la minuterie du cache d'images
supabase/       migrations et tests SQL
scripts/        catalogue, lieux, pages de lieux, textures, rendu des cartes, base de données
public/         catalogue d'orbites, liste de lieux, textures, marque
```

</details>

## Données et crédits

| Source | Crédit |
|:--|:--|
| Orbites | Éléments orbitaux de [CelesTrak](https://celestrak.org), d'après les données de suivi de l'US Space Force, mis à jour toutes les 6 heures. SGP4 par [satellite.js](https://github.com/shashwatak/satellite-js). |
| Sentinel&#8209;1 et &#8209;2 | Contient des données Copernicus Sentinel modifiées, suivi de l'année de chaque image. |
| Landsat | Images Landsat fournies par l'U.S. Geological Survey et la NASA. |
| NASA&nbsp;GIBS | Images du service GIBS de la NASA, qui fait partie d'EOSDIS. GOES via la NOAA et le CIRA, Himawari via la JMA. |
| Meteosat | Contient des données Meteosat d'EUMETSAT modifiées, suivi de l'année, du [service de cartes d'EUMETSAT](https://view.eumetsat.int). |
| IGN | © IGN – Géoplateforme (BD ORTHO, PCRS, orthophotos historiques), [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). |
| Esri&nbsp;Wayback | World Imagery Wayback : Esri, Vantor, Earthstar Geographics, and the GIS User Community. Les conditions d'utilisation d'Esri s'appliquent. |
| Archives | [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com) et [Element 84 Earth Search](https://element84.com/earth-search/) ; bande à 15 m de Landsat par le [Copernicus Data Space Ecosystem](https://dataspace.copernicus.eu). |
| Lieux | La liste hors ligne est tirée de [GeoNames](https://www.geonames.org) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). [Open-Meteo](https://open-meteo.com) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), [Photon](https://photon.komoot.io) de komoot et [Nominatim](https://nominatim.org) répondent quand elle ne suffit pas. Données cartographiques © [les contributeurs d'OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL). |
| Textures | [Solar System Scope](https://www.solarsystemscope.com/textures/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), d'après Blue Marble et Black Marble de la NASA. Redimensionnées et recompressées pour ce projet. |
| Polices | Instrument Sans et Serif par Instrument, Martian Mono par Evil Martians (SIL OFL 1.1). |

Les captures de cette page contiennent des images © IGN – Géoplateforme, des images Esri World Imagery Wayback (Esri,
Vantor, Earthstar Geographics, and the GIS User Community), des images Landsat (USGS / NASA), des images météo de la NASA
et de la NOAA, et des données Copernicus Sentinel modifiées 2015–2026, comme l'image de partage par défaut. La licence de
chaque fichier fourni est dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Contribuer et licence

Les signalements et les pull requests sont les bienvenus ; [CONTRIBUTING.md](CONTRIBUTING.md) liste les vérifications à
lancer avant. Signalez les problèmes de sécurité en privé, comme l'explique [SECURITY.md](SECURITY.md).

Code sous [licence MIT](LICENSE), © 2026 Armaan Gupta. Les images, les données orbitales, les textures et les polices
gardent leurs propres conditions. Le nom et le logo Watched désignent le site officiel : merci de ne pas présenter un fork
comme tel.

Watched a été créé par Armaan Gupta ([@armaangupt0](https://x.com/armaangupt0) sur X). Survol y ajoute les photos de l'IGN et
d'Esri Wayback, la frise de toutes les images, leur comparaison côte à côte, les annotations et l'export PNG.
