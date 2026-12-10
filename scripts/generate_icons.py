#!/usr/bin/env python3
"""
Pure Python brand icon generator for YinWu (音屋) using the official
YingYinWu /music vinyl + 5-bar soundwave logo.
Generates SVG, multi-size PNGs, ICO (Windows), ICNS (macOS), and Windows Store PNGs.
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAURI_ICONS = ROOT / "src-tauri" / "icons"
PUBLIC_DIR = ROOT / "public"

SVG_CONTENT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="yinwuGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="55%" stop-color="#4f46e5"/>
      <stop offset="100%" stop-color="#db2777"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#yinwuGrad)"/>
  <circle cx="256" cy="256" r="184" fill="#0b0f19" fill-opacity="0.86" stroke="#ffffff" stroke-opacity="0.25" stroke-width="6"/>
  <circle cx="256" cy="256" r="140" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="3"/>
  <rect x="148" y="216" width="28" height="80" rx="14" fill="#f8fafc"/>
  <rect x="195" y="175" width="28" height="162" rx="14" fill="#f8fafc"/>
  <rect x="242" y="138" width="28" height="236" rx="14" fill="#60a5fa"/>
  <rect x="289" y="186" width="28" height="140" rx="14" fill="#f8fafc"/>
  <rect x="336" y="208" width="28" height="96" rx="14" fill="#f8fafc"/>
</svg>
"""


def encode_png(width: int, height: int, rgba: bytes) -> bytes:
    """Encode raw RGBA bytes into a valid PNG byte stream."""
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        start = y * stride
        raw.extend(rgba[start : start + stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def clamp01(v: float) -> float:
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp01((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def sd_rounded_box(px: float, py: float, cx: float, cy: float, half_w: float, half_h: float, r: float) -> float:
    qx = abs(px - cx) - half_w + r
    qy = abs(py - cy) - half_h + r
    dx = max(qx, 0.0)
    dy = max(qy, 0.0)
    return math.hypot(dx, dy) + min(max(qx, qy), 0.0) - r


def mix_color(c1: tuple[float, float, float], c2: tuple[float, float, float], t: float) -> tuple[float, float, float]:
    t = clamp01(t)
    return (
        c1[0] + (c2[0] - c1[0]) * t,
        c1[1] + (c2[1] - c1[1]) * t,
        c1[2] + (c2[2] - c1[2]) * t,
    )


def render_icon(size: int) -> bytes:
    """Render an anti-aliased YinWu /music icon at the given square pixel size."""
    buf = bytearray(size * size * 4)
    # Anti-aliasing width in 512x512 SVG coordinate units
    aa = 512.0 / size * 0.85

    c_bg0 = (15.0, 23.0, 42.0)      # #0f172a
    c_bg1 = (79.0, 70.0, 229.0)     # #4f46e5
    c_bg2 = (219.0, 39.0, 119.0)    # #db2777
    c_disc = (11.0, 15.0, 25.0)     # #0b0f19
    c_white = (255.0, 255.0, 255.0)
    c_bar_white = (248.0, 250.0, 252.0)  # #f8fafc
    c_bar_blue = (96.0, 165.0, 250.0)    # #60a5fa

    # 5 equalizer bars in 512x512 SVG coordinates: (x, y, w, h, r, color)
    bars = [
        (148.0, 216.0, 28.0, 80.0, 14.0, c_bar_white),
        (195.0, 175.0, 28.0, 162.0, 14.0, c_bar_white),
        (242.0, 138.0, 28.0, 236.0, 14.0, c_bar_blue),
        (289.0, 186.0, 28.0, 140.0, 14.0, c_bar_white),
        (336.0, 208.0, 28.0, 96.0, 14.0, c_bar_white),
    ]

    for py in range(size):
        sy = (py + 0.5) / size * 512.0
        for px in range(size):
            sx = (px + 0.5) / size * 512.0

            # Outer rounded card: 512x512, rx=112
            d_card = sd_rounded_box(sx, sy, 256.0, 256.0, 256.0, 256.0, 112.0)
            a_card = 1.0 - smoothstep(-aa, aa, d_card)
            if a_card <= 0.001:
                idx = (py * size + px) * 4
                buf[idx : idx + 4] = b"\x00\x00\x00\x00"
                continue

            # Diagonal linear gradient (0% -> 55% -> 100%)
            t_grad = clamp01((sx + sy) / 1024.0)
            if t_grad < 0.55:
                col = mix_color(c_bg0, c_bg1, t_grad / 0.55)
            else:
                col = mix_color(c_bg1, c_bg2, (t_grad - 0.55) / 0.45)

            dist_c = math.hypot(sx - 256.0, sy - 256.0)

            # Outer vinyl disc fill: r=184, fill-opacity=0.86
            a_disc = (1.0 - smoothstep(-aa, aa, dist_c - 184.0)) * 0.86
            col = mix_color(col, c_disc, a_disc)

            # Outer vinyl disc stroke: r=184, stroke-width=6, stroke-opacity=0.25
            d_outer_ring = abs(dist_c - 184.0) - 3.0
            a_outer_ring = (1.0 - smoothstep(-aa, aa, d_outer_ring)) * 0.25
            col = mix_color(col, c_white, a_outer_ring)

            # Inner vinyl groove stroke: r=140, stroke-width=3, stroke-opacity=0.14
            d_inner_ring = abs(dist_c - 140.0) - 1.5
            a_inner_ring = (1.0 - smoothstep(-aa, aa, d_inner_ring)) * 0.14
            col = mix_color(col, c_white, a_inner_ring)

            # Five soundwave bars
            for bx, by, bw, bh, br, bcol in bars:
                d_bar = sd_rounded_box(
                    sx, sy,
                    bx + bw * 0.5, by + bh * 0.5,
                    bw * 0.5, bh * 0.5,
                    br,
                )
                a_bar = 1.0 - smoothstep(-aa, aa, d_bar)
                if a_bar > 0.0:
                    col = mix_color(col, bcol, a_bar)

            idx = (py * size + px) * 4
            buf[idx] = int(clamp01(col[0] / 255.0) * 255)
            buf[idx + 1] = int(clamp01(col[1] / 255.0) * 255)
            buf[idx + 2] = int(clamp01(col[2] / 255.0) * 255)
            buf[idx + 3] = int(clamp01(a_card) * 255)

    return encode_png(size, size, bytes(buf))


def build_ico(png_map: dict[int, bytes], sizes: list[int]) -> bytes:
    """Build Windows ICO file embedding PNG images."""
    header = struct.pack("<HHH", 0, 1, len(sizes))
    entries = bytearray()
    payload = bytearray()
    offset = 6 + 16 * len(sizes)
    for sz in sizes:
        data = png_map[sz]
        w_byte = 0 if sz >= 256 else sz
        h_byte = 0 if sz >= 256 else sz
        entries.extend(struct.pack("<BBBBHHII", w_byte, h_byte, 0, 0, 1, 32, len(data), offset))
        payload.extend(data)
        offset += len(data)
    return header + bytes(entries) + bytes(payload)


def build_icns(png_map: dict[int, bytes]) -> bytes:
    """Build macOS ICNS file using standard PNG-backed icon blocks."""
    blocks = [
        (b"ic07", png_map[128]),
        (b"ic08", png_map[256]),
        (b"ic09", png_map[512]),
        (b"ic10", png_map[1024]),
    ]
    body = bytearray()
    for ostype, data in blocks:
        body.extend(ostype)
        body.extend(struct.pack(">I", 8 + len(data)))
        body.extend(data)
    total_len = 8 + len(body)
    return b"icns" + struct.pack(">I", total_len) + bytes(body)


def main() -> None:
    TAURI_ICONS.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    (TAURI_ICONS / "icon.svg").write_text(SVG_CONTENT, encoding="utf-8")
    (PUBLIC_DIR / "icon.svg").write_text(SVG_CONTENT, encoding="utf-8")

    needed_sizes = [
        16, 24, 30, 32, 44, 48, 50, 64, 71, 89, 107, 128, 142, 150, 256, 284, 310, 512, 1024
    ]
    pngs: dict[int, bytes] = {}
    for sz in needed_sizes:
        print(f"Rendering {sz}x{sz} official /music icon...")
        pngs[sz] = render_icon(sz)

    (TAURI_ICONS / "32x32.png").write_bytes(pngs[32])
    (TAURI_ICONS / "128x128.png").write_bytes(pngs[128])
    (TAURI_ICONS / "128x128@2x.png").write_bytes(pngs[256])
    (TAURI_ICONS / "icon.png").write_bytes(pngs[1024])
    (PUBLIC_DIR / "favicon.png").write_bytes(pngs[64])

    store_files = {
        "Square30x30Logo.png": 30,
        "Square44x44Logo.png": 44,
        "Square71x71Logo.png": 71,
        "Square89x89Logo.png": 89,
        "Square107x107Logo.png": 107,
        "Square142x142Logo.png": 142,
        "Square150x150Logo.png": 150,
        "Square284x284Logo.png": 284,
        "Square310x310Logo.png": 310,
        "StoreLogo.png": 50,
    }
    for fname, sz in store_files.items():
        (TAURI_ICONS / fname).write_bytes(pngs[sz])

    (TAURI_ICONS / "icon.ico").write_bytes(build_ico(pngs, [16, 24, 32, 48, 64, 128, 256]))
    (TAURI_ICONS / "icon.icns").write_bytes(build_icns(pngs))

    print("All official /music icons generated successfully in src-tauri/icons and public/")


if __name__ == "__main__":
    main()
