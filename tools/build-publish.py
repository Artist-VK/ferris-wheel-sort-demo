# Builds one self-contained page for publishing: web-demo/dist/ferris-wheel-sort.html
# (index.html with logic.js and levels.js inlined, and the wrapper tags a hosted page must not carry removed).
# Run from the project root:  python web-demo/tools/build-publish.py
import os
import re

here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, "..")


def read(name):
    with open(os.path.join(src, name), encoding="utf8") as fh:
        return fh.read()


page = read("index.html")
style = re.search(r"<style>(.*?)</style>", page, re.S).group(1)
body = re.search(r"<body>(.*?)</body>", page, re.S).group(1)

# One-screen app: fill the frame the host gives us, keep a 16px side gutter that clears phone system bars.
style, n = re.subn(
    r"#app \{ max-width: 560px;.*?env\(safe-area-inset-left\); \}",
    "#app { max-width: 560px; margin: 0 auto; height: 100%; box-sizing: border-box; display: flex; flex-direction: column;\n"
    "    padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }",
    style, flags=re.S)
assert n == 1, "could not find the #app rule"
style = "  :root { color-scheme: dark; }\n" + style

for name in ("logic.js", "levels.js", "boosters.js"):
    tag = '<script src="%s"></script>' % name
    assert body.count(tag) == 1, tag
    body = body.replace(tag, "<script>\n" + read(name) + "</script>")

out = ('<title>Ferris Wheel Sort</title>\n'
       '<meta name="claude:viewport-fit-sides" content="cover">\n'
       '<style>' + style + '</style>\n' + body.strip() + '\n')

dist = os.path.join(src, "dist")
os.makedirs(dist, exist_ok=True)
with open(os.path.join(dist, "ferris-wheel-sort.html"), "w", encoding="utf8") as fh:
    fh.write(out)
print("wrote dist/ferris-wheel-sort.html", len(out), "bytes")
