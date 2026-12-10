#!/usr/bin/env python3
"""
Pure Python brand icon generator for YinWu (音屋).
Generates SVG, multi-size PNGs, ICO (Windows), ICNS (macOS), and Windows Store PNGs
without requiring Pillow or external image libraries.
"""

from __future__ import annotations

import math
import os
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAURI_ICONS = ROOT / "src-tauri" / "icons"
PUBLIC_DIR = ROOT / "public"

SVG_CONTENT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" fill="none">
  <defs>
    <linearGradient id="bg" x1="120" y1="80" x2="904" y2="944" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="52%" stop-color="#132a3e"/>
      <stop offset="100%" stop-color="#065f46"/>
    </linearGradient>
    <linearGradient id="accent" x1="256" y1="260" x2="768" y2="760" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#6ee7b7"/>
      <stop offset="55%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#22d3ee"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="24" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect x="48" y="48" width="928" height="928" rx="220" fill="url(#bg)"/>
  <rect x="64" y="64" width="896" height="896" rx="204" stroke="#ffffff" stroke-opacity="0.1" stroke-width="6"/>
  <g filter="url(#glow)">
    <!-- Minimalist eaves / roof arch representing YinWu (音屋) -->
    <path d="M228 456 C330 330, 440 272, 512 246 C584 272, 694 330, 796 456"
          stroke="url(#accent)" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M294 458 L512 316 L730 458"
          stroke="#ecfdf5" stroke-opacity="0.28" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Three equalizer / soundwave pillars -->
    <rect x="372" y="514" width="64" height="198" rx="32" fill="url(#accent)"/>
    <rect x="480" y="438" width="64" height="298" rx="32" fill="#ecfdf5"/>
    <rect x="588" y="492" width="64" height="220" rx="32" fill="url(#accent)"/>
    <!-- Subtle base chord -->
    <path d="M332 764 H692" stroke="#6ee7b7" stroke-opacity="0.55" stroke-width="20" stroke-linecap="round"/>
  </g>
</svg>
"""


def encode_png(width: int, height: int, rgba: bytes) -> bytes:
    """Encode raw RGBA bytes into a valid PNG byte stream."""
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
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


def sd_rounded_box(px: float, py: float, bx: float, by: float, r: float) -> float:
    qx = abs(px) - bx + r
    qy = abs(py) - by + r
    dx = max(qx, 0.0)
    dy = max(qy, 0.0)
    return math.hypot(dx, dy) + min(max(qx, qy), 0.0) - r


def sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = clamp01((pax * bax + pay * bay) / denom) if denom > 1e-9 else 0.0
    return math.hypot(pax - bax * h, pay - bay * h)


def mix_color(c1: tuple[float, float, float], c2: tuple[float, float, float], t: float) -> tuple[float, float, float]:
    t = clamp01(t)
    return (
        c1[0] + (c2[0] - c1[0]) * t,
        c1[1] + (c2[1] - c1[1]) * t,
        c1[2] + (c2[2] - c1[2]) * t,
    )


def render_icon(size: int) -> bytes:
    """Render an anti-aliased YinWu icon at the given square pixel size."""
    buf = bytearray(size * size * 4)
    aa = 1.6 / size

    c_top_left = (15.0, 23.0, 42.0)     # #0f172a
    c_mid = (19.0, 42.0, 62.0)          # #132a3e
    c_bot_right = (6.0, 95.0, 70.0)     # #065f46

    c_mint = (110.0, 231.0, 183.0)      # #6ee7b7
    c_emerald = (16.0, 185.0, 129.0)    # #10b981
    c_cyan = (34.0, 211.0, 238.0)       # #22d3ee
    c_white = (236.0, 253.0, 245.0)     # #ecfdf5

    for y in range(size):
        ny = (y + 0.5) / size * 2.0 - 1.0  # -1..1
        for x in range(size):
            nx = (x + 0.5) / size * 2.0 - 1.0  # -1..1

            # Rounded background card
            d_card = sd_rounded_box(nx, ny, 0.90, 0.90, 0.42)
            alpha_card = 1.0 - smoothstep(-aa, aa, d_card)
            if alpha_card <= 0.001:
                idx = (y * size + x) * 4
                buf[idx : idx + 4] = b"\x00\x00\x00\x00"
                continue

            diag = clamp01((nx + ny + 2.0) / 4.0)
            if diag < 0.55:
                bg = mix_color(c_top_left, c_mid, diag / 0.55)
            else:
                bg = mix_color(c_mid, c_bot_right, (diag - 0.55) / 0.45)

            # Subtle inner radial glow behind center icon
            dist_center = math.hypot(nx, ny + 0.04)
            glow = math.exp(-dist_center * dist_center * 3.8) * 0.28
            bg = mix_color(bg, c_emerald, glow)

            # Subtle inner border ring
            d_ring = abs(sd_rounded_box(nx, ny, 0.87, 0.87, 0.39)) - 0.012
            ring_alpha = (1.0 - smoothstep(-aa, aa, d_ring)) * 0.14
            bg = mix_color(bg, (255.0, 255.0, 255.0), ring_alpha)

            # Accent gradient across foreground
            fg_t = clamp01((nx + 0.65) / 1.3)
            if fg_t < 0.5:
                fg_grad = mix_color(c_mint, c_emerald, fg_t / 0.5)
            else:
                fg_grad = mix_color(c_emerald, c_cyan, (fg_t - 0.5) / 0.5)

            # Roof eaves (left + right curved/angled strokes)
            d_left_eave = sd_segment(nx, ny, -0.54, -0.10, 0.0, -0.49)
            d_right_eave = sd_segment(nx, ny, 0.0, -0.49, 0.54, -0.10)
            d_eave = min(d_left_eave, d_right_eave) - 0.056
            a_eave = 1.0 - smoothstep(-aa, aa, d_eave)

            # Three equalizer bars
            d_bar1 = sd_rounded_box(nx + 0.21, ny - 0.19, 0.062, 0.19, 0.062)
            d_bar2 = sd_rounded_box(nx, ny - 0.14, 0.066, 0.27, 0.066)
            d_bar3 = sd_rounded_box(nx - 0.21, ny - 0.17, 0.062, 0.21, 0.062)

            a_b1 = 1.0 - smoothstep(-aa, aa, d_bar1)
            a_b2 = 1.0 - smoothstep(-aa, aa, d_bar2)
            a_b3 = 1.0 - smoothstep(-aa, aa, d_bar3)

            # Base chord
            d_base = sd_segment(nx, ny, -0.32, 0.50, 0.32, 0.50) - 0.020
            a_base = (1.0 - smoothstep(-aa, aa, d_base)) * 0.65

            col = bg
            col = mix_color(col, fg_grad, a_eave)
            col = mix_color(col, fg_grad, max(a_b1, a_b3))
            col = mix_color(col, c_white, a_b2)
            col = mix_color(col, c_mint, a_base)

            idx = (y * size + x) * 4
            buf[idx] = int(clamp01(col[0] / 255.0) * 255)
            buf[idx + 1] = int(clamp01(col[1] / 255.0) * 255)
            buf[idx + 2] = int(clamp01(col[2] / 255.0) * 255)
            buf[idx + 3] = int(clamp01(alpha_card) * 255)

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
    # ic07 = 128x128, ic08 = 256x256, ic09 = 512x512, ic10 = 1024x1024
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
        print(f"Rendering {sz}x{sz} icon...")
        pngs[sz] = render_icon(sz)

    # Standard Tauri icon files
    (TAURI_ICONS / "32x32.png").write_bytes(pngs[32])
    (TAURI_ICONS / "128x128.png").write_bytes(pngs[128])
    (TAURI_ICONS / "128x128@2x.png").write_bytes(pngs[256])
    (TAURI_ICONS / "icon.png").write_bytes(pngs[1024])
    (PUBLIC_DIR / "favicon.png").write_bytes(pngs[64])

    # Windows Store logos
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

    # Windows ICO & macOS ICNS
    (TAURI_ICONS / "icon.ico").write_bytes(build_ico(pngs, [16, 24, 32, 48, 64, 128, 256]))
    (TAURI_ICONS / "icon.icns").write_bytes(build_icns(pngs))

    print("All icons generated successfully in src-tauri/icons and public/")


if __name__ == "__main__":
    main()
