/**
 * Kuchyňská minutka pro koše Cosori Turbo Tower Pro:
 * - Přesný odpočet podle systémového času (odolný proti uspání JS vlákna)
 * - Upozornění v polovině času, pokud má koš shake_or_flip === true
 * - Syntetizovaný zvukový signál přes Web Audio API (100% offline bez MP3) + vibrace
 */

let audioCtx = null;

function ensureAudioContext() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Přehraje čistý kuchyňský tón (dvojité pípnutí pro polovinu, trojité pro konec).
 * @param {"halfway" | "done"} kind
 */
export function playKitchenBeep(kind = "done") {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const pattern =
      kind === "halfway"
        ? [
            { freq: 880, start: 0, dur: 0.14 },
            { freq: 1046, start: 0.2, dur: 0.16 },
          ]
        : [
            { freq: 988, start: 0, dur: 0.15 },
            { freq: 988, start: 0.22, dur: 0.15 },
            { freq: 1318, start: 0.45, dur: 0.32 },
          ];

    const now = ctx.currentTime;
    for (const note of pattern) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }
  } catch (_err) {
    // Audio nedostupné
  }

  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === "function") {
      window.AndroidBridge.vibrate(kind === "done" ? 600 : 300);
    } else if (navigator.vibrate) {
      navigator.vibrate(kind === "done" ? [250, 120, 250, 120, 400] : [200, 100, 200]);
    }
  } catch (_err) {
    // Vibrace nedostupné
  }
}

export function formatMmSs(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export class BasketTimerManager {
  /**
   * @param {(timers: Map<string, object>, alertMsg: string | null) => void} onTick
   */
  constructor(onTick) {
    this.timers = new Map();
    this.intervalId = null;
    this.onTick = onTick;
  }

  makeKey(slug, basketIdx) {
    return `${slug}::${basketIdx}`;
  }

  getTimer(slug, basketIdx, defaultMinutes, shakeOrFlip) {
    const key = this.makeKey(slug, basketIdx);
    if (!this.timers.has(key)) {
      const totalSec = Math.max(60, Math.round(defaultMinutes * 60));
      this.timers.set(key, {
        key,
        slug,
        basketIdx,
        totalSec,
        remainingSec: totalSec,
        running: false,
        endTimeMs: null,
        shakeOrFlip: Boolean(shakeOrFlip),
        halfwayTriggered: false,
        finished: false,
      });
    }
    return this.timers.get(key);
  }

  toggle(slug, basketIdx, defaultMinutes, shakeOrFlip, basketLabel) {
    ensureAudioContext();
    let t = this.getTimer(slug, basketIdx, defaultMinutes, shakeOrFlip);
    if (t.finished) {
      this.reset(slug, basketIdx, defaultMinutes, shakeOrFlip);
      t = this.getTimer(slug, basketIdx, defaultMinutes, shakeOrFlip);
    }
    if (t.running) {
      t.remainingSec = Math.max(0, (t.endTimeMs - Date.now()) / 1000);
      t.running = false;
      t.endTimeMs = null;
    } else {
      t.running = true;
      t.finished = false;
      t.endTimeMs = Date.now() + t.remainingSec * 1000;
      t.basketLabel = basketLabel;
      this.ensureLoop();
    }
    this.emit(null);
  }

  reset(slug, basketIdx, defaultMinutes, shakeOrFlip) {
    const key = this.makeKey(slug, basketIdx);
    const totalSec = Math.max(60, Math.round(defaultMinutes * 60));
    this.timers.set(key, {
      key,
      slug,
      basketIdx,
      totalSec,
      remainingSec: totalSec,
      running: false,
      endTimeMs: null,
      shakeOrFlip: Boolean(shakeOrFlip),
      halfwayTriggered: false,
      finished: false,
    });
    this.emit(null);
  }

  ensureLoop() {
    if (this.intervalId !== null) return;
    this.intervalId = window.setInterval(() => this.tick(), 250);
  }

  tick() {
    let anyRunning = false;
    let alertMsg = null;
    const now = Date.now();

    for (const t of this.timers.values()) {
      if (!t.running) continue;
      anyRunning = true;
      const rem = Math.max(0, (t.endTimeMs - now) / 1000);
      t.remainingSec = rem;

      if (t.shakeOrFlip && !t.halfwayTriggered && rem <= t.totalSec / 2 && rem > 1) {
        t.halfwayTriggered = true;
        playKitchenBeep("halfway");
        alertMsg = `🔔 Polovina času (${t.basketLabel || "koš"}) – protřepejte nebo otočte pokrm!`;
      }

      if (rem <= 0) {
        t.running = false;
        t.endTimeMs = null;
        t.remainingSec = 0;
        t.finished = true;
        playKitchenBeep("done");
        alertMsg = `✅ Hotovo! ${t.basketLabel || "Koš fritézy"} dokončil přípravu.`;
      }
    }

    this.emit(alertMsg);

    if (!anyRunning && this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  emit(alertMsg) {
    if (typeof this.onTick === "function") {
      this.onTick(this.timers, alertMsg);
    }
  }
}
