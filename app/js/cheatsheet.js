/**
 * Kompletní český interaktivní průvodce ovládacím panelem (Figure 1 & Figure 2 z instructions.pdf),
 * hardwarová matice 7 programů (spirály + ventilátor) a kuchařský tahák 37 surovin (charts.pdf)
 * pro Cosori Turbo Tower Pro 10,8 l.
 */

export const HARDWARE_PROGRAMS = [
  {
    id: "Air Fry",
    labelCs: "Horkovzdušné fritování",
    defaultTemp: 195,
    defaultTimeLabel: "10 min",
    displayTime: "0:10",
    tempRange: "120–230 °C",
    timeRange: "1–60 min",
    zone1Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Bottom: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    fanLevel: 5,
    usageCs: "Hranolky, obalované pokrmy, kachní prsa, křídla, rybí filety a křupavá zelenina.",
  },
  {
    id: "Roast",
    labelCs: "Pečení masa a zeleniny",
    defaultTemp: 220,
    defaultTimeLabel: "12 min",
    displayTime: "0:12",
    tempRange: "175–230 °C",
    timeRange: "1–60 min",
    zone1Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Bottom: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    fanLevel: 5,
    usageCs: "Celé kuře, vepřová panenka, kořenová zelenina, brokolice a růžičková kapusta s karamelizovanými okraji.",
  },
  {
    id: "Bake",
    labelCs: "Pečení těst a zapékání",
    defaultTemp: 165,
    defaultTimeLabel: "20 min",
    displayTime: "0:20",
    tempRange: "80–205 °C",
    timeRange: "1–60 min",
    zone1Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Bottom: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    fanLevel: 3,
    usageCs: "Koláče, muffiny, kynuté těsto, chléb, lasagne a pokrmy s drobenkou či sýrem (ventilátor stažen na Level 3, aby nerozfoukal těsto a nevysušil povrch).",
  },
  {
    id: "Grill",
    labelCs: "Grilování shora",
    defaultTemp: 230,
    defaultTimeLabel: "10 min",
    displayTime: "0:10",
    tempRange: "160–230 °C",
    timeRange: "1–60 min",
    zone1Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Bottom: { level: 0, style: "off", text: "VYPNUTO (/)" },
    fanLevel: 5,
    usageCs: "Steaky, burgery, medailonky na kovovém roštu a toasty. Ve spodním koši je spodní spirála VYPNUTÁ – veškerý příkon jde do horní grilovací spirály!",
  },
  {
    id: "Reheat",
    labelCs: "Šetrný ohřev",
    defaultTemp: 165,
    defaultTimeLabel: "5 min",
    displayTime: "0:05",
    tempRange: "40–205 °C",
    timeRange: "1–60 min",
    zone1Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Top: { level: 3, style: "solid", text: "Plný výkon (3/3)" },
    zone2Bottom: { level: 3, style: "hollow", text: "Tlumený výkon" },
    fanLevel: 4,
    usageCs: "Rychlé prohřátí pizzy, pečiva, řízků a hotových jídel s obnovením křupavosti bez spálení spodní strany.",
  },
  {
    id: "Dry",
    labelCs: "Sušení (Dehydrate)",
    defaultTemp: 55,
    defaultTimeLabel: "6 hod",
    displayTime: "06:00",
    tempRange: "35–95 °C",
    timeRange: "30 min – 24 hod",
    zone1Top: { level: 2, style: "hollow", text: "Nízký výkon" },
    zone2Top: { level: 2, style: "hollow", text: "Nízký výkon" },
    zone2Bottom: { level: 0, style: "off", text: "VYPNUTO (/)" },
    fanLevel: 2,
    usageCs: "Sušení jablek (křížal), hub, bylinek, rajčat a sušeného masa (jerky). Displej ukazuje čas ve formátu HH:MM.",
  },
  {
    id: "Proof",
    labelCs: "Kynutí těsta",
    defaultTemp: 30,
    defaultTimeLabel: "1 hod",
    displayTime: "01:00",
    tempRange: "30–45 °C",
    timeRange: "15 min – 12 hod",
    zone1Top: { level: 1, style: "hollow", text: "Jemné temperování" },
    zone2Top: { level: 1, style: "hollow", text: "Jemné temperování" },
    zone2Bottom: { level: 0, style: "off", text: "VYPNUTO (/)" },
    fanLevel: 1,
    usageCs: "Kynutí kynutých těst (tvarohové koláče, skořicoví šneci, chléb, pizza) přímo v koši nebo příprava domácího jogurtu.",
  },
];

export const PANEL_MODES = [
  {
    id: "sync",
    titleCs: "SYNC – společný konec 2 jídel",
    badgeCs: "Nejčastější pro kompletní jídlo",
    activeKeys: ["power", "z1", "z2", "temp", "time", "sync", "syncLine", "play"],
    lcd1: "10:00",
    lcd2: "Hold",
    stepsCs: [
      "Vložte crisper mřížky do košů a zapněte přístroj tlačítkem ⏻.",
      "Klepněte na 1 (horní koš 4,3 l), zvolte program a šipkami ︿/﹀ upravte teplotu a čas (např. Air Fry · 180 °C · 10 min).",
      "Klepněte na 2 (spodní koš 6,5 l), zvolte program, teplotu a kratší/delší čas (např. Grill · 200 °C · 8 min).",
      "Klepněte na SYNC (rozsvítí se pravá propojovací linka) a stiskněte ▶||.",
      "Koš s kratším časem zobrazí nápis Hold a nepeče. Jakmile delšímu koši zbývá stejný čas, fritéza pípne, druhý koš sám naskočí a oba skončí ve stejnou vteřinu.",
    ],
    noteCs: "Pokud potřebujete koš během pečení zkontrolovat nebo protřepat, stačí jej rovnou povytáhnout – mikrospínač zásuvky ohřev i ventilátor daného koše ihned zastaví a po zasunutí plynule pokračuje.",
  },
  {
    id: "three_layer",
    titleCs: "3 patra s kovovým roštem",
    badgeCs: "Figure 2 – oběd z jednoho běhu",
    activeKeys: ["power", "z1", "z2", "sync", "syncLine", "play", "rackDiagram"],
    lcd1: "13:00",
    lcd2: "Hold",
    stepsCs: [
      "1. patro (dno spodního koše Zóny 2 na crisper mřížce): rozprostřete zeleninu nebo přílohu (brambory, růžičkovou kapustu).",
      "2. patro (kovový grilovací rošt posazený do Zóny 2 nad zeleninu): položte okořeněné maso nebo rybu (šťáva bude kapat přímo na přílohu pod roštem).",
      "3. patro (horní koš Zóny 1 – 4,3 l): vložte druhou přílohu, rösti, chřest nebo pečivo.",
      "Nastavte Zónu 1 a Zónu 2, aktivujte SYNC a spusťte ▶||.",
    ],
    noteCs: "4 zlatá pravidla z návodu: (1) Jídlo na kovovém roštu se peče RYCHLEJI než na mřížce pod ním (je blíž horní spirále). (2) Maso na roštu v polovině času otočte. (3) Nemíchejte v jednom koši čerstvé a mražené suroviny najednou. (4) U dvou druhů zeleniny dejte tvrdší napřed a křehčí přidejte až v průběhu.",
  },
  {
    id: "match",
    titleCs: "MATCH – dvojitá rodinná dávka",
    badgeCs: "Zrcadlení obou košů (4+ porcí)",
    activeKeys: ["power", "match", "matchLine", "z1", "z2", "temp", "time", "play"],
    lcd1: "20:00",
    lcd2: "20:00",
    stepsCs: [
      "Rozdělte větší dávku stejného jídla (např. hranolky, křidélka, nugety pro 4–6 osob) rovnoměrně do obou košů, aby nebyly přeplněné ve vysoké vrstvě.",
      "Zapněte ⏻ a klepněte rovnou na tlačítko MATCH (rozsvítí se levá propojovací linka mezi 1 a 2).",
      "Zvolte program, teplotu a čas pouze jednou – nastavení se automaticky zrcadlí do horního i spodního koše.",
      "Stiskněte ▶|| pro společný start obou košů.",
    ],
    noteCs: "Důležité omezení z návodu: Pokud už jeden nebo oba koše běží, funkce MATCH nejde dodatečně zapnout (musí se zvolit před stiskem ▶||).",
  },
  {
    id: "one_basket",
    titleCs: "1 koš – běžné vaření (2 porce)",
    badgeCs: "Horní 4,3 l nebo Spodní 6,5 l",
    activeKeys: ["power", "z2", "temp", "time", "play"],
    lcd1: "----",
    lcd2: "15:00",
    stepsCs: [
      "Vložte crisper mřížku do zvoleného koše (pro těsta, koláče, obalované pokrmy a větší kusy masa volte Spodní koš 2 s Dual Blaze; pro rychlou kůrku shora u nízkých porcí Horní koš 1).",
      "Stiskněte ⏻ a klepněte na 1 nebo 2.",
      "Zvolte jeden ze 7 programů, upravte teplotu (TEMP ︿/﹀) a čas (TIME ︿/﹀).",
      "Stiskněte ▶|| pro zahájení pečení (druhý koš zůstává zcela vypnutý).",
    ],
    noteCs: "Ve spodním koši Dual Blaze (Zóna 2) pečou u většiny programů horní i spodní spirála současně – jednovrstvé pokrmy proto není nutné v polovině otáčet.",
  },
  {
    id: "two_baskets",
    titleCs: "2 koše nezávisle & pauza 1 koše",
    badgeCs: "Různé časy dokončení",
    activeKeys: ["power", "z1", "z2", "play"],
    lcd1: "12:00",
    lcd2: "25:00",
    stepsCs: [
      "Stiskněte ⏻ → klepněte na 1 → nastavte program, teplotu a čas horního koše.",
      "Klepněte na 2 → nastavte program, teplotu a čas spodního koše.",
      "Stiskněte rovnou ▶|| (bez tlačítka SYNC) – oba koše začnou péct okamžitě a každý skončí po uplynutí svého času.",
    ],
    noteCs: "Praktický rozdíl při pauze: Rychlé povytažení koše za madlo okamžitě zastaví jen vytažený koš (přes mikrospínač). Pokud chcete použít dotykovou pauzu (šetrnější odpojení spirály při plném výkonu nebo delší potírání glazurou venku): samotné ▶|| pozastaví OBA koše, zatímco klepnutí na 1 (nebo 2) a pak ▶|| pozastaví jen ten jeden vybraný koš!",
  },
];

export const CALLOUT_LEGEND = [
  ["A", "Zapnutí / Vypnutí přístroje (⏻)"],
  ["B", "Tlačítko MATCH – zrcadlení stejného nastavení do obou košů"],
  ["C", "Propojovací linka aktivního režimu MATCH"],
  ["D", "Volba Zóny 1 (horní koš 4,3 l) a Zóny 2 (spodní koš 6,5 l Dual Blaze)"],
  ["E", "Šipky TIME ︿/﹀ pro nastavení času"],
  ["F", "Tlačítko SYNC – synchronizace společného dokončení obou košů"],
  ["G", "Spuštění / Pozastavení pečení (▶||)"],
  ["H", "Propojovací linka aktivního režimu SYNC"],
  ["I", " Dotykové ikony 7 programů pečení"],
  ["J", "Šipky TEMP ︿/﹀ pro nastavení teploty (krok 5 °C)"],
  ["K", "Indikátory aktivní Zóny 1 a Zóny 2 na displeji"],
  ["L", "Indikátor pohotovostního režimu (STANDBY)"],
  ["M", "Zobrazení teploty ve stupních Celsia (písmeno C na konci)"],
  ["N", "Čas ve formátu MM:SS (min:sek) nebo HH:MM (hod:min u Dry/Proof) / stav Hold"],
];

export const FOOD_GROUPS = [
  { id: "all", labelCs: "Vše (37)" },
  { id: "mrazene", labelCs: "❄️ Mražené" },
  { id: "drubez", labelCs: "Drůbež" },
  { id: "hovezi", labelCs: "Hovězí" },
  { id: "veprove_jehneci", labelCs: "Vepřové a jehněčí" },
  { id: "ryby", labelCs: "Ryby a plody moře" },
  { id: "hranolky", labelCs: "Hranolky" },
  { id: "zelenina", labelCs: "Zelenina" },
  { id: "pecivo", labelCs: "Pečivo a moučníky" },
];

export const QUICK_FOOD_CHART = [
  // Drůbež (5)
  { group: "drubez", groupCs: "Drůbež", nameCs: "Kuřecí prsa (bez kosti)", amountCs: "4 ks", cutCs: "220–280 g / ks", program: "Air Fry", tempC: 200, timeRange: "17–21", defaultMin: 19, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "drubez", groupCs: "Drůbež", nameCs: "Kuřecí paličky (spodní stehna)", amountCs: "6 ks", cutCs: "100–150 g / ks", program: "Air Fry", tempC: 200, timeRange: "16–20", defaultMin: 18, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "drubez", groupCs: "Drůbež", nameCs: "Kuřecí stehna (horní s kostí)", amountCs: "4 ks", cutCs: "200–230 g / ks", program: "Air Fry", tempC: 200, timeRange: "16–24", defaultMin: 20, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "drubez", groupCs: "Drůbež", nameCs: "Kuřecí křídla", amountCs: "450 g", cutCs: "celá / dělená", program: "Air Fry", tempC: 200, timeRange: "16–22", defaultMin: 19, basketCs: "Spodní Dual Blaze", shake: true },
  { group: "drubez", groupCs: "Drůbež", nameCs: "Celé kuře", amountCs: "1,5 kg", cutCs: "vcelku", program: "Roast", tempC: 180, timeRange: "45–60", defaultMin: 52, basketCs: "Spodní Dual Blaze", shake: false },

  // Hovězí (4)
  { group: "hovezi", groupCs: "Hovězí", nameCs: "Hovězí Ribeye steak s kostí", amountCs: "450 g", cutCs: "síla 2,5 cm", program: "Grill", tempC: 230, timeRange: "10–14", defaultMin: 12, basketCs: "Spodní + kovový rošt", shake: true },
  { group: "hovezi", groupCs: "Hovězí", nameCs: "Hovězí špízy", amountCs: "450 g", cutCs: "kostky 2,5 cm", program: "Grill", tempC: 230, timeRange: "6–12", defaultMin: 9, basketCs: "Spodní + kovový rošt", shake: true },
  { group: "hovezi", groupCs: "Hovězí", nameCs: "Hamburger (hovězí)", amountCs: "150 g", cutCs: "síla 1,2–1,9 cm", program: "Grill", tempC: 230, timeRange: "11–15", defaultMin: 13, basketCs: "Spodní + kovový rošt", shake: true },
  { group: "hovezi", groupCs: "Hovězí", nameCs: "Flank steak", amountCs: "680 g", cutCs: "síla 2,5 cm", program: "Grill", tempC: 220, timeRange: "11–14", defaultMin: 12, basketCs: "Spodní + kovový rošt", shake: true },

  // Vepřové a jehněčí (4)
  { group: "veprove_jehneci", groupCs: "Vepřové a jehněčí", nameCs: "Vepřová kotleta s kostí", amountCs: "280 g", cutCs: "síla 2,5 cm", program: "Grill", tempC: 220, timeRange: "10–16", defaultMin: 13, basketCs: "Spodní + kovový rošt", shake: true },
  { group: "veprove_jehneci", groupCs: "Vepřové a jehněčí", nameCs: "Vepřová panenka vcelku", amountCs: "680 g", cutCs: "vcelku", program: "Roast", tempC: 195, timeRange: "18–24", defaultMin: 21, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "veprove_jehneci", groupCs: "Vepřové a jehněčí", nameCs: "Slanina", amountCs: "6 plátků", cutCs: "celé plátky", program: "Air Fry", tempC: 165, timeRange: "5–7", defaultMin: 6, basketCs: "Horní 4,3 l", shake: false },
  { group: "veprove_jehneci", groupCs: "Vepřové a jehněčí", nameCs: "Jehněčí kotletky", amountCs: "6 ks", cutCs: "síla 2,5 cm", program: "Air Fry", tempC: 195, timeRange: "6–11", defaultMin: 8, basketCs: "Horní 4,3 l", shake: false },

  // Ryby a mořské plody (4)
  { group: "ryby", groupCs: "Ryby a plody moře", nameCs: "Filet z lososa", amountCs: "2–4 ks", cutCs: "200–230 g / ks", program: "Air Fry", tempC: 190, timeRange: "8–12", defaultMin: 10, basketCs: "Horní 4,3 l", shake: false },
  { group: "ryby", groupCs: "Ryby a plody moře", nameCs: "Filet z bílé ryby (treska)", amountCs: "2–4 ks", cutCs: "170 g / ks", program: "Air Fry", tempC: 190, timeRange: "8–12", defaultMin: 10, basketCs: "Horní 4,3 l", shake: false },
  { group: "ryby", groupCs: "Ryby a plody moře", nameCs: "Humří ocas", amountCs: "230 g", cutCs: "celý", program: "Air Fry", tempC: 205, timeRange: "8–10", defaultMin: 9, basketCs: "Horní 4,3 l", shake: false },
  { group: "ryby", groupCs: "Ryby a plody moře", nameCs: "Krevety (velké, loupané)", amountCs: "280 g", cutCs: "velké", program: "Air Fry", tempC: 190, timeRange: "6–8", defaultMin: 7, basketCs: "Horní 4,3 l", shake: true },

  // Hranolky (3)
  { group: "hranolky", groupCs: "Hranolky", nameCs: "Domácí hranolky (tenké)", amountCs: "500 g", cutCs: "řez 0,6 cm", program: "Air Fry", tempC: 200, timeRange: "18–22", defaultMin: 20, basketCs: "Spodní Dual Blaze", shake: true },
  { group: "hranolky", groupCs: "Hranolky", nameCs: "Batátové hranolky", amountCs: "500 g", cutCs: "řez 0,6 cm", program: "Air Fry", tempC: 190, timeRange: "20–24", defaultMin: 22, basketCs: "Spodní Dual Blaze", shake: true },
  { group: "hranolky", groupCs: "Hranolky", nameCs: "Silné hranolky / steakové", amountCs: "500 g", cutCs: "řez 1,3 cm", program: "Air Fry", tempC: 200, timeRange: "20–24", defaultMin: 22, basketCs: "Spodní Dual Blaze", shake: true },

  // Zelenina (5)
  { group: "zelenina", groupCs: "Zelenina", nameCs: "Celé pečené brambory ve slupce", amountCs: "340 g", cutCs: "celé, propíchané", program: "Bake", tempC: 200, timeRange: "44–55", defaultMin: 50, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "zelenina", groupCs: "Zelenina", nameCs: "Kukuřičný klas", amountCs: "280 g", cutCs: "celý klas", program: "Air Fry", tempC: 190, timeRange: "8–14", defaultMin: 11, basketCs: "Horní 4,3 l", shake: false },
  { group: "zelenina", groupCs: "Zelenina", nameCs: "Brokolice", amountCs: "500 g", cutCs: "menší růžičky", program: "Roast", tempC: 195, timeRange: "7–11", defaultMin: 9, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "zelenina", groupCs: "Zelenina", nameCs: "Růžičková kapusta", amountCs: "400 g", cutCs: "přepůlená", program: "Roast", tempC: 210, timeRange: "8–12", defaultMin: 10, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "zelenina", groupCs: "Zelenina", nameCs: "Cuketa / máslová dýně", amountCs: "230 g", cutCs: "plátky 2,5 cm", program: "Air Fry", tempC: 195, timeRange: "6–9", defaultMin: 8, basketCs: "Horní 4,3 l", shake: false },

  // Mražené polotovary (6)
  { group: "mrazene", groupCs: "❄️ Mražené", nameCs: "Mražená mini pizza", amountCs: "1 ks", cutCs: "průměr Ø 20 cm", program: "Bake", tempC: 160, timeRange: "10–14", defaultMin: 12, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "mrazene", groupCs: "❄️ Mražené", nameCs: "Mražené kuřecí nugety", amountCs: "230 g", cutCs: "1 vrstva", program: "Air Fry", tempC: 195, timeRange: "9–12", defaultMin: 10, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "mrazene", groupCs: "❄️ Mražené", nameCs: "Mražené bramborové krokety / válečky", amountCs: "230 g", cutCs: "1 vrstva", program: "Air Fry", tempC: 205, timeRange: "12–20", defaultMin: 16, basketCs: "Spodní Dual Blaze", shake: true },
  { group: "mrazene", groupCs: "❄️ Mražené", nameCs: "Mražené rybí filé / rybí prsty", amountCs: "110 g", cutCs: "1 vrstva", program: "Air Fry", tempC: 200, timeRange: "8–14", defaultMin: 11, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "mrazene", groupCs: "❄️ Mražené", nameCs: "Mražené mozzarellové tyčinky", amountCs: "170 g", cutCs: "cca 2,5 cm", program: "Air Fry", tempC: 200, timeRange: "6–9", defaultMin: 7, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "mrazene", groupCs: "❄️ Mražené", nameCs: "Mražené cibulové kroužky", amountCs: "230 g", cutCs: "šířka 1,3 cm", program: "Air Fry", tempC: 200, timeRange: "8–17", defaultMin: 12, basketCs: "Spodní Dual Blaze", shake: false },

  // Pečivo a moučníky (6)
  { group: "pecivo", groupCs: "Pečivo a moučníky", nameCs: "Skořicoví šneci", amountCs: "6 ks", cutCs: "60–70 g / ks", program: "Bake", tempC: 165, timeRange: "12–18", defaultMin: 15, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "pecivo", groupCs: "Pečivo a moučníky", nameCs: "Sušenky / máslové keksy", amountCs: "8–9 ks", cutCs: "60 g / ks", program: "Bake", tempC: 190, timeRange: "11–14", defaultMin: 12, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "pecivo", groupCs: "Pečivo a moučníky", nameCs: "Muffiny / dortové košíčky", amountCs: "9 ks", cutCs: "45–60 g / ks", program: "Bake", tempC: 160, timeRange: "14–19", defaultMin: 16, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "pecivo", groupCs: "Pečivo a moučníky", nameCs: "Biskupský chlebíček", amountCs: "300 g", cutCs: "forma 7,5 × 12,5 × 5 cm", program: "Bake", tempC: 160, timeRange: "20–25", defaultMin: 22, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "pecivo", groupCs: "Pečivo a moučníky", nameCs: "Dortový korpus / buchta", amountCs: "600 g", cutCs: "kulatá forma Ø 20 cm", program: "Bake", tempC: 160, timeRange: "30–50", defaultMin: 40, basketCs: "Spodní Dual Blaze", shake: false },
  { group: "pecivo", groupCs: "Pečivo a moučníky", nameCs: "Opékaný toastový chléb", amountCs: "4 plátky", cutCs: "30 g / plátek", program: "Grill", tempC: 220, timeRange: "2–6", defaultMin: 4, basketCs: "Horní 4,3 l / rošt", shake: false },
];

export const SAFETY_RULES_CS = [
  "Pečicí papír nikdy nevkládejte naprázdno (např. při 3min předehřevu bez jídla) – silný DC ventilátor (Level 5) papír zvedne na horní topnou spirálu a způsobí vzplanutí.",
  "Alobal v koši vždy pevně založte pod jídlo či formu tak, aby se nemohl dotknout topných těles.",
  "Keramický nepřilnavý povrch košů a crisper mřížek nikdy nestříkejte tlakovými aerosolovými spreji s lecitinem – používejte výhradně běžný olej v mechanickém rozprašovači.",
  "Maximální rozměry do spodního koše (23,5 × 23,5 × 12,5 cm): kulatá forma Ø 20 cm. V horním koši (výška 8,5 cm) nepřekračujte výšku jídla 7 cm.",
];

/**
 * Vygeneruje přesný návod sekvence tlačítek na displeji pro libovolný recept z kuchařky.
 */
export function buildRecipeButtonStepsCs(recipe) {
  const baskets = recipe.baskets || [];
  if (!baskets.length) return [];

  const distinctBaskets = new Set(baskets.map((b) => b.basket));
  const isSimultaneousSync =
    recipe.recommended_mode_2_servings === "sync_oba_kose" ||
    (distinctBaskets.size > 1 && !baskets.some((b) => b.basket === "oba_match"));

  const steps = [];
  if (recipe.preheat_needed) {
    steps.push("Předehřev (3 min): Zapněte ⏻, vyberte koš (bez pečicího papíru!), nastavte teplotu na 3 minuty a stiskněte ▶||. Poté vložte suroviny.");
  }

  if (baskets.length === 1 && baskets[0].basket === "oba_match") {
    const b = baskets[0];
    steps.push(`Zapněte ⏻ a klepněte rovnou na tlačítko MATCH (rozsvítí se propojka obou košů).`);
    steps.push(`Zvolte program ${b.program.toUpperCase()}, nastavte šipkami TEMP ${b.temp_c} °C a TIME ${b.time_min} min.`);
    steps.push(`Stiskněte ▶|| – oba koše poběží se stejným nastavením.`);
    return steps;
  }

  if (isSimultaneousSync) {
    const topB = baskets.find((b) => b.basket === "horni_4_3l");
    const botB = baskets.find((b) => b.basket === "spodni_6_5l_dual_blaze");
    steps.push("Zapněte přístroj tlačítkem ⏻.");
    if (topB) {
      steps.push(
        `Klepněte na 1 (horní koš 4,3 l) → zvolte program ${topB.program.toUpperCase()} → nastavte TEMP ${topB.temp_c} °C a TIME ${topB.time_min} min.`
      );
    }
    if (botB) {
      const rackNote = botB.use_rack ? " (ve spodním koši mějte nad dnem vložený kovový rošt)" : "";
      steps.push(
        `Klepněte na 2 (spodní koš 6,5 l)${rackNote} → zvolte program ${botB.program.toUpperCase()} → nastavte TEMP ${botB.temp_c} °C a TIME ${botB.time_min} min.`
      );
    }
    if (topB && botB) {
      const holdZone =
        topB.time_min < botB.time_min
          ? "horní koš 1 zobrazí Hold"
          : botB.time_min < topB.time_min
          ? "spodní koš 2 zobrazí Hold"
          : "oba koše odstartují současně";
      steps.push(
        `Klepněte na SYNC a stiskněte ▶|| (${holdZone} a automaticky se připojí tak, aby oba koše skončily ve stejný okamžik).`
      );
    }
    return steps;
  }

  // Jediný koš (nebo 2 po sobě jdoucí fáze v témže koši)
  baskets.forEach((b, idx) => {
    const zoneNum = b.basket === "horni_4_3l" ? "1 (horní koš 4,3 l)" : "2 (spodní koš 6,5 l Dual Blaze)";
    const phasePrefix = baskets.length > 1 ? `${idx + 1}. fáze: ` : "";
    const rackNote = b.use_rack ? " (s vloženým kovovým roštem)" : "";
    steps.push(
      `${phasePrefix}Zapněte ⏻ → klepněte na ${zoneNum}${rackNote} → zvolte program ${b.program.toUpperCase()} → nastavte TEMP ${b.temp_c} °C a TIME ${b.time_min} min → stiskněte ▶||.`
    );
  });

  if (recipe.cook_time_min > 60 && baskets.length === 1 && baskets[0].time_min === 60) {
    const extra = recipe.cook_time_min - 60;
    steps.push(
      `Poznámka k časovači (max. 60 min na cyklus): Po dokončení prvních 60 minut nastavte a spusťte zbývajících ${extra} minut podle postupu.`
    );
  }

  return steps;
}

/**
 * Vykreslí interaktivní vektorové SVG dotykového panelu Cosori Turbo Tower Pro (Figure 1)
 * + třípatrové schéma s roštem (Figure 2).
 */
export function renderTouchPanelSvg(activeMode, activeProgram) {
  const keys = new Set(activeMode ? activeMode.activeKeys : []);
  const prog = activeProgram || HARDWARE_PROGRAMS[0];
  const lcd1 = activeMode ? activeMode.lcd1 : prog.displayTime;
  const lcd2 = activeMode ? activeMode.lcd2 : `${prog.defaultTemp}C`;

  const cls = (k) => (keys.has(k) ? "svg-hl is-lit" : "svg-hl");
  const progCls = (id) => (prog && prog.id === id ? "svg-prog is-selected" : "svg-prog");

  const progButtons = [
    { id: "Air Fry", label: "AIR FRY", x: 58 },
    { id: "Roast", label: "ROAST", x: 132 },
    { id: "Bake", label: "BAKE", x: 206 },
    { id: "Grill", label: "GRILL", x: 280 },
    { id: "Reheat", label: "REHEAT", x: 354 },
    { id: "Dry", label: "DRY", x: 428 },
    { id: "Proof", label: "PROOF", x: 502 },
  ];

  const progNodes = progButtons
    .map(
      (p) => `
      <g class="${progCls(p.id)}" data-svg-program="${p.id}" role="button" tabindex="0" aria-label="Program ${p.label}">
        <rect x="${p.x - 31}" y="190" width="62" height="44" rx="8" class="svg-prog-box"></rect>
        <text x="${p.x}" y="217" text-anchor="middle" class="svg-prog-text">${p.label}</text>
      </g>`
    )
    .join("");

  return `
    <div class="panel-figures-grid">
      <div class="svg-panel-wrap">
        <svg viewBox="0 0 560 252" class="cosori-panel-svg" role="img" aria-label="Dotykový ovládací panel Cosori Turbo Tower Pro">
          <!-- Rám dotykového panelu -->
          <rect x="6" y="6" width="548" height="240" rx="18" fill="#12151c" stroke="#363e4f" stroke-width="2"/>

          <!-- C: Propojovací linka MATCH -->
          <path d="M 136 56 L 90 56 L 90 95 M 90 95 L 90 134 L 136 134" fill="none" class="svg-conn-line ${keys.has("matchLine") ? "is-lit" : ""}" stroke-width="2.5"/>

          <!-- B: Tlačítko MATCH -->
          <g class="${cls("match")}">
            <rect x="52" y="81" width="64" height="28" rx="14" class="svg-pill"/>
            <text x="84" y="99" text-anchor="middle" class="svg-pill-txt">MATCH</text>
            <text x="34" y="99" text-anchor="middle" class="svg-callout">B</text>
          </g>

          <!-- A: Power -->
          <g class="${cls("power")}">
            <circle cx="84" cy="154" r="17" class="svg-circle"/>
            <path d="M 84 144 L 84 154 M 77 148 A 9 9 0 1 0 91 148" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
            <text x="34" y="159" text-anchor="middle" class="svg-callout">A</text>
          </g>

          <!-- D: Zóna 1 & Zóna 2 -->
          <g class="${cls("z1")}">
            <circle cx="154" cy="56" r="17" class="svg-circle"/>
            <text x="154" y="62" text-anchor="middle" class="svg-zone-num">1</text>
            <text x="154" y="27" text-anchor="middle" class="svg-callout">D</text>
          </g>
          <g class="${cls("z2")}">
            <circle cx="154" cy="134" r="17" class="svg-circle"/>
            <text x="154" y="140" text-anchor="middle" class="svg-zone-num">2</text>
          </g>

          <!-- J: TEMP šipky -->
          <g class="${cls("temp")}">
            <path d="M 193 66 L 201 58 L 209 66" fill="none" class="svg-chevron" stroke-width="2.4" stroke-linecap="round"/>
            <text x="201" y="99" text-anchor="middle" class="svg-small-lbl">TEMP</text>
            <path d="M 193 124 L 201 132 L 209 124" fill="none" class="svg-chevron" stroke-width="2.4" stroke-linecap="round"/>
            <text x="201" y="160" text-anchor="middle" class="svg-callout">J</text>
          </g>

          <!-- K, L, M, N: Centrální dvouřádkový LED displej -->
          <g class="svg-lcd-box">
            <rect x="226" y="34" width="114" height="122" rx="10" fill="#090b0f" stroke="#2b3242" stroke-width="1.8"/>
            <text x="237" y="65" class="svg-lcd-zone">1</text>
            <text x="286" y="72" text-anchor="middle" class="svg-lcd-digits">${lcd1}</text>
            <rect x="256" y="84" width="54" height="15" rx="4" fill="#181c26" stroke="#363e4f"/>
            <text x="283" y="95" text-anchor="middle" class="svg-standby">STANDBY</text>
            <text x="237" y="128" class="svg-lcd-zone">2</text>
            <text x="286" y="136" text-anchor="middle" class="svg-lcd-digits is-amber">${lcd2}</text>
          </g>

          <!-- E: TIME šipky -->
          <g class="${cls("time")}">
            <path d="M 357 66 L 365 58 L 373 66" fill="none" class="svg-chevron" stroke-width="2.4" stroke-linecap="round"/>
            <text x="365" y="99" text-anchor="middle" class="svg-small-lbl">TIME</text>
            <path d="M 357 124 L 365 132 L 373 124" fill="none" class="svg-chevron" stroke-width="2.4" stroke-linecap="round"/>
            <text x="365" y="27" text-anchor="middle" class="svg-callout">E</text>
          </g>

          <!-- H & F: Propojovací linka a tlačítko SYNC -->
          <path d="M 392 95 L 410 95 M 468 95 L 485 95" fill="none" class="svg-conn-line ${keys.has("syncLine") ? "is-lit" : ""}" stroke-width="2.5"/>
          <g class="${cls("sync")}">
            <rect x="408" y="81" width="60" height="28" rx="14" class="svg-pill"/>
            <text x="438" y="99" text-anchor="middle" class="svg-pill-txt">SYNC</text>
            <text x="438" y="27" text-anchor="middle" class="svg-callout">F</text>
          </g>

          <!-- G: Start / Pause -->
          <g class="${cls("play")}">
            <circle cx="506" cy="95" r="19" class="svg-circle"/>
            <text x="506" y="101" text-anchor="middle" class="svg-play-txt">▶||</text>
            <text x="538" y="99" text-anchor="middle" class="svg-callout">G</text>
          </g>

          <!-- Oddělovací linka a 7 programů (I) -->
          <line x1="26" y1="176" x2="534" y2="176" stroke="#262c3a" stroke-width="1.2"/>
          ${progNodes}
        </svg>
        <p class="svg-caption no-print">Klepněte na libovolný program přímo na panelu výše pro zobrazení aktivních spirál a otáček ventilátoru.</p>
      </div>

      <!-- Figure 2: Vektorové schéma 3 pater s kovovým roštem -->
      <div class="svg-tower-diagram ${keys.has("rackDiagram") ? "is-highlighted" : ""}">
        <svg viewBox="0 0 220 252" class="cosori-tower-svg" role="img" aria-label="Schéma třípatrového pečení s roštem">
          <rect x="26" y="10" width="168" height="232" rx="22" fill="#151922" stroke="#3b4354" stroke-width="2"/>
          <text x="110" y="31" text-anchor="middle" class="svg-tower-hdr">COSORI 10,8 l (3 patra)</text>

          <!-- Horní koš 1 (4,3 l) -->
          <rect x="40" y="42" width="140" height="68" rx="10" fill="#101c28" stroke="#38bdf8" stroke-width="1.8"/>
          <line x1="48" y1="48" x2="172" y2="48" stroke="#ef4444" stroke-width="3" stroke-dasharray="6 4"/>
          <text x="110" y="65" text-anchor="middle" class="svg-zone-tag is-blue">ZÓNA 1 · Horní 4,3 l</text>
          <text x="110" y="82" text-anchor="middle" class="svg-layer-desc">3. patro: příloha / rösti</text>
          <line x1="48" y1="101" x2="172" y2="101" stroke="#64748b" stroke-width="2" stroke-dasharray="3 3"/>

          <!-- Spodní koš 2 (6,5 l Dual Blaze + Rošt) -->
          <rect x="40" y="122" width="140" height="106" rx="10" fill="#21180e" stroke="#f59e0b" stroke-width="1.8"/>
          <line x1="48" y1="128" x2="172" y2="128" stroke="#ef4444" stroke-width="3" stroke-dasharray="6 4"/>
          <text x="110" y="144" text-anchor="middle" class="svg-zone-tag is-amber">ZÓNA 2 · Dual Blaze 6,5 l</text>

          <!-- Kovový rošt -->
          <text x="110" y="164" text-anchor="middle" class="svg-layer-desc is-bright">2. patro (rošt): maso / ryba</text>
          <line x1="46" y1="172" x2="174" y2="172" stroke="#fbbf24" stroke-width="2.4"/>
          <line x1="54" y1="172" x2="54" y2="214" stroke="#fbbf24" stroke-width="2"/>
          <line x1="166" y1="172" x2="166" y2="214" stroke="#fbbf24" stroke-width="2"/>

          <!-- Dno Zóny 2 -->
          <text x="110" y="198" text-anchor="middle" class="svg-layer-desc">1. patro (mřížka): zelenina</text>
          <line x1="48" y1="214" x2="172" y2="214" stroke="#64748b" stroke-width="2" stroke-dasharray="3 3"/>
          <!-- Spodní spirála Dual Blaze -->
          <line x1="48" y1="222" x2="172" y2="222" stroke="#ef4444" stroke-width="3" stroke-dasharray="6 4"/>
        </svg>
      </div>
    </div>
  `;
}

export function renderCoilIcons(coil) {
  if (coil.style === "off" || coil.level === 0) {
    return `<span class="coil-badge is-off" title="${coil.text}">— vypnuto</span>`;
  }
  const symbol = coil.style === "solid" ? "🔥" : "△";
  const icons = symbol.repeat(coil.level);
  const cls = coil.style === "solid" ? "is-solid" : "is-hollow";
  return `<span class="coil-badge ${cls}" title="${coil.text}">${icons} <small>${coil.text}</small></span>`;
}
