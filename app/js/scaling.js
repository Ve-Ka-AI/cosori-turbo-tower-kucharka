/**
 * Kulinářský přepočet porcí a české formátování množství a jednotek.
 */

const FRACTION_UNITS = new Set([
  "lžička",
  "lžíce",
  "ks",
  "stroužek",
  "plátek",
  "snítka",
  "špetka",
  "",
]);

/**
 * Správné české skloňování slova "porce".
 * @param {number} n
 * @returns {string}
 */
export function formatServingsLabel(n) {
  if (n === 1) return "1 porce";
  if (n >= 2 && n <= 4) return `${n} porce`;
  return `${n} porcí`;
}

/**
 * Zaokrouhlí a naformátuje číselné množství podle kulinářských pravidel:
 * - Nad 50 g/ml na násobky 5
 * - Pod 50 g/ml na celá čísla (>= 10) nebo 0,5 (< 10)
 * - Lžičky, lžíce, kusy apod. na čitelné zlomky ¼, ½, ¾ (příp. ⅛ u velmi malých dávek)
 *
 * @param {number|null|undefined} baseAmount
 * @param {string} unitCs
 * @param {boolean} scalable
 * @param {number} baseServings
 * @param {number} targetServings
 * @returns {string}
 */
export function formatScaledAmount(baseAmount, unitCs, scalable, baseServings, targetServings) {
  if (baseAmount === null || baseAmount === undefined) {
    return "";
  }

  const ratio = scalable ? targetServings / Math.max(1, baseServings) : 1;
  const raw = baseAmount * ratio;

  if (raw <= 0) {
    return "";
  }

  if (unitCs === "g" || unitCs === "ml") {
    if (raw > 50) {
      const rounded5 = Math.round(raw / 5) * 5;
      return String(rounded5);
    }
    if (raw >= 10) {
      return String(Math.round(raw));
    }
    const roundedHalf = Math.max(0.5, Math.round(raw * 2) / 2);
    return Number.isInteger(roundedHalf)
      ? String(roundedHalf)
      : String(roundedHalf).replace(".", ",");
  }

  if (FRACTION_UNITS.has(unitCs)) {
    if (raw < 0.19) {
      return "⅛";
    }
    const quarters = Math.round(raw * 4) / 4;
    const whole = Math.floor(quarters);
    const rem = Math.round((quarters - whole) * 4);

    const fracMap = {
      0: "",
      1: "¼",
      2: "½",
      3: "¾",
    };

    const fracChar = fracMap[rem] ?? "";
    if (whole === 0) {
      return fracChar || "¼";
    }
    return fracChar ? `${whole} ${fracChar}` : String(whole);
  }

  // Fallback
  const fallback = Math.round(raw * 2) / 2;
  return Number.isInteger(fallback)
    ? String(fallback)
    : String(fallback).replace(".", ",");
}

/**
 * České skloňování jednotek podle zobrazeného množství.
 * @param {string} unitCs
 * @param {string} formattedAmount
 * @returns {string}
 */
export function inflectUnitCs(unitCs, formattedAmount) {
  if (!unitCs) return "";
  if (unitCs === "g" || unitCs === "ml" || unitCs === "ks") return unitCs;

  const hasFraction = /[⅛¼½¾,]/.test(formattedAmount);
  const num = parseFloat(formattedAmount.replace(",", "."));

  if (hasFraction) {
    const genitiveSingular = {
      "lžička": "lžičky",
      "lžíce": "lžíce",
      "stroužek": "stroužku",
      "špetka": "špetky",
      "plátek": "plátku",
      "snítka": "snítky",
    };
    return genitiveSingular[unitCs] || unitCs;
  }

  if (num === 1) {
    return unitCs;
  }

  if (num >= 2 && num <= 4) {
    const plural24 = {
      "lžička": "lžičky",
      "lžíce": "lžíce",
      "stroužek": "stroužky",
      "špetka": "špetky",
      "plátek": "plátky",
      "snítka": "snítky",
    };
    return plural24[unitCs] || unitCs;
  }

  if (num >= 5) {
    const plural5 = {
      "lžička": "lžiček",
      "lžíce": "lžic",
      "stroužek": "stroužků",
      "špetka": "špetek",
      "plátek": "plátků",
      "snítka": "snítek",
    };
    return plural5[unitCs] || unitCs;
  }

  return unitCs;
}
