"""Serve only a disposable frontend build and synthetic profile API on loopback."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import sleep

TOKEN = 'fixture-token-not-a-credential'
PROFILE = {'id': 'fixture-0001', 'name': 'Synthetic Borrower', 'username': 'fixture-reader', 'bio': 'Local regression fixture'}


class Handler(SimpleHTTPRequestHandler):
    def reply(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith('/u/'):
            self.path = '/index.html'
            return super().do_GET()
        if self.path.startswith('/api/users/profile/'):
            sleep(0.3)
            username = self.path.rsplit('/', 1)[-1]
            if username == 'fixture-reader':
                return self.reply(200, {'user': PROFILE, 'friendshipStatus': 'none'})
            if username == 'fixture-missing':
                return self.reply(404, {'error': 'Not found'})
            return self.reply(500, {'error': 'Synthetic failure'})
        if self.path.startswith('/api/'):
            return self.reply(404, {'error': 'Not a fixture endpoint'})
        return super().do_GET()

    def do_POST(self):
        # Never call a real API. Only accept the deliberately fake credential.
        if self.path != '/api/friends/request' or self.headers.get('Authorization') != f'Bearer {TOKEN}':
            return self.reply(403, {'error': 'Not a fixture request'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length > 1000:
                return self.reply(400, {'error': 'Invalid fixture body'})
            data = json.loads(self.rfile.read(length))
        except (ValueError, TypeError):
            return self.reply(400, {'error': 'Invalid fixture body'})
        return self.reply(200 if data.get('friendId') == PROFILE['id'] else 400, {'synthetic': True})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--port', type=int, required=True)
    args = parser.parse_args()
    if not (args.directory / 'index.html').is_file():
        parser.error('Use a disposable frontend build directory')
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=str(args.directory)))
    print(f'Synthetic profile fixture at http://127.0.0.1:{args.port}/profile-lifecycle.html', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
