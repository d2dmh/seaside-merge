#!/usr/bin/env python3
"""
高精度 4x4 游戏精灵图切分与去白底引擎：
1. 从每个格子的外边界开始连通域漫水填充(Flood-fill)，绝不误伤物品内部的白珍珠、白瓷盘、白奶油、白胡子！
2. 边缘像素执行白底反预乘 (White-matte un-premultiplication)，在深青色棋盘格上 0 白边！
3. 自动紧凑居中裁切为 144x144 高清透明 WebP，同时输出深青色棋盘底验收集供肉眼质检。
"""
import base64
import io
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ARTIFACT_DIR = Path("/Users/wudddddd/.gemini/antigravity/brain/d65a177e-3210-440e-8544-3a2d5caf490a")
ROOT = Path("/Users/wudddddd/Documents/游戏")
ASSETS_DIR = ROOT / "assets"
ASSETS_DIR.mkdir(parents=True, exist_ok=True)

SHEETS = [
    (
        ARTIFACT_DIR / "sheet_shell_ui_1796993874175.jpg",
        [
            "shell_1", "shell_2", "shell_3", "shell_4",
            "shell_5", "shell_6", "shell_7", "shell_8",
            "shell_9", "shell_10", "gen_shell", "ui_bolt",
            "ui_coin", "ui_gem", "ui_fridge", "ui_mult_badge",
        ],
    ),
    (
        ARTIFACT_DIR / "gossip_harbor_4x4_icons_1796993882807.jpg",
        [
            "drink_1", "drink_2", "drink_3", "drink_4",
            "drink_5", "drink_6", "drink_7", "drink_8",
            "drink_9", "drink_10", "gen_drink", "prop_upgrade_star",
            "prop_copy_mirror", "prop_split_scissors", "prop_frenzy_card", "prop_royal_bell",
        ],
    ),
    (
        ARTIFACT_DIR / "gossip_harbor_bakery_sprite_sheet_1796993871562.jpg",
        [
            "bakery_1", "bakery_2", "bakery_3", "bakery_4",
            "bakery_5", "bakery_6", "bakery_7", "bakery_8",
            "bakery_9", "bakery_10", "gen_bakery", "cust_raccoon",
            "cust_grandma", "cust_girl", "cust_surfer", "cust_lady",
        ],
    ),
    (
        ARTIFACT_DIR / "gossip_harbor_jewelry_arcade_sheet_1796993879889.jpg",
        [
            "jewelry_1", "jewelry_2", "jewelry_3", "jewelry_4",
            "jewelry_5", "jewelry_6", "jewelry_7", "jewelry_8",
            "jewelry_9", "jewelry_10", "gen_jewelry", "cust_captain",
            "cust_chef", "cust_kid", "icon_bubble", "icon_water",
        ],
    ),
    (
        ARTIFACT_DIR / "seafood_merge_spritesheet_1796993877284.jpg",
        [
            "seafood_1", "seafood_2", "seafood_3", "seafood_4",
            "seafood_5", "seafood_6", "seafood_7", "seafood_8",
            "seafood_9", "seafood_10", "gen_seafood", "icon_block",
            "ui_chest", "ui_book", "ui_check", "ui_crown_star",
        ],
    ),
]

BG_PATH = ARTIFACT_DIR / "gossip_harbor_cafe_bg_dof_1796993986325.jpg"


def extract_clean_rgba(cell_img: Image.Image, is_customer: bool = False) -> Image.Image:
    arr = np.array(cell_img.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    min_c = arr.min(axis=2)
    max_c = arr.max(axis=2)
    sat = max_c - min_c
    # 距离纯白背景的差异度（兼顾亮度下降与色彩饱和度）
    diff = (255.0 - min_c) + 0.85 * sat

    # 外围背景泛洪阈值：仅允许极近纯白的外部背景通行(diff<14)，彻底保护银戒高光、珍珠光泽与白厨师帽！
    passable = diff < 14.5
    ext = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if passable[0, x]:
            ext[0, x] = True
            q.append((0, x))
        if passable[h - 1, x]:
            ext[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if passable[y, 0] and not ext[y, 0]:
            ext[y, 0] = True
            q.append((y, 0))
        if passable[y, w - 1] and not ext[y, w - 1]:
            ext[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not ext[ny, nx] and passable[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))

    # 向内扩展 2px 抗锯齿羽化带（仅针对与外部背景相邻的边缘像素）
    edge_band = ext.copy()
    for _ in range(2):
        padded = np.pad(edge_band, 1, mode="constant", constant_values=False)
        dil = (
            padded[:-2, 1:-1] | padded[2:, 1:-1] |
            padded[1:-1, :-2] | padded[1:-1, 2:] |
            padded[:-2, :-2] | padded[:-2, 2:] |
            padded[2:, :-2] | padded[2:, 2:]
        )
        edge_band = edge_band | dil

    alpha = np.ones((h, w), dtype=np.float32)
    # 在外部背景及抗锯齿边缘带上按 diff 平滑映射透明度
    t = np.clip((diff - 10.0) / 38.0, 0.0, 1.0)
    smooth_a = t * t * (3.0 - 2.0 * t)
    alpha = np.where(ext, np.clip((diff - 12.0) / 26.0, 0.0, 0.55), alpha)
    alpha = np.where(edge_band & (~ext), np.minimum(alpha, np.maximum(smooth_a, np.where(diff > 48.0, 1.0, smooth_a))), alpha)
    alpha = np.where(ext & (diff < 12.0), 0.0, alpha)

    # 反预乘纯白背景，彻底消除深色底上的白边
    rgb_clean = arr.copy()
    semi = (alpha > 0.02) & (alpha < 0.99) & edge_band
    a_exp = alpha[:, :, None]
    unpremult = (arr - (1.0 - a_exp) * 255.0) / np.maximum(a_exp, 0.08)
    rgb_clean = np.where(semi[:, :, None], np.clip(unpremult, 0.0, 255.0), rgb_clean)

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(rgb_clean, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    # 裁剪有效非透明区域并统一居中缩放
    fg_mask = rgba[:, :, 3] > 18
    ys, xs = np.where(fg_mask)
    if len(xs) == 0:
        return Image.fromarray(rgba, "RGBA").resize((144, 144), Image.Resampling.LANCZOS)

    x0, x1 = max(0, xs.min() - 2), min(w, xs.max() + 3)
    y0, y1 = max(0, ys.min() - 2), min(h, ys.max() + 3)
    cropped = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")

    target_size = 152 if is_customer else 144
    pad_ratio = 0.94 if is_customer else 0.90
    cw, ch = cropped.size
    scale = (target_size * pad_ratio) / max(cw, ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - nw) // 2
    oy = (target_size - nh) if is_customer else (target_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def main():
    sprite_b64 = {}
    preview_cols = 10
    preview_rows = 8
    cell_p = 96
    contact = Image.new("RGB", (preview_cols * cell_p, preview_rows * cell_p), (87, 143, 127))
    draw = ImageDraw.Draw(contact)

    idx_global = 0
    for sheet_path, names in SHEETS:
        sheet = Image.open(sheet_path).convert("RGB")
        sw, sh = sheet.size
        cw, ch = sw / 4.0, sh / 4.0

        for idx, name in enumerate(names):
            r, c = divmod(idx, 4)
            # 内缩4px严格隔离相邻格子，杜绝蹭到邻格边缘
            x0 = max(0, int(round(c * cw + 4)))
            y0 = max(0, int(round(r * ch + 4)))
            x1 = min(sw, int(round((c + 1) * cw - 4)))
            y1 = min(sh, int(round((r + 1) * ch - 4)))
            sub = sheet.crop((x0, y0, x1, y1))

            is_cust = name.startswith("cust_")
            clean = extract_clean_rgba(sub, is_customer=is_cust)
            out_webp = ASSETS_DIR / f"{name}.webp"
            buf = io.BytesIO()
            clean.save(buf, format="WEBP", quality=88, method=6)
            raw_bytes = buf.getvalue()
            out_webp.write_bytes(raw_bytes)
            sprite_b64[name] = "data:image/webp;base64," + base64.b64encode(raw_bytes).decode("ascii")

            # 画到深青色棋盘质检图上
            pr, pc = divmod(idx_global, preview_cols)
            px, py = pc * cell_p, pr * cell_p
            bg_col = (97, 155, 138) if (pr + pc) % 2 == 0 else (85, 139, 123)
            draw.rectangle([px + 1, py + 1, px + cell_p - 2, py + cell_p - 2], fill=bg_col)
            thumb = clean.resize((84, 84), Image.Resampling.LANCZOS)
            contact.paste(thumb, (px + 6, py + 4), thumb)
            draw.text((px + 4, py + cell_p - 13), name, fill=(255, 248, 225))
            idx_global += 1

    # 处理暖调海滨咖啡厅模糊背景头图
    bg_img = Image.open(BG_PATH).convert("RGB")
    bg_resized = bg_img.resize((640, 360), Image.Resampling.LANCZOS)
    bg_buf = io.BytesIO()
    bg_resized.save(bg_buf, format="WEBP", quality=80, method=6)
    bg_bytes = bg_buf.getvalue()
    (ASSETS_DIR / "cozy_bg.webp").write_bytes(bg_bytes)
    sprite_b64["cozy_bg"] = "data:image/webp;base64," + base64.b64encode(bg_bytes).decode("ascii")

    contact_path = ARTIFACT_DIR / "sprites_qa_contact_sheet.jpg"
    contact.save(contact_path, format="JPEG", quality=90)

    js_out = "// 自动打包的高清3D手绘透明精灵图库\nwindow.SPRITES = " + json.dumps(sprite_b64, ensure_ascii=False) + ";\n"
    (ROOT / "src" / "sprites.js").write_text(js_out, encoding="utf-8")
    print(f"Extracted {len(sprite_b64)} sprites! sprites.js size: {len(js_out):,} bytes")


if __name__ == "__main__":
    main()
