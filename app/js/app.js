import { formatScaledAmount, formatServingsLabel, inflectUnitCs } from "./scaling.js";
import { BasketTimerManager, formatMmSs } from "./timer.js";
import { WakeLockController } from "./wakelock.js";

const CATEGORY_LABELS = {
  hlavni_chod: "Hlavní chod",
  priloha: "Příloha",
  pecivo_snidane: "Pečivo a snídaně",
  dezert: "Dezert",
  svacina_predkrm: "Svačina a předkrm",
};

const MODE_LABELS = {
  spodni_6_5l_dual_blaze: "Spodní Dual Blaze",
  horni_4_3l: "Horní 4,3 l",
  sync_oba_kose: "SYNC – oba koše",
};

const BASKET_LABELS = {
  horni_4_3l: "HORNÍ KOŠ · 4,3 l (1 spirála + DC)",
  spodni_6_5l_dual_blaze: "SPODNÍ KOŠ · 6,5 l Dual Blaze (2 spirály)",
  oba_match: "OBA KOŠE · Funkce MATCH (10,8 l)",
};

const BASKET_SHORT_LABELS = {
  horni_4_3l: "Horní koš 4,3 l",
  spodni_6_5l_dual_blaze: "Spodní koš 6,5 l",
  oba_match: "Oba koše MATCH",
};

const IS_PHP_GATE = Boolean(window.__COSORI_GATE__);
const IS_NATIVE_ANDROID = Boolean(window.AndroidBridge);

function getRecipesDataUrl() {
  return IS_PHP_GATE
    ? "./gate_asset.php?dir=data&file=recipes_cs.json"
    : "./data/recipes_cs.json";
}

function getRecipeImageUrl(slug) {
  const file = `${slug}.webp`;
  return IS_PHP_GATE
    ? `./gate_asset.php?dir=images&file=${encodeURIComponent(file)}`
    : `./images/${encodeURIComponent(file)}`;
}

/* ==================== TRVALÉ ÚLOŽIŠTĚ (OBLÍBENÉ & POZNÁMKY) ==================== */

function loadFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem("cosori_favorites") || "[]");
    return new Set(Array.isArray(raw) ? raw : []);
  } catch (_err) {
    return new Set();
  }
}

function saveFavorites(favSet) {
  try {
    localStorage.setItem("cosori_favorites", JSON.stringify([...favSet]));
  } catch (_err) {}
}

function loadNotesMap() {
  try {
    const obj = JSON.parse(localStorage.getItem("cosori_notes") || "{}");
    return obj && typeof obj === "object" ? obj : {};
  } catch (_err) {
    return {};
  }
}

function saveNoteForSlug(slug, text) {
  const notes = loadNotesMap();
  const trimmed = String(text ?? "").trim();
  if (trimmed) {
    notes[slug] = String(text);
  } else {
    delete notes[slug];
  }
  try {
    localStorage.setItem("cosori_notes", JSON.stringify(notes));
  } catch (_err) {}
}

const state = {
  recipes: [],
  searchQuery: "",
  categoryFilter: "all",
  modeFilter: "all",
  favoritesOnly: false,
  favorites: loadFavorites(),
  notes: loadNotesMap(),
  activeRecipe: null,
  servings: 2,
  checkedIngredients: new Set(),
  checkedSteps: new Set(),
  catalogScrollY: 0,
};

// DOM references
const catalogView = document.getElementById("catalog-view");
const detailView = document.getElementById("detail-view");
const detailContent = document.getElementById("recipe-detail-content");
const recipesGrid = document.getElementById("recipes-grid");
const emptyState = document.getElementById("empty-state");
const emptyStateMsg = document.getElementById("empty-state-msg");
const resultsCountEl = document.getElementById("results-count");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const emptyResetBtn = document.getElementById("empty-reset-btn");
const searchInput = document.getElementById("search-input");
const searchClearBtn = document.getElementById("search-clear-btn");
const favFilterBtn = document.getElementById("fav-filter-btn");
const modeFiltersEl = document.getElementById("mode-filters");
const categoryFiltersEl = document.getElementById("category-filters");
const backBtn = document.getElementById("back-to-catalog-btn");
const favDetailBtn = document.getElementById("fav-detail-btn");
const favDetailLabel = document.getElementById("fav-detail-label");
const shareBtn = document.getElementById("share-recipe-btn");
const printBtn = document.getElementById("print-recipe-btn");
const dockMinusBtn = document.getElementById("dock-minus-btn");
const dockPlusBtn = document.getElementById("dock-plus-btn");
const dockSrvValue = document.getElementById("dock-srv-value");
const dockFavBtn = document.getElementById("dock-fav-btn");
const dockShareBtn = document.getElementById("dock-share-btn");
const dockPrintBtn = document.getElementById("dock-print-btn");
const brandHome = document.getElementById("brand-home");
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const wakeLockBtn = document.getElementById("wake-lock-btn");
const wakeLockLabel = document.getElementById("wake-lock-label");
const toastEl = document.getElementById("toast");

let toastTimer = null;

function showToast(msg, durationMs = 2800) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, durationMs);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeSearchText(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/* ==================== WAKE LOCK, MINUTKA & MOTIV ==================== */

const wakeController = new WakeLockController(({ supported, active }) => {
  if (!wakeLockBtn || !wakeLockLabel) return;
  if (!supported) {
    wakeLockBtn.disabled = true;
    wakeLockLabel.textContent = "Zámek nepodporován";
    return;
  }
  wakeLockBtn.classList.toggle("is-active", active);
  wakeLockBtn.setAttribute("aria-pressed", String(active));
  wakeLockLabel.textContent = active ? "Displej svítí" : "Zámek displeje";
});

const timerManager = new BasketTimerManager((_timers, alertMsg) => {
  if (alertMsg) {
    showToast(alertMsg, 4600);
  }
  updateActiveRecipeTimersDom();
});

function initTheme() {
  const saved = localStorage.getItem("cosori_theme") || "dark";
  applyTheme(saved);
}

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("cosori_theme", next);
  const hex = next === "light" ? "#f6f5f2" : "#0f1115";
  const metaTheme = document.getElementById("meta-theme-color");
  if (metaTheme) {
    metaTheme.setAttribute("content", hex);
  }
  if (window.AndroidBridge && typeof window.AndroidBridge.setSystemBarsTheme === "function") {
    try {
      window.AndroidBridge.setSystemBarsTheme(next);
    } catch (_err) {}
  }
}

/* ==================== ROUTOVÁNÍ & ANDROID HARDWAROVÉ TLAČÍTKO ZPĚT ==================== */

function parseHash() {
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw) return { slug: null, servings: null };
  const params = new URLSearchParams(raw);
  const slug = params.get("recipe");
  const srvRaw = params.get("servings");
  const parsedSrv = srvRaw ? parseInt(srvRaw, 10) : null;
  const servings =
    parsedSrv && Number.isFinite(parsedSrv) && parsedSrv >= 1 && parsedSrv <= 24
      ? parsedSrv
      : null;
  return { slug, servings };
}

function updateUrlHash(slug, servings, replace = false) {
  const nextHash = slug ? `#recipe=${encodeURIComponent(slug)}&servings=${servings}` : "";
  const base = window.location.pathname + window.location.search;
  if (replace) {
    window.history.replaceState(null, "", base + nextHash);
  } else if (nextHash) {
    window.history.pushState({ recipe: slug }, "", base + nextHash);
  } else {
    window.history.pushState(null, "", base);
  }
}

// Funkce volaná přímo z Kotlin OnBackPressedCallback v Android aplikaci
window.__cosoriHandleBack = function () {
  if (state.activeRecipe) {
    closeRecipe(false);
    return true;
  }
  return false;
};

/* ==================== OBLÍBENÉ RECEPTY ==================== */

function updateFavFilterChipLabel() {
  if (!favFilterBtn) return;
  const count = state.favorites.size;
  favFilterBtn.textContent = count > 0 ? `★ Oblíbené (${count})` : "★ Oblíbené";
  favFilterBtn.classList.toggle("is-active", state.favoritesOnly);
  favFilterBtn.setAttribute("aria-pressed", String(state.favoritesOnly));
}

function syncDetailFavoriteButtons() {
  if (!state.activeRecipe) return;
  const isFav = state.favorites.has(state.activeRecipe.slug);

  if (favDetailBtn) {
    favDetailBtn.classList.toggle("is-fav", isFav);
    favDetailBtn.setAttribute("aria-pressed", String(isFav));
    const star = favDetailBtn.querySelector(".fav-star-icon");
    if (star) star.textContent = isFav ? "★" : "☆";
  }
  if (favDetailLabel) {
    favDetailLabel.textContent = isFav ? "V oblíbených" : "Oblíbené";
  }
  if (dockFavBtn) {
    dockFavBtn.textContent = isFav ? "★" : "☆";
    dockFavBtn.classList.toggle("is-fav", isFav);
    dockFavBtn.setAttribute("aria-pressed", String(isFav));
  }
}

function toggleFavorite(slug) {
  if (!slug) return;
  if (state.favorites.has(slug)) {
    state.favorites.delete(slug);
    showToast("Odebráno z oblíbených");
  } else {
    state.favorites.add(slug);
    showToast("★ Uloženo do oblíbených");
  }
  saveFavorites(state.favorites);
  updateFavFilterChipLabel();
  syncDetailFavoriteButtons();
  if (!state.activeRecipe) {
    renderCatalog();
  }
}

/* ==================== KATALOG A FILTROVÁNÍ ==================== */

function prepareSearchIndex(recipes) {
  return recipes.map((r) => {
    const ingBlob = (r.ingredients || [])
      .map((i) => `${i.name_cs || ""} ${i.note_cs || ""} ${i.group_cs || ""}`)
      .join(" ");
    return {
      ...r,
      _searchBlob: normalizeSearchText(`${r.title_cs} ${r.original_title} ${ingBlob}`),
    };
  });
}

function getFilteredRecipes() {
  const q = normalizeSearchText(state.searchQuery.trim());
  return state.recipes.filter((r) => {
    if (state.favoritesOnly && !state.favorites.has(r.slug)) {
      return false;
    }
    if (state.modeFilter !== "all" && r.recommended_mode_2_servings !== state.modeFilter) {
      return false;
    }
    if (state.categoryFilter !== "all" && r.category !== state.categoryFilter) {
      return false;
    }
    if (q && !r._searchBlob.includes(q)) {
      return false;
    }
    return true;
  });
}

function getModeBadgeClass(mode) {
  if (mode === "horni_4_3l") return "badge-mode-top";
  if (mode === "sync_oba_kose") return "badge-mode-sync";
  return "badge-mode-dual";
}

function formatBasketTempSummary(baskets) {
  if (!baskets || !baskets.length) return "";
  if (baskets.length === 1) {
    return `${baskets[0].program} · ${baskets[0].temp_c} °C`;
  }
  return baskets.map((b) => `${b.temp_c} °C`).join(" / ");
}

function renderCatalog() {
  updateFavFilterChipLabel();
  const filtered = getFilteredRecipes();
  const hasActiveFilter =
    state.favoritesOnly ||
    state.searchQuery.trim() !== "" ||
    state.categoryFilter !== "all" ||
    state.modeFilter !== "all";

  resultsCountEl.textContent = `Zobrazeno ${filtered.length} z ${state.recipes.length} receptů`;
  resetFiltersBtn.hidden = !hasActiveFilter;
  searchClearBtn.hidden = state.searchQuery.length === 0;

  if (filtered.length === 0) {
    recipesGrid.innerHTML = "";
    emptyState.hidden = false;
    if (emptyStateMsg) {
      emptyStateMsg.textContent =
        state.favoritesOnly && state.favorites.size === 0
          ? "Zatím nemáte uložené žádné oblíbené recepty (klepněte na ☆ u libovolného receptu)."
          : "Žádný recept neodpovídá zvolenému filtru.";
    }
    return;
  }

  emptyState.hidden = true;
  recipesGrid.innerHTML = filtered
    .map((r) => {
      const modeLabel = MODE_LABELS[r.recommended_mode_2_servings] || r.recommended_mode_2_servings;
      const modeClass = getModeBadgeClass(r.recommended_mode_2_servings);
      const catLabel = CATEGORY_LABELS[r.category] || r.category;
      const tempSummary = formatBasketTempSummary(r.baskets);
      const totalMin = (r.prep_time_min || 0) + (r.cook_time_min || 0);
      const thermoText = r.internal_target_temp_c ? ` · 🌡 ${r.internal_target_temp_c} °C` : "";
      const isFav = state.favorites.has(r.slug);

      return `
        <article class="recipe-card" tabindex="0" role="button" data-slug="${escapeHtml(r.slug)}" aria-label="${escapeHtml(r.title_cs)}">
          <div class="card-media">
            <img src="${escapeHtml(getRecipeImageUrl(r.slug))}" alt="${escapeHtml(r.title_cs)}" loading="lazy" width="800" height="500">
            <div class="card-badges-top">
              <span class="badge ${modeClass}">${escapeHtml(modeLabel)}</span>
              <button
                type="button"
                class="card-fav-btn ${isFav ? "is-fav" : ""}"
                data-fav-slug="${escapeHtml(r.slug)}"
                aria-label="${isFav ? "Odebrat z oblíbených" : "Přidat do oblíbených"}"
                title="Oblíbené"
              >${isFav ? "★" : "☆"}</button>
            </div>
          </div>
          <div class="card-body">
            <span class="card-category">${escapeHtml(catLabel)}</span>
            <h2 class="card-title">${escapeHtml(r.title_cs)}</h2>
            <div class="card-meta">
              <span>Pečení: <strong>${r.cook_time_min} min</strong> (celkem ${totalMin} min)</span>
              <span><strong>${escapeHtml(tempSummary)}</strong>${escapeHtml(thermoText)}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

/* ==================== DETAIL RECEPTU A KUCHYŇSKÝ REŽIM ==================== */

function openRecipe(slug, explicitServings = null, pushHistory = true) {
  const recipe = state.recipes.find((r) => r.slug === slug);
  if (!recipe) {
    closeRecipe(true);
    return;
  }

  if (!state.activeRecipe) {
    state.catalogScrollY = window.scrollY || 0;
  }

  const isNewRecipe = !state.activeRecipe || state.activeRecipe.slug !== recipe.slug;
  state.activeRecipe = recipe;
  state.servings = explicitServings !== null ? explicitServings : 2;

  if (isNewRecipe) {
    state.checkedIngredients = new Set();
    state.checkedSteps = new Set();
  }

  catalogView.hidden = true;
  detailView.hidden = false;
  document.title = `${recipe.title_cs} – Cosori Kuchařka`;

  renderRecipeDetail();
  syncDetailFavoriteButtons();
  syncMobileDockServings();

  if (pushHistory) {
    updateUrlHash(recipe.slug, state.servings, false);
  }

  window.scrollTo({ top: 0, behavior: "instant" });
  wakeController.acquire();
}

function closeRecipe(replaceHash = false) {
  state.activeRecipe = null;
  detailView.hidden = true;
  catalogView.hidden = false;
  document.title = "Cosori Kuchařka – Turbo Tower Pro 10,8 l";
  renderCatalog();

  if (replaceHash) {
    updateUrlHash(null, 2, true);
  } else if (window.location.hash) {
    updateUrlHash(null, 2, false);
  }

  window.scrollTo({ top: state.catalogScrollY || 0, behavior: "instant" });
  wakeController.release();
}

function sortBasketsTopDown(baskets) {
  const order = { horni_4_3l: 1, oba_match: 2, spodni_6_5l_dual_blaze: 3 };
  return [...(baskets || [])].sort((a, b) => (order[a.basket] || 9) - (order[b.basket] || 9));
}

function groupIngredients(ingredients) {
  const groups = [];
  let currentGroup = null;

  (ingredients || []).forEach((ing, idx) => {
    const gName = (ing.group_cs || "").trim() || null;
    if (!currentGroup || currentGroup.name !== gName) {
      currentGroup = { name: gName, items: [] };
      groups.push(currentGroup);
    }
    currentGroup.items.push({ ing, idx });
  });

  return groups;
}

function renderIngredientsHtml(recipe) {
  const groups = groupIngredients(recipe.ingredients);

  return groups
    .map((group) => {
      const heading = group.name
        ? `<h3 class="ing-group-title">${escapeHtml(group.name)}</h3>`
        : "";
      const itemsHtml = group.items
        .map(({ ing, idx }) => {
          const checked = state.checkedIngredients.has(idx);
          const amountStr = formatScaledAmount(
            ing.amount,
            ing.unit_cs,
            ing.scalable,
            recipe.base_servings,
            state.servings
          );
          const unitStr = inflectUnitCs(ing.unit_cs, amountStr);
          const qtyDisplay = [amountStr, unitStr].filter(Boolean).join(" ");
          const noteHtml = ing.note_cs
            ? `<span class="ing-note">, ${escapeHtml(ing.note_cs)}</span>`
            : "";
          const fixedHtml =
            !ing.scalable && ing.amount !== null
              ? `<span class="ing-fixed-badge no-print">fixní dávka</span>`
              : "";

          return `
            <li class="ing-item ${checked ? "is-checked" : ""}" data-ing-idx="${idx}" role="checkbox" aria-checked="${checked}" tabindex="0">
              <span class="check-box" aria-hidden="true">✓</span>
              <span class="ing-text">
                ${qtyDisplay ? `<span class="ing-amount">${escapeHtml(qtyDisplay)}</span>` : ""}
                <span>${escapeHtml(ing.name_cs)}</span>${noteHtml}${fixedHtml}
              </span>
            </li>
          `;
        })
        .join("");

      return `<div class="ing-group-block">${heading}<ul class="ingredients-list">${itemsHtml}</ul></div>`;
    })
    .join("");
}

function updateActiveRecipeTimersDom() {
  const r = state.activeRecipe;
  if (!r) return;
  const sortedBaskets = sortBasketsTopDown(r.baskets);
  sortedBaskets.forEach((b, bIdx) => {
    const t = timerManager.getTimer(r.slug, bIdx, b.time_min, b.shake_or_flip);
    const cardEl = document.querySelector(`[data-basket-card="${bIdx}"]`);
    const btnEl = document.querySelector(`[data-timer-toggle="${bIdx}"]`);
    const resetEl = document.querySelector(`[data-timer-reset="${bIdx}"]`);
    const barEl = document.querySelector(`[data-timer-bar="${bIdx}"]`);

    if (cardEl) {
      cardEl.classList.toggle("timer-running", t.running);
      cardEl.classList.toggle("timer-finished", t.finished);
    }
    if (btnEl) {
      btnEl.classList.toggle("is-running", t.running);
      btnEl.classList.toggle("is-finished", t.finished);
      if (t.finished) {
        btnEl.textContent = "✅ Hotovo (00:00)";
      } else if (t.running) {
        btnEl.textContent = `⏸ ${formatMmSs(t.remainingSec)}`;
      } else if (t.remainingSec < t.totalSec) {
        btnEl.textContent = `▶ ${formatMmSs(t.remainingSec)}`;
      } else {
        btnEl.textContent = `⏱ Minutka ${formatMmSs(t.totalSec)}`;
      }
    }
    if (resetEl) {
      resetEl.hidden = !t.running && !t.finished && t.remainingSec === t.totalSec;
    }
    if (barEl) {
      const pct = Math.min(100, Math.max(0, ((t.totalSec - t.remainingSec) / t.totalSec) * 100));
      barEl.style.width = `${pct.toFixed(1)}%`;
    }
  });
}

function renderRecipeDetail() {
  const r = state.activeRecipe;
  if (!r) return;

  const catLabel = CATEGORY_LABELS[r.category] || r.category;
  const modeLabel = MODE_LABELS[r.recommended_mode_2_servings] || r.recommended_mode_2_servings;
  const sortedBaskets = sortBasketsTopDown(r.baskets);
  const isSync = r.recommended_mode_2_servings === "sync_oba_kose" || sortedBaskets.length > 1;
  const savedNote = state.notes[r.slug] || "";

  const basketsHtml = sortedBaskets
    .map((b, bIdx) => {
      const cardType =
        b.basket === "horni_4_3l"
          ? "is-top"
          : b.basket === "oba_match"
          ? "is-match"
          : "is-bottom";
      const basketTitle = BASKET_LABELS[b.basket] || b.basket;
      const shortLabel = BASKET_SHORT_LABELS[b.basket] || "Koš";
      const rackLabel = b.use_rack ? "Kovový rošt: VLOŽIT" : "Bez kovového roštu";
      const shakeLabel = b.shake_or_flip
        ? "V polovině protřepat / otočit"
        : "Bez otáčení";
      const t = timerManager.getTimer(r.slug, bIdx, b.time_min, b.shake_or_flip);
      const pct = Math.min(100, Math.max(0, ((t.totalSec - t.remainingSec) / t.totalSec) * 100));

      return `
        <div class="basket-card ${cardType}" data-basket-card="${bIdx}">
          <div class="basket-card-head">
            <span class="basket-name">${escapeHtml(basketTitle)}</span>
            <span class="basket-program">${escapeHtml(b.program)}</span>
          </div>
          <div class="basket-led-row">
            <div class="basket-led-metrics">
              <div><span class="led-value">${b.temp_c}</span><span class="led-unit">°C</span></div>
              <div><span class="led-value">${b.time_min}</span><span class="led-unit">min</span></div>
            </div>
            <div class="timer-controls no-print">
              <button
                type="button"
                class="timer-btn"
                data-timer-toggle="${bIdx}"
                data-timer-min="${b.time_min}"
                data-timer-shake="${b.shake_or_flip ? "1" : "0"}"
                data-timer-label="${escapeHtml(shortLabel)}"
              >⏱ Minutka ${formatMmSs(t.remainingSec)}</button>
              <button
                type="button"
                class="timer-reset-btn"
                data-timer-reset="${bIdx}"
                data-timer-min="${b.time_min}"
                data-timer-shake="${b.shake_or_flip ? "1" : "0"}"
                title="Resetovat minutku"
                aria-label="Resetovat minutku"
                hidden
              >↺</button>
            </div>
          </div>
          <div class="timer-progress-track no-print">
            <div class="timer-progress-bar" data-timer-bar="${bIdx}" style="width: ${pct.toFixed(1)}%;"></div>
          </div>
          <div class="basket-accessories">
            <span class="acc-tag ${b.use_rack ? "is-on" : ""}">${escapeHtml(rackLabel)}</span>
            <span class="acc-tag ${b.shake_or_flip ? "is-on" : ""}">${escapeHtml(shakeLabel)}</span>
          </div>
        </div>
      `;
    })
    .join("");

  const matchWarningHtml = buildMatchWarningHtml(r, isSync);

  const stepsHtml = (r.steps_cs || [])
    .map((step, idx) => {
      const checked = state.checkedSteps.has(idx);
      return `
        <li class="step-item ${checked ? "is-checked" : ""}" data-step-idx="${idx}" role="checkbox" aria-checked="${checked}" tabindex="0">
          <span class="step-num">${checked ? "✓" : idx + 1}</span>
          <span class="step-text">${escapeHtml(step)}</span>
        </li>
      `;
    })
    .join("");

  const proTipHtml = r.pro_tip_cs
    ? `
      <div class="pro-tip-box">
        <strong>Tip pro Cosori Turbo Tower Pro</strong>
        <span>${escapeHtml(r.pro_tip_cs)}</span>
      </div>
    `
    : "";

  const sourceDomain = (() => {
    try {
      return new URL(r.source_url).hostname.replace(/^www\./, "");
    } catch (_err) {
      if (r.source_lang === "CZ") return "cosori.cz";
      return r.source_lang === "DE" ? "cosori.de" : "cosori.com";
    }
  })();

  detailContent.innerHTML = `
    <header class="detail-hero">
      <div class="detail-hero-info">
        <div class="hero-kicker">
          <span class="kicker-pill">${escapeHtml(catLabel)}</span>
          <span class="kicker-pill">${escapeHtml(modeLabel)}</span>
        </div>
        <h1 class="detail-title">${escapeHtml(r.title_cs)}</h1>
        <div class="print-only print-servings-line" id="print-servings-summary">
          Přepočteno na: ${escapeHtml(formatServingsLabel(state.servings))} (původní recept: ${escapeHtml(formatServingsLabel(r.base_servings))})
        </div>
        <div class="hero-stats">
          <div class="stat-chip">Příprava: <strong>${r.prep_time_min} min</strong></div>
          <div class="stat-chip">Pečení: <strong>${r.cook_time_min} min</strong></div>
          ${
            r.internal_target_temp_c
              ? `<div class="stat-chip thermo-chip">Vpichový teploměr: <strong>${r.internal_target_temp_c} °C</strong></div>`
              : ""
          }
        </div>
      </div>
      <div class="detail-hero-media">
        <img src="${escapeHtml(getRecipeImageUrl(r.slug))}" alt="${escapeHtml(r.title_cs)}">
      </div>
    </header>

    <div class="kitchen-workbench">
      <!-- LEVÝ PANEL (NA TABLETU TRVALE PŘIPNUTÝ KUCHYŇSKÝ PULT: KOŠE + PORCE + SUROVINY) -->
      <div class="workbench-left">
        <section class="tower-panel" aria-label="Nastavení Cosori Turbo Tower Pro">
          <div class="tower-panel-header">
            <h2 class="tower-panel-title">Nastavení Cosori Turbo Tower Pro</h2>
            <div class="tower-flags">
              ${isSync ? `<span class="flag-pill is-sync">SYNC – společné dokončení</span>` : ""}
              <span class="flag-pill ${r.preheat_needed ? "is-preheat" : ""}">
                ${r.preheat_needed ? "Předehřev: 3 minuty" : "Bez předehřevu"}
              </span>
              ${
                r.internal_target_temp_c
                  ? `<span class="flag-pill">Teploměr: ${r.internal_target_temp_c} °C</span>`
                  : ""
              }
            </div>
          </div>

          <div class="baskets-stack">
            ${basketsHtml}
          </div>

          <p class="zone-rationale">
            <strong>Volba koše (2 porce):</strong> ${escapeHtml(r.zone_rationale_cs)}
          </p>
        </section>

        <section class="servings-bar no-print" aria-label="Přepočet porcí">
          <div class="servings-main">
            <div class="servings-info">
              <span class="servings-title">Počet porcí (přepočet surovin)</span>
              <span class="servings-original">Původní recept: ${escapeHtml(formatServingsLabel(r.base_servings))} · Čas a teplota pečení jsou konstantní</span>
            </div>
            <div class="servings-controls">
              <button type="button" class="srv-btn" id="srv-minus-btn" aria-label="Snížit počet porcí" ${state.servings <= 1 ? "disabled" : ""}>−</button>
              <span class="srv-current" id="srv-value-label">${escapeHtml(formatServingsLabel(state.servings))}</span>
              <button type="button" class="srv-btn" id="srv-plus-btn" aria-label="Zvýšit počet porcí" ${state.servings >= 16 ? "disabled" : ""}>+</button>
            </div>
          </div>
          <div id="match-warning-slot">${matchWarningHtml}</div>
        </section>

        <section class="content-box">
          <div class="section-head">
            <h2>Suroviny</h2>
            <span class="section-hint">Klepnutím odškrtnete</span>
          </div>
          <div class="ingredients-print-columns" id="ingredients-container">
            ${renderIngredientsHtml(r)}
          </div>
        </section>
      </div>

      <!-- PRAVÝ PANEL (VELKÉ ČITELNÉ KROKY POSTUPU + TIP + MOJE POZNÁMKA) -->
      <div class="workbench-right">
        <section class="content-box">
          <div class="section-head">
            <h2>Postup přípravy</h2>
            <span class="section-hint">Klepnutím označíte hotový krok</span>
          </div>
          <ol class="steps-list" id="steps-container">
            ${stepsHtml}
          </ol>
          ${proTipHtml}
          <div class="print-only print-note-box" id="print-personal-note" ${savedNote.trim() ? "" : "hidden"}>
            <strong>Moje poznámka:</strong> <span id="print-personal-note-text">${escapeHtml(savedNote)}</span>
          </div>
        </section>

        <section class="personal-note-box no-print" aria-label="Moje poznámka k receptu">
          <div class="note-header">
            <strong>📝 Moje poznámka k receptu</strong>
            <span class="note-status" id="note-save-status">${savedNote.trim() ? "✓ Uloženo v zařízení" : ""}</span>
          </div>
          <textarea
            id="personal-note-input"
            class="personal-note-input"
            placeholder="Např. úprava času pro naši rodinu, oblíbené koření nebo příloha…"
          >${escapeHtml(savedNote)}</textarea>
        </section>

        <footer class="recipe-origin-footer no-print">
          <span>Původní inspirace a zdroj receptu:</span>
          <a href="${escapeHtml(r.source_url)}" target="_blank" rel="noopener noreferrer">
            ${escapeHtml(r.original_title)} (${escapeHtml(sourceDomain)}) ↗
          </a>
        </footer>
      </div>
    </div>
  `;

  updateActiveRecipeTimersDom();
}

function buildMatchWarningHtml(recipe, isSync) {
  if (state.servings <= 4) return "";
  return `
    <div class="match-alert" role="note">
      <strong>Tip pro ${formatServingsLabel(state.servings)} (funkce MATCH):</strong>
      Čas a teplota pečení zůstávají konstantní, nepřeplňujte však jeden koš ve vysoké vrstvě.
      ${
        isSync
          ? "U kombinovaného SYNC receptu doporučujeme připravit pokrm ve 2 dávkách."
          : "Rozdělte suroviny rovnoměrně do horního i spodního koše a zapněte funkci <strong>MATCH</strong>."
      }
    </div>
  `;
}

function syncMobileDockServings() {
  if (dockSrvValue) dockSrvValue.textContent = formatServingsLabel(state.servings);
  if (dockMinusBtn) dockMinusBtn.disabled = state.servings <= 1;
  if (dockPlusBtn) dockPlusBtn.disabled = state.servings >= 16;
}

function updateServings(delta) {
  if (!state.activeRecipe) return;
  const next = Math.min(16, Math.max(1, state.servings + delta));
  if (next === state.servings) return;
  state.servings = next;

  updateUrlHash(state.activeRecipe.slug, state.servings, true);
  syncMobileDockServings();

  const srvLabel = document.getElementById("srv-value-label");
  const minusBtn = document.getElementById("srv-minus-btn");
  const plusBtn = document.getElementById("srv-plus-btn");
  const ingContainer = document.getElementById("ingredients-container");
  const printSummary = document.getElementById("print-servings-summary");
  const matchSlot = document.getElementById("match-warning-slot");

  if (srvLabel) srvLabel.textContent = formatServingsLabel(state.servings);
  if (minusBtn) minusBtn.disabled = state.servings <= 1;
  if (plusBtn) plusBtn.disabled = state.servings >= 16;
  if (ingContainer) ingContainer.innerHTML = renderIngredientsHtml(state.activeRecipe);
  if (printSummary) {
    printSummary.textContent = `Přepočteno na: ${formatServingsLabel(state.servings)} (původní recept: ${formatServingsLabel(state.activeRecipe.base_servings)})`;
  }
  if (matchSlot) {
    const isSync =
      state.activeRecipe.recommended_mode_2_servings === "sync_oba_kose" ||
      (state.activeRecipe.baskets || []).length > 1;
    matchSlot.innerHTML = buildMatchWarningHtml(state.activeRecipe, isSync);
  }
}

/* ==================== SDÍLENÍ A EXPORT DO PDF (WEB + NATIVNÍ ANDROID) ==================== */

function buildFormattedRecipeShareText(r) {
  const lines = [
    `🍽 ${r.title_cs} (${formatServingsLabel(state.servings)})`,
    `Cosori Turbo Tower Pro 10,8 l`,
    "",
  ];

  sortBasketsTopDown(r.baskets).forEach((b) => {
    const label = BASKET_SHORT_LABELS[b.basket] || b.basket;
    const rack = b.use_rack ? ", vložit kovový rošt" : "";
    lines.push(`• ${label}: ${b.program} · ${b.temp_c} °C · ${b.time_min} min${rack}`);
  });
  if (r.internal_target_temp_c) {
    lines.push(`• Vpichový teploměr: ${r.internal_target_temp_c} °C`);
  }

  lines.push("", "🛒 Suroviny:");
  (r.ingredients || []).forEach((ing) => {
    const amountStr = formatScaledAmount(
      ing.amount,
      ing.unit_cs,
      ing.scalable,
      r.base_servings,
      state.servings
    );
    const unitStr = inflectUnitCs(ing.unit_cs, amountStr);
    const qty = [amountStr, unitStr].filter(Boolean).join(" ");
    const note = ing.note_cs ? ` (${ing.note_cs})` : "";
    lines.push(`- ${qty ? qty + " " : ""}${ing.name_cs}${note}`);
  });

  const personalNote = (state.notes[r.slug] || "").trim();
  if (personalNote) {
    lines.push("", `📝 Poznámka: ${personalNote}`);
  }
  return lines.join("\n");
}

function handlePrintPdf() {
  if (!state.activeRecipe) return;
  if (IS_NATIVE_ANDROID && typeof window.AndroidBridge.printRecipe === "function") {
    window.AndroidBridge.printRecipe(state.activeRecipe.title_cs);
    return;
  }
  window.print();
}

async function handleShareRecipe() {
  if (!state.activeRecipe) return;
  const r = state.activeRecipe;

  // V offline Android .apk sdílíme naformátovanou kartu receptu a nákupního seznamu
  if (IS_NATIVE_ANDROID && typeof window.AndroidBridge.shareText === "function") {
    const text = buildFormattedRecipeShareText(r);
    window.AndroidBridge.shareText(`${r.title_cs} – Cosori Kuchařka`, text);
    return;
  }

  // Na webu sdílíme přímý odkaz s počtem porcí
  const shareUrl = `${window.location.origin}${window.location.pathname}#recipe=${encodeURIComponent(
    r.slug
  )}&servings=${state.servings}`;

  const shareData = {
    title: `${r.title_cs} – Cosori Kuchařka`,
    text: `${r.title_cs} (${formatServingsLabel(state.servings)}) pro Cosori Turbo Tower Pro 10,8 l`,
    url: shareUrl,
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("Odkaz na recept byl zkopírován do schránky.");
  } catch (_err) {
    showToast(shareUrl);
  }
}

/* ==================== UDÁLOSTI ==================== */

function bindEvents() {
  themeToggleBtn?.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  wakeLockBtn?.addEventListener("click", () => {
    wakeController.toggle();
  });

  brandHome?.addEventListener("click", (e) => {
    e.preventDefault();
    if (state.activeRecipe) closeRecipe(false);
  });

  backBtn?.addEventListener("click", () => {
    closeRecipe(false);
  });

  favDetailBtn?.addEventListener("click", () => {
    if (state.activeRecipe) toggleFavorite(state.activeRecipe.slug);
  });
  dockFavBtn?.addEventListener("click", () => {
    if (state.activeRecipe) toggleFavorite(state.activeRecipe.slug);
  });

  printBtn?.addEventListener("click", handlePrintPdf);
  dockPrintBtn?.addEventListener("click", handlePrintPdf);

  shareBtn?.addEventListener("click", handleShareRecipe);
  dockShareBtn?.addEventListener("click", handleShareRecipe);

  dockMinusBtn?.addEventListener("click", () => updateServings(-1));
  dockPlusBtn?.addEventListener("click", () => updateServings(1));

  // Vyhledávání
  searchInput?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value || "";
    renderCatalog();
  });

  searchClearBtn?.addEventListener("click", () => {
    state.searchQuery = "";
    searchInput.value = "";
    searchInput.focus();
    renderCatalog();
  });

  // Filtr Oblíbené + Filtr koše
  modeFiltersEl?.addEventListener("click", (e) => {
    if (e.target.closest("#fav-filter-btn")) {
      state.favoritesOnly = !state.favoritesOnly;
      renderCatalog();
      return;
    }
    const btn = e.target.closest("[data-mode]");
    if (!btn) return;
    state.modeFilter = btn.dataset.mode;
    modeFiltersEl
      .querySelectorAll(".filter-chip[data-mode]")
      .forEach((b) => b.classList.toggle("is-active", b === btn));
    renderCatalog();
  });

  // Filtr kategorie
  categoryFiltersEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    state.categoryFilter = btn.dataset.category;
    categoryFiltersEl.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderCatalog();
  });

  const resetAllFilters = () => {
    state.searchQuery = "";
    state.categoryFilter = "all";
    state.modeFilter = "all";
    state.favoritesOnly = false;
    if (searchInput) searchInput.value = "";
    modeFiltersEl
      ?.querySelectorAll(".filter-chip[data-mode]")
      .forEach((b) => b.classList.toggle("is-active", b.dataset.mode === "all"));
    categoryFiltersEl
      ?.querySelectorAll(".filter-chip")
      .forEach((b) => b.classList.toggle("is-active", b.dataset.category === "all"));
    renderCatalog();
  };

  resetFiltersBtn?.addEventListener("click", resetAllFilters);
  emptyResetBtn?.addEventListener("click", resetAllFilters);

  // Katalog: hvězdička Oblíbené nebo otevření karty receptu
  recipesGrid?.addEventListener("click", (e) => {
    const favBtn = e.target.closest("[data-fav-slug]");
    if (favBtn) {
      e.stopPropagation();
      toggleFavorite(favBtn.dataset.favSlug);
      return;
    }
    const card = e.target.closest(".recipe-card[data-slug]");
    if (!card) return;
    openRecipe(card.dataset.slug, 2, true);
  });

  recipesGrid?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.target.closest("[data-fav-slug]")) return;
    const card = e.target.closest(".recipe-card[data-slug]");
    if (!card) return;
    e.preventDefault();
    openRecipe(card.dataset.slug, 2, true);
  });

  // Interakce v detailu receptu: porce, minutka, odškrtávání, poznámka
  detailContent?.addEventListener("click", (e) => {
    if (e.target.closest("#srv-minus-btn")) {
      updateServings(-1);
      return;
    }
    if (e.target.closest("#srv-plus-btn")) {
      updateServings(1);
      return;
    }

    const timerToggle = e.target.closest("[data-timer-toggle]");
    if (timerToggle && state.activeRecipe) {
      const bIdx = Number(timerToggle.dataset.timerToggle);
      const mins = Number(timerToggle.dataset.timerMin);
      const shake = timerToggle.dataset.timerShake === "1";
      const label = timerToggle.dataset.timerLabel || "Koš";
      timerManager.toggle(state.activeRecipe.slug, bIdx, mins, shake, label);
      return;
    }

    const timerReset = e.target.closest("[data-timer-reset]");
    if (timerReset && state.activeRecipe) {
      const bIdx = Number(timerReset.dataset.timerReset);
      const mins = Number(timerReset.dataset.timerMin);
      const shake = timerReset.dataset.timerShake === "1";
      timerManager.reset(state.activeRecipe.slug, bIdx, mins, shake);
      return;
    }

    const ingEl = e.target.closest(".ing-item[data-ing-idx]");
    if (ingEl) {
      const idx = Number(ingEl.dataset.ingIdx);
      if (state.checkedIngredients.has(idx)) {
        state.checkedIngredients.delete(idx);
      } else {
        state.checkedIngredients.add(idx);
      }
      const checked = state.checkedIngredients.has(idx);
      ingEl.classList.toggle("is-checked", checked);
      ingEl.setAttribute("aria-checked", String(checked));
      return;
    }

    const stepEl = e.target.closest(".step-item[data-step-idx]");
    if (stepEl) {
      const idx = Number(stepEl.dataset.stepIdx);
      if (state.checkedSteps.has(idx)) {
        state.checkedSteps.delete(idx);
      } else {
        state.checkedSteps.add(idx);
      }
      const checked = state.checkedSteps.has(idx);
      stepEl.classList.toggle("is-checked", checked);
      stepEl.setAttribute("aria-checked", String(checked));
      const numEl = stepEl.querySelector(".step-num");
      if (numEl) numEl.textContent = checked ? "✓" : String(idx + 1);
    }
  });

  // Automatické ukládání vlastní poznámky k receptu
  detailContent?.addEventListener("input", (e) => {
    if (e.target.id !== "personal-note-input" || !state.activeRecipe) return;
    const val = e.target.value;
    const slug = state.activeRecipe.slug;
    if (val.trim()) {
      state.notes[slug] = val;
    } else {
      delete state.notes[slug];
    }
    saveNoteForSlug(slug, val);

    const statusEl = document.getElementById("note-save-status");
    if (statusEl) statusEl.textContent = val.trim() ? "✓ Uloženo v zařízení" : "Poznámka smazána";
    const printBox = document.getElementById("print-personal-note");
    const printTxt = document.getElementById("print-personal-note-text");
    if (printBox) printBox.hidden = !val.trim();
    if (printTxt) printTxt.textContent = val;
  });

  detailContent?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const checkTarget = e.target.closest(".ing-item[data-ing-idx], .step-item[data-step-idx]");
    if (checkTarget) {
      e.preventDefault();
      checkTarget.click();
    }
  });

  const syncRouteFromLocation = () => {
    const { slug, servings } = parseHash();
    if (!slug) {
      if (state.activeRecipe) {
        state.activeRecipe = null;
        detailView.hidden = true;
        catalogView.hidden = false;
        document.title = "Cosori Kuchařka – Turbo Tower Pro 10,8 l";
        renderCatalog();
        window.scrollTo({ top: state.catalogScrollY || 0, behavior: "instant" });
        wakeController.release();
      }
      return;
    }
    if (!state.activeRecipe || state.activeRecipe.slug !== slug || (servings && state.servings !== servings)) {
      openRecipe(slug, servings ?? 2, false);
    }
  };

  window.addEventListener("popstate", syncRouteFromLocation);
  window.addEventListener("hashchange", syncRouteFromLocation);
}

/* ==================== START APLIKACE & SERVICE WORKER ==================== */

async function registerServiceWorker() {
  if (!IS_NATIVE_ANDROID && "serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("./sw.js");
    } catch (_err) {}
  }
}

async function init() {
  initTheme();
  bindEvents();
  wakeController.notify();
  registerServiceWorker();

  try {
    const resp = await fetch(getRecipesDataUrl(), { cache: "no-cache", credentials: "same-origin" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    state.recipes = prepareSearchIndex(Array.isArray(data) ? data : []);
    renderCatalog();

    const { slug, servings } = parseHash();
    if (slug) {
      openRecipe(slug, servings ?? 2, false);
    }
  } catch (err) {
    resultsCountEl.textContent = `Chyba při načítání receptů (${err.message}).`;
  }
}

init();
