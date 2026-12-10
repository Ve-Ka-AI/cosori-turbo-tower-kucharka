from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import os
import random
import re
import sys
import threading
import time
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schema import RecipeCS

ROOT_DIR = Path(__file__).resolve().parent
RAW_JSON_PATH = ROOT_DIR / "data" / "raw_recipes.json"
CACHE_DIR = ROOT_DIR / "data" / "cache"
OUTPUT_JSON_PATH = ROOT_DIR / "app" / "data" / "recipes_cs.json"
SYSTEM_PROMPT_PATH = ROOT_DIR / "prompts" / "system_transform.txt"

FORBIDDEN_SUBSTRINGS = ("°f", "cup", " oz", " lb", "kosher", "cooking spray")

PROGRAM_LIMITS: dict[str, tuple[int, int, int, int]] = {
    "Air Fry": (120, 230, 1, 60),
    "Bake": (80, 205, 1, 60),
    "Roast": (175, 230, 1, 60),
    "Grill": (160, 230, 1, 60),
    "Reheat": (40, 205, 1, 60),
    "Dry": (35, 95, 30, 1440),
    "Proof": (30, 45, 15, 720),
}

# Pilot priority queue: 3 EN (incl. crispy-skinned-duck-breast) + 2 DE SYNC recipes
PILOT_PRIORITY_PATTERNS = [
    "crispy-skinned-duck-breast",
    "air-fryer-meatloaf-ultimate-classic",
    "caramel-apple-cheesecake-bars",
    "schweinsmedaillons-mit-kartoffelrosti-und-rosenkohl",
    "lachsfilet-mit-krauterkruste-auf-grunem-spargel-mit-radieschen-und-kartoffeln",
]


def select_best_flash_model(client: genai.Client) -> str:
    env_override = (os.getenv("GEMINI_MODEL") or "").strip()
    if env_override:
        if env_override.startswith("models/"):
            env_override = env_override[len("models/"):]
        print(f"[MODEL] Použit model z GEMINI_MODEL (.env): {env_override}")
        return env_override

    candidates: list[tuple[tuple[int, ...], str]] = []
    for m in client.models.list():
        name = (m.name or "").strip()
        short_name = name[len("models/"):] if name.startswith("models/") else name
        actions = getattr(m, "supported_actions", None) or []
        if actions and "generateContent" not in actions:
            continue

        # Match stable gemini-X.Y-flash models (exclude -lite, -image, -preview, -exp, -audio, -tts)
        match = re.match(r"^gemini-(\d+(?:\.\d+)?)-flash$", short_name)
        if match:
            ver_tuple = tuple(int(part) for part in match.group(1).split("."))
            candidates.append((ver_tuple, short_name))

    if candidates:
        candidates.sort(key=lambda item: item[0], reverse=True)
        chosen = candidates[0][1]
        available_str = ", ".join(name for _, name in candidates)
        print(f"[MODEL] Dostupné stabilní Flash modely na klíči: {available_str}")
        print(f"[MODEL] Vybrán nejnovější Flash model: {chosen}")
        return chosen

    fallback = "gemini-2.5-flash"
    print(f"[MODEL] Fallback model: {fallback}")
    return fallback


def order_recipes_with_pilot_first(raw_recipes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    pilot: list[dict[str, Any]] = []
    used_slugs: set[str] = set()

    for pattern in PILOT_PRIORITY_PATTERNS:
        for item in raw_recipes:
            slug = item["slug"]
            if slug not in used_slugs and pattern in slug:
                pilot.append(item)
                used_slugs.add(slug)
                break

    # Ensure we always have 3 EN + 2 DE at the front even if slugs changed
    en_count = sum(1 for r in pilot if r["source_lang"] == "EN")
    for item in raw_recipes:
        if en_count >= 3:
            break
        if item["source_lang"] == "EN" and item["slug"] not in used_slugs:
            pilot.append(item)
            used_slugs.add(item["slug"])
            en_count += 1

    de_count = sum(1 for r in pilot if r["source_lang"] == "DE")
    for item in raw_recipes:
        if de_count >= 2:
            break
        if item["source_lang"] == "DE" and item["slug"] not in used_slugs:
            pilot.append(item)
            used_slugs.add(item["slug"])
            de_count += 1

    rest = [item for item in raw_recipes if item["slug"] not in used_slugs]
    return pilot + rest


def check_czech_quality(recipe: RecipeCS) -> list[str]:
    if not recipe.is_valid_recipe:
        return []

    issues: list[str] = []
    if not recipe.baskets:
        issues.append("Pole baskets nesmí být prázdné u platného receptu.")

    for idx, b in enumerate(recipe.baskets):
        if not (30 <= b.temp_c <= 230):
            issues.append(f"baskets[{idx}].temp_c={b.temp_c} je mimo rozsah 30–230 °C.")
        if b.temp_c % 5 != 0:
            issues.append(f"baskets[{idx}].temp_c={b.temp_c} není dělitelná 5.")
        if b.program in PROGRAM_LIMITS:
            tmin, tmax, mmin, mmax = PROGRAM_LIMITS[b.program]
            if not (tmin <= b.temp_c <= tmax):
                issues.append(
                    f"baskets[{idx}] program {b.program} má hardwarový rozsah {tmin}–{tmax} °C (zvoleno {b.temp_c} °C)."
                )
            if not (mmin <= b.time_min <= mmax):
                issues.append(
                    f"baskets[{idx}] program {b.program} má časovač {mmin}–{mmax} min na cyklus (zvoleno {b.time_min} min)."
                )

    cz_texts: list[tuple[str, str]] = [
        ("title_cs", recipe.title_cs),
        ("zone_rationale_cs", recipe.zone_rationale_cs),
    ]
    if recipe.pro_tip_cs:
        cz_texts.append(("pro_tip_cs", recipe.pro_tip_cs))
    for i, step in enumerate(recipe.steps_cs):
        cz_texts.append((f"steps_cs[{i}]", step))
    for i, ing in enumerate(recipe.ingredients):
        if ing.group_cs:
            cz_texts.append((f"ingredients[{i}].group_cs", ing.group_cs))
        cz_texts.append((f"ingredients[{i}].name_cs", ing.name_cs))
        if ing.note_cs:
            cz_texts.append((f"ingredients[{i}].note_cs", ing.note_cs))

    for field_name, text in cz_texts:
        lower = text.lower()
        for bad in FORBIDDEN_SUBSTRINGS:
            if bad in lower:
                issues.append(f"Zakázaný výraz '{bad}' v poli {field_name}: {text!r}")

    return issues


def build_user_prompt(raw_item: dict[str, Any], retry_feedback: list[str] | None = None) -> str:
    payload = {
        "slug": raw_item["slug"],
        "source_lang": raw_item["source_lang"],
        "source_url": raw_item["source_url"],
        "original_title": raw_item["title"],
        "json_ld": raw_item.get("json_ld"),
        "article_text": raw_item.get("article_text", ""),
    }
    prompt = (
        "Převeď následující zdrojový recept do strukturovaného českého formátu RecipeCS "
        "pro horkovzdušnou fritézu Cosori Turbo Tower Pro 10,8 l.\n"
        "Pole `slug`, `source_lang`, `source_url` a `original_title` zkopíruj beze změny.\n\n"
        f"ZDROJOVÁ DATA:\n{json.dumps(payload, ensure_ascii=False, indent=2)}"
    )
    if retry_feedback:
        feedback_lines = "\n".join(f"- {msg}" for msg in retry_feedback)
        prompt += (
            "\n\nOPRAV CHYBY Z PŘEDCHOZÍHO POKUSU:\n"
            f"{feedback_lines}\n"
            "Ujisti se, že žádné české pole neobsahuje zakázané anglické jednotky/výrazy a teploty košů jsou dělitelné 5."
        )
    return prompt


def is_retryable_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if isinstance(code, int) and 400 <= code < 500 and code != 429:
        return False
    msg = str(exc).lower()
    if "400 invalid_argument" in msg:
        return False
    retry_markers = (
        "429",
        "503",
        "500",
        "502",
        "504",
        "resource_exhausted",
        "unavailable",
        "quota",
        "rate limit",
        "rate_limit",
        "timeout",
        "timed out",
        "connection",
        "disconnected",
    )
    return any(marker in msg for marker in retry_markers)


def transform_one_recipe(
    client: genai.Client,
    model_name: str,
    system_instruction: str,
    raw_item: dict[str, Any],
) -> RecipeCS:
    retry_feedback: list[str] | None = None
    max_attempts = 6
    json_schema = RecipeCS.model_json_schema()

    for attempt in range(1, max_attempts + 1):
        user_prompt = build_user_prompt(raw_item, retry_feedback=retry_feedback)
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_json_schema=json_schema,
                    temperature=0.15,
                ),
            )
            if not response.text:
                raise RuntimeError("Prázdná odpověď od Gemini API.")

            recipe = RecipeCS.model_validate_json(response.text)
            # Enforce immutable metadata fields from raw record
            recipe.slug = raw_item["slug"]
            recipe.source_lang = raw_item["source_lang"]
            recipe.source_url = raw_item["source_url"]
            recipe.original_title = raw_item["title"]

            issues = check_czech_quality(recipe)
            if issues and attempt < max_attempts:
                print(f"  [RETRY KVALITA] {recipe.slug}: {'; '.join(issues)}")
                retry_feedback = issues
                continue

            return recipe

        except Exception as exc:
            if attempt < max_attempts and is_retryable_error(exc):
                wait_s = min(60.0, (2 ** attempt) + random.uniform(0.2, 1.2))
                print(f"  [BACKOFF {attempt}/{max_attempts}] Chyba API ({exc}) -> čekám {wait_s:.1f}s...")
                time.sleep(wait_s)
                continue
            elif attempt < 3 and "400 invalid_argument" not in str(exc).lower():
                wait_s = 2.0 * attempt
                print(f"  [OPAKOVÁNÍ {attempt}] Chyba validace/parsování ({exc}) -> čekám {wait_s:.1f}s...")
                time.sleep(wait_s)
                continue
            raise

    raise RuntimeError(f"Nepodařilo se transformovat recept {raw_item['slug']}.")


def rebuild_output_json(ordered_raw: list[dict[str, Any]]) -> tuple[int, int]:
    OUTPUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    valid_recipes: list[dict[str, Any]] = []
    rejected_count = 0

    for item in ordered_raw:
        cache_file = CACHE_DIR / f"{item['slug']}.json"
        if not cache_file.exists():
            continue
        cached = RecipeCS.model_validate_json(cache_file.read_text(encoding="utf-8"))
        if cached.is_valid_recipe:
            valid_recipes.append(cached.model_dump(mode="json"))
        else:
            rejected_count += 1

    OUTPUT_JSON_PATH.write_text(
        json.dumps(valid_recipes, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return len(valid_recipes), rejected_count


def main() -> None:
    parser = argparse.ArgumentParser(description="Transformace Cosori receptů přes Gemini API")
    parser.add_argument("--limit", type=int, default=None, help="Maximální počet receptů ke zpracování od začátku fronty.")
    parser.add_argument("--force", action="store_true", help="Přeložit znovu i recepty již uložené v data/cache/.")
    parser.add_argument("--workers", type=int, default=6, help="Počet paralelních vláken pro volání Gemini API.")
    args = parser.parse_args()

    load_dotenv(ROOT_DIR / ".env")
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        print("CHYBA: V .env chybí GEMINI_API_KEY.", file=sys.stderr)
        sys.exit(1)

    if not RAW_JSON_PATH.exists():
        print(f"CHYBA: Soubor {RAW_JSON_PATH} neexistuje. Nejprve spusťte 01_scrape.py.", file=sys.stderr)
        sys.exit(1)

    system_instruction = SYSTEM_PROMPT_PATH.read_text(encoding="utf-8")
    raw_recipes: list[dict[str, Any]] = json.loads(RAW_JSON_PATH.read_text(encoding="utf-8"))
    ordered_raw = order_recipes_with_pilot_first(raw_recipes)

    target_batch = ordered_raw[: args.limit] if args.limit is not None else ordered_raw
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    client = genai.Client(api_key=api_key)
    model_name = select_best_flash_model(client)

    print(f"Zpracovávám {len(target_batch)}/{len(ordered_raw)} receptů (workers={args.workers})...")
    api_calls = 0
    from_cache = 0
    to_translate: list[tuple[int, dict[str, Any]]] = []

    for idx, raw_item in enumerate(target_batch, start=1):
        slug = raw_item["slug"]
        cache_path = CACHE_DIR / f"{slug}.json"

        if cache_path.exists() and not args.force:
            recipe = RecipeCS.model_validate_json(cache_path.read_text(encoding="utf-8"))
            from_cache += 1
            status = "VALID" if recipe.is_valid_recipe else f"REJECTED ({recipe.rejection_reason})"
            print(f"[{idx}/{len(target_batch)}] [CACHE] {raw_item['source_lang']} | {slug} -> {recipe.title_cs} [{status}]")
        else:
            to_translate.append((idx, raw_item))

    io_lock = threading.Lock()
    failures: list[str] = []

    def _worker(idx_and_item: tuple[int, dict[str, Any]]) -> None:
        nonlocal api_calls
        idx, raw_item = idx_and_item
        slug = raw_item["slug"]
        cache_path = CACHE_DIR / f"{slug}.json"
        # Create a thread-local client to avoid any HTTP pool contention
        local_client = genai.Client(api_key=api_key)
        recipe = transform_one_recipe(local_client, model_name, system_instruction, raw_item)

        tmp_path = CACHE_DIR / f"{slug}.json.tmp"
        tmp_path.write_text(
            json.dumps(recipe.model_dump(mode="json"), ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        with io_lock:
            tmp_path.replace(cache_path)
            api_calls += 1
            rebuild_output_json(ordered_raw)
            status = (
                f"OK ({recipe.recommended_mode_2_servings})"
                if recipe.is_valid_recipe
                else f"VYŘAZENO ({recipe.rejection_reason})"
            )
            print(
                f"[{idx}/{len(target_batch)}] [API] {raw_item['source_lang']} | {slug} -> {recipe.title_cs} | {status}",
                flush=True,
            )

    if to_translate:
        max_w = max(1, min(args.workers, len(to_translate)))
        with ThreadPoolExecutor(max_workers=max_w) as pool:
            futures = {pool.submit(_worker, item): item[1]["slug"] for item in to_translate}
            for fut in as_completed(futures):
                slug = futures[fut]
                try:
                    fut.result()
                except Exception as exc:
                    failures.append(f"{slug}: {exc}")
                    print(f"[CHYBA] {slug}: {exc}", file=sys.stderr, flush=True)

    valid_total, rejected_total = rebuild_output_json(ordered_raw)
    print("-" * 60)
    print(f"Hotovo! Volání API: {api_calls}, načteno z cache: {from_cache}, selhalo: {len(failures)}")
    print(f"Spojeno do {OUTPUT_JSON_PATH}: {valid_total} platných receptů (vyřazeno neplatných: {rejected_total})")
    print("-" * 60)
    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
