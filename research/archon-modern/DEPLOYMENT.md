# Samostatný web archon.gmork.cz

Moderní edice se publikuje do kořene vlastní domény, odděleně od portálu a klasického Archonu. Balíček obsahuje pouze veřejné statické soubory a vlastní kopii sdíleného touch ovládání. Původní XEX, výzkumné podklady a zdrojové atlasy se nepublikují.

1. Spusť build a šest sad `test-archon-modern-*.mjs` uvedených v README, commitni a pushni zdroje.
2. `python3 tools/package_archon_modern.py --output /private/tmp/archon-release-ID --release ID --commit FULL_SHA` vytvoří ověřený archiv a manifest. ID má UTC formát `YYYYmmddTHHMMSSZ`.
3. Archiv, manifest a `tools/publish_archon_modern.py` zkopíruj do soukromého `/root/archon-deploy/ID/` na `mail.gmork.cz`.
4. `python3 publish_archon_modern.py prepare` je nástroj **prvního nasazení**. Odmítá přepsat již existující Archon. Nejprve uloží a ověří zálohu Apache v `/root/archon-backups/ID/`, potom rozbalí přesný manifest do `/var/www/archon/releases/ID/`, nastaví `current` a přidá samostatný HTTP vhost. Konfigurace se kontroluje před graceful reloadem.
5. Vystav samostatný certifikát pomocí `certbot certonly --webroot -w /var/www/archon/acme -d archon.gmork.cz --cert-name archon.gmork.cz --non-interactive --keep-until-expiring`. Neměň společný certifikát `gmork.cz`.
6. `python3 publish_archon_modern.py finalize` přidá HTTPS a přesměrování z HTTP s výjimkou ACME. Kontroluje původní certifikát a vybrané soubory portálu. U nového certifikátu přepíše zděděný globální obnovovací hook tak, aby reloadoval pouze Apache; globální výchozí nastavení a ostatní certifikáty nemění.
7. `python3 tools/verify_archon_modern.py --manifest /private/tmp/archon-release-ID/manifest.json --output /private/tmp/archon-release-ID/public-verification.json` ověří veřejně HTTPS, redirect, přesné SHA-256 všech souborů manifestu, MIME a Range hudby. Volitelný `--ipv4` oddělí IPv4 kontrolu od kontroly DNS AAAA. V prohlížeči ověř obě jazykové verze a start hry. Ověř také výchozí portál a `certbot renew --cert-name archon.gmork.cz --dry-run`. Zapiš skutečný výsledek do release JSON a pushni záznam.

Apache používá `/etc/apache2/sites-available/004-archon.gmork.cz.conf`, samostatné access/error logy a nezávislý certifikát. `version.json` ukazuje nasazený zdrojový commit. Každý release je neměnný; další aktualizace mají dostat nové ID a atomicky přepnout `current` až po kontrole inventáře. Při první instalaci je možné vypnout jen nový vhost a reloadovat Apache; existující portál ani jeho konfigurace se nepřepisují. Zálohy a předchozí release se automaticky nemažou.
