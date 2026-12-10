/**
 * Správa zámku zhasínání displeje:
 * 1) V nativní Android aplikaci (.apk) využívá přímý hardwarový příznak WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON.
 * 2) Ve webovém prohlížeči využívá Screen Wake Lock API s automatickou obnovou při visibilitychange.
 */
export class WakeLockController {
  /**
   * @param {(state: {supported: boolean, active: boolean, wanted: boolean}) => void} onChange
   */
  constructor(onChange) {
    this.hasNativeBridge = Boolean(
      window.AndroidBridge && typeof window.AndroidBridge.setKeepScreenOn === "function"
    );
    this.supported = this.hasNativeBridge || "wakeLock" in navigator;
    this.sentinel = null;
    this.nativeActive = false;
    this.wanted = false;
    this.onChange = onChange;

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && this.wanted && !this.isActive()) {
        this.acquire();
      }
    });
  }

  isActive() {
    if (this.hasNativeBridge) {
      return this.nativeActive;
    }
    return Boolean(this.sentinel && !this.sentinel.released);
  }

  notify() {
    if (typeof this.onChange === "function") {
      this.onChange({
        supported: this.supported,
        active: this.isActive(),
        wanted: this.wanted,
      });
    }
  }

  async acquire() {
    this.wanted = true;
    if (this.hasNativeBridge) {
      try {
        window.AndroidBridge.setKeepScreenOn(true);
        this.nativeActive = true;
      } catch (_err) {
        this.nativeActive = false;
      }
      this.notify();
      return this.nativeActive;
    }

    if (!this.supported) {
      this.notify();
      return false;
    }
    if (this.isActive()) {
      this.notify();
      return true;
    }
    try {
      this.sentinel = await navigator.wakeLock.request("screen");
      this.sentinel.addEventListener("release", () => {
        this.notify();
      });
      this.notify();
      return true;
    } catch (_err) {
      this.notify();
      return false;
    }
  }

  async release() {
    this.wanted = false;
    if (this.hasNativeBridge) {
      try {
        window.AndroidBridge.setKeepScreenOn(false);
      } catch (_err) {
        // Ignorovat
      }
      this.nativeActive = false;
      this.notify();
      return;
    }

    if (this.sentinel && !this.sentinel.released) {
      try {
        await this.sentinel.release();
      } catch (_err) {
        // Ignorovat chybu při uvolnění
      }
    }
    this.sentinel = null;
    this.notify();
  }

  async toggle() {
    if (this.isActive() || this.wanted) {
      await this.release();
    } else {
      await this.acquire();
    }
  }
}
