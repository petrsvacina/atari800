# Mission Shark: autorita a hranice ověření

## Autorita a runtime

Autoritou je dodaný `Mission Shark (CZ) (Font 1).xex`, SHA-256
`7769c9f6c422616a6654fb1403b3d0d14746972e93d66d008a13ddd4ae73bcba`.
Archivy původního assembleru
<http://sources.pigwa.net/files/gry/mission.zip> a
<http://sources.pigwa.net/files/gry/misja.zip> pomohly rozboru. Rozhodují
však skutečné bajty dodaného programu. Například původní archivní heslo
`j.pelc` je v tomto českém XEX změněné na `pomoc` + ATASCII RETURN ($9B).
Adresy dat za přeloženými titulkovými zprávami jsou posunuté.
Dodané video není úplný průchod; slouží jako kontrola vzhledu.

`player.mjs`, `weapons.mjs`, `items.mjs`, `enemies.mjs` a `hud.mjs` obsahují
pojmenované nativní JS rutiny. `engine.mjs` zachovává pořadí MAIN,
dvojité znakové buffery, přechody a přepínání fontů. `raster.mjs` skládá
ANTIC4 znaky, softwarové nepřátele a PMG vrstvy. Titulek a demo běží nativně;
pevný neinteraktivní odlet používá komprimovaný datový atlas původních obrazů.
Runtime neobsahuje CPU, interpret instrukcí, ROM, XEX ani celý obraz RAM.
Atari800 7.2.1 a py65 jsou pouze offline vývojové reference.

## Důležité vlastnosti dodaného programu

- RLE obsahuje 144 skutečných místností v topologii 16 × 16, každou 16 × 8
  buněk. Horní bit RLE je příznak barvy, nikoli sedmý bit ID dlaždice.
- TEST a některé zbraně záměrně čtou i mimo základní tabulku dlaždic;
  pracovní mapa sdílí stránku s HUD a uloženými vlastnostmi fontu.
- Nepřátelé se skládají do právě přepisovaných znakových bufferů.
  DDED nejprve zapíše náhodně maskovanou část spritu, pak přečte pozadí.
  Při překrytí se sebou samým má tento mezizápis viditelný význam.
- GETITMS v prázdné místnosti ponechává předchozí proceduru IJSR.
  BARR pak při item=$20 čte $9F5B uvnitř původní tabulky předmětů.
- DEM před NEWCAVE neuloží číslo staré místnosti do HLP jako HECATS.
  Zachovaný scratch bajt ovlivňuje historii a persistenci ukázky.
- Stav vstupu se čte průběžně, nevytváří frontu pohybů.
- Čtyři nálože spustí původní odpočet; podmínkou odletu je původní
  kontrola pokoje vrtulníku a vodorovné souřadnice, bez přidaných pravidel.

## Zvuk a časování

SOUND $7000 / PLAY $70DE jsou nativně přepsané, včetně priorit,
opakování a resetu. Hudba byla zaznamenána z původního AMP/CMC programu,
nikoli z referenčního videa. Úplný nalezený stavový cyklus má 29 440 VBI;
záznam obsahuje úvod i celý cyklus. Web přepíná původní hudbu a efekty
vzájemně výlučně, stejně jako OPTION. AudioWorklet má pro file:// zálohu
se stejným generátorem PCM. `sound.json` obsahuje hashe i naměřené RMS.

PAL VBI používá `1773447 / (312 × 114)` Hz. MAIN obvykle čeká dvě VBI;
demo používá původní sled procedur včetně prvního zkráceného průchodu.
POKEY polynom běží i během titulku a pokračuje mezi hrami. Jeho přesná
fáze při jednotlivých čteních závisí na původním CPU/DMA a není dokázaná.

## Diferenciální ověření

`python3 tools/test_shark.py` kontroluje hashe dat, aktuálnost bundlu
a spouští všechny `tools/test-shark-*.mjs`. Fixtures vznikly provedením
skutečných rutin dodaného XEX při shodných stavech a proudech RANDOM.
Velké datové bloky zahrnují celé mutable fonty, mapy, PMG i HUD.

| Oblast | Rozsah |
| --- | --- |
| Hráč | 5 200 stavů pohybu, skoků, žebříků, výtahů, házení a vstupních západek |
| Zbraně | 4 200 případů střel, balistiky, granátů, zásahů pastí a úklidu |
| Nepřátelé | 2 000 případů AI, zásahů, skóre a spotřeby RANDOM; kreslení izolované |
| Předměty | 748 případů ve všech 144 místnostech, včetně pohybujících se výtahů |
| HUD | 1 400 případů kompletního HUD, minimapy, energie, BCD, inventáře a odpočtu |
| Spojený MAIN | Skutečná inicializace a 300 souvislých průchodů H/W/I/E |
| Přechody | 432 skutečných NEWCAVE přechodů přes všech 144 místností a návraty |
| Demo | Skutečná inicializace a 1 800 spojených průchodů přes všech osm vybraných místností |
| Grafika | Všech 144 map a znakových bufferů; dva kompletní 320 × 240 scanouty herní/titulkové obrazovky bez rozdílu pixelů |
| Sprity | 624 původních kompozic, překrytí, ořezů, rozpadů a pořadí RANDOM |
| Efekty | 68 scénářů, 9 309 VBI a 70 676 uspořádaných POKEY zápisů; nenulové PCM všech zvukových efektů při 44,1/48/96 kHz |
| Závěr | 330 původních PAL obrazů, 68 unikátních; kontrola dokončení wrapperu a úspěšné zprávy |
| Rozhraní | CZ/EN file:// host bez fetch, hudební smyčka, skutečné nenulové PCM efektů, WASD, touch signály, pauza, uvolnění vstupů, F, abort, demo, závěr a české heslo |

V Edge byl ručně ověřen místní HTTP start, pohyb a střelba, přechod
00 → 01, přepnutí hudby/efektů, pauza, vstup/výstup z fullscreenu klávesou F,
anglické rozhraní a návrat do anglické herny. Indikátor zvuku v prohlížeči
sám neprokazuje podobnost poslechu; nezávislé měření PCM je součástí testů.

## Co tím prokázané není

Neproběhlo souvislé dohrání mise se sběrem všech čtyř nádob a návratem
k vrtulníku. Kontrola závěru vynucuje dosažení příslušné větve pouze v testu.
Testy MAIN izolují VBI čekání, klávesové OS služby a hardwarové P0PF/P1PF
zásahy. Software kontroluje skutečné znakové bity pod hráčem; přesná
akumulace kolizí během vykreslování není ověřená proti původnímu rasteru.
Není dokázaná shoda CPU/DMA uvnitř snímku, případného zpomalení velmi
vytížených místností, POKEY RANDOM fáze ani analogového zvuku skutečného Atari.
Samostatná NTSC varianta není implementovaná. Mobilní zařízení, fyzický
gamepad a Safari nebyly při této implementaci ručně otestované.
Další cesty a obnovení z libovolného předchozího stavu mohou odhalit
další sdílené scratch nebo přetrvávající procedury původního programu.

Výsledek je hratelný nativní port s uvedenými důkazy a hranicemi.
Není označený za úplný prokázaný převod 1:1. Hra je integrovaná do českého
i anglického katalogu; nasazení a veřejné ověření zaznamenává DEPLOYMENT.md
a samostatné release/HTTPS zprávy v tomto adresáři.
