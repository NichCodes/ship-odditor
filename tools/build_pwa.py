"""Package app/ship-odditor.html as an installable, offline-capable PWA in docs/ (deployed to Vercel by
.github/workflows/deploy.yml, and served at https://nich.codes/odditor/).

Usage:  python3 tools/build_pwa.py
Output: docs/  index.html, manifest.webmanifest, sw.js, version.json, sitemap.xml, data.json, targeted/<ship>/<0-2>.json,
               icons/*.webp, app-icons/*.png, fonts/*, launch/*.png, screenshots/*.png
               (docs/ is generated and not tracked by git)
Re-run after editing app/ship-odditor.html, app/data.json, or the icons (tools/update_data.sh runs it for you).
The service-worker cache version is a hash of every file, so installed copies pick up a new build by themselves.
"""
import base64, datetime, hashlib, json, os, re, shutil, struct, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # repo root
SRC = os.path.join(ROOT, "app", "ship-odditor.html")
SITE = os.path.join(ROOT, "app")
OUT = os.path.join(ROOT, "docs")
os.makedirs(OUT, exist_ok=True)
data = json.load(open(os.path.join(SITE, "data.json")))

page = open(SRC, encoding="utf-8").read()
cut = page.index("</style>") + len("</style>")
head_part, body_part = page[:cut], page[cut:]

# app/ship-odditor.html is the page body (styles, markup, script); the build wraps it in the document skeleton.
skeleton_css = """<style>
:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
body{margin:0} img{max-width:100%} [hidden]{display:none!important}
</style>"""
# Rich link previews (iMessage, Discord, Slack, social sites) need absolute URLs, so they point at the live site
SITE_URL = "https://nich.codes/odditor/"
SHARE_TITLE = "Ship Odditor: Egg Inc. Mission Drop Calculator"
SHARE_DESC = ("Drop odds for every Egg, Inc. ship, mission length, target, and star level, measured from player-logged "
              "missions. Adjusts to your research, simulates rewards, and works offline.")
# Structured data (schema.org) so search engines know this is a free web app about Egg, Inc.
STRUCTURED = {
    "@context": "https://schema.org", "@type": "WebApplication",
    "name": "Ship Odditor", "alternateName": "Egg Inc. Mission Drop Calculator",
    "url": SITE_URL, "description": SHARE_DESC, "image": SITE_URL + "app-icons/icon-512.png",
    "applicationCategory": "GameApplication", "operatingSystem": "Any", "browserRequirements": "Requires JavaScript",
    "inLanguage": "en", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
    "about": {"@type": "VideoGame", "name": "Egg, Inc."},
    "author": {"@type": "Person", "name": "NichCodes", "url": "https://nich.codes/"},
    "license": "https://opensource.org/licenses/MIT",
    "codeRepository": "https://github.com/NichCodes/ship-odditor",
}
# data.json is fetched by the page's script, at the end of the page: preloading starts it while the page still arrives
# (crossorigin, so the preload's credentials mode matches fetch()'s default and the download is reused)
pwa_head = """<link rel="preload" href="data.json" as="fetch" crossorigin>
<meta name="description" content="%(desc)s">
<meta name="theme-color" content="#f3f5f8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0f141b" media="(prefers-color-scheme: dark)">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="app-icons/favicon-light-64.png" media="(prefers-color-scheme: light)">
<link rel="icon" type="image/png" href="app-icons/favicon-dark-64.png" media="(prefers-color-scheme: dark)">
<link rel="apple-touch-icon" href="app-icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Ship Odditor">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="canonical" href="%(url)s">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ship Odditor">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:url" content="%(url)s">
<meta property="og:image" content="%(url)sapp-icons/icon-512.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="512">
<meta property="og:image:height" content="512">
<meta property="og:image:alt" content="Ship Odditor app icon: three nested eggs in blue, purple, and orange">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="%(title)s">
<meta name="twitter:description" content="%(desc)s">
<meta name="twitter:image" content="%(url)sapp-icons/icon-512.png">
<meta name="application-name" content="Ship Odditor">
<meta name="author" content="NichCodes">
<meta name="robots" content="index, follow, max-image-preview:large">
<script type="application/ld+json">%(ld)s</script>""" % {"url": SITE_URL, "title": SHARE_TITLE, "desc": SHARE_DESC, "ld": json.dumps(STRUCTURED, separators=(",", ":"))}
# iOS launch screens (tools/make_launch_screens.py): iOS shows the one whose media query matches the device exactly,
# instead of a white screen while the installed app starts. Named by the portrait size in CSS pixels, so device-width
# and device-height are the same in either orientation.
LAUNCH = os.path.join(SITE, "launch")
for f in sorted(os.listdir(LAUNCH)) if os.path.isdir(LAUNCH) else []:
    m = re.fullmatch(r"ios-(\d+)x(\d+)@(\d)-(portrait|landscape)\.png", f)
    if m: pwa_head += ('\n<link rel="apple-touch-startup-image" media="screen and (device-width: %spx) and (device-height: %spx) and '
                       '(-webkit-device-pixel-ratio: %s) and (orientation: %s)" href="launch/%s">' % (*m.groups(), f))
# App version (from package.json) shown in the page footer and recorded in version.json
APP_VERSION = json.load(open(os.path.join(ROOT, "package.json")))["version"]
body_part = body_part.replace("__APP_VERSION__", APP_VERSION)
# The targeted files there are ("<ship>/<mission index>"), so the page can start downloading a saved target's early
TGT_SRC = os.path.join(SITE, "targeted")
TARGETED = sorted(f"{s}/{f[:-5]}" for s in os.listdir(TGT_SRC) if os.path.isdir(os.path.join(TGT_SRC, s))
                  for f in os.listdir(os.path.join(TGT_SRC, s)) if f.endswith(".json"))
body_part = body_part.replace("__TARGETED_FILES__", json.dumps(TARGETED))
# Minify the page's CSS and script with esbuild (a dev dependency: run npm ci first). With no --format, esbuild
# treats the code as a classic script and keeps top-level names, which the tests rely on (state, render(), level()
# and friends); don't add --format or --bundle. UTF-8 text stays as is rather than \u escapes.
ESBUILD = os.path.join(ROOT, "node_modules", ".bin", "esbuild")
if not os.path.exists(ESBUILD):
    sys.exit("build_pwa.py: esbuild not found; run npm ci first")
def minified(code, loader):
    return subprocess.run([ESBUILD, "--loader=" + loader, "--minify", "--charset=utf8", "--log-level=warning"],
                          input=code, stdout=subprocess.PIPE, text=True, check=True).stdout.strip()
head_part = re.sub(r"<style>(.*?)</style>", lambda m: "<style>" + minified(m[1], "css") + "</style>", head_part, flags=re.S)
body_part = re.sub(r"<script>(.*?)</script>", lambda m: "<script>" + minified(m[1], "js") + "</script>", body_part, flags=re.S)
html = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        + pwa_head + "\n" + skeleton_css + "\n" + head_part + "\n</head>\n<body>" + body_part + "\n</body>\n</html>\n")
# Content Security Policy (a meta tag, since it needs this build's script hashes; vercel.json adds a few header-only rules). Everything comes from this site;
# the inline scripts are allowed by their hashes, so nothing injected could run. Inline style attributes stay
# allowed (the page builds some markup with style="").
hashes = " ".join("'sha256-%s'" % base64.b64encode(hashlib.sha256(m.encode("utf-8")).digest()).decode()
                  for m in re.findall(r"<script>(.*?)</script>", html, re.S))
csp = ("default-src 'self'; script-src 'self' " + hashes + "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
       "font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; "
       "form-action 'none'")
html = html.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="%s">\n' % csp, 1)
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(html)

# Data and item/ship icons
# Data: app/ keeps readable JSON for people; the site gets it minified (about 20% smaller, and parsed faster)
def minify(src, dst):
    with open(src) as fh: obj = json.load(fh)
    with open(dst, "w") as fh: json.dump(obj, fh, separators=(",", ":"))
minify(os.path.join(SITE, "data.json"), os.path.join(OUT, "data.json"))
# Targeted counts live in targeted/<ship>/<mission index>.json. Earlier builds kept shares in targets/<ship>.json and
# then counts in targeted/<ship>.json; a page still running one of those (after a newer service worker takes over) must
# get "not found" rather than misread the files, so each format has had its own path.
for d in ("targets", "targeted"):
    if os.path.isdir(os.path.join(OUT, d)): shutil.rmtree(os.path.join(OUT, d))
for t in TARGETED:
    os.makedirs(os.path.join(OUT, "targeted", os.path.dirname(t)), exist_ok=True)
    minify(os.path.join(TGT_SRC, t + ".json"), os.path.join(OUT, "targeted", t + ".json"))
if os.path.isdir(os.path.join(OUT, "icons")): shutil.rmtree(os.path.join(OUT, "icons"))
shutil.copytree(os.path.join(SITE, "icons"), os.path.join(OUT, "icons"))
if os.path.isdir(os.path.join(OUT, "app-icons")): shutil.rmtree(os.path.join(OUT, "app-icons"))
shutil.copytree(os.path.join(SITE, "app-icons"), os.path.join(OUT, "app-icons"))
if os.path.isdir(os.path.join(OUT, "fonts")): shutil.rmtree(os.path.join(OUT, "fonts"))
shutil.copytree(os.path.join(SITE, "fonts"), os.path.join(OUT, "fonts"))  # self-hosted fonts and their licences
# Launch screens and install-dialog screenshots: fetched only by the system when installing, so they aren't precached
for d in ("launch", "screenshots"):
    if os.path.isdir(os.path.join(OUT, d)): shutil.rmtree(os.path.join(OUT, d))
    if os.path.isdir(os.path.join(SITE, d)): shutil.copytree(os.path.join(SITE, d), os.path.join(OUT, d))
# A one-page sitemap, for submitting the site in Google Search Console / Bing Webmaster Tools
open(os.path.join(OUT, "sitemap.xml"), "w").write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    f'  <url><loc>{SITE_URL}</loc><lastmod>{datetime.date.today().isoformat()}</lastmod></url>\n</urlset>\n')

# Home-screen shortcuts (long-press the app icon, or right-click it on a desktop): the newest ships' extended missions,
# from the data, so a new ship gets one by itself, and the simulator. A link code that stops after the ship and length
# (its place in the list in base 36, then 2 for extended) leaves everything else as you had it (see linkCode in the page).
shortcuts = [{"name": f"{s['name']} · Extended", "short_name": s["name"], "url": "./#%s2" % "0123456789abcdefghijklmnopqrstuvwxyz"[i],
              "icons": [{"src": "icons/" + s["icon"], "sizes": "128x128", "type": "image/webp"}]}
             for i, s in reversed([(i, s) for i, s in enumerate(data["ships"]) if s["ftl"]][-3:])]
shortcuts.append({"name": "Mission Reward Simulator", "short_name": "Simulator", "url": "./#sim",
                  "icons": [{"src": "app-icons/icon-192.png", "sizes": "192x192", "type": "image/png"}]})
# Screenshots for the richer install dialog (Chrome, Edge), made by tools/make_screenshots.js with their labels;
# each one's size is read from its PNG header
def png_size(path):
    with open(path, "rb") as fh: return struct.unpack(">II", fh.read(24)[16:24])
shots = os.path.join(SITE, "screenshots", "screenshots.json")
screenshots = [{"src": "screenshots/" + s["file"], "sizes": "%dx%d" % png_size(os.path.join(SITE, "screenshots", s["file"])),
                "type": "image/png", "form_factor": s["form_factor"], "label": s["label"]}
               for s in (json.load(open(shots)) if os.path.exists(shots) else [])]

manifest = {
    "name": "Ship Odditor",
    "short_name": "Ship Odditor",
    "description": SHARE_DESC,
    "id": "./",
    "start_url": "./",
    "scope": "./",
    "display": "standalone",
    "orientation": "any",
    "background_color": "#0f1a2c",
    "theme_color": "#0f1a2c",
    "categories": ["games", "utilities"],
    # A shortcut or link opened while the app is open goes to the open window instead of a second one
    "launch_handler": {"client_mode": ["navigate-existing", "auto"]},
    "lang": "en",
    "dir": "ltr",
    "icons": [
        {"src": "app-icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "app-icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "app-icons/maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
        {"src": "app-icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
    "shortcuts": shortcuts,
    "screenshots": screenshots,
}
open(os.path.join(OUT, "manifest.webmanifest"), "w").write(json.dumps(manifest, indent=2))

# Service worker: precache everything; the version is a hash of the files so updates roll out
files = ["./", "index.html", "manifest.webmanifest", "data.json"]
files += ["targeted/" + t + ".json" for t in TARGETED]  # so targets work offline
files += ["icons/" + f for f in sorted(os.listdir(os.path.join(OUT, "icons")))]
files += ["app-icons/" + f for f in sorted(os.listdir(os.path.join(OUT, "app-icons")))]
files += ["fonts/" + f for f in sorted(os.listdir(os.path.join(OUT, "fonts"))) if f.endswith(".woff2")]
# Each file's hash, so an update only downloads what changed ("./" is index.html)
file_hash = {f: hashlib.sha256(open(os.path.join(OUT, f if f != "./" else "index.html"), "rb").read()).hexdigest()[:16]
             for f in files}
version = hashlib.sha256(json.dumps(file_hash).encode()).hexdigest()[:12]  # names too, so a rename is a new version
# What this build contains. The deploy workflow compares the live copy with the current commit and upstream data
# to skip scheduled runs that would change nothing. Not precached: it's only read over the network.
data_date = data["dataUpdated"]
open(os.path.join(OUT, "version.json"), "w").write(json.dumps({
    "app": APP_VERSION, "build": version, "data": data_date,
    # GitHub Actions (production) sets GITHUB_SHA; Vercel's own builds (branch previews) set VERCEL_GIT_COMMIT_SHA
    "commit": os.environ.get("GITHUB_SHA") or os.environ.get("VERCEL_GIT_COMMIT_SHA", ""),
    "upstream": os.environ.get("UPSTREAM_COMMIT", ""),
}, indent=2) + "\n")
sw = """/* Ship Odditor service worker. Generated by build_pwa.py; version changes whenever any file changes. */
const VERSION = "%s";
const CACHE = "ship-odditor-" + VERSION;
const PRECACHE = %s;  // file: first 16 hex digits of its SHA-256
const HASHES = "sw-hashes.json";  // each cache also keeps the PRECACHE it was built from

const hash = async res => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await res.clone().arrayBuffer()))]
  .slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
// Install: build the new version's cache. A file whose content is unchanged is copied from an earlier cache, so an
// update only downloads what changed. Anything else is checked with the server ("no-cache": a copy the page just
// loaded costs a 304, while a stale one from the previous deploy is replaced) and must match its hash, so a
// download that catches a deploy half-way fails rather than mixing versions. If any file fails, e.g. offline, the
// install fails and the current version stays in charge; files already checked are kept for the next try.
// A download that stalls fails the install too: 45 s with no file finishing, or the page asking (an install it has seen
// running for minutes). An iPhone suspends the whole app in the background, network and all, and an install that never
// ended held every later update check behind it, so the app kept its old version until it was force-quit (owner, Dec
// 2026). The install is raced against that watchdog: in WebKit an aborted download inside an install event never settles
// (iOS 27.2 Simulator, Dec 2026), so aborting alone would leave the install hanging just the same.
const STALL_MS = 45000;
let stop = null;  // fails this install
self.addEventListener("install", e => {
  const ctl = new AbortController(); let stall = 0, fail;
  const stalled = new Promise((_, rej) => { fail = rej; });
  stop = why => { ctl.abort(); fail(new Error(why)); };
  const alive = () => { clearTimeout(stall); stall = setTimeout(() => stop("downloads stalled"), STALL_MS); };
  alive();
  e.waitUntil(Promise.race([stalled, (async () => {
    const cache = await caches.open(CACHE);
    // Earlier caches with the hashes they were built from (an older build's cache has none: its files are hashed)
    const old = await Promise.all((await caches.keys())
      .filter(k => k.startsWith("ship-odditor-") && k !== CACHE)
      .map(async k => { const c = await caches.open(k), m = await c.match(HASHES); return [c, m ? await m.json().catch(() => null) : null]; }));
    const downloads = {};  // by hash, so identical files ("./" and index.html) download once
    await Promise.all(Object.entries(PRECACHE).map(async ([url, want]) => {
      // Already here from an interrupted install: CACHE is named after PRECACHE, so it was checked against these hashes
      if (await cache.match(url)) return;
      for (const [c, had] of old) {
        if (had && had[url] !== want) continue;
        const hit = await c.match(url);
        if (hit && (had || await hash(hit) === want)) { await cache.put(url, hit); return; }
      }
      const res = await (downloads[want] ||= fetch(new Request(url, { cache: "no-cache", signal: ctl.signal })).then(async res => {
        if (!res.ok || await hash(res) !== want) throw new Error("download failed or changed during a deploy: " + url);
        alive();
        return res;
      }));
      await cache.put(url, res.clone());
    }));
    await cache.put(HASHES, new Response(JSON.stringify(PRECACHE)));
    await self.skipWaiting();
  })()]).finally(() => { clearTimeout(stall); stop = null; }));
});
// From the page: "stop" ends an install that seems stuck (it's tried again); "skip" hands over a version left waiting
self.addEventListener("message", e => {
  if (e.data === "stop" && stop) stop("stopped by the page");
  if (e.data === "skip") self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("ship-odditor-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== location.origin) return;
  // App files: cache first, so the app works offline; a new version replaces the cache as a whole. Only this
  // version's cache is read, never a half-built newer one.
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit ||
    fetch(req).catch(() => req.mode === "navigate" ? c.match("index.html") : Response.error()))));
});
""" % (version, json.dumps(file_hash, indent=0))
open(os.path.join(OUT, "sw.js"), "w").write(sw)
print("version", version, "files", len(files))
