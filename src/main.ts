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

// kattintás/koppintás vs. húzás és kétujjas mozdulat megkülönböztetése
const canvas = view.renderer.domElement;
const active = new Set<number>();
let down: [number, number] | null = null, multi = false;
canvas.addEventListener('pointerdown', (e) => {
  active.add(e.pointerId);
  if (active.size > 1) multi = true;
  if (e.button === 0 && active.size === 1) down = [e.clientX, e.clientY];
});
const release = (e: PointerEvent, tap: boolean) => {
  const tol = e.pointerType === 'touch' ? 10 : 5;
  if (tap && down && !multi && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < tol) ui.onPick(view.pick(e.clientX, e.clientY));
  active.delete(e.pointerId);
  if (active.size === 0) { down = null; multi = false; }
};
canvas.addEventListener('pointerup', (e) => release(e, true));
canvas.addEventListener('pointercancel', (e) => release(e, false));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const best = loadRecords()[0];
document.getElementById('bestStart')!.textContent = best ? `Rekord: ${best.score} pont` : '';
document.getElementById('startBtn')!.addEventListener('click', () => {
  unlockAudio();
  sfx.chime();
  document.getElementById('start')!.classList.add('hidden');
  ctl.paused = false;
});

let last = performance.now(), acc = 0, overShown = false;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!ctl.paused && !sim.gameOver) {
    acc += dt * TICKS_PER_SEC * ctl.speed;
    let n = 0;
    while (acc >= 1 && n++ < 40) { sim.step(); acc -= 1; }
    if (acc > 1) acc = 0;
  }
  view.update(Math.min(1, acc), dt);
  ui.update();
  if (sim.gameOver && !overShown) { overShown = true; ui.showGameOver(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
