#!/usr/bin/env python3
"""将模块化源码打包为单文件零依赖手机端HTML游戏 (支持直接打开、局域网扫码与离线游玩)"""
from pathlib import Path
import base64
import json

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"

css = "\n".join((SRC / name).read_text(encoding="utf-8") for name in ["styles.css", "arcade.css", "lottery.css"])
for name in ("wheel-cabinet", "shell-ticket", "lighthouse-sea", "sailboat", "ticket-window"):
    asset = f"assets/{name}.webp"
    encoded = base64.b64encode((ROOT / asset).read_bytes()).decode("ascii")
    css = css.replace(asset, "data:image/webp;base64," + encoded)
js_parts = []
for name in ["sprites.js", "data.js", "audio.js", "art.js", "flight-render.js", "flight.js", "minigames.js", "lottery.js", "game.js"]:
    p = SRC / name
    if p.exists():
        js_parts.append(f"// ===== {name} =====\n" + p.read_text(encoding="utf-8"))

arcade_art = {}
for key in ("tide_scene", "grill_scene", "fighter", "enemy", "boss", "shrimp_raw", "shrimp_cooked"):
    image = ROOT / "assets" / f"{key}.webp"
    arcade_art[key] = "data:image/webp;base64," + base64.b64encode(image.read_bytes()).decode("ascii")
js_parts.append("Object.assign(window.SPRITES, " + json.dumps(arcade_art) + ");")

tpl = (SRC / "template.html").read_text(encoding="utf-8")
out = tpl.replace("/*__INLINE_CSS__*/", css).replace("/*__INLINE_JS__*/", "\n\n".join(js_parts))

music = (ROOT / "assets/audio/harbor-afternoon.m4a").read_bytes()
out = out.replace("__OFFLINE_HARBOR_MUSIC__", "data:audio/mp4;base64," + base64.b64encode(music).decode("ascii"))

(ROOT / "index.html").write_text(out, encoding="utf-8")
(ROOT / "海滨假日集市.html").write_text(out, encoding="utf-8")
print(f"Built index.html & 海滨假日集市.html ({len(out):,} bytes)")
