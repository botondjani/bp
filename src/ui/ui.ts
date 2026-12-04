// HTML overlay: HUD, anomálialista, infópanel, BKV INFO sáv, címkék, modálok.
import type { Anomaly, Sim } from '../sim/sim';
import { modeName } from '../sim/sim';
import { TICKER_FILLER } from '../sim/texts';
import * as E from '../sim/economy';
import * as C from '../sim/config';
import { MODE_NAME } from '../sim/network';
import { ANOMALY_DEFS, RESPONSE_HINT, RESPONSE_LABEL, type ResponseKind } from '../sim/anomalies';
import type { Pick, View } from '../render/view';
import { setMuted, muted, sfx } from './sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const pct = (x: number) => `${Math.round(x * 100)}%`;
const ICON = Object.fromEntries(Object.entries(ANOMALY_DEFS).map(([k, d]) => [k, d.icon])) as Record<string, string>;
const REC_KEY = 'budapestKaosz.records';
export interface Rec { score: number; minutes: number; delivered: number; date: string }
export const loadRecords = (): Rec[] => { try { return JSON.parse(localStorage.getItem(REC_KEY) ?? '[]'); } catch { return []; } };

export interface Controls { speed: number; paused: boolean }
export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
/** Kis képernyő (telefon): ugyanaz a feltétel, mint a CSS-ben. */
const compact = () => matchMedia('(max-width: 900px), (max-height: 500px)').matches;
const RESPOND_SAY: Record<ResponseKind, string> = {
  mechanic: 'A szerelő elindult. Kérjük, ne dudáljanak rá.',
  police: 'A rendőrség úton van. Kérjük, maradjanak nyugodtak, vagy legalább csendesek.',
  plow: 'A hókotrók kivonultak. A hó ellenáll.',
  overtime: 'Túlóra elrendelve. A sofőrök kávét kapnak.',
  replacement: 'Pótlóbuszok indulnak. A metróérzést a zsúfoltság biztosítja.',
  boost: 'Tartalék jármű áll forgalomba. A garázs most üresebb.',
  announce: '',
};

export class UI {
  selected: Pick = null;
  draft: number[] | null = null;
  draftBuses = 3;
  shopOpen = false;
  /** Új eseménynél megáll a játék és megmutatja a lehetőségeket. */
  autoPause = localStorage.getItem('budapestKaosz.autoPause') !== '0';
  private focusId: number | null = null;
  private badges: { el: HTMLDivElement; x: number; z: number; until: number }[] = [];
  private sideSig = '';
  private labels: HTMLDivElement[] = [];
  private pins = new Map<number, HTMLDivElement>();
  private tickerQ: string[] = [];
  private tickerBusy = false;
  private lastFiller = 0;
  private toastTimer = 0;
  private frame = 0;

  constructor(private sim: Sim, private view: View, private ctl: Controls) {
    this.buildHud();
    const lab = $('labels');
    for (let i = 0; i < sim.N; i++) {
      const d = document.createElement('div');
      d.className = 'label';
      lab.appendChild(d);
      this.labels.push(d);
    }
    $('side').addEventListener('pointerdown', (e) => this.onAction(e));
    $('info').addEventListener('pointerdown', (e) => this.onAction(e));
    $('draftbar').addEventListener('pointerdown', (e) => this.onAction(e));
    $('pins').addEventListener('pointerdown', (e) => this.onAction(e));
    $('shop').addEventListener('pointerdown', (e) => this.onAction(e));
    $('focus').addEventListener('pointerdown', (e) => this.onAction(e));
    // kis képernyőn az eseménylista egy gomb mögé kerül
    $('sideToggle').addEventListener('click', () => {
      document.body.classList.toggle('side-open');
      $('sideToggle').classList.remove('alert');
      if (document.body.classList.contains('side-open')) this.selected = null;
    });
    $('tickerText').addEventListener('animationend', () => { this.tickerBusy = false; });
    this.say('Jó reggelt, diszpécser! A város magától működik. Egyelőre.');
  }

  private buildHud() {
    $('hud').innerHTML = `
      <div class="meter"><div class="meterlabel">Városi idegesség <b id="angerTxt">0%</b></div><div class="bar"><div id="angerBar"></div></div></div>
      <div class="hudbox"><div id="clock">—</div><div class="sub" id="phase"></div></div>
      <div class="hudbox scorebox"><div id="score">0</div><div class="sub">pontszám · rekord <span id="best">0</span></div></div>
      <div class="hudbox money"><div id="money">💰 0</div><div class="sub" id="earn">fejlesztési pont</div></div>
      <div class="hudbox res" id="res"></div>
      <div class="hudbox btns">
        <button data-k="pause" title="Szünet (Space)">⏸</button>
        <button data-k="autopause" id="apBtn" title="Szünet új eseménynél: a játék megáll és megmutatja, mit tehetsz">⏸❗</button>
        <button data-k="slower" title="Lassítás (−)">−</button><span id="speedTxt" class="speed">1×</span><button data-k="faster" title="Gyorsítás (+)">+</button>
        <button data-k="view" title="Nézet váltása: terhelés / vonalszín (H)" id="viewBtn">🎨</button>
        <button data-k="shop" title="Beszerzés és bérlés (B)" id="shopBtn">🛒 Bolt</button>
        <button data-k="draft" title="Pótlóbusz-útvonal rajzolása (P)" id="draftBtn">🚌 Pótló</button>
        <button data-k="mute" id="muteBtn" title="Hang">🔊</button>
      </div>`;
    $('hud').addEventListener('click', (e) => {
      const k = (e.target as HTMLElement).closest('button')?.dataset.k;
      if (!k) return;
      sfx.click();
      this.hotkey(k);
    });
    window.addEventListener('keydown', (e) => {
      const map: Record<string, string> = { ' ': 'pause', '+': 'faster', '=': 'faster', '-': 'slower', h: 'view', p: 'draft', b: 'shop', Escape: 'cancel' };
      SPEEDS.forEach((_, i) => { map[String(i + 1)] = `s${i}`; });
      const k = map[e.key];
      if (k) { e.preventDefault(); this.hotkey(k); }
    });
  }

  hotkey(k: string) {
    if (k === 'pause') this.ctl.paused = !this.ctl.paused;
    const si = SPEEDS.indexOf(this.ctl.speed);
    if (k === 'faster') { this.ctl.speed = SPEEDS[Math.min(SPEEDS.length - 1, si + 1)]; this.ctl.paused = false; }
    if (k === 'slower') { this.ctl.speed = SPEEDS[Math.max(0, si - 1)]; this.ctl.paused = false; }
    if (/^s\d$/.test(k)) { this.ctl.speed = SPEEDS[+k.slice(1)]; this.ctl.paused = false; }
    if (k === 'view') this.view.heatMode = !this.view.heatMode;
    if (k === 'mute') setMuted(!muted);
    if (k === 'autopause') {
      this.autoPause = !this.autoPause;
      localStorage.setItem('budapestKaosz.autoPause', this.autoPause ? '1' : '0');
      this.toastOk(this.autoPause ? 'Új eseménynél megáll a játék.' : 'Új eseménynél nem áll meg a játék.');
    }
    if (k === 'draft') this.draft = this.draft ? null : [];
    if (k === 'cancel') { this.draft = null; this.selected = null; this.shopOpen = false; }
    if (k === 'shop') this.shopOpen = !this.shopOpen;
    $('shop').classList.toggle('hidden', !this.shopOpen);
    if (this.shopOpen) this.updateShop();
    this.view.setDraft(this.draft ?? []);
  }

  say(text: string) { this.tickerQ.push(text); }

  // ---------- kattintás a térképen ----------
  onPick(p: Pick) {
    if (this.draft && p?.kind === 'station') {
      if (this.draft[this.draft.length - 1] !== p.idx) this.draft.push(p.idx);
      this.view.setDraft(this.draft);
      sfx.click();
      return;
    }
    this.selected = p;
    if (p) { sfx.click(); if (compact()) document.body.classList.remove('side-open'); }
  }

  // ---------- gombok (delegálva) ----------
  private onAction(e: Event) {
    const el = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
    if (!el) return;
    e.preventDefault();
    const sim = this.sim, act = el.dataset.act!, id = Number(el.dataset.id);
    let err: string | null = null;
    switch (act) {
      case 'fly': { const a = sim.anomalies.find((x) => x.id === id); if (a) this.view.flyTo(a.x, a.z); break; }
      case 'respond': {
        const k = el.dataset.r as ResponseKind;
        err = sim.respond(id, k);
        if (!err) { if (k === 'announce') sfx.chime(); else this.say(RESPOND_SAY[k]); this.toastOk('Intézkedés elindítva.'); }
        if (!err && this.focusId === id) this.closeFocus();
        break;
      }
      case 'focusGo': this.closeFocus(); break;
      case 'focusOff': this.closeFocus(); this.hotkey('autopause'); break;
      case 'disband': sim.disbandReplacement(id); this.say('A pótlóbuszok visszatérnek a garázsba. Vagy a büfébe.'); break;
      case 'announce': err = sim.announce(id); if (!err) sfx.chime(); break;
      case 'announceLine': err = sim.announceLine(id); if (!err) sfx.chime(); break;
      case 'plus': err = sim.adjustLine(id, 1); break;
      case 'minus': err = sim.adjustLine(id, -1); break;
      case 'flyst': { const s = sim.net.stations[id]; this.view.flyTo(s.x, s.z); break; }
      case 'crowd': err = sim.crowdControl(id); if (!err) this.say('Rendőrök indulnak a tömeghez. Kérjük, ne tapsoljanak.'); break;
      case 'boostConn': err = sim.boostConnections(id); break;
      case 'lineRepl': err = sim.lineReplacement(id); if (!err) this.say(`Pótlóbuszok indulnak a(z) ${sim.lines[id].name} vonal mentén.`); break;
      case 'draftFrom': this.draft = [id]; this.view.setDraft(this.draft); break;
      case 'selLine': this.selected = { kind: 'line', idx: id }; break;
      case 'close': this.selected = null; break;
      case 'closeShop': this.hotkey('shop'); break;
      case 'buy': err = sim.buy(el.dataset.k as E.ShopKind, el.dataset.m as never); if (!err) { sfx.resolved(); this.toastOk('Megrendelve.'); } break;
      case 'rent': err = sim.rent(el.dataset.k as E.RentKind, el.dataset.id ? id : undefined); if (!err) sfx.resolved(); break;
      case 'rentResp': err = sim.rentAndRespond(id, el.dataset.r as ResponseKind); if (!err) { sfx.resolved(); if (this.focusId === id) this.closeFocus(); } break;
      case 'upStation': err = sim.upgradeStation(id); if (!err) this.toastOk('Bővítés megrendelve.'); break;
      case 'upLine': err = sim.upgradeLine(id, el.dataset.u as E.LineUpgrade); if (!err) this.toastOk('Fejlesztés megrendelve.'); break;
      case 'draftGo': {
        const r = sim.createReplacement(this.draft ?? [], this.draftBuses);
        if (typeof r === 'string') err = r;
        else { this.say(`Pótlóbusz ${sim.lines[r].name} indul: ${this.draft!.map((s) => sim.net.stations[s].name).join(' – ')}.`); this.draft = null; this.view.setDraft([]); }
        break;
      }
      case 'draftUndo': this.draft?.pop(); this.view.setDraft(this.draft ?? []); break;
      case 'draftCancel': this.draft = null; this.view.setDraft([]); break;
      case 'busMinus': this.draftBuses = Math.max(1, this.draftBuses - 1); break;
      case 'busPlus': this.draftBuses = Math.min(sim.busPool, this.draftBuses + 1); break;
    }
    sfx.click();
    if (err) this.toast(err);
    this.sideSig = '';
    if (this.shopOpen) this.updateShop();
    this.updateInfo();
  }

  toastOk(text: string) { this.toast(text, true); }

  toast(text: string, ok = false) {
    const t = $('toast');
    t.classList.toggle('ok', ok);
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- események ----------
  handleEvents() {
    for (const e of this.sim.events.splice(0)) {
      if (e.kind === 'anomaly') {
        sfx.alert();
        const a = this.sim.anomalies.find((x) => x.id === e.anomaly)!;
        this.say(`${a.title.toUpperCase()}: ${e.text}`);
        if (this.autoPause && this.focusId === null) this.openFocus(a);
        else if (!this.autoPause) this.popCard(a);
        if (!document.body.classList.contains('side-open')) $('sideToggle').classList.add('alert');
      } else if (e.kind === 'resolved') {
        sfx.resolved(); this.say(e.text);
        const a = this.sim.anomalies.find((x) => x.id === e.anomaly);
        if (a) this.badge(a.x, a.z, e.fixed ? '✓ Megoldva!' : 'elmúlt', e.fixed ? `−${C.RESOLVE_BONUS}% idegesség` : '', !!e.fixed);
        if (e.fixed) this.toastOk(`Megoldva: ${a?.title ?? ''}`);
      }
      else if (e.kind === 'info') this.say(e.text);
    }
  }

  private popCard(a: Anomaly) {
    const pin = this.pinFor(a);
    const card = document.createElement('div');
    card.className = 'popcard';
    card.innerHTML = `<b>${ICON[a.type]} ${esc(a.title)}</b><div>${esc(a.text)}</div>`;
    pin.appendChild(card);
    setTimeout(() => card.remove(), 4500);
  }

  /** Esemény-fókusz: a játék megáll, a kártya elmondja, mi történt és mit lehet tenni. */
  private openFocus(a: Anomaly) {
    this.focusId = a.id;
    this.ctl.paused = true;
    if (a.type !== 'snow') this.view.flyTo(a.x, a.z);
    this.renderFocus();
  }

  private closeFocus() {
    if (this.focusId === null) return;
    this.focusId = null;
    $('focus').classList.add('hidden');
    this.ctl.paused = false;
  }

  private renderFocus() {
    const a = this.sim.anomalies.find((x) => x.id === this.focusId);
    if (!a || !a.active) { this.closeFocus(); return; }
    const opts = ANOMALY_DEFS[a.type].responses.map((k) => `<div class="fopt">${this.actionButton(a, k)}<span>${RESPONSE_HINT[k]}</span></div>`).join('');
    $('focus').innerHTML = `<div class="ft">${ICON[a.type]} ${esc(a.title)}</div>
      <div class="fp">📍 ${esc(a.place)} · <i>${ANOMALY_DEFS[a.type].group}</i></div>
      <div class="cs">${this.statusLine(a)}</div>
      <div class="fx">${esc(a.text)}</div>
      <div class="sub2">Mit tehetsz?</div>${opts}
      <div class="fbtm"><button class="go" data-act="focusGo">▶ Folytatás</button>
      <button data-act="focusOff">Ne álljon meg többet</button></div>`;
    $('focus').classList.remove('hidden');
  }

  /** Rövid ideig látható felirat a térképen (pl. elhárított esemény). */
  private badge(x: number, z: number, title: string, sub: string, good: boolean) {
    const el = document.createElement('div');
    el.className = 'badge' + (good ? ' good' : '');
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    $('pins').appendChild(el);
    this.badges.push({ el, x, z, until: performance.now() + 4000 });
  }

  private pinFor(a: Anomaly) {
    let p = this.pins.get(a.id);
    if (!p) {
      p = document.createElement('div');
      p.className = 'pin';
      p.dataset.act = 'fly';
      p.dataset.id = String(a.id);
      p.innerHTML = `<span><i>${ICON[a.type]}</i></span><b class="pnum">${a.id + 1}</b>`;
      $('pins').appendChild(p);
      this.pins.set(a.id, p);
    }
    return p;
  }

  // ---------- frissítés képkockánként ----------
  update() {
    const sim = this.sim;
    this.frame++;
    this.handleEvents();
    this.updateTicker();
    // pinek és címkék (minden képkocka: olcsó)
    for (const a of sim.anomalies) {
      const pin = this.pins.get(a.id) ?? (a.active ? this.pinFor(a) : undefined);
      if (!pin) continue;
      if (!a.active) { pin.remove(); this.pins.delete(a.id); continue; }
      if (a.type === 'snow') { pin.style.display = 'none'; continue; }
      pin.className = 'pin s-' + sim.status(a).kind;
      const p = this.view.project(a.x, 14, a.z);
      pin.style.display = p.visible ? '' : 'none';
      pin.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
    this.badges = this.badges.filter((b) => {
      if (performance.now() > b.until) { b.el.remove(); return false; }
      const p = this.view.project(b.x, 16, b.z);
      b.el.style.display = p.visible ? '' : 'none';
      b.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      return true;
    });
    if (this.frame % 2 === 0) {
      const far = this.view.camDistance();
      for (let s = 0; s < sim.N; s++) {
        const c = sim.waitTotal[s] / sim.capAt(s);
        const show = c > (compact() ? 0.9 : 0.8) || far < (compact() ? 180 : 300) || (this.selected?.kind === 'station' && this.selected.idx === s);
        const d = this.labels[s];
        if (!show) { d.style.display = 'none'; continue; }
        const st = sim.net.stations[s];
        const p = this.view.project(st.x, 4 + 7 * Math.min(1.5, c) + 4, st.z);
        if (!p.visible) { d.style.display = 'none'; continue; }
        d.style.display = '';
        d.style.transform = `translate(${p.x}px, ${p.y}px)`;
        d.textContent = far < 260 ? `${st.name} · ${Math.round(sim.waitTotal[s])}` : String(Math.round(sim.waitTotal[s]));
        d.className = 'label ' + (c > 1 ? 'red' : c > 0.5 ? 'yellow' : '');
      }
    }
    if (this.frame % 8 === 0) { this.updateHud(); this.updateSide(); this.updateInfo(); this.updateDraftBar(); }
    if (this.focusId !== null && this.frame % 30 === 0) this.renderFocus();
    if (this.shopOpen && this.frame % 30 === 0) this.updateShop();
  }

  private updateHud() {
    const sim = this.sim;
    const a = sim.cityAnger;
    $('angerTxt').textContent = `${Math.round(a)}%`;
    const bar = $('angerBar');
    bar.style.width = `${a}%`;
    bar.style.background = a > 70 ? '#ff3b30' : a > 40 ? '#ffb000' : '#2ecc40';
    const h = sim.hourOfDay();
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    $('clock').textContent = `${sim.day()}. nap · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    $('phase').textContent = h < 5 ? '🌙 éjszaka' : h < 7 ? '🌅 hajnal' : h < 9.5 ? '🔥 reggeli csúcs' : h < 15 ? '☀️ napközben' : h < 18.5 ? '🔥 délutáni csúcs' : h < 21 ? '🌆 este' : '🌙 éjszaka';
    $('score').textContent = String(sim.score());
    $('best').textContent = String(loadRecords()[0]?.score ?? 0);
    const busy = (k: string) => sim.units.filter((u) => u.kind === k && u.state === 'idle').length + '/' + sim.units.filter((u) => u.kind === k && u.state !== 'gone').length;
    $('money').textContent = `💰 ${Math.floor(sim.points)} p`;
    $('earn').textContent = `+${(sim.earnRate * 60).toFixed(0)} p/óra${sim.orders.length ? ` · 📦 ${sim.orders.length} úton` : ''}`;
    const cd = Math.max(0, sim.announceReady - sim.t);
    $('res').innerHTML = `
      <span title="Szabad szerelők / összes">🔧 ${busy('mechanic')}</span>
      <span title="Szabad rendőrök / összes">🚓 ${busy('police')}</span>
      <span title="Szabad pótlóbuszok">🚌 ${sim.busPool}</span>
      <span title="Sofőrkeret túlórához">🧑‍✈️ ${sim.drivers}</span>
      <span title="Utastájékoztatás">📢 ${cd > 0 ? Math.ceil(cd) + 'p' : 'kész'}</span>`;
    for (const b of document.querySelectorAll<HTMLButtonElement>('#hud .btns button')) {
      const k = b.dataset.k;
      b.classList.toggle('on', (k === 'pause' && this.ctl.paused) || (k === 'draft' && !!this.draft) || (k === 'shop' && this.shopOpen) || (k === 'autopause' && this.autoPause));
    }
    const small = compact();
    $('speedTxt').textContent = this.ctl.paused ? (small ? '–' : 'szünet') : `${String(this.ctl.speed).replace('.', ',')}×`;
    $('viewBtn').textContent = small ? '🎨' : this.view.heatMode ? '🎨 Terhelés' : '🎨 Vonalszín';
    $('muteBtn').textContent = muted ? '🔇' : '🔊';
  }

  private updateSide() {
    const sim = this.sim;
    const rank = { open: 0, eased: 1, going: 2, working: 3 } as const;
    const act = sim.anomalies.filter((a) => a.active).sort((x, y) => rank[sim.status(x).kind] - rank[sim.status(y).kind] || x.id - y.id);
    const temps = sim.lines.filter((l) => l.temp && l.active);
    // az állapotsorokat helyben frissítjük; újrarajzolás csak tényleges változáskor (különben a gombok „elugranak” az ujj alól)
    for (const el of $('side').querySelectorAll<HTMLElement>('[data-st]')) {
      const a = sim.anomalies.find((x) => x.id === Number(el.dataset.st));
      if (a) el.innerHTML = this.statusLine(a);
    }
    const sig = act.map((a) => `${a.id}:${sim.status(a).kind}:${a.used.join()}:${ANOMALY_DEFS[a.type].responses.map((k) => +sim.canRespond(a, k) + '' + +((sim.rentFor(a, k)?.price ?? Infinity) <= sim.points)).join('')}`).join('|') + '#' + temps.map((l) => l.idx).join(',') + sim.busPool + ':' + sim.maxActive();
    if (sig === this.sideSig) return;
    this.sideSig = sig;
    const card = (a: Anomaly) => `<div class="card ${a.type} s-${sim.status(a).kind}" data-act="fly" data-id="${a.id}">
        <div class="ct"><span class="num">${a.id + 1}</span>${ICON[a.type]} <b>${esc(a.title)}</b></div>
        <div class="cp">${esc(a.place)}</div>
        <div class="cs" data-st="${a.id}">${this.statusLine(a)}</div>
        <div class="ca">${this.anomalyActions(a)}</div></div>`;
    $('sideCount').textContent = String(act.length);
    $('side').innerHTML = `<h3>Események (${act.length} / legfeljebb ${sim.maxActive()})</h3>` +
      (act.length ? act.map(card).join('') : '<div class="empty">Minden rendben. Gyanús.</div>') +
      (temps.length ? `<h3>Pótlóbusz-vonalak</h3>` + temps.map((l) => `<div class="card repl"><b>${l.name}</b> ${esc(l.stops.map((s) => sim.net.stations[s].name).join(' – '))}
        <div class="ca"><button data-act="disband" data-id="${l.idx}">✕ Megszüntetés</button></div></div>`).join('') : '');
  }

  private updateInfo() {
    const sim = this.sim, p = this.selected, el = $('info');
    this.view.highlight = p?.kind === 'line' ? p.idx : p?.kind === 'vehicle' ? sim.vehicles.find((v) => v.id === p.id)?.line ?? -1 : -1;
    document.body.classList.toggle('info-open', !!p);
    if (!p) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    let html = '';
    if (p.kind === 'station') html = this.stationPanel(p.idx);
    else if (p.kind === 'line') html = this.linePanel(p.idx);
    else if (p.kind === 'bridge') html = this.bridgePanel(p.id);
    else {
      const v = sim.vehicles.find((x) => x.id === p.id);
      if (!v) { this.selected = null; return; }
      html = `<div class="row"><span>Utasok</span><b>${Math.round(v.total)} / ${Math.round(sim.capOf(v))} (${pct(v.total / sim.capOf(v))})</b></div>
        <div class="row"><span>Állapot</span><b>${v.broken ? '💥 áll' : v.retire ? '↩ garázsba megy' : '✓ közlekedik'}</b></div>
        <div class="row"><span>Utasok idegessége</span><b>${pct(v.anger)}</b></div>` + this.linePanel(v.line);
    }
    el.innerHTML = html + '<button class="close" data-act="close">✕</button>';
  }

  private chip(li: number) {
    const l = this.sim.lines[li];
    return `<span class="chip" data-act="selLine" data-id="${li}" style="background:${l.color}">${esc(l.name)}</span>`;
  }

  /** Az entitáshoz kapcsolódó aktív események és a rájuk adható válaszok. */
  private related(list: Anomaly[]) {
    if (!list.length) return '';
    return '<div class="sub2">Aktív események</div>' + list.map((a) => `<div class="mini"><b>${ICON[a.type] ?? '⚠️'} ${esc(a.title)}</b><div class="ca">${this.anomalyActions(a)}</div></div>`).join('');
  }

  private stationPanel(s: number) {
    const sim = this.sim, st = sim.net.stations[s];
    const c = sim.waitTotal[s] / sim.capAt(s);
    const lines = sim.lines.filter((l) => l.active && l.stops.includes(s));
    const terminal = lines.some((l) => l.mode === 'rail' || l.mode === 'volan');
    const cd = Math.max(0, sim.announceReady - sim.t);
    const rel = sim.anomalies.filter((a) => a.active && (a.station === s || a.segs.some(({ line, seg }) => sim.lines[line].stops[seg] === s || sim.lines[line].stops[seg + 1] === s)));
    const police = sim.units.some((u) => u.station === s);
    return `<div class="it">${st.external ? '🚧' : terminal ? '🚉' : '🚏'} ${esc(st.name)}</div>
      ${st.external ? '<div class="hint">Városhatár: innen érkeznek és ide távoznak az elővárosi utasok.</div>' : ''}
      <div class="row"><span>Várakozók</span><b>${Math.round(sim.waitTotal[s])}</b></div>
      <div class="row"><span>Zsúfoltság</span><b>${pct(c)}</b></div>
      <div class="row"><span>Idegesség</span><b>${pct(sim.stationAnger[s])}</b></div>
      <div class="chips">${lines.map((l) => this.chip(l.idx)).join('')}</div>
      <div class="acts">
        <button data-act="announce" data-id="${s}" ${cd > 0 ? 'disabled' : ''}>📢 Utastájékoztatás ${cd > 0 ? `(${Math.ceil(cd)}p)` : ''}</button>
        <button data-act="crowd" data-id="${s}" ${police ? 'disabled' : ''}>🚓 Rendőri tömegirányítás${police ? ' (úton)' : ''}</button>
        <button data-act="boostConn" data-id="${s}">➕ Csatlakozó járatok sűrítése</button>
        <button data-act="draftFrom" data-id="${s}">🚌 Pótlóbusz innen…</button>
        ${cd > 0 ? `<button class="rent" data-act="rent" data-k="announce" data-id="${s}" ${sim.points >= E.RENT.announce.price ? '' : 'disabled'}>${E.RENT.announce.label} · ${E.RENT.announce.price} p</button>` : ''}
      </div>
      <div class="sub2">Fejlesztés</div>
      <div class="row"><span>Bővítési szint</span><b>${sim.stationLevel[s]} / ${E.STATION_MAX_LEVEL}${sim.stationPlanned[s] > sim.stationLevel[s] ? ' (építés alatt)' : ''}</b></div>
      ${sim.stationPlanned[s] < E.STATION_MAX_LEVEL ? `<div class="acts"><button class="buy" data-act="upStation" data-id="${s}" title="+50% befogadóképesség, ${E.STATION_LEAD} perc építés" ${sim.points >= E.stationUpgradePrice(st.w, sim.stationPlanned[s]) ? '' : 'disabled'}>🏗️ Bővítés: +50% férőhely · ${E.stationUpgradePrice(st.w, sim.stationPlanned[s])} p</button></div>` : ''}` + this.related(rel);
  }

  private linePanel(li: number) {
    const sim = this.sim, l = sim.lines[li];
    const vs = sim.vehicles.filter((v) => v.line === li && !v.retire);
    const load = vs.length ? vs.reduce((a, v) => a + v.total / sim.capOf(v), 0) / vs.length : 0;
    const rk = l.mode === 'replacement' ? null : l.mode;
    const bcd = Math.max(0, sim.boostReady - sim.t), acd = Math.max(0, sim.announceReady - sim.t);
    const blocked = l.blockCount.filter((c) => c > 0).length;
    const plusLabel = l.mode === 'rail' ? '🚆 Pótvonat' : l.mode === 'volan' ? '🚌 Betétjárat' : '＋ Sűrítés';
    const rel = sim.anomalies.filter((a) => a.active && (a.line === li || a.segs.some((x) => x.line === li)));
    return `<div class="it">${this.chip(li)} ${modeName(l.mode)}</div>
      <div class="hint">${esc(l.stops.map((s) => sim.net.stations[s].name).join(' – '))}</div>
      <div class="row"><span>Járművek</span><b>${sim.activeVehicles(l)}</b></div>
      <div class="row"><span>Átlagos telítettség</span><b>${pct(load)}</b></div>
      <div class="row"><span>Lezárt szakasz</span><b>${blocked || 'nincs'}</b></div>
      <div class="acts">
        ${rk ? `<div class="btnrow"><button data-act="plus" data-id="${li}" ${bcd > 0 || sim.reserves[rk] < 1 ? 'disabled' : ''}>${plusLabel} (${sim.reserves[rk]} tartalék)</button>
        <button data-act="minus" data-id="${li}">－ Ritkítás</button></div>` : `<button data-act="disband" data-id="${li}">✕ Pótlóvonal megszüntetése</button>`}
        <button data-act="announceLine" data-id="${li}" ${acd > 0 ? 'disabled' : ''}>📢 Bemondás a vonalon</button>
        ${rk ? `<button data-act="lineRepl" data-id="${li}" ${sim.busPool < 1 ? 'disabled' : ''}>🚌 Pótlóbusz ${blocked ? 'a lezárt szakaszon' : 'a vonal mentén'} (${sim.busPool} szabad)</button>` : ''}
        ${rk ? `<button class="rent" data-act="rent" data-k="vehicle" data-id="${li}" title="${E.RENT.vehicle.desc}" ${sim.points >= sim.rentPrice('vehicle', li) ? '' : 'disabled'}>🚨 Bérelt jármű ${E.RENT_TIME} percre · ${sim.rentPrice('vehicle', li)} p</button>` : ''}
      </div>
      ${rk ? `<div class="sub2">Vonalfejlesztés</div><div class="acts">${(Object.keys(E.LINE_UPGRADE) as E.LineUpgrade[]).map((k) => {
        const u = E.LINE_UPGRADE[k], lvl = l.planned[k], price = sim.lineUpgradePrice(li, k);
        return lvl >= u.max ? `<span class="done">✓ ${u.label.slice(2).trim()} (max)</span>`
          : `<button class="buy" data-act="upLine" data-id="${li}" data-u="${k}" title="${u.desc}; ${u.lead} perc" ${sim.points >= price ? '' : 'disabled'}>${u.label} (${lvl}/${u.max}) · ${price} p</button>`;
      }).join('')}</div>` : ''}` + this.related(rel);
  }

  private bridgePanel(id: string) {
    const sim = this.sim, b = sim.net.bridges.find((x) => x.id === id)!;
    const lines = sim.lines.filter((l) => l.active && l.geom.segBridge.includes(id));
    const closed = sim.closedBridges.has(id);
    const rel = sim.anomalies.filter((a) => a.active && a.bridge === id);
    return `<div class="it">🌉 ${esc(b.name)}</div>
      <div class="row"><span>Állapot</span><b>${closed ? '⛔ lezárva' : '✓ járható'}</b></div>
      <div class="sub2">Áthaladó vonalak</div><div class="chips">${lines.map((l) => this.chip(l.idx)).join('') || '<i>nincs</i>'}</div>
      ${closed ? '' : '<div class="hint">Lezárás esetén a vonalak a hídnál visszafordulnak; pótlóbusz a legközelebbi nyitott hídon kel át.</div>'}` + this.related(rel);
  }

  /** Az esemény állapota egy sorban: kezeletlen / enyhítve / egység úton / munka folyamatban (folyamatjelzővel). */
  private statusLine(a: Anomaly) {
    const st = this.sim.status(a);
    const who = st.unitKind === 'police' ? '🚓 Rendőr' : '🔧 Szerelő';
    const m = Math.max(1, Math.ceil(st.eta));
    if (st.kind === 'open') return `<span class="st open">● Kezeletlen</span> · magától kb. ${m} perc múlva múlik el`;
    if (st.kind === 'eased') return `<span class="st eased">● Enyhítve</span> · magától kb. ${m} perc`;
    if (st.kind === 'going') return `<span class="st going">● ${who} úton</span> · megoldva kb. ${m} perc múlva`;
    return `<span class="st working">● ${who} dolgozik</span> · még kb. ${m} perc<div class="pbar"><i style="width:${Math.round(st.progress * 100)}%"></i></div>`;
  }

  /** Az esemény kártyáján és az infópanelen megjelenő válaszgombok – minden eseményre van legalább egy. */
  private anomalyActions(a: Anomaly) {
    return ANOMALY_DEFS[a.type].responses.map((k) => this.actionButton(a, k)).join('');
  }

  /** Egy válasz gombja; a javasolt (első elérhető) válasz kiemelve, hiány esetén bérlési lehetőséggel. */
  private actionButton(a: Anomaly, k: ResponseKind) {
    const sim = this.sim;
    const u = a.unit !== null ? sim.units[a.unit] : null;
    const unitKind = k === 'mechanic' || k === 'police' || k === 'plow';
    if (unitKind && u) return '';
    if (a.used.includes(k)) return `<span class="done">✓ ${RESPONSE_LABEL[k].slice(2).trim()}</span>`;
    const ok = sim.canRespond(a, k);
    const primary = ok && ANOMALY_DEFS[a.type].responses.find((x) => sim.canRespond(a, x)) === k;
    const btn = `<button class="${primary ? 'primary' : ''}" data-act="respond" data-id="${a.id}" data-r="${k}" title="${RESPONSE_HINT[k]}" ${ok ? '' : 'disabled'}>${primary ? '★ ' : ''}${RESPONSE_LABEL[k]}</button>`;
    const rent = ok ? null : sim.rentFor(a, k);
    if (!rent || !isFinite(rent.price)) return btn;
    return btn + `<button class="rent" data-act="rentResp" data-id="${a.id}" data-r="${k}" title="${E.RENT[rent.rent].desc}" ${sim.points >= rent.price ? '' : 'disabled'}>${E.RENT[rent.rent].label} · ${rent.price} p</button>`;
  }

  /** Beszerzés: előre vásárolható készletek (szállítási idővel) és sürgős bérlés (azonnal, ideiglenesen). */
  private updateShop() {
    const sim = this.sim, p = sim.points;
    const dis = (price: number) => (p >= price ? '' : 'disabled');
    const items = (Object.keys(E.SHOP) as E.ShopKind[]).filter((k) => k !== 'reserve').map((k) => {
      const it = E.SHOP[k], n = sim.bought[k] ?? 0;
      if (it.max !== undefined && n >= it.max) return `<div class="shoprow"><span>${it.label}<i>${it.desc}</i></span><span class="done">✓ megvan</span></div>`;
      return `<div class="shoprow"><span>${it.label}<i>${it.desc}${it.lead ? ` · ${it.lead} perc szállítás` : ' · azonnal'}</i></span><button class="buy" data-act="buy" data-k="${k}" ${dis(it.price)}>${it.price} p</button></div>`;
    }).join('');
    const reserves = (Object.keys(E.VEHICLE_PRICE) as (keyof typeof E.VEHICLE_PRICE)[]).map((m) =>
      `<button class="buy" data-act="buy" data-k="reserve" data-m="${m}" title="+1 tartalék ${MODE_NAME[m]}, ${E.SHOP.reserve.lead} perc" ${dis(E.VEHICLE_PRICE[m])}>${MODE_NAME[m]} (${sim.reserves[m]}) · ${E.VEHICLE_PRICE[m]} p</button>`).join('');
    const rents = (['bus', 'mechanic', 'police', 'driver'] as E.RentKind[]).map((k) =>
      `<div class="shoprow"><span>${E.RENT[k].label}<i>${E.RENT[k].desc}</i></span><button class="rent" data-act="rent" data-k="${k}" ${dis(E.RENT[k].price)}>${E.RENT[k].price} p</button></div>`).join('');
    const orders = sim.orders.map((o) => `<div class="shoprow"><span>📦 ${esc(o.label)}</span><b>${Math.ceil(o.ready - sim.t)} perc</b></div>`).join('') || '<div class="empty">Nincs folyamatban lévő rendelés.</div>';
    $('shop').innerHTML = `<button class="close" data-act="closeShop">✕</button>
      <h2>🛒 Beszerzés · 💰 ${Math.floor(p)} p</h2>
      <div class="hint">Pontot az elszállított utasok után kapsz (+${(sim.earnRate * 60).toFixed(0)} p/óra most); ideges városban kevesebbet. Ami nem érkezett meg időben, azt sürgősen bérelheted.</div>
      <h3>Készletek – előre kell rendelni</h3>${items}
      <div class="shoprow"><span>${E.SHOP.reserve.label}<i>${E.SHOP.reserve.desc} · ${E.SHOP.reserve.lead} perc szállítás</i></span></div><div class="resv">${reserves}</div>
      <h3>Sürgős bérlés – azonnal, ${E.RENT_TIME} percre</h3>${rents}
      <h3>Úton lévő rendelések</h3>${orders}
      <div class="hint">Megálló bővítése és vonalfejlesztés (új jármű, pályafelújítás, nagyobb kocsik): kattints a megállóra vagy a vonalra.</div>`;
  }

  private updateDraftBar() {
    const el = $('draftbar'), d = this.draft;
    if (!d) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    this.draftBuses = Math.max(1, Math.min(this.draftBuses, this.sim.busPool));
    el.innerHTML = `<b>🚌 Pótlóbusz-útvonal:</b> ${d.length ? esc(d.map((s) => this.sim.net.stations[s].name).join(' → ')) : '<i>kattints a megállókra sorban…</i>'}
      <span class="sep"></span>Buszok: <button data-act="busMinus">−</button> <b>${this.sim.busPool ? this.draftBuses : 0}</b> <button data-act="busPlus">+</button>
      <button data-act="draftUndo">↶</button>
      <button data-act="draftGo" class="go" ${d.length < 2 || !this.sim.busPool ? 'disabled' : ''}>Indítás</button>
      <button data-act="draftCancel">Mégse</button>`;
  }

  private updateTicker() {
    if (this.tickerBusy) return;
    let text = this.tickerQ.shift();
    if (!text) {
      if (performance.now() - this.lastFiller < 6000) return;
      text = TICKER_FILLER[Math.floor(Math.random() * TICKER_FILLER.length)];
    }
    this.lastFiller = performance.now();
    const el = $('tickerText');
    el.textContent = text;
    el.style.animation = 'none';
    void el.offsetWidth;
    const w = el.parentElement!.clientWidth;
    el.style.animation = `scroll ${Math.max(7, (w + text.length * 9) / 130)}s linear 1`;
    this.tickerBusy = true;
  }

  // ---------- modálok ----------
  showGameOver() {
    const sim = this.sim;
    sfx.gameOver();
    const rec: Rec = { score: sim.score(), minutes: Math.floor(sim.t), delivered: Math.floor(sim.delivered), date: new Date().toLocaleDateString('hu-HU') };
    const all = [...loadRecords(), rec].sort((a, b) => b.score - a.score).slice(0, 5);
    localStorage.setItem(REC_KEY, JSON.stringify(all));
    const hm = (m: number) => `${Math.floor(m / 60)} óra ${m % 60} perc`;
    $('modal').innerHTML = `<div class="dlg over"><h2>Lemondásra szólítanak fel!</h2>
      <p>A város idegessége elérte a 100%-ot. A sajtótájékoztatón a mikrofon is lerobbant.</p>
      <div class="stats"><div><b>${hm(rec.minutes)}</b><span>túlélt játékidő</span></div><div><b>${rec.delivered.toLocaleString('hu-HU')}</b><span>elszállított utas</span></div><div><b>${rec.score}</b><span>pontszám</span></div></div>
      <h3>Rekordtábla</h3><table>${all.map((r, i) => `<tr class="${r === rec ? 'me' : ''}"><td>${i + 1}.</td><td>${r.score} pont</td><td>${hm(r.minutes)}</td><td>${r.date}</td></tr>`).join('')}</table>
      <button onclick="location.reload()">Új műszak</button></div>`;
    $('modal').classList.remove('hidden');
  }
}
