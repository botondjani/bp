# Budapest Káosz

Böngészős túlélős diszpécserjáték (Vite + TypeScript + Three.js). Specifikáció: `SPEC.md`.

## Futtatás
```bash
npm install
npm run dev      # fejlesztői szerver
npm test         # sim-tesztek (vitest)
npm run build    # dist/index.html – egyetlen önálló fájl, duplakattintással megnyitható
```

## Szerkezet
- `src/data/network.json` – kitalált, egyszerűsített hálózat (61 csomópont, 4 metró, 4 villamos, 2 troli, 4 busz, 3 vasút, 4 Volán, 7 híd, városhatár), km-koordinátákkal.
- `src/sim/` – tiszta logika, DOM nélkül: fix lépésköz (1×-en 5 tick/s, 1 valós mp = fél játékperc), aggregált utasok (megálló × célmegálló), legrövidebb út átszállással (Dijkstra), anomáliák, eszközök, `bot.ts` a tesztekhez. Hangolás: `config.ts`.
- `src/render/` – Three.js: vonal-hőtérkép, InstancedMesh járművek/megállók/épületek, nappal–éjszaka.
  - `terrain.ts` – domborzat: sík Pest, dombos Buda (Vár-hegy, Gellért-hegy, Rózsadomb, Budai-hegyek); a metró a Duna alatt alagútban halad.
  - `city.ts` – két part, süllyesztett Duna kőrakparttal, Margit-sziget, bérházak tetővel, erdők, sétahajók.
  - `landmarks.ts` – Országház, Bazilika, Budavári Palota, Mátyás-templom, Halászbástya, Citadella és Szabadság-szobor, Hősök tere, Nyugati és Keleti pályaudvar, Nagy Vásárcsarnok, Dohány utcai zsinagóga, margitszigeti víztorony; hidak saját szerkezettel (Lánchíd kőkapukkal és láncokkal, Erzsébet és Szabadság híd függesztve, Margit híd ívekkel).
  - `kit.ts` – a sok kis alakzatot egyetlen csúcsszínezett mesh-be fűzi (kevés draw call).
  - `vehicles.ts` – járműmodellek (festett karosszéria, üveg/lámpák, kerekek/áramszedő külön): kétkocsis metró, háromtagú villamos, troli áramszedővel, busz, távolsági Volánbusz, mozdony + kocsik.
  - Éjszaka: eljárásos ablakok a bérházakon (véletlenszerűen világítanak), díszkivilágított épületek, fényfüzérek a hidakon, rakparti lámpasor, világító járműablakok; nappal árnyékok.
- `src/ui/` – HTML overlay: HUD, eseménylista, infópanel, BKV INFO sáv, modálok, WebAudio hangok.

## Játékmenet röviden
- Járműtípusok: metró (lila), villamos (sárga), troli (piros), busz (kék), Volánbusz (narancs), vonat (szürke), pótlóbusz (türkiz).
- Elővárosi forgalom: MÁV-fővonalak (Keleti, Nyugati, Déli) és Volán-vonalak (Kőbánya-Kispest, Örs, Árpád híd, Kelenföld) a városhatártól a pályaudvarig; reggel befelé, délután kifelé áramlanak az ingázók.
- Kattintható: megálló/pályaudvar/városhatár, vonal, jármű, híd – mindegyik saját akciókkal.
- 17 eseménytípus járműtípusonként (`src/sim/anomalies.ts`), mindegyikre legalább egy válasz: szerelő, rendőr, hókotrás, túlóra, pótlóbusz, tartalék jármű, bemondás.
- Gazdaság (`src/sim/economy.ts`): fejlesztési pontok az elszállított utasok után (ideges városban kevesebb). Beszerzés előre, szállítási idővel (pótlóbusz, szerelő, rendőr, sofőr, tartalék járművek, gyorsabb kivonulás, PR, csuklós pótlóbuszok); sürgős bérlés azonnal, 90 percre, ha valamiből hiány van (a hiányzó válasz mellett jelenik meg); megállóbővítés (+50% férőhely/szint); vonalfejlesztés (új jármű, pályafelújítás +15% sebesség, nagyobb járművek +25%).
- Átláthatóság: egyszerre legfeljebb 2 esemény (óránként lassan nő, max. 7); minden eseménynek sorszáma van a térképen és a listában; állapotsor (kezeletlen / enyhítve / egység úton / dolgozik, folyamatjelzővel); a kiküldött egységek útvonala látszik; elhárításkor „✓ Megoldva” és −3% idegesség.
- Szünet új eseménynél (alapból be, a ⏸❗ gombbal kikapcsolható): a játék megáll, a kártya elmondja, mi történt és mit lehet tenni; a ★ a javasolt lépés.
- Nyugodt nézet: a rendben lévő vonalak és megállók halványak, csak a terhelt (sárga/piros) részek színesek; a glória csak telített járműveknél pulzál.
- Sebesség 0,25×–8×.

## Mért eredmények (`npm test`, 8 seed)
- 1 teljes játéknap hiba nélkül lefut; csúcsban az átlagos zsúfoltság > 5× az éjjelinél.
- Minden eseménytípus előidézhető, minden válasza lefut, feloldás után minden visszaáll.
- Lassú kezdés: az első esemény 25 játékperc után, az első órában ~2 enyhe esemény; az 5. órában már ~5–10 óránként, egyre súlyosabbak.
- Beavatkozás nélkül a medián túlélés ~285 játékperc (≈ 9–10 valós perc 1×-en); okos reagálással pontköltés nélkül ~700 (2,5×), pontköltéssel ~1540 (5,4×) – a forgalom óráról órára nő, így a legjobb játék is egyszer véget ér.

## Egyszerűsítések
- A szerelők/rendőrök légvonalban haladnak, a Dunán a legközelebbi nyitott hídon kelnek át (nincs utcahálózat).
- A járművek nem „ütköznek”: lezárt szakasz előtt visszafordulnak (rövidített forduló), a lerobbant jármű a szakaszt zárja.
