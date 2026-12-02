#!/usr/bin/env python3
"""生成 Prism 应用图标（无外部依赖，纯 PNG 编码）。

输��：
  apps/desktop/build/icon.png      1024×1024（electron-builder 自动转 ico/icns）
  apps/mobile/...                  由 Gradle 资源引用
  website/public/favicon.png       官网图标
  website/public/logo.svg          官网矢量 logo

图形：深色圆角底 + 棱镜色散（白光穿过三角棱镜散成光谱）。
"""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 光谱色（从紫到红），对应白光经棱镜色散
SPECTRUM = [
    (124, 108, 255),   # 紫
    (77, 171, 247),    # 蓝
    (81, 207, 102),    # 青绿
    (255, 212, 59),    # 黄
    (255, 146, 43),    # 橙
    (255, 107, 107),   # 红
]


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def spectrum_at(t):
    """t ∈ [0,1] → 光谱色。"""
    t = max(0.0, min(0.9999, t))
    pos = t * (len(SPECTRUM) - 1)
    i = int(pos)
    return lerp(SPECTRUM[i], SPECTRUM[i + 1], pos - i)


def rounded_rect_alpha(x, y, size, radius):
    """圆角矩形的覆盖率（简单抗锯齿：到边界的距离）。"""
    cx = min(max(x, radius), size - radius)
    cy = min(max(y, radius), size - radius)
    dx = x - cx
    dy = y - cy
    d = math.hypot(dx, dy)
    return max(0.0, min(1.0, radius - d + 0.5))


def render_icon(size=1024):
    """返回 RGBA 像素缓冲。"""
    radius = size * 0.22
    # 三角棱镜的三个顶点：左侧竖边 + 右侧尖角
    tri = [
        (size * 0.28, size * 0.30),
        (size * 0.28, size * 0.70),
        (size * 0.60, size * 0.50),
    ]
    buf = bytearray(size * size * 4)

    for py in range(size):
        for px in range(size):
            x = px + 0.5
            y = py + 0.5

            cover = rounded_rect_alpha(x, y, size, radius)
            if cover <= 0:
                continue

            # 底：深色，带轻微垂直渐变
            grad = y / size
            bg = (
                int(16 + 10 * (1 - grad)),
                int(18 + 12 * (1 - grad)),
                int(28 + 18 * (1 - grad)),
            )

            r, g, b = bg

            # 入射白光：从左侧射向棱镜
            if x < tri[0][0] and size * 0.44 < y < size * 0.56:
                beam_w = size * 0.032
                dy = abs(y - size * 0.50)
                beam = max(0.0, min(1.0, (beam_w * 1.7 - dy) / beam_w))
                if beam > 0:
                    r = int(r + (255 - r) * beam * 0.9)
                    g = int(g + (255 - g) * beam * 0.9)
                    b = int(b + (255 - b) * beam * 0.9)

            # 棱镜内部：淡淡的白色玻璃感
            if point_in_triangle(x, y, tri):
                d = min_edge_distance(x, y, tri)
                inner = max(0.0, min(1.0, d / (size * 0.05)))
                r = int(r + (r * 0.35 + 40) * inner * 0.55)
                g = int(g + (g * 0.35 + 45) * inner * 0.55)
                b = int(b + (b * 0.35 + 60) * inner * 0.55)

            # 出射光谱：从棱镜右顶点向右发散
            if x > tri[2][0]:
                t = (x - tri[2][0]) / (size - tri[2][0])
                # 每条光线有独立的垂直偏移，形成扇形。
                # 光谱带整体收在画布内（上下留边距），避免被裁切。
                spread_top = size * 0.16
                spread_bottom = size * 0.84
                span = spread_bottom - spread_top
                band = (y - spread_top) / span
                if 0.0 < band < 1.0:
                    for k in range(len(SPECTRUM) - 1):
                        lo = k / (len(SPECTRUM) - 1)
                        hi = (k + 1) / (len(SPECTRUM) - 1)
                        if lo <= band < hi:
                            frac = (band - lo) / (hi - lo)
                            col = lerp(SPECTRUM[k], SPECTRUM[k + 1], frac)
                            # 光线强度随距离衰减
                            intensity = 0.9 * (1.0 - 0.28 * t)
                            thickness = size * 0.028
                            line_y = spread_top + (lo + (hi - lo) * 0.5) * span
                            dist = abs(y - line_y)
                            beam = max(0.0, min(1.0, (thickness * 1.9 - dist) / thickness))
                            if beam > 0:
                                f = beam * intensity
                                r = int(r * (1 - f) + col[0] * f)
                                g = int(g * (1 - f) + col[1] * f)
                                b = int(b * (1 - f) + col[2] * f)
                            break

            # 棱镜轮廓
            edge = min_edge_distance(x, y, tri)
            if 0 < edge < size * 0.012:
                r = int(r * 0.5 + 150 * 0.5)
                g = int(g * 0.5 + 155 * 0.5)
                b = int(b * 0.5 + 190 * 0.5)

            i = (py * size + px) * 4
            buf[i] = max(0, min(255, r))
            buf[i + 1] = max(0, min(255, g))
            buf[i + 2] = max(0, min(255, b))
            buf[i + 3] = int(cover * 255)

    return buf


def point_in_triangle(x, y, tri):
    def sign(p1, p2, p3):
        return (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1])

    d1 = sign((x, y), tri[0], tri[1])
    d2 = sign((x, y), tri[1], tri[2])
    d3 = sign((x, y), tri[2], tri[0])
    has_neg = (d1 < 0) or (d2 < 0) or (d3 < 0)
    has_pos = (d1 > 0) or (d2 > 0) or (d3 > 0)
    return not (has_neg and has_pos)


def min_edge_distance(x, y, tri):
    best = float("inf")
    for i in range(3):
        ax, ay = tri[i]
        bx, by = tri[(i + 1) % 3]
        dx, dy = bx - ax, by - ay
        length2 = dx * dx + dy * dy
        if length2 == 0:
            continue
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / length2))
        px, py = ax + t * dx, ay + t * dy
        best = min(best, math.hypot(x - px, y - py))
    return best


def write_png(path, buf, size):
    raw = bytearray()
    stride = size * 4
    for y in range(size):
        raw.append(0)  # filter type 0
        raw += buf[y * stride:(y + 1) * stride]

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        c += struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        return c

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")

    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(png)


LOGO_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#12141f"/>
      <stop offset="1" stop-color="#0a0c14"/>
    </linearGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="spec" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7c6cff"/>
      <stop offset="0.25" stop-color="#4dabf7"/>
      <stop offset="0.5" stop-color="#51cf66"/>
      <stop offset="0.72" stop-color="#ffd43b"/>
      <stop offset="0.88" stop-color="#ff922b"/>
      <stop offset="1" stop-color="#ff6b6b"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="512" height="512" rx="113" fill="url(#bg)"/>
  <path d="M64 256 L150 150 L150 362 Z" fill="#ffffff" fill-opacity="0.07"/>
  <path d="M150 150 L150 362 L340 256 Z" fill="none" stroke="#96a0c8" stroke-width="3" stroke-linejoin="round"/>
  <path d="M0 236 L150 250 L150 262 L0 276 Z" fill="url(#beam)"/>
  <path d="M340 256 L512 200 L512 214 Z" fill="#7c6cff"/>
  <path d="M340 256 L512 224 L512 238 Z" fill="#4dabf7"/>
  <path d="M340 256 L512 248 L512 262 Z" fill="#51cf66"/>
  <path d="M340 256 L512 272 L512 286 Z" fill="#ffd43b"/>
  <path d="M340 256 L512 296 L512 310 Z" fill="#ff922b"/>
  <path d="M340 256 L512 320 L512 334 Z" fill="#ff6b6b"/>
</svg>
"""


def main():
    targets = [
        (1024, os.path.join(ROOT, "apps", "desktop", "build", "icon.png")),
        (512, os.path.join(ROOT, "website", "public", "icon.png")),
        (192, os.path.join(ROOT, "website", "public", "favicon.png")),
    ]
    for size, path in targets:
        buf = render_icon(size)
        write_png(path, buf, size)
        print(f"icon: {os.path.relpath(path, ROOT)} ({size}px)")

    svg_path = os.path.join(ROOT, "website", "public", "logo.svg")
    os.makedirs(os.path.dirname(svg_path), exist_ok=True)
    with open(svg_path, "w", encoding="utf-8") as fh:
        fh.write(LOGO_SVG)
    print(f"icon: {os.path.relpath(svg_path, ROOT)}")


if __name__ == "__main__":
    main()
