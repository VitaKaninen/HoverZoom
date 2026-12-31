"""Static file server for the Hover Zoom test page, with two additions:

    ?slow=<seconds>    delay that response by that many seconds (capped at 20)
    ?csp=<policy>      send that Content-Security-Policy on the response
    /rotate.php        a forum's "random image" endpoint: what it returns depends on
                       the query, so dropping the query asks a different question
    /counted?g=N       a gallery whose picture count is set by /counted-set?g=N&n=22 (no g: every one); default 16;
                       ?rest=1 puts only the first 10 in its HTML, the rest mounted by script at the bottom
    /skip-gallery?s=X&n=60&line=2000  a gallery of n 2 MB originals on one shared line of that many KB/s (door-skip.html)
    /many/x.jpg?mb=N&line=K  a picture padded to N MB, sent over ONE line of K KB/s that every such download shares;
                       fetch()ed instead of loaded as an <img> it is a 403 (a hotlink-protected host), a Range gets its slice at once
    Range: bytes=a-b   answered with 206, as an image CDN does (the duplicate check's ranged GET)
    /big/<name>.mp4    letterbox.mp4 padded with a `free` box to ?mb=N (default 20) MB, Range-aware;
                       ?cap=K caps each response at K KB/s (a per-download cap); ?one=1 answers 429
                       while another request for the same path is in flight (a site refusing pieces)

`python -m http.server` cannot stall a response, and without stalling one there is no
way to see the resolve spinner locally: every probe against localhost finishes in
single-digit milliseconds, well under the 150 ms delay before the spinner shows. The
reported symptom this reproduces is a hover that appears to do nothing for seconds,
then works instantly a while later once the probe has quietly finished and cached.

/rotate.php is the rotating-banner shape, reported 2026-09-03 as "hovering the 1200x125
banner gives me the 600x600 sidebar picture". The query is the REQUEST, not a resize:
/rotate.php?loc=header is the masthead, and bare /rotate.php is the site's general random
picture. The generic query-strip rule turned the first into the second and the preview
became an unrelated image -- and a consistent one, so no later check could catch it.

It is deterministic on the query rather than actually random, because a test has to be able
to assert which picture came back. Real rotators also vary per request; that variation is
NOT what makes the bug, and assuming it was cost a round: measured in Chrome, a second load
of a url the document already displays does not hit the network at all, no-store or not.

    python test-server.py            # http://localhost:8899/test-page.html
"""

import os
import struct
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

# Honour $PORT so two sessions can run their own copy side by side; the documented
# `python test-server.py` still lands on 8899.
PORT = int(os.environ.get("PORT") or 8899)


# Two shapes that are nothing alike (9.6:1 against 1:1), so a preview built from one is
# obviously not the other -- the bug is an unrelated picture, not a wrong size.
BANNER = "banner-1200x125.jpg"
GENERAL = "sidebar-600x600.jpg"


BIG_LOCK = threading.Lock()
BIG_LIVE = {}
FLAKY = {}        # /many/ path + query -> refusals given so far (?fails=N)


LINE_LOCK = threading.Lock()
LINE = {"at": 0.0}      # when the shared slow line is next free

COUNTED = {}      # /counted gallery -> its picture count ("" = the default for all)
COUNTED_READS = []


class SlowHandler(SimpleHTTPRequestHandler):
    def serve_counted(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        g = q.get("g", [""])[0]
        if u.path == "/counted-set":
            if not g:
                COUNTED.clear()
            COUNTED[g] = int(q["n"][0])
            body = b"ok"
        elif u.path == "/counted-reads":        # which galleries were asked for since the last call (f = in a frame)
            body = " ".join(COUNTED_READS).encode()
            COUNTED_READS.clear()
        else:
            COUNTED_READS.append(g + ("f" if self.headers.get("Sec-Fetch-Dest") == "iframe" else ""))
            n = COUNTED.get(g, COUNTED.get("", 16))
            html = min(n, 10) if q.get("rest") else n
            tile = '<div class="tile"><img src="/many/ct%s-%d.jpg?w=800&amp;h=600" width="200" height="150"></div>'
            with open("test-pages/counted.html", encoding="utf-8") as fh:
                page = fh.read()
            page = page.replace("<!--TILES-->", "".join(tile % (g, i + 1) for i in range(html)))
            body = page.replace("{{G}}", g).replace("{{N}}", str(n)).replace("{{MADE}}", str(html)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def serve_skip(self):
        q = parse_qs(urlparse(self.path).query)
        n, line, s = int(q.get("n", ["60"])[0]), q.get("line", ["2000"])[0], q.get("s", ["1"])[0]
        item = ('<div class="item"><a href="/many/sk{s}-{i}.jpg?w=1600&amp;h=1200&amp;mb=2&amp;line={line}">'
                '<img src="/many/sk{s}-{i}.jpg?w=300&amp;h=225" width="300" height="225"></a></div>')
        if q.get("big"):       # 45 MP originals, no slow line (door-skip.html?big)
            item = item.replace("w=1600&amp;h=1200&amp;mb=2&amp;line={line}", "w=8190&amp;h=5460")
        body = ("<!doctype html><!-- light-ok: a fixture --><meta charset=utf-8><title>A long gallery</title><div class=grid>" +
                "".join(item.format(s=s, i=i + 1, line=line) for i in range(n)) + "</div>").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/skip-gallery":
            return self.serve_skip()
        if urlparse(self.path).path.startswith("/counted"):
            return self.serve_counted()
        if urlparse(self.path).path.startswith("/limited/"):
            return self.serve_limited()
        if urlparse(self.path).path == "/rotate.php":
            return self.serve_rotating()
        if urlparse(self.path).path.startswith("/many/"):
            return self.serve_many()
        if urlparse(self.path).path.startswith("/big/"):
            return self.serve_big()
        if self.headers.get("Range", "").startswith("bytes="):
            return self.serve_range()
        return SimpleHTTPRequestHandler.do_GET(self)

    def serve_big(self):
        q = parse_qs(urlparse(self.path).query)
        path = urlparse(self.path).path
        mb = float(q.get("mb", ["20"])[0])
        cap = float(q.get("cap", ["0"])[0]) * 1024
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "test-images", "letterbox.mp4"), "rb") as fh:
            head = fh.read()
        size = max(len(head) + 8, int(mb * 1048576))
        pad = size - len(head)
        body_head = head + struct.pack(">I", pad) + b"free"
        with BIG_LOCK:
            busy = BIG_LIVE.get(path, 0)
            if q.get("one") and busy:
                self.send_response(429)
                self.send_header("Retry-After", "60")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            BIG_LIVE[path] = busy + 1
        try:
            start, end = 0, size - 1
            rng = self.headers.get("Range", "")
            if rng.startswith("bytes="):
                a, _, b = rng[6:].partition("-")
                start = int(a or 0)
                end = min(int(b) if b else size - 1, size - 1)
                self.send_response(206)
                self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
            else:
                self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
            pos, step = start, 65536
            while pos <= end:
                n = min(step, end - pos + 1)
                chunk = bytearray(n)
                lo = max(pos, 0)
                if lo < len(body_head):
                    part = body_head[lo:min(len(body_head), pos + n)]
                    chunk[0:len(part)] = part
                self.wfile.write(bytes(chunk))
                pos += n
                if cap:
                    time.sleep(n / cap)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        finally:
            with BIG_LOCK:
                BIG_LIVE[path] -= 1

    def serve_range(self):
        # A single "bytes=a-b" range answered with 206, as an image CDN does. ?slow= applies: a <video> only ever asks for ranges.
        self.delay()
        path = self.translate_path(self.path)
        if not os.path.isfile(path):
            return SimpleHTTPRequestHandler.do_GET(self)
        size = os.path.getsize(path)
        a, _, b = self.headers["Range"][6:].partition("-")
        try:
            start = int(a or 0)
            end = min(int(b) if b else size - 1, size - 1)
        except ValueError:
            return SimpleHTTPRequestHandler.do_GET(self)
        with open(path, "rb") as fh:
            fh.seek(start)
            body = fh.read(max(0, end - start + 1))
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # Anything under /limited/ is refused as a rate-limiting CDN refuses it: 429 with Retry-After.
    def serve_limited(self, head=False):
        body = b"Too Many Requests"
        self.send_response(429)
        self.send_header("Retry-After", "120")
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def do_HEAD(self):
        if urlparse(self.path).path.startswith("/limited/"):
            return self.serve_limited(head=True)
        if urlparse(self.path).path == "/rotate.php":
            return self.serve_rotating(head=True)
        return SimpleHTTPRequestHandler.do_HEAD(self)

    # /many/<name>.jpg is a 200x150 picture drawn from the name: a gallery of distinct pictures (the
    # duplicate check compares bytes, so one file under many paths would fold into one).
    def serve_many(self):
        import hashlib
        import io
        from PIL import Image, ImageDraw
        import time
        from urllib.parse import parse_qs
        name = urlparse(self.path).path
        q = parse_qs(urlparse(self.path).query)     # ?w=&h= its size (default 200x150), ?slow= seconds before answering
        w, h = int(q.get("w", ["200"])[0]), int(q.get("h", ["150"])[0])
        if q.get("slow"):
            time.sleep(min(float(q["slow"][0]), 20.0))
        with BIG_LOCK:      # ?fails=N: the first N requests get a 503, then the picture (a server having a bad patch)
            n = FLAKY.get(self.path, 0)
            refuse = n < int(q.get("fails", ["0"])[0])
            FLAKY[self.path] = n + 1
        if refuse:
            self.send_response(503)
            self.send_header("Content-Length", "0")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        seed = hashlib.md5(name.encode("utf-8")).digest()
        im = Image.new("RGB", (w, h), (seed[0], seed[1], seed[2]))
        d = ImageDraw.Draw(im)
        for i in range(6):
            x, y = seed[3 + i] % max(1, w - 20), seed[9 + i] % max(1, h - 20)
            d.rectangle([x, y, x + 20 + seed[i] % 40, y + 20], fill=(seed[i + 4], seed[i + 2], seed[i]))
        d.text((8, 8), name.rsplit("/", 1)[-1], fill=(255, 255, 255))
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=80)
        body = buf.getvalue()
        if q.get("line"):
            return self.serve_line(body, float(q["mb"][0]), float(q["line"][0]) * 1024)
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "max-age=600")     # cached like a real site's thumbnails
        self.end_headers()
        self.wfile.write(body)

    def serve_line(self, body, mb, rate):
        size = max(len(body), int(mb * 1048576))
        rng = self.headers.get("Range", "")
        if rng.startswith("bytes=0-"):
            n = int(rng[8:] or 0) + 1
            self.send_response(206)
            self.send_header("Content-Range", "bytes 0-%d/%d" % (n - 1, size))
            self.send_header("Content-Length", str(n))
            self.end_headers()
            self.wfile.write((body + bytes(n))[:n])
            return
        if self.headers.get("Sec-Fetch-Dest", "image") != "image":
            self.send_response(403)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "max-age=600")
        self.end_headers()
        out = body[:-2] + bytes(size - len(body)) + body[-2:]     # the header first: the browser knows the picture's size early
        try:
            for i in range(0, len(out), 32768):
                chunk = out[i:i + 32768]
                with LINE_LOCK:
                    now = time.time()
                    LINE["at"] = max(now, LINE["at"]) + len(chunk) / rate
                    wait = LINE["at"] - now
                time.sleep(max(0, wait))
                self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def serve_rotating(self, head=False):
        name = BANNER if urlparse(self.path).query else GENERAL
        with open(os.path.join("test-images", name), "rb") as fh:
            body = fh.read()
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def end_headers(self):
        # ?csp=<policy> puts that policy on the response, so one fixture serves both the
        # control and the test. Only a real response header can do this -- a <meta> CSP
        # is applied late enough that early image loads slip past it.
        params = parse_qs(urlparse(self.path).query)
        policy = params.get("csp", [""])[0]
        if policy:
            self.send_header("Content-Security-Policy", policy)
        SimpleHTTPRequestHandler.end_headers(self)

    def send_head(self):
        # translate_path() already drops the query, so the delay is purely advisory
        # and the same file can be served fast and slow from the one fixture.
        self.delay()
        return SimpleHTTPRequestHandler.send_head(self)

    def delay(self):
        params = parse_qs(urlparse(self.path).query)
        try:
            d = min(float(params.get("slow", ["0"])[0]), 20.0)
        except ValueError:
            d = 0.0
        if d > 0:
            time.sleep(d)

    def log_message(self, fmt, *args):
        pass


def main():
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    print("serving http://localhost:%d/test-page.html" % PORT)
    # Threading matters here: a single-threaded server would let one ?slow= request
    # block every other fixture on the page.
    ThreadingHTTPServer(("127.0.0.1", PORT), SlowHandler).serve_forever()


if __name__ == "__main__":
    main()
