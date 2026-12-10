from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

from schema import RecipeCS

ROOT_DIR = Path(__file__).resolve().parent
RECIPES_JSON_PATH = ROOT_DIR / "app" / "data" / "recipes_cs.json"
IMAGES_DIR = ROOT_DIR / "app" / "images"

FORBIDDEN_TERMS = [
    ("°F", "°f"),
    ("cup", "cup"),
    (" oz", " oz"),
    (" lb", " lb"),
    ("kosher", "kosher"),
    ("cooking spray", "cooking spray"),
]

PROGRAM_LIMITS: dict[str, tuple[int, int, int, int]] = {
    "Air Fry": (120, 230, 1, 60),
    "Bake": (80, 205, 1, 60),
    "Roast": (175, 230, 1, 60),
    "Grill": (160, 230, 1, 60),
    "Reheat": (40, 205, 1, 60),
    "Dry": (35, 95, 30, 1440),
    "Proof": (30, 45, 15, 720),
}


def collect_czech_fields(recipe: RecipeCS) -> list[tuple[str, str]]:
    fields: list[tuple[str, str]] = [
        ("title_cs", recipe.title_cs),
        ("zone_rationale_cs", recipe.zone_rationale_cs),
    ]
    if recipe.pro_tip_cs:
        fields.append(("pro_tip_cs", recipe.pro_tip_cs))
    if recipe.rejection_reason:
        fields.append(("rejection_reason", recipe.rejection_reason))

    for i, step in enumerate(recipe.steps_cs):
        fields.append((f"steps_cs[{i}]", step))

    for i, ing in enumerate(recipe.ingredients):
        if ing.group_cs:
            fields.append((f"ingredients[{i}].group_cs", ing.group_cs))
        fields.append((f"ingredients[{i}].name_cs", ing.name_cs))
        fields.append((f"ingredients[{i}].unit_cs", ing.unit_cs))
        if ing.note_cs:
            fields.append((f"ingredients[{i}].note_cs", ing.note_cs))

    return fields


def main() -> None:
    if not RECIPES_JSON_PATH.exists():
        print(f"CHYBA: Soubor {RECIPES_JSON_PATH} neexistuje.", file=sys.stderr)
        sys.exit(1)

    raw_data = json.loads(RECIPES_JSON_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw_data, list) or not raw_data:
        print(f"CHYBA: Soubor {RECIPES_JSON_PATH} neobsahuje neprázdný seznam receptů.", file=sys.stderr)
        sys.exit(1)

    errors: list[str] = []
    seen_slugs: set[str] = set()
    lang_counts: Counter[str] = Counter()
    mode_counts: Counter[str] = Counter()
    cat_counts: Counter[str] = Counter()

    for idx, item in enumerate(raw_data):
        slug_hint = item.get("slug", f"index_{idx}") if isinstance(item, dict) else f"index_{idx}"
        try:
            recipe = RecipeCS.model_validate(item)
        except Exception as exc:
            errors.append(f"[{slug_hint}] Selhala Pydantic validace schématu RecipeCS: {exc}")
            continue

        if not recipe.is_valid_recipe:
            errors.append(f"[{recipe.slug}] V recipes_cs.json je recept s is_valid_recipe=False.")

        if recipe.slug in seen_slugs:
            errors.append(f"[{recipe.slug}] Duplicitní slug v recipes_cs.json.")
        seen_slugs.add(recipe.slug)

        lang_counts[recipe.source_lang] += 1
        mode_counts[recipe.recommended_mode_2_servings] += 1
        cat_counts[recipe.category] += 1

        # 1. Kontrola zakázaných řetězců v českých textech
        for field_name, text in collect_czech_fields(recipe):
            lower = text.lower()
            for label, pattern_lower in FORBIDDEN_TERMS:
                if pattern_lower in lower:
                    errors.append(
                        f"[{recipe.slug}] Zakázaný řetězec {label!r} v českém poli {field_name}: {text!r}"
                    )

        # 2. Kontrola teplot košů (30–230 °C, dělitelné 5)
        if not recipe.baskets:
            errors.append(f"[{recipe.slug}] Seznam baskets je prázdný.")
        for b_idx, b in enumerate(recipe.baskets):
            if not (30 <= b.temp_c <= 230):
                errors.append(
                    f"[{recipe.slug}] baskets[{b_idx}].temp_c = {b.temp_c} °C je mimo rozsah 30–230 °C."
                )
            if b.temp_c % 5 != 0:
                errors.append(
                    f"[{recipe.slug}] baskets[{b_idx}].temp_c = {b.temp_c} °C není dělitelná 5."
                )
            if b.program in PROGRAM_LIMITS:
                tmin, tmax, mmin, mmax = PROGRAM_LIMITS[b.program]
                if not (tmin <= b.temp_c <= tmax):
                    errors.append(
                        f"[{recipe.slug}] baskets[{b_idx}] program {b.program} neumožňuje {b.temp_c} °C (rozsah {tmin}–{tmax} °C)."
                    )
                if not (mmin <= b.time_min <= mmax):
                    errors.append(
                        f"[{recipe.slug}] baskets[{b_idx}] program {b.program} neumožňuje {b.time_min} min (rozsah {mmin}–{mmax} min)."
                    )

        # 3. Kontrola existence obrázku app/images/{slug}.webp
        img_path = IMAGES_DIR / f"{recipe.slug}.webp"
        if not img_path.is_file() or img_path.stat().st_size == 0:
            errors.append(f"[{recipe.slug}] Chybí nebo je prázdný obrázek: {img_path}")

    print("=" * 60)
    print(f"VALIDACE: {RECIPES_JSON_PATH}")
    print(f"Celkem zkontrolováno receptů: {len(raw_data)}")
    print(f"Podle jazyka zdroje:          {dict(lang_counts)}")
    print(f"Podle režimu pro 2 porce:     {dict(mode_counts)}")
    print(f"Podle kategorie:              {dict(cat_counts)}")
    print("=" * 60)

    if errors:
        print(f"VALIDACE SELHALA – nalezeno chyb: {len(errors)}", file=sys.stderr)
        for err in errors:
            print(f"  ✗ {err}", file=sys.stderr)
        sys.exit(1)

    print("✓ VŠECHNY KONTROLY PROŠLY BEZ CHYBY (0 zakázaných jednotek, teploty 30–230 °C po 5 °C, všechny WebP obrázky existují).")


if __name__ == "__main__":
    main()
