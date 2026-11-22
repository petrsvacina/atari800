# Mission Shark — nativní HTML5 verze

Otevři `index.html` přímo v prohlížeči nebo přes místní statický server.
Anglické rozhraní: `index.html?lang=en`. Původní texty dodaného českého XEX
zůstávají v češtině.

Autoritou je `../Mission Shark (CZ) (Font 1).xex`, SHA-256
`7769c9f6c422616a6654fb1403b3d0d14746972e93d66d008a13ddd4ae73bcba`.
Hra běží nativně v JavaScriptu. Prohlížeč nespouští CPU Atari, XEX, ROM ani
obraz paměti. Vývojové reference původního programu zůstávají mimo runtime.

- Všech 144 původních místností a původní znaková grafika i sprity.
- Pohyb, skoky, přikrčení, žebříky a výtahy; střelba a granáty.
- Vojáci, výsadkáři, kameny, tanky, děla, lasery, miny, bariéry a spínače.
- Původní inventář, energie, BCD skóre, minimapa, čtyři nádoby s uranem,
  umístění náloží v centru a časovaný útěk k vrtulníku.
- Původní úvodní zprávy, automatická ukázka osmi místností a závěrečný odlet.
- Původní skladba a nativně přepsaný driver efektů. Stejně jako originál
  přepíná OPTION mezi hudbou a efekty; nehrají současně.
- Rozhraní CZ/EN, klávesnice, gamepad a společný dotykový joystick portálu.

Šipky nebo WASD ovládají směr. Mezerník či Shift je FIRE; dolů + FIRE hodí
granát. O odpovídá OPTION (hudba/efekty), M vypne zvuk, P pozastaví,
R vrátí na titulek a F přepíná fullscreen. Escape ukončí misi.
Zvuk se odemkne kliknutím nebo klávesou. Přepnutí aplikace hru pozastaví.
Zachované je také původní skryté heslo této české verze: `pomoc` + Enter
na titulku. Platí po zbytek otevřené stránky.

Hra je součástí české i anglické herny:
<https://atari800.gmork.cz/hry/mission-shark/>, anglické rozhraní s `?lang=en`.

PAL VBI má přibližně 49,86 Hz; běžný herní krok čeká dvě VBI.
Jde o hratelnou verzi s porovnáním proti skutečným rutinám XEX,
**nikoli o prokázanou úplnou shodu 1:1**. Zbývá zejména souvislé dohrání
celé mise, přesné CPU/DMA časování, hardwarová fáze náhody a ověření
kolizí během rasteru. Podrobnosti a rozsah testů jsou
v `../research/mission-shark/PORTING.md`.

Sestavení ze složky projektu: `python3 tools/build_shark.py`.
Celá sada kontrol: `python3 tools/test_shark.py`.

Mission Shark / Misja © Janusz Pelc · L.K. Avalon / Zeppelin Games, 1991.
Původní obrazové, textové a zvukové prvky pocházejí z dodaného programu.
