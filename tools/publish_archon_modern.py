#!/usr/bin/env python3
"""Run as root on mail.gmork.cz: prepare/finalize or update an isolated Archon release.

The manifest and archive must sit beside this script. Certbot issuance is a
separate explicit step after prepare; existing sites and certificates stay intact.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile

BASE = Path('/var/www/archon')
DOMAIN = 'archon.gmork.cz'
CONF = Path('/etc/apache2/sites-available/004-archon.gmork.cz.conf')
ENABLED = Path('/etc/apache2/sites-enabled/004-archon.gmork.cz.conf')
HOOK = Path('/etc/letsencrypt/renewal-hooks/deploy/60-archon-apache-reload')
RENEW_COMMAND = '/usr/sbin/apache2ctl configtest && /bin/systemctl reload apache2'
sha = lambda data: hashlib.sha256(data).hexdigest()

def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout.strip()

def atomic(path, data, mode=0o644):
    temporary = path.with_name(path.name + '.archon-new')
    with temporary.open('wb') as stream:
        stream.write(data.encode() if isinstance(data, str) else data)
        stream.flush()
        os.fsync(stream.fileno())
    temporary.chmod(mode)
    os.replace(temporary, path)

def existing_files():
    names = ['index.html', 'hry/archon/index.html', 'hry/archon/game.js',
             'hry/archon/style.css', 'shared/touch-joystick.js', 'shared/touch-joystick.css']
    return {name: sha((Path('/var/www/atari800') / name).read_bytes())
            for name in names if (Path('/var/www/atari800') / name).is_file()}

def configuration(tls=False):
    common = '''    ServerName archon.gmork.cz
    DocumentRoot /var/www/archon/current
    DirectoryIndex index.html
    ErrorLog ${APACHE_LOG_DIR}/archon-error.log
    CustomLog ${APACHE_LOG_DIR}/archon-access.log combined
    <Directory /var/www/archon>
        Options -Indexes -MultiViews +FollowSymLinks
        AllowOverride None
        Require all granted
    </Directory>
    AddOutputFilterByType DEFLATE text/html text/css application/javascript text/javascript application/json image/svg+xml
    <FilesMatch "\\.(html|js|css|json)$">
        ExpiresActive Off
        FileETag MTime Size
    </FilesMatch>
'''
    challenge = '''    Alias /.well-known/acme-challenge/ /var/www/archon/acme/.well-known/acme-challenge/
'''
    redirect = '''    RewriteEngine On
    RewriteCond %{REQUEST_URI} !^/\\.well-known/acme-challenge/
    RewriteRule ^ https://archon.gmork.cz%{REQUEST_URI} [R=301,L,NE]
'''
    http = '<VirtualHost *:80>\n' + common + challenge + (redirect if tls else '') + '</VirtualHost>\n'
    if not tls:
        return http
    return http + '''<VirtualHost *:443>
''' + common + '''    SSLEngine On
    SSLCertificateFile /etc/letsencrypt/live/archon.gmork.cz/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/archon.gmork.cz/privkey.pem
    Include /etc/letsencrypt/options-ssl-apache.conf
</VirtualHost>
'''

def isolate_renewal(backup):
    # The server-wide Certbot default also restarts mail. Override that inherited
    # default only for this new web certificate; retain every other certificate.
    renewal = Path('/etc/letsencrypt/renewal/archon.gmork.cz.conf')
    original = renewal.read_text()
    updated, count = re.subn(r'(?m)^renew_hook\s*=.*$', 'renew_hook = ' + RENEW_COMMAND, original)
    assert count == 1, 'Expected the inherited per-certificate renewal hook'
    saved = backup / 'archon-renewal-before-isolation.conf'
    if not saved.exists():
        atomic(saved, original, 0o600)
    atomic(renewal, updated, 0o600)
    # Retire the redundant hook from the first installation, if present.
    if HOOK.exists():
        assert 'RENEWED_LINEAGE' in HOOK.read_text() and DOMAIN in HOOK.read_text()
        os.replace(HOOK, backup / HOOK.name)
    return {'renewalHook': RENEW_COMMAND, 'renewalConfig': str(renewal)}

def validate_bundle(folder):
    manifest = json.loads((folder / 'manifest.json').read_text())
    assert manifest['kind'] == 'archon-standalone-release'
    assert manifest['domain'] == DOMAIN
    assert re.fullmatch(r'\d{8}T\d{6}Z', manifest['release'])
    assert re.fullmatch(r'[0-9a-f]{40}', manifest['commit'])
    assert manifest['archive'] == 'archon.tar.gz'
    archive = folder / manifest['archive']
    assert sha(archive.read_bytes()) == manifest['archiveSha256']
    assert archive.stat().st_size == manifest['archiveBytes']
    for name, digest in manifest['files'].items():
        path = PurePosixPath(name)
        assert not path.is_absolute() and '..' not in path.parts and str(path) == name
        assert re.fullmatch(r'[0-9a-f]{64}', digest)
    with tarfile.open(archive) as tar:
        members = tar.getmembers()
        assert len(members) == len(manifest['files'])
        assert all(m.isfile() and m.name in manifest['files'] for m in members)
        assert {m.name: sha(tar.extractfile(m).read()) for m in members} == manifest['files']
    return manifest, archive

def prepare(folder):
    manifest, archive = validate_bundle(folder)
    assert not BASE.exists(), 'First-deployment tool: /var/www/archon already exists'
    assert not CONF.exists() and not ENABLED.exists() and not ENABLED.is_symlink()
    assert not HOOK.exists()
    run('apache2ctl', 'configtest')
    backup = Path('/root/archon-backups') / manifest['release']
    backup.mkdir(parents=True, mode=0o700, exist_ok=False)
    backup.parent.chmod(0o700)
    snapshot = backup / 'apache-before.tar.gz'
    with tarfile.open(snapshot, 'w:gz', dereference=False) as tar:
        tar.add('/etc/apache2', arcname='etc/apache2')
    snapshot.chmod(0o600)
    # Read every saved regular file and verify it against the live configuration.
    with tarfile.open(snapshot) as tar:
        for member in tar.getmembers():
            if member.isfile():
                assert sha(tar.extractfile(member).read()) == sha((Path('/') / member.name).read_bytes())
    state = {'release': manifest['release'], 'commit': manifest['commit'],
             'backup': str(backup), 'backupSha256': sha(snapshot.read_bytes()),
             'backupVerified': True, 'previousSiteAbsent': True,
             'arcadeBefore': existing_files(),
             'existingCertificateSha256': sha(Path('/etc/letsencrypt/live/gmork.cz/cert.pem').read_bytes())}
    atomic(backup / 'state.json', json.dumps(state, indent=2) + '\n', 0o600)
    release = BASE / 'releases' / manifest['release']
    release.mkdir(parents=True, mode=0o755)
    with tarfile.open(archive) as tar:
        for member in tar.getmembers():
            target = release / member.name
            target.parent.mkdir(parents=True, mode=0o755, exist_ok=True)
            target.write_bytes(tar.extractfile(member).read())
            target.chmod(0o644)
    assert {p.relative_to(release).as_posix(): sha(p.read_bytes()) for p in release.rglob('*') if p.is_file()} == manifest['files']
    (BASE / 'current').symlink_to(Path('releases') / manifest['release'])
    (BASE / 'acme/.well-known/acme-challenge').mkdir(parents=True, mode=0o755)
    atomic(CONF, configuration())
    ENABLED.symlink_to(CONF)
    try:
        run('apache2ctl', 'configtest')
        run('systemctl', 'reload', 'apache2')
    except Exception:
        ENABLED.unlink()
        CONF.unlink()
        run('apache2ctl', 'configtest')
        run('systemctl', 'reload', 'apache2')
        raise
    state['phase'] = 'http-ready'
    atomic(backup / 'state.json', json.dumps(state, indent=2) + '\n', 0o600)
    print(json.dumps(state, indent=2))

def update(folder):
    manifest, archive = validate_bundle(folder)
    current = BASE / 'current'
    assert current.is_symlink()
    previous = current.resolve()
    assert previous.parent == BASE / 'releases' and previous.is_dir()
    assert not (BASE / 'releases' / manifest['release']).exists()
    run('apache2ctl', 'configtest')
    before = {p.relative_to(previous).as_posix(): sha(p.read_bytes())
              for p in sorted(previous.rglob('*')) if p.is_file()}
    backup = Path('/root/archon-backups') / manifest['release']
    backup.mkdir(mode=0o700, exist_ok=False)
    snapshot = backup / 'site-before.tar.gz'
    with tarfile.open(snapshot, 'w:gz') as tar:
        for name in before:
            tar.add(previous / name, arcname=name, recursive=False)
    snapshot.chmod(0o600)
    with tarfile.open(snapshot) as tar:
        assert {m.name: sha(tar.extractfile(m).read()) for m in tar.getmembers()} == before
    atomic(backup / 'archon-vhost.conf', CONF.read_bytes(), 0o600)
    state = {'release': manifest['release'], 'commit': manifest['commit'],
             'previousRelease': previous.name, 'previousTarget': os.readlink(current),
             'backup': str(backup), 'backupSha256': sha(snapshot.read_bytes()),
             'backupVerified': True, 'arcadeBefore': existing_files(),
             'vhostSha256': sha(CONF.read_bytes()), 'beforeFiles': before}
    atomic(backup / 'state.json', json.dumps(state, indent=2) + '\n', 0o600)
    release = BASE / 'releases' / manifest['release']
    release.mkdir(mode=0o755)
    with tarfile.open(archive) as tar:
        for member in tar.getmembers():
            target = release / member.name
            target.parent.mkdir(parents=True, mode=0o755, exist_ok=True)
            target.write_bytes(tar.extractfile(member).read())
            target.chmod(0o644)
    assert {p.relative_to(release).as_posix(): sha(p.read_bytes()) for p in release.rglob('*') if p.is_file()} == manifest['files']
    temporary = BASE / ('current.' + manifest['release'] + '.new')
    assert not temporary.exists() and not temporary.is_symlink()
    temporary.symlink_to(Path('releases') / manifest['release'])
    os.replace(temporary, current)
    try:
        assert existing_files() == state['arcadeBefore']
        assert sha(CONF.read_bytes()) == state['vhostSha256']
        assert {p.relative_to(current).as_posix(): sha(p.read_bytes()) for p in current.rglob('*') if p.is_file()} == manifest['files']
        assert json.loads((current / 'version.json').read_text())['commit'] == manifest['commit']
    except Exception:
        temporary.symlink_to(state['previousTarget'])
        os.replace(temporary, current)
        raise
    state.update(phase='content-updated', arcadeAfter=existing_files(),
                 apache=run('systemctl', 'is-active', 'apache2'))
    atomic(backup / 'state.json', json.dumps(state, indent=2) + '\n', 0o600)
    print(json.dumps({k: v for k, v in state.items() if k != 'beforeFiles'}, indent=2))

def finalize(folder):
    manifest, _ = validate_bundle(folder)
    backup = Path('/root/archon-backups') / manifest['release']
    state = json.loads((backup / 'state.json').read_text())
    assert state['phase'] == 'http-ready'
    assert (BASE / 'current').resolve() == BASE / 'releases' / manifest['release']
    cert = Path('/etc/letsencrypt/live/archon.gmork.cz/cert.pem')
    run('openssl', 'x509', '-in', str(cert), '-noout', '-checkhost', DOMAIN)
    assert DOMAIN in run('openssl', 'x509', '-in', str(cert), '-noout', '-ext', 'subjectAltName')
    previous = CONF.read_bytes()
    atomic(backup / 'archon-http.conf', previous, 0o600)
    atomic(CONF, configuration(tls=True))
    try:
        run('apache2ctl', 'configtest')
        run('systemctl', 'reload', 'apache2')
    except Exception:
        atomic(CONF, previous)
        run('apache2ctl', 'configtest')
        run('systemctl', 'reload', 'apache2')
        raise
    state.update(isolate_renewal(backup))
    assert existing_files() == state['arcadeBefore'], 'Existing arcade changed'
    assert sha(Path('/etc/letsencrypt/live/gmork.cz/cert.pem').read_bytes()) == state['existingCertificateSha256']
    state.update(phase='https-ready', arcadeAfter=existing_files(),
                 certificate=run('openssl', 'x509', '-in', str(cert), '-noout', '-subject', '-issuer', '-dates', '-ext', 'subjectAltName'),
                 apache=run('systemctl', 'is-active', 'apache2'),
                 renewalTimer=run('systemctl', 'is-active', 'certbot.timer'))
    atomic(backup / 'state.json', json.dumps(state, indent=2) + '\n', 0o600)
    print(json.dumps(state, indent=2))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('phase', choices=['prepare', 'finalize', 'update'])
    args = parser.parse_args()
    assert os.geteuid() == 0
    globals()[args.phase](Path(__file__).resolve().parent)

if __name__ == '__main__':
    main()
