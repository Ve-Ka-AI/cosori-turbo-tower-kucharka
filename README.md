# Cosori Turbo Tower Pro 10,8 l – Česká offline kuchařka (Android `.apk` & PWA)

Generátor kompletní české offline kuchařky (~130 receptů) pro dvouzónovou horkovzdušnou fritézu **Cosori Turbo Tower Pro 10,8 l (Dual Blaze)**.

Repozitář obsahuje **pouze čistý open-source kód** (bez cizích fotografií a textů receptů). Každý uživatel si jedním kliknutím ve svém soukromém GitHub účtu (nebo lokálně na PC) pomocí vlastního klíče `GEMINI_API_KEY` automaticky stáhne zdrojové recepty z amerického, německého a českého webu Cosori (včetně automatického odfiltrování recenzí, neúplných videí a duplicit), nechá je kulinářsky sjednotit a přepočítat pro evropskou dvoukošovou verzi a zkompiluje si **100% offline Android aplikaci `cosori-kucharka.apk`** pro telefon i kuchyňský tablet.

---

## Co aplikace umí

- **Přesná kulinářská konverze pro EU verzi Turbo Tower Pro (10,8 l):**
  - Automatické rozdělení mezi **Horní koš (4,3 l)**, **Spodní koš (6,5 l Dual Blaze)** a kombinovaný režim **SYNC (oba koše + kovový grilovací rošt)**.
  - Přepočet amerických objemových jednotek (`cup`, `oz`, `lb`, `fl oz`) na **gramy a mililitry** podle skutečné sypné hustoty surovin.
  - Korekce americké *kosher salt* na českou kuchyňskou sůl, náhrada tlakových sprejů s lecitinem za *olej v mechanickém rozprašovači* (ochrana keramického povrchu košů), převod teplot košů po 5 °C (max. 230 °C) a přesných vnitřních teplot masa pro vpichový teploměr.
- **Adaptivní rozhraní pro Android telefon i kuchyňský tablet:**
  - **Na telefonu:** rychlé posuvné filtry, spodní palcová lišta pro okamžitou změnu porcí (`[-] 2 porce [+]`) a plná podpora systémového gesta *Zpět*.
  - **Na tabletu na šířku („Kuchyňský pult“):** vlevo trvale připnutý panel nastavení košů a suroviny, vpravo velkým písmem očíslované kroky čitelné z dálky.
- **Interaktivní průvodce Ovládání & Tahák (český Shortcut Sheet):**
  - Interaktivní vektorový dotykový panel (režimy `SYNC`, `3 patra s kovovým roštem`, `MATCH`, `1 koš`, `2 koše & pauza 1 koše`) a rozklikávací návod přesné sekvence tlačítek u každého receptu.
  - Hardwarová tabulka všech **7 programů** (rozsahy teplot/časů, aktivní horní a spodní spirály Dual Blaze a úrovně otáček DC ventilátoru Level 1–5) + vyhledávatelný rychlý tahák **37 základních surovin** (včetně mražených) se spuštěním minutky na 1 klepnutí a tiskem **2stránkového A4 taháku** na lednici.
- **Kuchyňské funkce 100 % offline:**
  - **Vestavěná minutka u každého koše** (včetně zvukového i vibračního upozornění v polovině času, pokud recept vyžaduje protřepání/otočení).
  - **Zámek zhasínání displeje** (hardwarový *Keep Screen On*), aby obrazovka během vaření nezhasínala.
  - **Oblíbené recepty (★)**, **vlastní poznámky k receptům**, **odškrtávání surovin a kroků klepnutím**.
  - **Tisk / Uložení čisté A4 stránky do PDF** a **nativní sdílení nákupního seznamu** (např. na WhatsApp).

---

## Nejjednodušší postup: Sestavení `.apk` na 3 kliknutí v cloudu (bez instalace čehokoliv na PC)

Nepotřebujete instalovat Python, Git ani Android Studio – vše za vás zdarma sestaví servery GitHubu (zvládnete to klidně i z prohlížeče v mobilu nebo tabletu):

### Krok 1: Získejte vlastní `GEMINI_API_KEY`
1. Otevřete [Google AI Studio – API Keys](https://aistudio.google.com/apikey) a přihlaste se svým Google účtem.
2. Klikněte na **Create API key** a zkopírujte vygenerovaný klíč.
   *(Pozn.: S tarifem Pay-as-you-go stojí jednorázový překlad všech ~100 receptů přes model Gemini Flash přibližně **2 Kč** a trvá ~4 minuty. S bezplatným Free klíčem zvolte v kroku 4 pomalejší režim `1` vlákno.)*

### Krok 2: Vytvořte si z této šablony vlastní SOUKROMÝ repozitář
1. Vpravo nahoře na této stránce klikněte na zelené tlačítko **Use this template** → **Create a new repository**.
2. Zadejte libovolný název (např. `moje-cosori-kucharka`).
3. **DŮLEŽITÉ:** Přepněte viditelnost na **🔒 Private** (soukromý repozitář – k vygenerovaným datům a `.apk` budete mít přístup pouze vy).
4. Klikněte na **Create repository**.

### Krok 3: Uložte svůj `GEMINI_API_KEY` do Secrets
1. Ve svém novém soukromém repozitáři otevřete horní záložku **Settings**.
2. V levém menu rozklikněte **Secrets and variables** → **Actions**.
3. Klikněte na zelené tlačítko **New repository secret**:
   - **Name:** `GEMINI_API_KEY`
   - **Secret:** *(vložte zkopírovaný klíč z Google AI Studia)*
4. Potvrďte tlačítkem **Add secret**.

### Krok 4: Spusťte sestavení Android aplikace (`.apk`)
1. Otevřete horní záložku **Actions**.
2. Vlevo klikněte na **Sestavit Cosori Kuchařku (APK + Web)**.
3. Vpravo klikněte na **Run workflow** (máte-li placený API klíč, ponechte rychlost `6`; u bezplatného Free klíče vyberte `1`) a potvrďte zeleným **Run workflow**.
4. Vyčkejte cca **5–15 minut**, než u běhu naskočí zelená fajfka ✅.
5. Na hlavní stránce vašeho soukromého repozitáře klikněte vpravo na **Releases**, stáhněte si přímo do telefonu/tabletu soubor **`cosori-kucharka.apk`** a nainstalujte jej.

---

## Alternativa: Lokální spuštění na vlastním počítači (Python 3.11+)

```bash
python -m venv .venv
# Windows:
.\.venv\Scripts\pip install -r requirements.txt
# macOS / Linux:
# ./venv/bin/pip install -r requirements.txt

cp .env.example .env
# Do .env vložte svůj GEMINI_API_KEY=...

python 01_scrape.py
python 02_transform.py --workers 6
python 03_validate.py

# Lokální spuštění webové PWA na http://localhost:8000:
python -m http.server 8000 --directory app
```

*(Pro lokální kompilaci `cosori-kucharka.apk` přes `python 06_build_apk.py` je potřeba mít nainstalované JDK 17 a Android SDK 35.)*

---

## Právní upozornění (Disclaimer)

Tento repozitář je **neoficiální open-source komunitní nástroj určený výhradně pro osobní, nekomerční využití**.
Projekt neobsahuje ani nešíří žádné recepty, texty ani fotografie třetích stran. Projekt není nijak spojen, autorizován, sponzorován ani schválen společností **Vesync Co., Ltd.** ani značkou **Cosori®** (Cosori® a Dual Blaze® jsou registrované ochranné známky příslušných vlastníků).
