#!/usr/bin/env python3
"""Verify the public standalone release against its private local manifest."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import socket
import time
from urllib.request import Request, build_opener, HTTPRedirectHandler, urlopen
from urllib.error import HTTPError

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--ipv4', action='store_true', help='Verify IPv4 independently of DNS AAAA records')
    args = parser.parse_args()
    if args.ipv4:
        resolve = socket.getaddrinfo
        def ipv4_address(host, port, family=0, type=0, proto=0, flags=0):
            return resolve(host, port, socket.AF_INET if host == 'archon.gmork.cz' else family, type, proto, flags)
        socket.getaddrinfo = ipv4_address
    manifest = json.loads(args.manifest.read_text())
    base = 'https://archon.gmork.cz/'
    def check(item):
        name, expected = item
        with urlopen(base + name + '?verify=' + manifest['release'], timeout=30) as response:
            data = response.read()
            digest = hashlib.sha256(data).hexdigest()
            assert response.status == 200 and digest == expected, name
            mime = response.headers.get_content_type()
            desired = {'.html': ['text/html'], '.js': ['text/javascript', 'application/javascript'],
                       '.css': ['text/css'], '.json': ['application/json'], '.png': ['image/png'],
                       '.svg': ['image/svg+xml'], '.mp3': ['audio/mpeg']}.get(Path(name).suffix)
            assert desired is None or mime in desired, (name, mime)
        time.sleep(.1)
        return {'file': name, 'sha256': digest, 'bytes': len(data), 'mime': mime}
    with ThreadPoolExecutor(max_workers=3) as pool:
        files = list(pool.map(check, manifest['files'].items()))
    with urlopen(base + 'version.json', timeout=30) as response:
        assert json.load(response) == {'release': manifest['release'], 'commit': manifest['commit'], 'site': 'archon.gmork.cz'}
    pages = {}
    for language in ['', '?lang=en']:
        with urlopen(base + language, timeout=30) as response:
            assert hashlib.sha256(response.read()).hexdigest() == manifest['files']['index.html']
            pages[language or 'cs'] = response.status
    redirect = None
    try:
        build_opener(NoRedirect()).open('http://archon.gmork.cz/?lang=en', timeout=30)
    except HTTPError as error:
        assert error.code == 301 and error.headers['Location'] == base + '?lang=en'
        redirect = {'status': error.code, 'location': error.headers['Location']}
    assert redirect
    ranges = []
    for track in ['title', 'result']:
        request = Request(base + f'runtime/assets/audio/{track}.mp3', headers={'Range': 'bytes=0-15'})
        with urlopen(request, timeout=30) as response:
            assert response.status == 206 and len(response.read()) == 16
            assert response.headers['Content-Range'].startswith('bytes 0-15/')
            ranges.append({'track': track, 'status': 206, 'range': response.headers['Content-Range']})
    checks = {}
    for name in ['assets/', 'manifest.json', 'publish_archon_modern.py', 'runtime-provenance.json']:
        try:
            urlopen(base + name, timeout=30)
            raise AssertionError('Unexpected public path: ' + name)
        except HTTPError as error:
            assert error.code in [403, 404], (name, error.code)
            checks[name] = error.code
    result = {'url': base, 'release': manifest['release'], 'commit': manifest['commit'],
              'tlsValidated': True, 'networkFamily': 'IPv4' if args.ipv4 else 'system default',
              'filesVerified': len(files), 'publicBytes': sum(f['bytes'] for f in files),
              'pages': pages, 'httpRedirect': redirect, 'audioRanges': ranges,
              'privatePathsUnavailable': checks, 'files': files}
    args.output.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({key: value for key, value in result.items() if key != 'files'}, indent=2))

if __name__ == '__main__':
    main()
