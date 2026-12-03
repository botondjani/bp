# Budapest Káosz – játékspecifikáció

Böngészős (desktop) túlélős diszpécserjáték. A város magától működik, a játékos a felbukkanó anomáliákat kezeli. A cél: az utasok idegességét minél tovább kordában tartani.

## Látvány
- **Stilizált low-poly 3D Budapest**, felülnézet / enyhén döntött izometrikus kamera. Zoom (görgő), pásztázás (húzás), forgatás (jobb gomb).
- Elemek: Duna, Margit-sziget, a fő hidak (Árpád, Margit, Lánchíd, Erzsébet, Szabadság, Petőfi, Rákóczi), kerület-blokkok egyszerű dobozépületekkel, néhány ikonikus tájékozódási pont (Parlament, Gellért-hegy, Bazilika) egyszerűsített formában.
- **Animált járművek** a vonalakon: metrószerelvény, villamos, busz, pótlóbusz. Mindegyik felismerhető, egyszerű low-poly forma.
- Nappal/éjszaka ciklus fénnyel (opcionális, a csúcsidőhöz kötve).

## Színkódok (zöld → sárga → piros)
1. **Jármű telítettsége** – a jármű teteje / körvonala.
2. **Megálló zsúfoltsága** – a megálló oszlopa / gyűrűje, felette a várakozók száma.
3. **Vonalszakasz terhelése** – maga a vonal színeződik hőtérképként a két megálló között.
A vonalak saját színe (M1 sárga, M2 piros, M3 kék, M4 zöld, villamos sárga, busz kék) halványan megmarad, a terhelés rétegként jelenik meg rajta. Kapcsolható nézet: „vonalszín” / „terhelés”.

## Hálózat (kitalált, egyszerűsített, kézzel definiált JSON)
- **Metró:** M1–M4, a valóságoshoz hasonló nyomvonal, 6–10 megálló vonalanként.
- **Villamos:** 4-6 (Nagykörút), 2 (rakpart), plusz 1–2 további.
- **Busz:** 4–6 fő buszvonal, köztük hídon átkelők.
- Átszállópontok: Deák, Kálvin, Keleti, Széll Kálmán, Batthyány stb.
- Adat: `network.json` (megállók koordinátával, vonalak megállósorrenddel, járműtípus, kapacitás, alap járatsűrűség).

## Szimuláció
- A motor fix lépésközzel fut (pl. 10 tick/s), és **teljesen külön van a rendereléstől**.
- Az utasok **aggregáltan** szerepelnek (megállónként és célirányonként darabszám), nem egyedi ágensek.
- Igénygenerálás: napszak-görbe (reggeli/délutáni csúcs) × megállósúly. A játékidő gyorsított (1 valós perc ≈ 1 játékóra), és körbeér.
- Útvonal: legrövidebb út a hálózati gráfon, átszállással. Lezárt szakasz esetén újratervez.

## Idegesség (a fő mérőszám)
- Minden megállónak és járműnek van idegességszintje. Nő, ha: sokat várnak, tömött a jármű, kimarad a járat, vagy kerülőt kell tenni.
- **Városi idegesség-mérő** (0–100%) a HUD-on. **Ha eléri a 100%-ot, vége a játéknak** („Lemondásra szólítanak fel”).
- Pontszám = túlélt játékidő + elszállított utasok. A rekord localStorage-ban tárolódik.

## Anomáliák (idővel egyre gyakoribbak és súlyosabbak)
- Metróleállás egy szakaszon
- Jármű lerobbanása (a pályát is blokkolja)
- Hídlezárás (felvonulás, filmforgatás, felújítás)
- Baleset / rendőri intézkedés villamospályán
- Tömegrohamok (meccs, koncert, Sziget)
- Időjárás (hó: minden lassul)
- Sofőrhiány (egy vonal ritkul)

Mindegyik felugró kártyaként jelenik meg a térképen, a hely jelölésével. Humoros BKV-stílusú szöveggel.

## Játékos eszközei (véges erőforrás + cooldown)
- **Pótlóbusz indítása:** a leállt szakaszra küldöd. A játékos megállókra kattintva rajzolja meg az útvonalat. A buszkészlet véges.
- **Járatsűrítés / átirányítás:** tartalék szerelvényt tesz egy vonalra, vagy elvesz onnan.
- **Szerelő / rendőr kiküldése:** a jármű a garázsból / őrsről valós úton megy oda, és a megoldás időbe telik. Kevés van belőlük.
- **Utastájékoztatás:** egy megállóban vagy vonalon bemondás, ami az utasok egy részét átterel egy alternatív útvonalra, és kicsit csökkenti az idegességet. Van cooldownja.
- Időnként fejlesztés választható (több tartalék, gyorsabb szerelő, nagyobb buszok).

## UI
- Felül HUD: idegesség-mérő, játékidő/napszak, pontszám, erőforrások.
- Jobb oldalon az aktív anomáliák listája; kattintásra a kamera odarepül.
- Alul futó „BKV INFO” hangosbemondó-sáv vicces üzenetekkel.
- Kattintás megállóra/járműre: infópanel (várakozók, telítettség, idegesség).
- Szünet és 1×/2×/4× sebesség.

## Tech stack
- Vite + TypeScript + **Three.js** (ha kell, three-stdlib a kamerakezeléshez).
- Mappák: `sim/` (tiszta logika, DOM nélkül, unit-tesztelhető), `render/` (Three.js), `ui/` (HTML overlay), `data/network.json`.
- Teljesítmény: több száz jármű esetén InstancedMesh.

## Mérföldkövek és sikerkritériumok
1. **Statikus város + hálózat:** a low-poly Budapest kirajzolódik, a vonalak és megállók a network.json alapján látszanak, a kamera vezérelhető. *Kész, ha:* minden vonal és híd látszik, és 60 fps megy desktopon.
2. **Mozgó járművek:** a járművek menetrend szerint járnak, megállnak a megállókban, a hidakon is helyesen kelnek át. *Kész, ha:* egy teljes játéknapon át fut hiba nélkül.
3. **Utasok + színkódok:** igény, beszállás, átszállás, és mindhárom színkód működik. *Kész, ha:* a csúcsidőben látványosan pirosodik a város, éjjel zöldül.
4. **Anomáliák + idegesség + game over.** *Kész, ha:* beavatkozás nélkül kb. 3–5 perc alatt vége a játéknak.
5. **Eszközök + fejlesztések.** *Kész, ha:* ügyes játékkal érezhetően tovább lehet húzni, mint beavatkozás nélkül (sim-tesztben mérve egy egyszerű bot-stratégiával).
6. **Csiszolás:** hangok, szövegek, nappal/éjszaka, rekordtábla.
