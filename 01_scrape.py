from __future__ import annotations

import argparse
import asyncio
import html
import io
import json
import re
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse, urlunparse, parse_qsl, urlencode

import httpx
from bs4 import BeautifulSoup, Tag
from PIL import Image, ImageOps

ROOT_DIR = Path(__file__).resolve().parent
RAW_JSON_PATH = ROOT_DIR / "data" / "raw_recipes.json"
IMAGES_DIR = ROOT_DIR / "app" / "images"

US_BASE_URL = "https://cosori.com"
US_FILTER_URL = "https://cosori.com/blogs/recipes?tag=appliance-used_air-fryer"
US_TAG_HANDLE = "appliance-used_air-fryer"

DE_BASE_URL = "https://cosori.de"
DE_TAG_URL = "https://cosori.de/blogs/rezepte/tagged/produkte_turbotower"

CZ_BASE_URL = "https://www.cosori.cz"
CZ_LIST_URL = "https://www.cosori.cz/recepty/?filtrRubrikyVBlogu=1"

# Duplicitní recepty z cosori.cz (již pokryté studiovými US/DE recepty nebo duplicitní uvnitř cosori.cz)
CZ_SKIP_DUPLICATE_SLUGS = {
    "domaci-jogurtove-bagely",
    "kureci-nugety-pecene-v-horkovzdusne-friteze",
    "kureci-nugety-se-salatem",
    "recept-na-lososa-s-bylinkovou-krustou-a-zeleninove-ratatouille",
    "teriyaki-losos",
    "pecene-kure-na-cesneku-a-bylinkach",
}

CZ_REJECT_TITLE_KEYWORDS = (
    "recenze",
    "srovnání",
    "jak vybrat",
    "jak vyčistit",
    "jak čistit",
    "zkušenost",
    "základy v horkovzdušné",
    "3 jídla",
    "3 rychlé snacky",
    "2 slané fit recepty",
    "jurský burger",
    "extrémně rychlý guláš",
)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

BLOCK_TAGS = {
    "p", "div", "section", "article", "header", "footer",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "li", "table", "tr", "td", "th", "br", "hr", "blockquote"
}


def normalize_image_url(url: str | None, base_url: str) -> str | None:
    if not url:
        return None
    url = html.unescape(url.strip())
    if url.startswith("//"):
        url = "https:" + url
    elif url.startswith("/"):
        url = urljoin(base_url, url)
    elif url.startswith("http://"):
        url = "https://" + url[len("http://"):]

    parsed = urlparse(url)
    query = dict(parse_qsl(parsed.query, keep_blank_values=True))
    # Request a clean 1200px wide source image from Shopify CDN before resizing to 800px WebP
    if "cdn/shop" in parsed.path:
        query.pop("crop", None)
        query.pop("height", None)
        query["width"] = "1200"
    new_query = urlencode(query)
    return urlunparse(parsed._replace(query=new_query))


def clean_html_text(root: Tag | None) -> str:
    if root is None:
        return ""
    soup_copy = BeautifulSoup(str(root), "html.parser")
    for unwanted in soup_copy.find_all(["script", "style", "svg", "noscript", "iframe", "button"]):
        unwanted.decompose()

    for tag in soup_copy.find_all(True):
        if tag.name in BLOCK_TAGS:
            tag.insert_before("\n")
            tag.insert_after("\n")

    raw_text = soup_copy.get_text(" ")
    lines: list[str] = []
    for line in raw_text.splitlines():
        cleaned = re.sub(r"[ \t\xa0\u200b]+", " ", line).strip()
        if cleaned:
            lines.append(cleaned)
    return "\n".join(lines)


def extract_recipe_json_ld(soup: BeautifulSoup) -> dict[str, Any] | None:
    for script in soup.find_all("script", type="application/ld+json"):
        raw = (script.get_text() or "").strip()
        if not raw:
            continue
        # Clean control characters inside JSON strings if present
        candidates = [raw, re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", raw)]
        data = None
        for cand in candidates:
            try:
                data = json.loads(cand, strict=False)
                break
            except Exception:
                continue
        if data is None:
            continue

        items: list[Any] = []
        if isinstance(data, dict):
            if "@graph" in data and isinstance(data["@graph"], list):
                items.extend(data["@graph"])
            else:
                items.append(data)
        elif isinstance(data, list):
            items.extend(data)

        for item in items:
            if isinstance(item, dict):
                t = item.get("@type")
                if t == "Recipe" or (isinstance(t, list) and "Recipe" in t):
                    return item
    return None


async def fetch_with_retry(
    client: httpx.AsyncClient, url: str, retries: int = 6
) -> httpx.Response:
    last_exc: Exception | str | None = None
    for attempt in range(retries):
        try:
            resp = await client.get(url)
            if resp.status_code in (429, 500, 502, 503, 504):
                last_exc = f"HTTP {resp.status_code}"
                retry_after = resp.headers.get("Retry-After")
                wait_s = float(retry_after) if (retry_after and retry_after.isdigit()) else min(30.0, 2.0 * (2 ** attempt))
                await asyncio.sleep(wait_s)
                continue
            resp.raise_for_status()
            return resp
        except Exception as exc:
            last_exc = exc
            await asyncio.sleep(min(25.0, 1.5 * (2 ** attempt)))
    raise RuntimeError(f"Failed to fetch {url}: {last_exc}")


async def discover_us_recipes(
    client: httpx.AsyncClient, include_page2: bool = False
) -> list[dict[str, str | None]]:
    """
    Replicates Cosori US client-side DtcRecipesGrid filter on:
    https://cosori.com/blogs/recipes?tag=appliance-used_air-fryer
    Shopify renders 250 cards into Page 1 DOM and DtcRecipesGrid filters cards whose
    data-tag-handles contains 'appliance-used_air-fryer' (78 recipes).
    """
    pages = [1, 2] if include_page2 else [1]
    discovered: list[dict[str, str | None]] = []
    seen_slugs: set[str] = set()

    for page in pages:
        url = US_FILTER_URL if page == 1 else f"{US_BASE_URL}/blogs/recipes?page={page}&tag={US_TAG_HANDLE}"
        resp = await fetch_with_retry(client, url)
        soup = BeautifulSoup(resp.text, "html.parser")
        cards = soup.select("div.dtc-recipes-grid__card")

        for card in cards:
            handles = [
                h.strip()
                for h in (card.get("data-tag-handles") or "").split(",")
                if h.strip()
            ]
            if US_TAG_HANDLE not in handles:
                continue

            link_el = card.select_one("a.dtc-recipe-card__link[href]")
            if not link_el:
                continue
            href = link_el["href"].strip()
            full_url = urljoin(US_BASE_URL, href).split("?")[0].rstrip("/")
            slug = full_url.rsplit("/", 1)[-1]
            if slug in seen_slugs:
                continue
            seen_slugs.add(slug)

            card_img = None
            fav = card.select_one("add-to-favorites[product-json]")
            if fav and fav.get("product-json"):
                try:
                    pjson = json.loads(html.unescape(fav["product-json"]))
                    card_img = pjson.get("featured_image")
                except Exception:
                    pass
            if not card_img:
                img_el = card.select_one("img[src]")
                if img_el:
                    card_img = img_el.get("src")

            discovered.append(
                {
                    "slug": slug,
                    "source_lang": "EN",
                    "source_url": full_url,
                    "fallback_title": (card.get("data-title") or "").strip() or None,
                    "fallback_image": normalize_image_url(card_img, US_BASE_URL),
                }
            )

    return discovered


async def discover_de_recipes(client: httpx.AsyncClient) -> list[dict[str, str | None]]:
    """
    Paginates through https://cosori.de/blogs/rezepte/tagged/produkte_turbotower?page=N
    where cards use <div class="recipe-article-content" onclick="window.location.href='/blogs/rezepte/...'">.
    """
    discovered: list[dict[str, str | None]] = []
    seen_slugs: set[str] = set()

    for page in range(1, 20):
        url = DE_TAG_URL if page == 1 else f"{DE_TAG_URL}?page={page}"
        resp = await fetch_with_retry(client, url)
        soup = BeautifulSoup(resp.text, "html.parser")
        cards = soup.select("div.recipe-article-content")
        if not cards:
            break

        new_on_page = 0
        for card in cards:
            href = None
            onclick = card.get("onclick") or ""
            m = re.search(r"['\"](/blogs/rezepte/[^'\"]+)['\"]", onclick)
            if m:
                href = m.group(1)
            else:
                a_el = card.find("a", href=True)
                if a_el and "/blogs/rezepte/" in a_el["href"]:
                    href = a_el["href"]
            if not href:
                continue

            full_url = urljoin(DE_BASE_URL, href).split("?")[0].rstrip("/")
            slug = full_url.rsplit("/", 1)[-1]
            if slug in seen_slugs:
                continue
            seen_slugs.add(slug)
            new_on_page += 1

            title_el = card.select_one(".recipe-title, h2, h3")
            img_el = card.select_one("img[src]")
            discovered.append(
                {
                    "slug": slug,
                    "source_lang": "DE",
                    "source_url": full_url,
                    "fallback_title": title_el.get_text(strip=True) if title_el else None,
                    "fallback_image": normalize_image_url(
                        img_el.get("src") if img_el else None, DE_BASE_URL
                    ),
                }
            )

        if new_on_page == 0:
            break

    return discovered


def extract_us_article_text(soup: BeautifulSoup) -> str:
    keep_classes = (
        "dtc-article-header-section",
        "dtc-article-ingredients-section",
        "dtc-article-ingredient-swap-section",
        "dtc-article-cooking-steps-section",
        "dtc-article-chef-notes-section",
    )
    main = soup.find("main") or soup
    parts: list[str] = []
    for sec in main.find_all("section", recursive=False):
        classes = sec.get("class") or []
        if any(k in classes for k in keep_classes):
            txt = clean_html_text(sec)
            if txt:
                parts.append(txt)

    if parts:
        return "\n\n".join(parts)

    # Fallback for older US templates
    fallback = main.select_one("section.shopify-section--main-article") or main
    return clean_html_text(fallback)


def extract_de_article_text(soup: BeautifulSoup) -> str:
    main = soup.find("main") or soup
    sec = main.select_one("section.shopify-section--main-article") or main
    return clean_html_text(sec)


def extract_cz_article_text(soup: BeautifulSoup) -> str:
    sec = (
        soup.select_one("div.articleDetailArea__text")
        or soup.select_one("section.articleDetail")
        or soup.find("main")
        or soup
    )
    return clean_html_text(sec)


def is_usable_cz_recipe(title: str, article_text: str, image_url: str | None) -> bool:
    if not image_url or len(article_text) < 220:
        return False
    t_low = title.lower()
    if any(kw in t_low for kw in CZ_REJECT_TITLE_KEYWORDS):
        return False
    low = article_text.lower()
    if ("multifunkční" in low or "tlakov" in low) and "fritéz" not in low:
        return False
    has_temp = bool(re.search(r"(1[2-9]\d|2[0-3]\d|[4-9]0)\s*(?:°\s*c|°|stup)", low))
    has_time = bool(re.search(r"\d+\s*(?:min|hod)", low))
    if not (has_temp and has_time):
        return False
    qty_hits = len(
        re.findall(
            r"\b\d+[,.]?\d*\s*(?:×\s*|x\s*)?(?:g|kg|ml|l|ks|kus\w*|lžíc\w*|lžič\w*|strouž\w*|hrnk\w*|plátk\w*|špet\w*|balen\w*|plechov\w*|kelím\w*|kostk\w*|sáč\w*|cottage|tvaroh\w*|vejc\w*|vajíč\w*)\b",
            low,
        )
    )
    return qty_hits >= 2


async def discover_cz_recipes(client: httpx.AsyncClient) -> list[dict[str, str | None]]:
    """
    Prochází stránky https://www.cosori.cz/recepty/?filtrRubrikyVBlogu=1 (a blog-2-strana-N).
    Samotná filtrace kvality (vyřazení recenzí, čistých videí bez gramáží a duplicit) proběhne po načtení detailu.
    """
    discovered: list[dict[str, str | None]] = []
    seen_slugs: set[str] = set()

    for page in range(1, 20):
        url = (
            CZ_LIST_URL
            if page == 1
            else f"{CZ_BASE_URL}/recepty/blog-2-strana-{page}/?filtrRubrikyVBlogu=1"
        )
        try:
            resp = await fetch_with_retry(client, url)
        except Exception:
            break
        soup = BeautifulSoup(resp.text, "html.parser")
        cards = soup.select("a.article[href]")
        if not cards:
            break

        new_on_page = 0
        for a_el in cards:
            href = a_el["href"].strip()
            full_url = urljoin(CZ_BASE_URL, href).split("?")[0].rstrip("/") + "/"
            slug = full_url.rstrip("/").rsplit("/", 1)[-1]
            if slug in seen_slugs:
                continue
            seen_slugs.add(slug)
            new_on_page += 1

            if slug in CZ_SKIP_DUPLICATE_SLUGS:
                continue

            img_el = a_el.find("img", src=True)
            discovered.append(
                {
                    "slug": slug,
                    "source_lang": "CZ",
                    "source_url": full_url,
                    "fallback_title": None,
                    "fallback_image": normalize_image_url(
                        img_el.get("src") if img_el else None, CZ_BASE_URL
                    ),
                }
            )

        if new_on_page == 0:
            break

    return discovered


def pick_best_image_url(
    soup: BeautifulSoup,
    json_ld: dict[str, Any] | None,
    fallback_image: str | None,
    base_url: str,
) -> str | None:
    if json_ld and json_ld.get("image"):
        img_field = json_ld["image"]
        if isinstance(img_field, list) and img_field:
            first = img_field[0]
            if isinstance(first, str):
                return normalize_image_url(first, base_url)
            if isinstance(first, dict) and first.get("url"):
                return normalize_image_url(first["url"], base_url)
        elif isinstance(img_field, str):
            return normalize_image_url(img_field, base_url)
        elif isinstance(img_field, dict) and img_field.get("url"):
            return normalize_image_url(img_field["url"], base_url)

    og = soup.find("meta", property="og:image:secure_url") or soup.find("meta", property="og:image")
    if og and og.get("content"):
        return normalize_image_url(og["content"], base_url)

    cz_hero = soup.select_one("img.articleDetail__image-image[src]")
    if cz_hero and cz_hero.get("src"):
        return normalize_image_url(cz_hero["src"], base_url)

    return fallback_image


def save_webp_image(raw_bytes: bytes, dest_path: Path, max_width: int = 800, quality: int = 80) -> None:
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA" if "A" in img.getbands() else "RGB")
        if img.width > max_width:
            new_height = max(1, round(img.height * (max_width / img.width)))
            img = img.resize((max_width, new_height), Image.Resampling.LANCZOS)
        img.save(dest_path, format="WEBP", quality=quality, method=6)


async def scrape_single_recipe(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    item: dict[str, str | None],
    refresh_images: bool = False,
) -> dict[str, Any] | None:
    slug = str(item["slug"])
    source_lang = str(item["source_lang"])
    source_url = str(item["source_url"])
    base_url = (
        US_BASE_URL
        if source_lang == "EN"
        else (DE_BASE_URL if source_lang == "DE" else CZ_BASE_URL)
    )

    async with sem:
        resp = await fetch_with_retry(client, source_url)
        soup = BeautifulSoup(resp.text, "html.parser")

        json_ld = extract_recipe_json_ld(soup)
        h1 = soup.find("h1")
        title = (
            (h1.get_text(" ", strip=True) if h1 else None)
            or (json_ld.get("name") if json_ld else None)
            or item.get("fallback_title")
            or slug
        )
        title = re.sub(r"\s+", " ", str(title)).strip()

        image_url = pick_best_image_url(soup, json_ld, item.get("fallback_image"), base_url)
        if source_lang == "EN":
            article_text = extract_us_article_text(soup)
        elif source_lang == "DE":
            article_text = extract_de_article_text(soup)
        else:
            article_text = extract_cz_article_text(soup)
            if not is_usable_cz_recipe(title, article_text, image_url):
                return None

        webp_path = IMAGES_DIR / f"{slug}.webp"
        if image_url and (refresh_images or not webp_path.exists()):
            try:
                img_resp = await fetch_with_retry(client, image_url)
                await asyncio.to_thread(save_webp_image, img_resp.content, webp_path)
            except Exception as exc:
                # Fallback to card image if primary CDN query failed
                fb = item.get("fallback_image")
                if fb and fb != image_url:
                    img_resp = await fetch_with_retry(client, fb)
                    await asyncio.to_thread(save_webp_image, img_resp.content, webp_path)
                    image_url = fb
                else:
                    print(f"[WARN] Nepodařilo se stáhnout obrázek pro {slug}: {exc}")

        return {
            "slug": slug,
            "source_lang": source_lang,
            "source_url": source_url,
            "title": title,
            "image_url": image_url,
            "json_ld": json_ld,
            "article_text": article_text,
        }


async def main_async(
    include_us_page2: bool = False,
    refresh_images: bool = False,
    skip_cz: bool = False,
    force_rescrape: bool = False,
) -> None:
    RAW_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)

    existing_by_url: dict[str, dict[str, Any]] = {}
    cached_en: list[dict[str, Any]] = []
    cached_de: list[dict[str, Any]] = []
    cached_cz: list[dict[str, Any]] = []
    if RAW_JSON_PATH.is_file() and not force_rescrape:
        try:
            for rec in json.loads(RAW_JSON_PATH.read_text(encoding="utf-8")):
                if isinstance(rec, dict) and rec.get("source_url"):
                    existing_by_url[str(rec["source_url"]).rstrip("/")] = rec
                    if rec.get("source_lang") == "EN":
                        cached_en.append(rec)
                    elif rec.get("source_lang") == "DE":
                        cached_de.append(rec)
                    elif rec.get("source_lang") == "CZ":
                        cached_cz.append(rec)
        except Exception:
            existing_by_url = {}

    async with httpx.AsyncClient(
        headers=HEADERS, follow_redirects=True, timeout=30.0
    ) as client:
        print("Zjišťuji vyfiltrované recepty z Cosori US, Cosori DE a Cosori CZ...")
        us_task = (
            asyncio.sleep(0, result=[
                {"slug": r["slug"], "source_lang": "EN", "source_url": r["source_url"], "fallback_title": r.get("title"), "fallback_image": r.get("image_url")}
                for r in cached_en
            ])
            if cached_en
            else discover_us_recipes(client, include_page2=include_us_page2)
        )
        de_task = (
            asyncio.sleep(0, result=[
                {"slug": r["slug"], "source_lang": "DE", "source_url": r["source_url"], "fallback_title": r.get("title"), "fallback_image": r.get("image_url")}
                for r in cached_de
            ])
            if cached_de
            else discover_de_recipes(client)
        )
        cz_task = (
            asyncio.sleep(0, result=[])
            if skip_cz
            else (
                asyncio.sleep(0, result=[
                    {"slug": r["slug"], "source_lang": "CZ", "source_url": r["source_url"], "fallback_title": r.get("title"), "fallback_image": r.get("image_url")}
                    for r in cached_cz
                ])
                if cached_cz
                else discover_cz_recipes(client)
            )
        )
        us_list, de_list, cz_list = await asyncio.gather(us_task, de_task, cz_task)
        print(
            f"Kandidáti v seznamech: EN = {len(us_list)}, DE = {len(de_list)}, CZ = {len(cz_list)} (před filtrací kvality CZ)"
        )

        # Ošetření případné kolize slugů napříč jazyky
        used_slugs: set[str] = set()
        all_discovered: list[dict[str, str | None]] = []
        for item in us_list + de_list + cz_list:
            s = str(item["slug"])
            if s in used_slugs:
                s = f"{s}-{str(item['source_lang']).lower()}"
                item["slug"] = s
            used_slugs.add(s)
            all_discovered.append(item)

        sem = asyncio.Semaphore(4)

        async def _scrape_or_reuse(item: dict[str, str | None]) -> dict[str, Any] | None:
            norm_url = str(item["source_url"]).rstrip("/")
            slug = str(item["slug"])
            cached_rec = existing_by_url.get(norm_url)
            if cached_rec and not refresh_images and (IMAGES_DIR / f"{slug}.webp").is_file():
                cached_rec["slug"] = slug
                return cached_rec
            return await scrape_single_recipe(client, sem, item, refresh_images=refresh_images)

        raw_results = await asyncio.gather(*(_scrape_or_reuse(item) for item in all_discovered))
        results = [r for r in raw_results if r is not None]

    RAW_JSON_PATH.write_text(
        json.dumps(results, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    en_count = sum(1 for r in results if r["source_lang"] == "EN")
    de_count = sum(1 for r in results if r["source_lang"] == "DE")
    cz_count = sum(1 for r in results if r["source_lang"] == "CZ")
    img_count = sum(1 for r in results if (IMAGES_DIR / f"{r['slug']}.webp").exists())

    print("-" * 60)
    print(f"Hotovo! Uloženo do: {RAW_JSON_PATH}")
    print(f"Přesný počet stažených EN receptů: {en_count}")
    print(f"Přesný počet stažených DE receptů: {de_count}")
    print(f"Přesný počet kvalitních CZ receptů: {cz_count}")
    print(f"Celkem staženo receptů:             {len(results)}")
    print(f"Uložených WebP obrázků (max 800px): {img_count}/{len(results)}")
    print("-" * 60)


def main() -> None:
    parser = argparse.ArgumentParser(description="Cosori US + DE + CZ recipe scraper")
    parser.add_argument(
        "--include-us-page2",
        action="store_true",
        help="Zahrnout i skrytou serverovou stránku ?page=2 na cosori.com.",
    )
    parser.add_argument(
        "--skip-cz",
        action="store_true",
        help="Vynechat české recepty z cosori.cz.",
    )
    parser.add_argument(
        "--refresh-images",
        action="store_true",
        help="Přepsat již stažené WebP obrázky.",
    )
    parser.add_argument(
        "--force-rescrape",
        action="store_true",
        help="Stáhnout znovu i detaily receptů již uložené v data/raw_recipes.json.",
    )
    args = parser.parse_args()
    asyncio.run(
        main_async(
            include_us_page2=args.include_us_page2,
            refresh_images=args.refresh_images,
            skip_cz=args.skip_cz,
            force_rescrape=args.force_rescrape,
        )
    )


if __name__ == "__main__":
    main()
