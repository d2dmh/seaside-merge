#!/usr/bin/env python3
"""Build the web entry and a self-contained offline game from the same sources."""
from pathlib import Path
import base64
import json
import hashlib
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"

def compact_css(text: str) -> str:
    text = re.sub(r"/\*[\s\S]*?\*/", "", text)
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return "\n".join(lines)

raw_css = compact_css("\n".join((SRC / name).read_text(encoding="utf-8") for name in ["styles.css", "arcade.css", "lottery.css", "garden.css", "island.css", "coast.css", "scenes.css", "life.css","motion.css", "market-polish.css", "shift.css", "market-pages.css","playfield.css","counter.css","harbor.css","album.css","arcade-play.css","flight-polish.css","home-extra.css","pet-life.css","explore.css","island-spots.css","combo.css","comfort.css"] if (SRC/name).exists()))

# 离线版 CSS：将背景图内联为 base64；线上版 CSS：直接使用轻量同源 assets/*.webp
offline_css = raw_css
for name in ("wheel-cabinet", "shell-ticket", "lighthouse-sea", "sailboat", "ticket-window"):
    asset = f"assets/{name}.webp"
    encoded = base64.b64encode((ROOT / asset).read_bytes()).decode("ascii")
    offline_css = offline_css.replace(asset, "data:image/webp;base64," + encoded)

core_js_files = ["data.js", "shift-rules.js", "audio.js", "flight-audio.js", "art.js", "flight-sea.js", "flight-tactics.js", "flight-magic.js", "flight-effects.js", "flight-render.js", "flight-ui.js", "flight.js", "minigames.js", "poker.js", "tickets.js", "lottery.js", "game.js"]
core_js = "\n\n".join(f"// ===== {name} =====\n" + (SRC / name).read_text(encoding="utf-8") for name in core_js_files if (SRC / name).exists())

core_js = core_js.replace('/* ISLAND */', '\n'.join((SRC/name).read_text() for name in ('garden.js','island.js','story.js','motion.js','table.js','guests.js','shift-ui.js','harbor.js','manifest.js','route-map.js','album.js','pet-life.js','explore.js','island-spots.js','combo.js')))
core_js = core_js.replace('/* SEASIDE_GAMES */', (SRC/'seaside-games.js').read_text())
core_js = core_js.replace('/* BOUTIQUE_GAMES */', (SRC/'boutique-games.js').read_text())
arcade_keys = sorted(p.stem for p in (ROOT/"assets").glob("*.webp"))
# 1. 构建线上极速版精灵映射 (直接指向 assets/<key>.webp + 空闲预热街机贴图)
online_sprites = {}
for p in sorted((ROOT / "assets").glob("*.webp")):
    online_sprites[p.stem] = f"assets/{p.name}"

online_preload_js = (
    "window.SPRITES = " + json.dumps(online_sprites, ensure_ascii=False) + ";\n"
    "window.addEventListener('load', function(){\n"
    "  var warm = ['cozy_bg','gen_shell','shell_1','shell_2','shell_3','shell_4','isle-coast','yard-coast','pet-coast','falcon_hero','falcon_sea','tide_scene','grill_scene'];\n"
    "  var run = function(){ warm.forEach(function(k){ if(window.SPRITES[k]){ var i=new Image(); i.decoding='async'; i.src=window.SPRITES[k]; } }); };\n"
    "  if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 1500 }); else setTimeout(run, 300);\n"
    "});"
)

# 2. 构建离线单文件版精灵映射 (内嵌全部 base64)
offline_sprites_js = "window.SPRITES={};"
offline_arcade_art = {
    key: "data:image/webp;base64," + base64.b64encode((ROOT / "assets" / f"{key}.webp").read_bytes()).decode("ascii")
    for key in arcade_keys
}
offline_all_sprites_js = offline_sprites_js + "\nObject.assign(window.SPRITES, " + json.dumps(offline_arcade_art) + ");"

tpl = (SRC / "template.html").read_text(encoding="utf-8")

online_out = (
    tpl.replace("/*__INLINE_CSS__*/", raw_css)
       .replace("/*__INLINE_JS__*/", online_preload_js + "\n\n" + core_js)
       .replace("__OFFLINE_HARBOR_MUSIC__", "assets/audio/harbor-afternoon.m4a")
)

music = (ROOT / "assets/audio/harbor-afternoon.m4a").read_bytes()
# Select the lightweight WeChat entry before starting the main game.
stamp = hashlib.sha256((offline_all_sprites_js + online_out + (SRC/'wechat-compat.js').read_text() + (SRC/'wechat-loading.html').read_text() + (ROOT/'build-wechat.cjs').read_text()).encode()).hexdigest()[:12]
redirect = """<!--WX_START--><script>
if ((/MicroMessenger/i.test(navigator.userAgent) && !/[?&]standard=1(?:&|$)/.test(location.search)) ||
    /[?&]wx=1(?:&|$)/.test(location.search)) {
  location.replace('wechat.html?v=%s'+location.hash);
}
</script><!--WX_END-->""" % stamp
online_out = online_out.replace('  <meta charset="UTF-8" />', '  <meta charset="UTF-8" />\n  '+redirect)

offline_out = (
    tpl.replace("/*__INLINE_CSS__*/", offline_css)
       .replace("/*__INLINE_JS__*/", offline_all_sprites_js + "\n\n" + core_js)
       .replace("__OFFLINE_HARBOR_MUSIC__", "data:audio/mp4;base64," + base64.b64encode(music).decode("ascii"))
)

offline_out = offline_out.replace('  <link rel="manifest" href="manifest.json" />', '').replace('href="icon-192.png"', 'href="data:image/png;base64,'+base64.b64encode((ROOT/'icon-192.png').read_bytes()).decode('ascii')+'"')
(ROOT / "index.html").write_text(online_out, encoding="utf-8")
(ROOT / "海滨假日集市.html").write_text(offline_out, encoding="utf-8")
print(f"Built fast online index.html ({len(online_out):,} bytes) & offline 海滨假日集市.html ({len(offline_out):,} bytes)")

if '--wechat' in sys.argv:
    subprocess.run(['node', 'build-wechat.cjs'], cwd=ROOT, check=True)
