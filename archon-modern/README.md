# Archon — moderní pixelartová edice

Samostatná hratelná edice ve stylu náhledu č. 2, vybraném uživatelem 23. 11. 2026, určená pro https://archon.gmork.cz/. Uživatel následně výslovně povolil zjemnění obtížnosti, moderní kolize a změnu rozhraní v této edici. Lokálně lze otevřít `index.html` přímo v prohlížeči. K dispozici je čeština, angličtina (`?lang=en`), hra proti původní AI za obě strany i dva hráči.

Nový vzhled obsahuje všech 20 druhů jednotek včetně elementálů, 16 výtvarných snímků na typ, portréty, kamennou desku se skutečným rozložením polí a pěti magickými body, arénu a responzivní rozhraní. Sedm kouzel používá přímo původní stavový automat stávajícího portu. Pravý panel obsahuje postavy a kouzla; původní náhled arény byl odstraněn. Aréna se při střetu automaticky zvětší přes celé okno a po výsledku se vrátí k desce. Prohlížečový fullscreen se navíc použije, pokud právě probíhá povolené uživatelské gesto; při tahu AI funguje i bez něj zvětšení přes okno. Ruční F/Esc má přednost a předchozí ruční fullscreen zůstává zachovaný.

## Co zůstává stejné

`runtime/` obsahuje 11 souborů překopírovaných beze změny z `../archon/`: pravidla, mechaniky arény, původní bitmapy pro kolize, AI, herní jádro, zvukové tabulky, zvukový přehrávač, překlad a dvě hudební stopy. SHA-256 je v `runtime-provenance.json`. Ve hře neběží emulátor původního CPU. Časování zůstává `1789790 / (114 × 262)`, přibližně 59,923 Hz.

Herní souřadnice, generátor rozmístění překážek a původní základní tabulky zůstávají zachované. `comfort.mjs` je samostatná, uživatelem schválená adaptace: překážky mají jednotný kulatý obrys pro kresbu, chodidla i kontakt střel, pohyb se kontroluje předem a při kolizi klouže po volné ose místo Atari skoku na mřížku. Pokud kámen ztuhne pod figurou, lze z něj vyjít; po opuštění do něj nelze znovu vejít. Stejné podmínky platí pro člověka i AI. Maska zásahu postavy a zbraně proti postavám zůstává původní, stejně jako rychlost jednotek, životy a poškození. Barvy a průchodnost se dál mění podle původních registrů. Pevné kameny jsou světlé, zpomalující jantarové a průchozí mají přerušovaný obrys.

## Pravidla, přehled postav a hudba

Pod hrou jsou převzaté popisy „Dva druhy souboje“ (deska, aréna a proměnlivá síla) a „Tváře Archonu“. Přehled se přepíná mezi Světlem, Stínem a Elementály. Obsahuje všech 20 druhů s novými ikonami, základními životy, útokem a původními herními tipy; hodnoty se čtou ze skutečných tabulek. Popisy jsou dostupné česky i anglicky.

Samostatný přehrávač používá beze změny původní `runtime/assets/audio/title.mp3`. Spustí se jen tlačítkem; funguje i během hry a má vlastní hlasitost, která se ukládá. Tlačítko Hudba je také v herní liště a fullscreenu. V aréně se hlasitost plynule stáhne na 38 % zvolené úrovně a po boji se obnoví. Globální M ztlumí hudbu i efekty. Hudební přehrávač používá přímo lokální HTML audio, aby fungoval i po otevření ze souboru; nemění původní soubor ani zvukový runtime.

## Tři obtížnosti

Obtížnost se volí před začátkem hry a ukládá se samostatně pro moderní edici. Výchozí je Pohodová. Mění soubojovou AI; strategie na desce zůstává původní.

| Volba | Zpoždění vnímání soupeře | Dodatečná reakce při míření | Pauza navíc mezi útoky |
| --- | --- | --- | --- |
| Pohodová | 28 aktualizací, asi 467 ms | 12 aktualizací | 35 aktualizací |
| Vyvážená | 12 aktualizací, asi 200 ms | 6 aktualizací | 12 aktualizací |
| Původní AI | žádné | žádná | žádná |

AI v lehčích volbách vidí historickou polohu, nabití a stav soupeřovy zbraně. Životy, síla zásahů a původní nabíjení zbraní jsou stejné na všech obtížnostech. Pauza navíc platí také pro Fénixe a Bánší. Původní AI používá původní rozhodovací rutinu bez umělých prodlev, avšak stále s moderními kolizemi této edice. Označení tedy neznamená úplnou hratelnost 1:1 s Atari.

## Ovládání

Přesun figury na desce se krátce animuje: pozemní figury projdou skutečnou legální cestu po sousedních polích, létající přeletí přímo a mágové či teleportace zmizí a objeví se v cíli. Nativní tah a případný přechod do arény se provedou až po dokončení animace; během ní stojí herní aktualizace a nelze ukládat další příkazy do fronty. Pauza zastaví i chůzi. Animace hry jsou na výslovné přání uživatele nezávislé na systémovém `prefers-reduced-motion`: desktop se zapnutým Omezením pohybu zachovává plnou chůzi, let i teleportaci včetně doprovodných efektů. Tato prezentace je v `board-motion.mjs`; původní pravidla a runtime se nemění.

Aréna vykresluje původní aktivní pole `320 × 192` (nativní y = 32…223) přes celou dostupnou plochu, s živými svislými ukazateli energie v levém a pravém původním rámu. Horní vodorovné životy a rezervované okraje obrazovky byly odstraněny. Canvas sleduje skutečný poměr stran okna; mění se pouze projekce, nikoli souřadnice nebo kolize bojovníků. Návrat k desce obnoví čtvercové zobrazení.

Při výběru vlastního mága ve fullscreenu se stejný panel sedmi kouzel přesune přímo do levého okraje vedle desky. Obsahuje původní tlačítka, stav použitých/nedostupných kouzel, pokyn pro aktuální cíl i výběr padlé figury pro oživení. Při opuštění fullscreenu se vrací do běžného pravého panelu bez přerušení rozehraného kouzla. Na široké obrazovce využívá prázdný okraj bez změny velikosti desky; při nedostatku místa vyhradí levý sloupec. V aréně, při pauze nebo během přesunu se skryje. Stejné chování platí pro obě strany a oba jazyky; pravidla kouzel se nemění.

Na pravé straně fullscreen desky je živý cyklus světla, počty armád a karta s jediným portrétem aktuálně vybrané figury (případně figury pod kurzorem), jejími životy, útokem, pohybem a bonusem pole. Světlá a temná karta se přepínají automaticky; bez figury zůstává cyklus a přehled armád. Jde o stejné DOM prvky jako v běžném rozložení, takže nejsou dvě kopie stavu. Po opuštění fullscreenu se vracejí na původní místa a karta znovu ukazuje oba portréty. Na úzkém portrétním náhledu se pravý přehled přesune do spodního prostoru vyhrazeného mimo herní pole; levá kouzla i deska zůstávají dostupné. Informace se během arény skryjí.

- Deska: klikni na vlastní figuru a cílové pole; alternativně šipky a mezerník nebo Enter.
- Aréna: šipky + mezerník. Pro útok drž zároveň směr. Samotné FIRE spouští plošné útoky Fénixe a Bánší.
- Druhý hráč v aréně: WASD + Q. V sólové hře za Stín ovládají šipky a mezerník Stín.
- P: pauza, F: fullscreen, M: zvuk, R: nová hra, Esc: zrušení výběru nebo pauza.
- Mobil: společný virtuální joystick a FIRE. Fullscreen zahrnuje i jejich ovládací panel.

## Build a kontrola

Z kořene projektu:

```sh
python3 tools/build_archon_modern.py
python3 tools/build_archon_modern.py --check
deno run --allow-read tools/test-archon-modern-core.mjs
deno run --allow-read tools/test-archon-modern-coordinates.mjs
deno run --allow-read tools/test-archon-modern-host.mjs
deno run --allow-read tools/test-archon-modern-comfort.mjs
deno run --allow-read tools/test-archon-modern-fullscreen.mjs
deno run --allow-read tools/test-archon-modern-music.mjs
deno run --allow-read tools/test-archon-modern-presentation.mjs
deno run --allow-read tools/test-archon-modern-spell-panel.mjs
```

Build kopíruje pouze nezměněné nativní soubory do nové edice, ověřuje grafické assety a vytváří `assets/art.js` a `game.js`. Zdroj rozhraní je v `app.mjs`, renderer v `renderer.mjs`, moderní pravidla v `comfort.mjs` a řízení zvětšení arény v `fullscreen.mjs`; sestavený skript umožňuje i spuštění ze souboru bez lokálního serveru. Verze obrázků v URL je odvozena z jejich obsahu.

Test jádra opět spouští původní fixture sady proti kopii runtime: 27 herních kontrol, 10 zvukových kontrol, 114 původních arénových záznamů / 953 360 porovnání, 768 AI rozhodnutí, 44 tahů, 2 592 kouzelných cílů, 167 AI dispatchů a 12 rasterových jader / 161 896 stavových porovnání. Samostatně se ověřují souřadnice všech 81 polí v pěti velikostech. Host test spouští skutečný sestavený frontend s reálným jádrem v obou jazycích a ověřuje legální napadení, ovládání, události zvuku, pauzu, vyčištění držených kláves, kouzla a sólo za Stín.

Nové testy ověřují prediktivní kolize, klouzání, celočíselné souřadnice, zhmotnění překážky při aktualizaci 256, zpomalování, shodu zaoblené překážky s kontaktem střel, všechna tři zpoždění AI, pauzy pro 20 typů, vlastnictví fullscreenu, ruční zrušení, odmítnuté nativní API a pozdě dokončený přechod.

Test prezentace kontroluje 326 skutečných legálních tras z původního rozestavení, zatáčky a blokující figury, jediný odložený zápis tahu, příchod před arénou, let, teleportaci, omezené animace a zrušení při nové hře. Integrační host v obou jazycích navíc kontroluje pauzu uprostřed chůze, blokování vstupů, změnu poměru stran bez pohybu bojovníků a návrat na čtvercovou desku.

## Přiznané limity prototypu

Přejímá známá neověřená místa stávajícího portu popsaná v `../research/archon/PORTING.md`. Shoda kopírovaného jádra sama neprokazuje úplnou shodu s Atari ve všech situacích.

Nová grafika je výtvarná interpretace. Animační snímky 11/13 mají u některých typů přípravné nebo opakované přímé útoky místo dopracovaných šikmých póz. Jejich načasování a směr skutečné zbraně dál řídí původní mechanika. Animace a čitelnost jednotlivých soubojových efektů jsou určené k dalšímu vizuálnímu doladění. Nové obrázky nemají pixelově totožný obrys s původními kolizními maskami.

U první verze byl v Edge ručně ověřen start, legální otevření B5–D5 / H5–F5 / D5×F5, přechod do arény, pohyb a fullscreen včetně návratu. U aktuálních úprav byl zobrazen zkrácený panel a výběr obtížností v Edge. Automatické testy moderní adaptace prošly také 120 generovanými souboji / 96 051 aktualizacemi přes všech 20 typů, tři obtížnosti a obě lidské strany. Ruční dokončení nového souboje přes ovládání prohlížeče nyní znemožnila chyba nástroje `noWindowsAvailable`; návraty z arény včetně varianty WebKit byly ověřeny automaticky. Ověření úzkého rozložení není testem fyzického dotykového zařízení. Safari, konkrétní gamepad a všechny nové animační pózy vyžadují ještě skutečné uživatelské vyzkoušení.

## Grafické zdroje

Všechny nové bitmapy byly vytvořeny vestavěným ImageGen v režimu generování podle referenčního náhledu `../research/archon-modern/previews/02-modern-pixel-art.png`. Produkční soubory jsou v `assets/units/` a `assets/scenery/`. Původní generované atlasy jsou zachované v `../research/archon-modern/unit-assets-source/`, původní scenery/portrait atlasy v `assets/scenery/`.

Přesné prompty, reference, provenance, výtvarné limity a kontrolní listy jsou v `../research/archon-modern/unit-assets-prompts.json`, `../research/archon-modern/unit-assets-report.json`, `../research/archon-modern/scenery-prompts.md` a `../research/archon-modern/scenery-assets.json`. Reprodukce extraktoru postav používá `/opt/homebrew/bin/python3.11` s Pillow; pro běžný build je dostatečný systémový Python bez Pillow.

Balení a první nasazení samostatného webu popisuje `../research/archon-modern/DEPLOYMENT.md`; skutečná nasazení zaznamenávají release JSON v témže adresáři. Klasický Archon zůstává na https://atari800.gmork.cz/hry/archon/.

## Veřejné nasazení

Dne 23. 11. 2026 byla tato edice nasazena samostatně na https://archon.gmork.cz/ (anglicky `?lang=en`), release `20261123T202600Z`, zdrojový commit `0c91d6315a11c15d01afd9cfa8000ec852485d30`. Veřejně ověřeno všech 61 souborů proti SHA-256 manifestu, platné HTTPS, přesměrování HTTP, MIME a Range obou MP3. V Brave ověřen anglický start hry, skutečný stav přehrávání a zastavení hudby, české připravené menu i grafika desky a portrétů. Certbot dry-run obnovy nového certifikátu prošel; jeho obnovovací hook reloaduje pouze Apache. Uživatelský samostatný A záznam byl ověřen přímo na DNS OVH. Původní veřejný portál zůstal bajtově totožný; klasická hra a původní certifikát se neměnily. Podrobnosti a limity kontroly jsou v release JSON.

Následující release `20261123T215905Z` (zdroj `0e41547066e3ca158cd59681e8651b02a55a8c7a`) přidal svislou energii, celou dostupnou plochu arény a animace přesunů. Proběhla ověřená záloha předchozího webu, atomické přepnutí a veřejná kontrola všech 61 souborů včetně HTTPS a zvuku. Nové chování prošlo výše uvedenými testy prezentace a skutečného frontendu CZ/EN. Ruční vizuální kontrolu nových animací a arény se nepodařilo dokončit kvůli `noWindowsAvailable` a prázdným snímkům nástroje CUA; tato část se neoznačuje za vizuálně ověřenou.

Release `20261123T222639Z` (zdroj `131a773752c59cd728b2fcfbdb0807d57abb879e`) přidal levý panel kouzel ve fullscreenu. V místním náhledu skutečného frontendu v Edge byl vizuálně ověřen panel všech sedmi kouzel a kliknutí na Teleportaci s ponecháním pokynu pro cíl vedle desky. Náhled použil produkční CSS režim celého okna; nové ruční ověření nativního OS fullscreenu ani fyzického mobilu/Safari součástí kontroly nebylo. Integrační test CZ/EN dokončil Oživení bez opuštění fullscreenu a prověřil oba mágy, dostupnost/použití kouzel, přepnutí režimu, pauzu i úzký/široký sloupec. Po záloze a atomickém nasazení se znovu ověřilo všech 61 veřejných souborů, HTTPS a zvuk.

Release `20261123T225936Z` (zdroj `4f8b3d567df26d928b9903f31ba7270c4aa29a0b`) přidal pravý přehled fullscreenu: živý cyklus světla, stav stran a kartu jediné aktuální figury. Host CZ/EN ověřil přepínání obou stran, údaje původního jádra, cyklus po Změně času, prázdný výběr, přesné vrácení panelů i pauzu/arénu. Geometrie prošla 32 oboustrannými a úzkými rozloženími; režim celého okna s oběma portréty a úzkým panelem byl zobrazen v Edge. Poslední úpravu velikosti portrétu a úzkých statistik se kvůli prázdným snímkům prohlížeče nepodařilo znovu vizuálně potvrdit. Nový nativní OS fullscreen, fyzický mobil ani Safari se ručně netestovaly. Po ověřené záloze a atomickém nasazení prošla veřejná kontrola všech 61 souborů, HTTPS, přesměrování a zvuku; podrobnosti jsou v release JSON.

Release `20261123T231230Z` (zdroj `c0e3d03275cf9fe62397e288f623b5c98ef66181`) opravil přeskakování chůze na desktopu: aplikace už systémové Omezení pohybu nepoužívá k vypínání animací hry. Na výslovné přání uživatele zachovává všechny původní prezentační efekty v plném rozsahu. Regresní test reprodukoval původní přeskočení; opravený frontend prošel v CZ/EN s oběma hodnotami systémové preference včetně skutečné mezilehlé pozice, pohupování, pauzy a souboje. Prošlo také 326 legálních tras a kontrola 11 nezměněných souborů jádra. Nové ruční vyzkoušení v Brave/Safari součástí ověření nebylo. Nasazení má ověřenou zálohu a veřejně zkontrolovaných všech 61 souborů přes HTTPS.
