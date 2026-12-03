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
- `src/data/network.json` – kitalált, egyszerűsített hálózat (53 megálló, 4 metró, 4 villamos, 4 busz, 7 híd), km-koordinátákkal.
- `src/sim/` – tiszta logika, DOM nélkül: fix lépésköz (10 tick/s, 1 valós mp = 1 játékperc), aggregált utasok (megálló × célmegálló), legrövidebb út átszállással (Dijkstra), anomáliák, eszközök, `bot.ts` a tesztekhez. Hangolás: `config.ts`.
- `src/render/` – Three.js: low-poly város, vonal-hőtérkép, InstancedMesh járművek/megállók/épületek, nappal–éjszaka.
- `src/ui/` – HTML overlay: HUD, eseménylista, infópanel, BKV INFO sáv, modálok, WebAudio hangok.

## Mért eredmények (`npm test`, 8 seed)
- 1 teljes játéknap hiba nélkül lefut; csúcsban az átlagos zsúfoltság > 5× az éjjelinél.
- Beavatkozás nélkül a medián túlélés ~200 játékperc (≈ 3,3 perc 1×-en).
- Bot-stratégiával (kiküldés, pótlóbusz, bemondás, sűrítés, fejlesztések) ~450 játékperc (≈ 2,2×).

## Egyszerűsítések
- A szerelők/rendőrök légvonalban haladnak, a Dunán a legközelebbi nyitott hídon kelnek át (nincs utcahálózat).
- A járművek nem „ütköznek”: lezárt szakasz előtt visszafordulnak (rövidített forduló), a lerobbant jármű a szakaszt zárja.
