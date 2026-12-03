// Belépési pont: a szimuláció fix lépésközzel fut, a renderelés ettől függetlenül.
import './style.css';
import { Sim } from './sim/sim';
import { TICKS_PER_SEC } from './sim/config';
import { View } from './render/view';
import { UI, Controls, loadRecords } from './ui/ui';
import { unlockAudio, sfx } from './ui/sound';

const sim = new Sim({ seed: (Date.now() % 1e9) | 0 });
const view = new View(document.getElementById('c') as HTMLCanvasElement, sim);
const ctl: Controls = { speed: 1, paused: true };
const ui = new UI(sim, view, ctl);

// kattintás vs. húzás megkülönböztetése
const canvas = view.renderer.domElement;
let down: [number, number] | null = null;
canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) ui.onPick(view.pick(e.clientX, e.clientY));
  down = null;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const best = loadRecords()[0];
document.getElementById('bestStart')!.textContent = best ? `Rekord: ${best.score} pont` : '';
document.getElementById('startBtn')!.addEventListener('click', () => {
  unlockAudio();
  sfx.chime();
  document.getElementById('start')!.classList.add('hidden');
  ctl.paused = false;
});

let last = performance.now(), acc = 0, upgradeOpen = false, overShown = false;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!ctl.paused && !sim.gameOver && !upgradeOpen) {
    acc += dt * TICKS_PER_SEC * ctl.speed;
    let n = 0;
    while (acc >= 1 && n++ < 40) { sim.step(); acc -= 1; }
    if (acc > 1) acc = 0;
  }
  if (sim.pendingUpgrade && !upgradeOpen) { upgradeOpen = true; ui.showUpgrade(() => { upgradeOpen = false; }); }
  view.update(Math.min(1, acc), dt);
  ui.update();
  if (sim.gameOver && !overShown) { overShown = true; ui.showGameOver(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
