# Plaggjakt 👗

Last opp et bilde av et klesplagg du har funnet på nettet (ofte for dyrt), så
finner appen lignende plagg fra andre nettbutikker og **sammenligner prisen**.

Slik fungerer det: du åpner appen, laster opp en bildefil i filteret øverst, og
får opp lignende plagg sortert etter likhet – med en tydelig markering av hvor
du sparer mest.

## Kom i gang

```bash
npm install
npm start
```

Åpne http://localhost:3000 og last opp et bilde.

## Tre søkemotorer

Appen velger automatisk den beste tilgjengelige motoren:

| Motor | Hva | Krav |
|-------|-----|------|
| **CLIP (lokal)** | **Aktiv som standard** – visuell bildegjenkjenning som låser treffene til samme plaggtype og rangerer samme farge øverst | Ferdige embeddings følger med (`data/embeddings.json`) |
| **Google Lens** | Live treff fra hele nettets nettbutikker, farge-rangert | `SERPAPI_KEY` (se `.env.example`) |
| **Demo (mock)** | Reserve hvis embeddings mangler – viser flyten med innebygd katalog | Ingenting |

Katalogen bruker ekte klesbilder, og CLIP-embeddings for dem er forhåndsberegnet
og inkludert. Appen bruker derfor CLIP-bildegjenkjenning fra første start.

### Regenerere CLIP-embeddings (kun ved endret katalog)

Embeddings følger med, men hvis du endrer bildene i `data/catalog.json`:

```bash
npm run embed   # beregner embeddings på nytt, krever internett
npm start
```

### Slå på ekte nettbutikk-treff (Google Lens via SerpApi)

1. Kopier `.env.example` til `.env` og fyll inn `SERPAPI_KEY` (gratis nivå finnes
   på [serpapi.com](https://serpapi.com)).
2. `npm start`. Når nøkkelen er satt blir live nettsøk **automatisk
   standardmotor**, og du får ekte produkter fra hele nettet med pris og lenke.

Hvordan det virker: Google Lens slår opp på en bilde-URL, så appen laster det
opplastede bildet opp til en **midlertidig** offentlig bilde-host (litterbox,
som sletter bildet etter 1 time) og sender den URL-en til SerpApi/Google. Du
trenger altså ingen egen offentlig server. Feiler live-søket, faller appen
automatisk tilbake til den lokale CLIP-motoren.

Lens gir allerede samme plaggtype. Oppå det trekker appen ut fargen fra hvert
live produktbilde og **løfter samme farge som det opplastede plagget øverst**,
slik at de likeste treffene kommer først.

**Personvern:** hvert live-søk sender det opplastede bildet til bilde-hosten og
til SerpApi/Google. Vil du unngå det, la `SERPAPI_KEY` stå tom – da brukes kun
den lokale CLIP-motoren.

## Tilpasse katalogen

Rediger `data/catalog.json`. Hvert plagg har `name`, `store`, `price`,
`currency`, `category`, `productUrl` og `imageUrl`. Bytt `imageUrl` til ekte
produktbilder, og kjør `npm run embed` på nytt hvis du bruker CLIP.

## Struktur

```
server.js                     Express-server + API
src/providers/                mock / clip / serpapi søkemotorer
src/clip-model.js             Transformers.js CLIP-innpakning
src/catalog.js                laster katalog + embeddings
scripts/build-embeddings.js   npm run embed
data/catalog.json             produktkatalog
public/                       frontend (HTML/CSS/JS)
```
