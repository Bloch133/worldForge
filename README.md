# WorldForge 1.9.3 Beta

Animation development branch: open `animation-studio.html` via a local HTTP server or a deployed copy to preview the existing rig with the new animation controller. The live v1.9.3 link below is unchanged until these changes are integrated and deployed. See `docs/ANIMATION-1.9.3.md` for testing.

Current test version: https://bloch133.github.io/worldForge/v1.9.3/ . The link is published through GitHub Pages; deployment must complete before use. Local play/editor requires no account. Open Settings → Beta diagnostics after playing and copy the report for device testing. The report is local and is not transmitted automatically. See `docs/BETA-1.9.0.md` for acceptance criteria. This is a beta, not production release. The older documentation below is historical and does not describe every current feature.

# WorldForge 1.2 Mobile Preview

Upload filerne i ZIP-pakkens rod til samme GitHub Pages-repository som før. Spiltilstanden fylder det tilgængelige browservindue på mobil. For at spille uden Safaris adresselinje: Åbn HTTPS-siden i Safari, Del → Føj til hjemmeskærm → Åbn som webapp → Tilføj. Åbn derefter ikonet. Spilmenuen åbnes med ☰ og missionen med ⓘ. Gemte verdener er lokale til den pågældende browser/webapp; eksportér vigtige verdener som JSON før opdatering.

# Vigtigt – iPhone og Android

Åbn ikke spilfilen i en filforhåndsvisning. Upload projektet til GitHub Pages og åbn HTTPS-adressen i Safari eller Chrome. Hvis 3D ikke virker, tilføj `?2d` til adressen. På PC kan den samlede HTML-fil åbnes direkte i Chrome, Edge eller Firefox.

# WorldForge — Adventure Creator 1.0 Preview

Et selvstændigt browserbaseret spilprojekt i HTML, CSS og JavaScript. Inspireret af kreative 3D-spilplatforme, med egne procedurelle modeller og værktøjer. Dette er en **testudgivelse**, ikke en færdig, sikkerhedsgennemgået eller produktionsklar offentlig tjeneste. Ingen officiel relation til Gameglobe eller Fortnite; arbejdstitlens rettigheder er ikke undersøgt.

## Spil uden installation

På en PC: åbn `index.html` i en moderne browser, eller brug den medfølgende `WorldForge-1.0-Preview.html` (samlet fil, leveres separat). Hvis browseren ikke tillader lokale filer, brug GitHub Pages eller start `python -m http.server 8000` i projektmappen. Åbn `http://localhost:8000`.

På iPhone/Android: brug den publicerede HTTPS-adresse fra GitHub Pages i Safari/Chrome. Tryk på retningsknapperne og HOP; træk i banen for at rotere kameraet. Skærmbilledet kan vendes til landskab. På PC: WASD/pile og mellemrum; træk med musen, scroll for zoom. 3D kræver WebGL; ellers bruges automatisk en spilbar top-down 2D-reservetilstand. En service worker kan cache den statiske udgave efter første vellykkede HTTPS-besøg (ikke onlinefunktionerne).

## GitHub Pages (gratis statisk hosting)

1. Opret et nyt repository, fx `WorldForge`, som Public på GitHub.
2. Udpak ZIP-filen og upload filerne i ZIP'ens rod. Du kan udelade `server.cjs`, hvis du kun vil have den lokale udgave. Upload ikke serverens datafil.
3. Under Settings → Pages → Build and deployment: Deploy from a branch → `main` → `/(root)` → Save.
4. Åbn adressen, som GitHub viser, typisk `https://DIT-BRUGERNAVN.github.io/WorldForge/`. Det er ikke en allerede publiceret adresse.

Du kan spille alle fire eventyr, bygge, gemme, eksportere, importere og optjene lokal XP uden backend. Browserens lagring er pr. enhed og browser. Gem eksplicit, og eksportér vigtige verdener som JSON; browserdata kan forsvinde.

## Spilcenter og editor

- Fire baner: The Emerald Isles, The Lost Temple, Skyline Sprint, Crystal Valley. Missioner: krystaller, mål, kontaktkanaler og tidsløb. XP, niveau, personlige rekorder.
- 23×23 redigerbare felter, trindelt terræn, pensel, materialer, natur, konstruktioner, start/mål, checkpoints, fjender, fælder, platforme, springplader og skattekister. Ét objekt pr. felt. Fire farvekodede logikkanaler: vælg kanal i panelet inden placering af kontakt/port. Alle porte på samme kanal åbnes af en aktiveret kontakt. Det er en regelbaseret editor, ikke fuld visuel nodeprogrammering.
- Vælg outfit, hudfarve, hår og hovedbeklædning. Gem op til 30 egne verdener, fortryd/gentag, eksportér og importér JSON. Ældre schema-1 v0.2-verdener kan importeres. Lav backup af den gamle version før opgradering.

## Valgfri online-server (Node.js 22+)

Node-serveren leverer konti, publicerede verdener, likes og fælles rum med periodisk synkronisering af spillerpositioner. Hver spiller har sin egen missionsstatus; døre, fjender, samlegenstande og fysik er **ikke** synkroniseret. Ingen chat eller betalinger.

Start på egen PC: `node server.cjs`, åbn `http://127.0.0.1:8787/` og gå til Fællesskab. Serveradresse kan være tom, når spillet serveres af denne server. Opret to forskellige brugere i separate browsere, publicér en verden, vælg den fra online-listen, og tryk Spil med andre. Brug testkodeord, ikke dit normale kodeord. Standard binding er loopback. `PORT`, `HOST`, `WF_DATA` og `WF_ORIGIN` er miljøvariabler. Data gemmes i lokal JSON; sessions og rum er i hukommelsen.

GitHub Pages kan ikke køre Node. Ved offentlig brug skal du selv have en separat backend med HTTPS og vedvarende disk, begrænset CORS (`WF_ORIGIN=https://DIT-BRUGERNAVN.github.io`), korrekt reverse proxy, backup, overvågning, moderation, privatlivsvilkår, konto-/slettefunktioner og sikkerhedsgennemgang. Serveren er et udviklingsværktøj, ikke klar til åbent internet; ingen server er oprettet eller publiceret. Ved HTTPS skal den indtastede serveradresse ligeledes være HTTPS.

## Kendte begrænsninger og test

Koden er syntakskontrolleret. I Chromium blev 2D-reservetilstand, navigation, gemning, keyboard og pointerstyring afprøvet i desktop- og mobilstørrelse med simuleret browserlagring; en Node HTTP-test af serverens konto/publicering/likes/rum er bestået. WebGL er ikke tilgængelig i testmiljøet, så den faktiske 3D-visning, Safari på iPhone, Android, offline-cache og offentlige deployment-forløb er ikke verificeret. Ingen fuld gennemspilning af alle baner. Grafikken er simple originale geometriske modeller, ikke et kommercielt grafikniveau. Ingen tunneller, komplet nodeprogrammering, fuldt multiplayer, real-time fælles fysik, offentlig moderation eller skaleret database. Preview kræver videre test før offentlig lancering.

Filer: `index.html`, `style.css`, `game.js` (spil og editor), `online.js` (valgfri serverklient), `server.cjs` (valgfri Node-server), `manifest.webmanifest`, `sw.js`, `icon.svg`. `CHANGELOG.md` beskriver de vigtigste versionsændringer.


## Art direction
Denne version fokuserer især på en mere farverig, stiliseret og eventyrlig grafik inspireret af blandingen mellem klassisk Gameglobe og moderne hero-adventure-spil.
