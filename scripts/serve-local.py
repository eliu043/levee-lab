"""Serve the local game without mixing browser-cached files across edits."""

import argparse
from hashlib import sha256
from io import BytesIO
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


class LocalGameHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(
            re.sub(r"^/__preview/[0-9a-f]{16}/", "/", path, count=1)
        )

    def send_head(self):
        # Send the current file even when an older preview supplied a validator.
        for header in ("If-Modified-Since", "If-None-Match"):
            del self.headers[header]

        path = urlsplit(self.path).path
        if path not in ("/", "/index.html", "/island.html"):
            return super().send_head()

        directory = Path(self.directory)
        styles = sorted(directory.glob("*.css"))
        revision = sha256()
        for file in sorted(directory.glob("*.mjs")) + styles:
            revision.update(file.name.encode())
            revision.update(file.read_bytes())
        asset_root = f"/__preview/{revision.hexdigest()[:16]}/"

        entry = directory / ("index.html" if path == "/" else path[1:])
        html = entry.read_text(encoding="utf-8")
        # Relative module imports inherit this versioned path automatically.
        meta = f'<meta name="preview-assets" content="{asset_root}">'
        html = html.replace("</head>", f"{meta}</head>", 1)
        for style in styles:
            html = html.replace(f'href="{style.name}', f'href="{asset_root}{style.name}')

        payload = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        return BytesIO(payload)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    directory = Path(__file__).resolve().parents[1] / "dist"
    handler = partial(LocalGameHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Levee Lab is available at http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
