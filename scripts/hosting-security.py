"""Generate deployment CSP hashes from the exact Vite-built HTML."""
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path

class InlineScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts, self.handlers = set(), set()
        self.in_script = False
        self.body = []
    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        for key, value in attrs:
            if key.startswith('on') and value:
                self.handlers.add(value)
        if tag == 'script' and 'src' not in attributes:
            self.in_script = True
            self.body = []
    def handle_data(self, data):
        if self.in_script:
            self.body.append(data)
    def handle_endtag(self, tag):
        if tag == 'script' and self.in_script:
            self.in_script = False
            self.scripts.add(''.join(self.body))

def hash_source(source):
    return "'sha256-" + base64.b64encode(hashlib.sha256(source.encode()).digest()).decode() + "'"

parser = InlineScripts()
for file in Path('dist').rglob('*.html'):
    parser.feed(file.read_text())
    parser.close()
if not parser.scripts or not parser.handlers:
    raise SystemExit('Build login and app HTML before generating CSP')
script_hashes = ' '.join(sorted(map(hash_source, parser.scripts)))
handler_hashes = ' '.join(sorted(map(hash_source, parser.handlers)))
csp = '; '.join([
    "default-src 'self'",
    f"script-src 'self' https://accounts.google.com/gsi/client {script_hashes} 'unsafe-hashes' {handler_hashes}",
    f"script-src-attr 'unsafe-hashes' {handler_hashes}",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https: data: blob:",
    "connect-src 'self' https://shelf-backend-ks11.onrender.com https://accounts.google.com/gsi/ https://accounts.google.com/o/fedcm/ https://api.rss2json.com https://api.openweathermap.org https://api.coingecko.com",
    "frame-src https://accounts.google.com/gsi/ https://assets.pinterest.com",
    "media-src 'self' https: blob: data:",
    "worker-src 'self' blob:",
    "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'",
    "form-action 'self' https://accounts.google.com"
])
config_file = Path('firebase.json')
config = json.loads(config_file.read_text())
headers = {
    'Content-Security-Policy': csp,
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
}
config['hosting']['headers'] = [entry for entry in config['hosting']['headers'] if entry['source'] != '**']
config['hosting']['headers'].insert(0, {'source': '**', 'headers': [{'key': key, 'value': value} for key, value in headers.items()]})
config_file.write_text(json.dumps(config, indent=2) + '\n')
print(f'Generated CSP for {len(parser.scripts)} inline scripts and {len(parser.handlers)} exact event handlers.')
