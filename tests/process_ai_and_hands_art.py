"""
处理新生成的 AI 精绘素材 + 补齐第一人称卡通双手贴图：
1. AI bg_dorm -> 750x1334 Q78 优化 JPG（微调浅蓝白寝室冷色调，与暖黄校园明显区分）
2. AI boss_dorm_peek -> 洪泛去纯白底 + 边缘抗锯齿柔化 -> 320x320 透明 PNG
3. AI hands_write -> 洪泛去纯白底 + 边缘柔化 -> 440x220 透明 PNG
4. 2x 超采样卡通赛璐璐精绘 hands_type.png（职场敲键盘）与 hands_sleep.png（居家拉棉被）
"""
from collections import deque
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART_DIR = r"C:\Users\ASUS\.gemini\antigravity\brain\0a22648e-aa87-4dfa-8c82-2b973cfb3c9e"
BG_DIR = r"d:\小游戏-agy开发\assets\resources\textures\bg"
BOSS_DIR = r"d:\小游戏-agy开发\assets\resources\textures\boss"
HANDS_DIR = r"d:\小游戏-agy开发\assets\resources\textures\hands"
os.makedirs(HANDS_DIR, exist_ok=True)

INK = (58, 38, 24, 255)


def flood_cutout_white(src_path: str, dst_path: str, out_w: int, out_h: int, threshold: int = 235) -> None:
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]
    is_white = (rgb[:, :, 0] >= threshold) & (rgb[:, :, 1] >= threshold) & (rgb[:, :, 2] >= threshold)

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    # Seed from all 4 borders
    for x in range(w):
        if is_white[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if is_white[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if is_white[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if is_white[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and is_white[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    # Feather 1px near-white fringe pixels adjacent to bg_mask
    alpha = np.where(bg_mask, 0, 255).astype(np.uint8)
    # Softly remove bright fringe right along cutout border
    padded = np.pad(bg_mask, 1, mode="constant", constant_values=True)
    near_bg = (
        padded[:-2, 1:-1] | padded[2:, 1:-1] | padded[1:-1, :-2] | padded[1:-1, 2:]
    ) & (~bg_mask)
    lum = (rgb[:, :, 0].astype(np.int32) + rgb[:, :, 1].astype(np.int32) + rgb[:, :, 2].astype(np.int32)) // 3
    fringe = near_bg & (lum >= 210)
    alpha[fringe] = np.clip((245 - lum[fringe]) * 6, 0, 255).astype(np.uint8)
    arr[:, :, 3] = alpha

    out = Image.fromarray(arr, "RGBA")
    # Crop tight around non-transparent content with tiny bottom alignment preserved
    bbox = out.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        pad = 6
        x0 = max(0, x0 - pad)
        y0 = max(0, y0 - pad)
        x1 = min(w, x1 + pad)
        y1 = min(h, y1 + pad)
        out = out.crop((x0, y0, x1, y1))

    # Fit inside (out_w, out_h) keeping aspect ratio, bottom-aligned
    cw, ch = out.size
    scale = min(out_w / max(1, cw), out_h / max(1, ch))
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = out.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    canvas.paste(resized, ((out_w - nw) // 2, out_h - nh), resized)
    canvas.save(dst_path, "PNG", optimize=True)


def process_ai_dorm_bg() -> None:
    src = os.path.join(ART_DIR, "bg_dorm_1796991117057.jpg")
    if not os.path.exists(src):
        print("Skip missing AI bg_dorm")
        return
    im = Image.open(src).convert("RGB").resize((750, 1334), Image.Resampling.LANCZOS)
    arr = np.array(im, dtype=np.float32)
    # Give a subtle crisp sky-cool tint to distinguish dorm visually from warm-amber campus
    arr[:, :, 0] = np.clip(arr[:, :, 0] * 0.94, 0, 255)
    arr[:, :, 1] = np.clip(arr[:, :, 1] * 0.98, 0, 255)
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 1.05 + 4.0, 0, 255)
    out = Image.fromarray(arr.astype(np.uint8), "RGB")
    out.save(os.path.join(BG_DIR, "bg_dorm.jpg"), "JPEG", quality=78, optimize=True, progressive=True)


def gen_hands_type_and_sleep() -> None:
    # 2x supersampled 880x440 -> 440x220 crisp cartoon transparent PNGs
    W, H = 880, 440
    skin = (250, 210, 178, 255)
    skin_sh = (232, 182, 148, 255)

    # 1) hands_type.png (office shirt cuffs + sleek keyboard)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, "RGBA")
    # Compact sleek gray keyboard in center
    d.rounded_rectangle([168, 96, 712, 272], radius=24, fill=(203, 213, 225, 255), outline=INK, width=9)
    d.rounded_rectangle([186, 114, 694, 254], radius=14, fill=(148, 163, 184, 255))
    for row in range(3):
        ky = 124 + row * 42
        for col in range(10):
            kx = 198 + col * 48
            kw = 40 if not (row == 2 and col in (3, 4, 5, 6)) else 46
            d.rounded_rectangle([kx, ky, kx + kw, ky + 32], radius=6, fill=(248, 250, 252, 255), outline=INK, width=4)
    # Left & right hands typing
    for side in (-1, 1):
        cx = 440 + side * 195
        # Cuff + sleeve
        d.rounded_rectangle([cx - 86, 304, cx + 86, 448], radius=28, fill=(51, 65, 85, 255), outline=INK, width=9)
        d.rounded_rectangle([cx - 78, 286, cx + 78, 326], radius=12, fill=(248, 250, 252, 255), outline=INK, width=7)
        # Hand palm
        d.rounded_rectangle([cx - 66, 198, cx + 66, 304], radius=36, fill=skin, outline=INK, width=9)
        d.arc([cx - 56, 232, cx + 56, 294], start=10, end=170, fill=skin_sh, width=10)
        # Curled typing fingers
        for f in range(4):
            fx = cx - 54 + f * 30
            fy = 158 + (8 if f in (0, 3) else 0)
            d.rounded_rectangle([fx, fy, fx + 26, fy + 64], radius=12, fill=skin, outline=INK, width=7)
    im.resize((440, 220), Image.Resampling.LANCZOS).save(os.path.join(HANDS_DIR, "hands_type.png"), "PNG", optimize=True)

    # 2) hands_sleep.png (pajama sleeves gripping cozy sky-blue quilt edge)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, "RGBA")
    # Soft blue quilt folded band across lower-middle
    d.rounded_rectangle([54, 154, 826, 456], radius=48, fill=(96, 165, 250, 255), outline=INK, width=10)
    d.rounded_rectangle([72, 168, 808, 236], radius=32, fill=(147, 197, 253, 255), outline=INK, width=7)
    # Quilt stitch waves
    for sx in (180, 360, 540, 700):
        d.arc([sx - 50, 276, sx + 50, 344], start=15, end=165, fill=(59, 130, 246, 160), width=7)
    # Cozy pajama hands clutching quilt top rim
    for side in (-1, 1):
        cx = 440 + side * 204
        # Pastel pajama cuff tucked below
        d.rounded_rectangle([cx - 74, 278, cx + 74, 448], radius=28, fill=(253, 186, 116, 255), outline=INK, width=9)
        # Gripping hand & 4 curled fingers over top quilt rim
        d.rounded_rectangle([cx - 64, 152, cx + 64, 242], radius=34, fill=skin, outline=INK, width=9)
        for f in range(4):
            fx = cx - 52 + f * 28
            d.rounded_rectangle([fx, 128, fx + 26, 194], radius=12, fill=skin, outline=INK, width=7)
    im.resize((440, 220), Image.Resampling.LANCZOS).save(os.path.join(HANDS_DIR, "hands_sleep.png"), "PNG", optimize=True)


if __name__ == "__main__":
    process_ai_dorm_bg()
    boss_src = os.path.join(ART_DIR, "boss_dorm_peek_1796991119497.jpg")
    if os.path.exists(boss_src):
        flood_cutout_white(boss_src, os.path.join(BOSS_DIR, "boss_dorm_peek.png"), 320, 320, threshold=236)
    hands_src = os.path.join(ART_DIR, "hands_write_1796991122077.jpg")
    if os.path.exists(hands_src):
        flood_cutout_white(hands_src, os.path.join(HANDS_DIR, "hands_write.png"), 440, 220, threshold=236)
    gen_hands_type_and_sleep()

    for label, folder in [("BG", BG_DIR), ("BOSS", BOSS_DIR), ("HANDS", HANDS_DIR)]:
        print(f"[{label}]")
        for f in sorted(os.listdir(folder)):
            if f.endswith((".jpg", ".png")):
                p = os.path.join(folder, f)
                im = Image.open(p)
                print(f"  - {f:24s} {im.size[0]}x{im.size[1]}  {os.path.getsize(p)/1024:6.1f} KB")
