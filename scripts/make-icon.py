"""生成 NEXUS 应用图标（A 方案：蓝底圆角方块 + 白色 N）。

设计坐标系 0..150，与内联预览稿一致：
  · 底  150x150 圆角 34 的方块，品牌蓝 #3478F6
  · N   Segoe UI Bold 字形，字面占 75%

为什么用字体而不是手画三条线：手画的 N 缩到 16px 时笔画只剩 1.8px，
内空被吃干净，任务栏里会糊成一块白。字形自带针对小尺寸设计的笔画与内空
比例，2048 画布渲染后再 LANCZOS 缩小，16px 仍能认出字母。

用法：python scripts/make-icon.py
产出：build/icon.ico、build/icon.png、build/icon-preview.png（人工核对用）
"""

import os
from PIL import Image, ImageDraw, ImageFont

BLUE = (52, 120, 246, 255)
WHITE = (255, 255, 255, 255)

D = 150.0
RADIUS = 34.0
SS = 2048
GLYPH = 'N'
GLYPH_SCALE = 0.75
FONT_FILE = 'C:/Windows/Fonts/segoeuib.ttf'

ICO_SIZES = [256, 128, 64, 48, 32, 24, 16]


def render(size):
    k = SS / D
    img = Image.new('RGBA', (SS, SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    d.rounded_rectangle([0, 0, SS - 1, SS - 1], radius=RADIUS * k, fill=BLUE)

    font = ImageFont.truetype(FONT_FILE, int(D * GLYPH_SCALE * k))
    box = d.textbbox((0, 0), GLYPH, font=font)
    gw = box[2] - box[0]
    gh = box[3] - box[1]
    d.text(((SS - gw) / 2 - box[0], (SS - gh) / 2 - box[1]), GLYPH, font=font, fill=WHITE)

    return img.resize((size, size), Image.LANCZOS)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, 'build')
    os.makedirs(out_dir, exist_ok=True)

    frames = {s: render(s) for s in ICO_SIZES}
    render(512).save(os.path.join(out_dir, 'icon.png'), 'PNG')
    frames[256].save(
        os.path.join(out_dir, 'icon.ico'),
        format='ICO',
        sizes=[(s, s) for s in ICO_SIZES],
        append_images=[frames[s] for s in ICO_SIZES if s != 256],
    )

    # 预览：真实像素放大到 128 宽横排，能看出 16px 到底糊不糊
    pad = 24
    cells = [16, 24, 32, 48, 64, 256]
    sheet = Image.new('RGBA', (len(cells) * (128 + pad) + pad, 128 + pad * 2), (245, 246, 248, 255))
    for i, s in enumerate(cells):
        big = frames[s].resize((128, 128), Image.NEAREST)
        sheet.paste(big, (pad + i * (128 + pad), pad), big)
    sheet.save(os.path.join(out_dir, 'icon-preview.png'), 'PNG')

    print('icon.ico / icon.png / icon-preview.png 已生成于', out_dir)


if __name__ == '__main__':
    main()
