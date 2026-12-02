#!/usr/bin/env python3
"""从 icon.png 派生 Android mipmap 资源与 PWA 图标。

纯 Python 实现 PNG 缩放（最近邻），避免引入 Pillow 依赖。
"""
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "apps", "desktop", "build", "icon.png")


def read_png(path):
    with open(path, "rb") as fh:
        data = fh.read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "不是合法 PNG"
    pos = 8
    width = height = 0
    bitdepth = colortype = 0
    idat = b""
    while pos < len(data):
        length = struct.unpack(">I", data[pos:pos + 4])[0]
        tag = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + length]
        if tag == b"IHDR":
            width, height, bitdepth, colortype = struct.unpack(">IIBB", chunk[:10])
        elif tag == b"IDAT":
            idat += chunk
        elif tag == b"IEND":
            break
        pos += 12 + length
    assert bitdepth == 8 and colortype == 6, f"仅支持 8bit RGBA，实际 {bitdepth}/{colortype}"
    raw = zlib.decompress(idat)
    stride = width * 4
    out = bytearray(width * height * 4)
    prev = bytearray(stride)
    pos = 0
    for y in range(height):
        ftype = raw[pos]
        pos += 1
        line = bytearray(raw[pos:pos + stride])
        pos += stride
        if ftype == 1:  # Sub
            for i in range(4, stride):
                line[i] = (line[i] + line[i - 4]) & 0xFF
        elif ftype == 2:  # Up
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 0xFF
        elif ftype == 3:  # Average
            for i in range(stride):
                left = line[i - 4] if i >= 4 else 0
                line[i] = (line[i] + ((left + prev[i]) >> 1)) & 0xFF
        elif ftype == 4:  # Paeth
            for i in range(stride):
                a = line[i - 4] if i >= 4 else 0
                b = prev[i]
                c = prev[i - 4] if i >= 4 else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pred = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[i] = (line[i] + pred) & 0xFF
        out[y * stride:(y + 1) * stride] = line
        prev = line
    return width, height, out


def write_png(path, buf, width, height):
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw += buf[y * stride:(y + 1) * stride]

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(png)


def resize(src, sw, sh, dw, dh):
    """最近邻缩放。"""
    out = bytearray(dw * dh * 4)
    for y in range(dh):
        sy = min(sh - 1, y * sh // dh)
        row_src = sy * sw * 4
        row_dst = y * dw * 4
        for x in range(dw):
            sx = min(sw - 1, x * sw // dw)
            si = row_src + sx * 4
            di = row_dst + x * 4
            out[di:di + 4] = src[si:si + 4]
    return out


def main():
    sw, sh, buf = read_png(SRC)
    print(f"source: {sw}x{sh}")

    targets = [
        # Android mipmap
        (48, "apps/mobile/android/app/src/main/res/mipmap-mdpi/ic_launcher.png"),
        (72, "apps/mobile/android/app/src/main/res/mipmap-hdpi/ic_launcher.png"),
        (96, "apps/mobile/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png"),
        (144, "apps/mobile/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png"),
        (192, "apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png"),
        # 官网 PWA
        (180, "website/public/apple-touch-icon.png"),
        (192, "website/public/icon-192.png"),
        (512, "website/public/icon-512.png"),
    ]

    for size, rel in targets:
        out = resize(buf, sw, sh, size, size)
        path = os.path.join(ROOT, rel)
        write_png(path, out, size, size)
        print(f"  {rel} ({size}px)")

    # Android 自适应图标前景：棱镜部分居中，四周留安全边距
    fg_size = 432
    fg = resize(buf, sw, sh, fg_size, fg_size)
    fg_path = os.path.join(ROOT, "apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png")
    write_png(fg_path, fg, fg_size, fg_size)
    print("  adaptive icon foreground")


if __name__ == "__main__":
    main()
