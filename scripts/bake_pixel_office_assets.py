#!/usr/bin/env python3
"""
Bake & vendor MIT-licensed `pixel-agents-hq/pixel-agents` (10.8k⭐) assets for
Antigravity 4-Division Group HQ (`project-lifeblood-rpg-office`).

Outputs into `assets/pixel-office/`:
  - `LICENSE-pixel-agents.txt` (MIT copyright & attribution)
  - `furniture/<ID>/<FILE>.png` (27 crisp pixel-art office furniture pieces)
  - `pets/{gitcat,claudio}/pet.png` (96x96 animated office pets)
  - `floors/floor_<zone>.png` (7 pre-colorized 16x16 room floor tiles)
  - `walls/wall_<style>.png` (4 pre-colorized 64x128 16-bitmask auto-tile wall sets)
  - `carpets/carpet_<n>.png` (3 carpet sheets)
  - `chars/<agent_id>.png` (23 bespoke 128x96 24-frame character spritesheets!)
"""

import json
import shutil
from pathlib import Path
from PIL import Image

SRC_REPO = Path("/tmp/pixel-agents")
SRC_PUBLIC = SRC_REPO / "webview-ui/public"
SRC_ART = SRC_REPO / "core/src/characters/art"

REPO_ROOT = Path("/home/antigravity/howardKung/project-lifeblood-rpg-office")
OUT_DIR = REPO_ROOT / "assets/pixel-office"


def rgb_to_hsl(r: int, g: int, b: int) -> tuple[float, float, float]:
    rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
    mx, mn = max(rf, gf, bf), min(rf, gf, bf)
    l = (mx + mn) / 2.0
    if mx == mn:
        return 0.0, 0.0, l
    d = mx - mn
    s = d / (2.0 - mx - mn) if l > 0.5 else d / (mx + mn)
    if mx == rf:
        h = (gf - bf) / d + (6.0 if gf < bf else 0.0)
    elif mx == gf:
        h = (bf - rf) / d + 2.0
    else:
        h = (rf - gf) / d + 4.0
    return (h * 60.0) % 360.0, s, l


def hsl_to_rgb(h_deg: float, s: float, l: float) -> tuple[int, int, int]:
    h = (h_deg % 360.0) / 360.0
    if s <= 0.0:
        v = max(0, min(255, round(l * 255)))
        return v, v, v
    q = l * (1.0 + s) if l < 0.5 else l + s - l * s
    p = 2.0 * l - q

    def f(t: float) -> float:
        t = (t + 1.0) % 1.0
        if t < 1.0 / 6.0:
            return p + (q - p) * 6.0 * t
        if t < 0.5:
            return q
        if t < 2.0 / 3.0:
            return p + (q - p) * (2.0 / 3.0 - t) * 6.0
        return p

    return (
        max(0, min(255, round(f(h + 1.0 / 3.0) * 255))),
        max(0, min(255, round(f(h) * 255))),
        max(0, min(255, round(f(h - 1.0 / 3.0) * 255))),
    )


def luminance(r: int, g: int, b: int) -> float:
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255.0


def colorize_image(img: Image.Image, h: float, s: float, b: float = 0.0, c: float = 0.0) -> Image.Image:
    """Photoshop-style Colorize matching pixel-agents office/colorize.ts."""
    rgba = img.convert("RGBA")
    px = rgba.load()
    w, ht = rgba.size
    out = Image.new("RGBA", (w, ht), (0, 0, 0, 0))
    opx = out.load()
    factor = (100.0 + c) / 100.0
    sat = max(0.0, min(1.0, s / 100.0))
    for y in range(ht):
        for x in range(w):
            r0, g0, b0, a0 = px[x, y]
            if a0 < 2:
                continue
            lum = luminance(r0, g0, b0)
            if c != 0:
                lum = 0.5 + (lum - 0.5) * factor
            if b != 0:
                lum = lum + b / 200.0
            lum = max(0.0, min(1.0, lum))
            nr, ng, nb = hsl_to_rgb(h, sat, lum)
            opx[x, y] = (nr, ng, nb, a0)
    return out


def tint_part(
    img: Image.Image,
    color_cfg: dict | None,
    swaps: dict[str, dict[str, str]] | None = None,
) -> Image.Image:
    rgba = img.convert("RGBA")
    if not color_cfg:
        return rgba
    pal_name = color_cfg.get("palette")
    swap_map: dict[tuple[int, int, int], tuple[int, int, int]] = {}
    if pal_name and swaps and pal_name in swaps:
        for k_hex, v_hex in swaps[pal_name].items():
            kh = k_hex.lstrip("#")
            vh = v_hex.lstrip("#")
            swap_map[(int(kh[0:2], 16), int(kh[2:4], 16), int(kh[4:6], 16))] = (
                int(vh[0:2], 16),
                int(vh[2:4], 16),
                int(vh[4:6], 16),
            )

    h_shift = float(color_cfg.get("h", 0))
    s_shift = float(color_cfg.get("s", 0))
    b_shift = float(color_cfg.get("b", 0))
    c_shift = float(color_cfg.get("c", 0))
    do_colorize = bool(color_cfg.get("colorize", False))
    has_shifts = do_colorize or h_shift or s_shift or b_shift or c_shift

    px = rgba.load()
    w, ht = rgba.size
    out = Image.new("RGBA", (w, ht), (0, 0, 0, 0))
    opx = out.load()
    factor = (100.0 + c_shift) / 100.0

    for y in range(ht):
        for x in range(w):
            r0, g0, b0, a0 = px[x, y]
            if a0 < 2:
                continue
            if (r0, g0, b0) in swap_map:
                r0, g0, b0 = swap_map[(r0, g0, b0)]
            if not has_shifts:
                opx[x, y] = (r0, g0, b0, a0)
                continue
            if do_colorize:
                nh = h_shift
                ns = max(0.0, min(1.0, s_shift / 100.0))
                nl = luminance(r0, g0, b0)
            else:
                oh, os, ol = rgb_to_hsl(r0, g0, b0)
                nh = (oh + h_shift) % 360.0
                ns = max(0.0, min(1.0, os + s_shift / 100.0))
                nl = ol
            if c_shift != 0:
                nl = 0.5 + (nl - 0.5) * factor
            nl = max(0.0, min(1.0, nl + b_shift / 200.0))
            nr, ng, nb = hsl_to_rgb(nh, ns, nl)
            opx[x, y] = (nr, ng, nb, a0)
    return out


def composite_over(dst: Image.Image, src: Image.Image, behind: Image.Image | None = None) -> None:
    """Alpha composite src over dst; on middle row (y 32..63, back view), skip where behind is opaque."""
    dpx = dst.load()
    spx = src.load()
    bpx = behind.load() if behind is not None else None
    w, ht = dst.size
    for y in range(ht):
        is_back = 32 <= y < 64
        for x in range(w):
            sr, sg, sb, sa = spx[x, y]
            if sa < 2:
                continue
            if is_back and bpx is not None and bpx[x, y][3] >= 2:
                continue
            if sa == 255:
                dpx[x, y] = (sr, sg, sb, 255)
            else:
                dr, dg, db, da = dpx[x, y]
                ao = da / 255.0
                as_ = sa / 255.0
                ar = as_ + ao * (1.0 - as_)
                dpx[x, y] = (
                    round((sr * as_ + dr * ao * (1.0 - as_)) / ar),
                    round((sg * as_ + dg * ao * (1.0 - as_)) / ar),
                    round((sb * as_ + db * ao * (1.0 - as_)) / ar),
                    round(ar * 255),
                )


def load_swaps() -> dict[str, dict[str, dict[str, str]]]:
    manifest = json.loads((SRC_ART / "wardrobe.json").read_text(encoding="utf-8"))
    swaps: dict[str, dict[str, dict[str, str]]] = {}
    for cat, items in manifest.get("parts", {}).items():
        for item in items:
            if "swaps" in item:
                swaps[f"{cat}/{item['id']}"] = item["swaps"]
    return swaps


AGENT_PROFILES: dict[str, dict] = {
    # === HQ Executive Suite ===
    "boss": {
        "body": "flat", "eyes": "stern", "hair": "slicked_back", "full": "suit_and_tie",
        "shoes": "boots", "shades": "shades", "watch": "watch",
        "skin_pal": "Light",
        "colors": {
            "hair": {"h": 220, "s": 15, "b": -55, "c": 10, "colorize": True},
            "full": {"h": 225, "s": 35, "b": -45, "c": 15, "colorize": True},
            "tie": {"h": 42, "s": 90, "b": 12, "c": 20, "colorize": True},
            "shoes": {"h": 0, "s": 0, "b": -60, "c": 10, "colorize": True},
        },
    },
    "commander": {
        "body": "flat", "eyes": "plain", "hair": "parted", "top": "turtleneck",
        "jacket": "blazer", "pants": "jeans", "shoes": "boots", "lanyard": "lanyard",
        "colors": {
            "hair": {"h": 215, "s": 25, "b": -35, "c": 10, "colorize": True},
            "top": {"h": 195, "s": 75, "b": 10, "c": 15, "colorize": True},
            "jacket": {"h": 222, "s": 48, "b": -32, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 30, "b": -45, "c": 10, "colorize": True},
            "shoes": {"h": 0, "s": 0, "b": -55, "c": 10, "colorize": True},
        },
    },
    "office_steward": {
        "body": "bust", "eyes": "lashes", "hair": "high_ponytail", "top": "long_sleeved_shirt",
        "jacket": "vest", "pants": "skirt", "shoes": "boots", "lanyard": "lanyard",
        "colors": {
            "hair": {"h": 26, "s": 48, "b": -18, "c": 12, "colorize": True},
            "top": {"h": 0, "s": 0, "b": 75, "c": 25, "colorize": True},
            "jacket": {"h": 172, "s": 62, "b": -12, "c": 12, "colorize": True},
            "pants": {"h": 215, "s": 28, "b": -35, "c": 10, "colorize": True},
            "shoes": {"h": 25, "s": 35, "b": -35, "c": 10, "colorize": True},
        },
    },
    "strategy_calibrator": {
        "body": "flat", "eyes": "plain", "hair": "side_swept", "top": "long_sleeved_shirt",
        "jacket": "vest", "pants": "jeans", "shoes": "boots", "shades": "glasses", "props_paper": True,
        "colors": {
            "hair": {"h": 30, "s": 25, "b": -40, "c": 10, "colorize": True},
            "top": {"h": 210, "s": 20, "b": 65, "c": 20, "colorize": True},
            "jacket": {"h": 36, "s": 55, "b": -15, "c": 12, "colorize": True},
            "pants": {"h": 220, "s": 25, "b": -40, "c": 10, "colorize": True},
        },
    },
    # === Div 1: Survival Cashflow Studio (Warm Amber / Emerald Hacker Vibe) ===
    "pain_hunter": {
        "body": "flat", "eyes": "plain", "hair": "spiky", "top": "tshirt",
        "jacket": "open_shirt", "pants": "jeans", "shoes": "sneakers", "hat": "badge_cap",
        "colors": {
            "hair": {"h": 28, "s": 50, "b": -25, "c": 10, "colorize": True},
            "top": {"h": 0, "s": 0, "b": 75, "c": 20, "colorize": True},
            "jacket": {"h": 24, "s": 78, "b": 4, "c": 15, "colorize": True},
            "hat": {"h": 24, "s": 78, "b": -5, "c": 15, "colorize": True},
            "pants": {"h": 212, "s": 48, "b": -22, "c": 10, "colorize": True},
        },
    },
    "indie_hacker_builder": {
        "body": "flat", "eyes": "plain", "hair": "mop", "top": "tshirt",
        "jacket": "bomber", "pants": "low_cut_jeans", "shoes": "sneakers", "shades": "glasses",
        "colors": {
            "hair": {"h": 20, "s": 35, "b": -48, "c": 10, "colorize": True},
            "top": {"h": 155, "s": 65, "b": 10, "c": 15, "colorize": True},
            "jacket": {"h": 160, "s": 55, "b": -25, "c": 15, "colorize": True},
            "pants": {"h": 215, "s": 35, "b": -35, "c": 10, "colorize": True},
        },
    },
    "monetization_architect": {
        "body": "bust", "eyes": "lashes", "hair": "long_waves", "full": "fitted_dress",
        "jacket": "blazer", "shoes": "boots", "necklace": "necklace",
        "colors": {
            "hair": {"h": 34, "s": 62, "b": 8, "c": 15, "colorize": True},
            "full": {"h": 38, "s": 75, "b": 5, "c": 15, "colorize": True},
            "jacket": {"h": 25, "s": 35, "b": -35, "c": 15, "colorize": True},
        },
    },
    "ruthless_critic": {
        "body": "flat", "eyes": "stern", "hair": "short", "beard": "goatee",
        "full": "business_suit", "shoes": "boots", "shades": "glasses", "props_paper": True,
        "colors": {
            "hair": {"h": 0, "s": 0, "b": -25, "c": 15, "colorize": True},
            "beard": {"h": 0, "s": 0, "b": -25, "c": 15, "colorize": True},
            "full": {"h": 352, "s": 52, "b": -32, "c": 15, "colorize": True},
        },
    },
    # === Div 2: Alpha Stock Trading Floor (Wall St Navy / Crimson / Royal Blue) ===
    "supply_chain_scout": {
        "body": "flat", "eyes": "plain", "hair": "parted", "top": "long_sleeved_shirt",
        "pants": "jeans", "shoes": "boots", "lanyard": "lanyard",
        "colors": {
            "hair": {"h": 25, "s": 40, "b": -35, "c": 10, "colorize": True},
            "top": {"h": 205, "s": 72, "b": 18, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 30, "b": -38, "c": 10, "colorize": True},
        },
    },
    "chip_momentum_tracker": {
        "body": "flat", "eyes": "plain", "hair": "spiky", "top": "turtleneck",
        "jacket": "vest", "pants": "jeans", "shoes": "sneakers", "watch": "watch_both",
        "colors": {
            "hair": {"h": 15, "s": 25, "b": -52, "c": 10, "colorize": True},
            "top": {"h": 0, "s": 0, "b": 78, "c": 20, "colorize": True},
            "jacket": {"h": 214, "s": 68, "b": -15, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 25, "b": -42, "c": 10, "colorize": True},
        },
    },
    "macro_etf_strategist": {
        "body": "bust", "eyes": "lashes", "hair": "bob", "full": "business_suit",
        "shoes": "boots", "shades": "glasses",
        "colors": {
            "hair": {"h": 22, "s": 35, "b": -40, "c": 10, "colorize": True},
            "full": {"h": 216, "s": 52, "b": -22, "c": 15, "colorize": True},
        },
    },
    "chief_risk_officer": {
        "body": "flat", "eyes": "stern", "hair": "slicked_back", "beard": "stubble",
        "full": "suit_and_tie", "shoes": "boots", "shades": "glasses",
        "colors": {
            "hair": {"h": 210, "s": 10, "b": 15, "c": 20, "colorize": True},
            "beard": {"h": 210, "s": 10, "b": 10, "c": 15, "colorize": True},
            "full": {"h": 220, "s": 25, "b": -48, "c": 18, "colorize": True},
            "tie": {"h": 0, "s": 82, "b": 5, "c": 20, "colorize": True},
        },
    },
    "paper_fund_manager": {
        "body": "flat", "eyes": "plain", "hair": "short", "top": "long_sleeved_shirt",
        "jacket": "vest", "pants": "jeans", "shoes": "boots", "watch": "watch",
        "colors": {
            "hair": {"h": 28, "s": 45, "b": -30, "c": 10, "colorize": True},
            "top": {"h": 200, "s": 35, "b": 65, "c": 20, "colorize": True},
            "jacket": {"h": 145, "s": 58, "b": -20, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 25, "b": -40, "c": 10, "colorize": True},
        },
    },
    "news_social_radar": {
        "body": "bust", "eyes": "plain", "hair": "shoulder_length", "top": "tshirt",
        "jacket": "open_shirt", "pants": "jeans", "shoes": "sneakers", "hairshades": "hairshades",
        "colors": {
            "hair": {"h": 14, "s": 58, "b": -10, "c": 15, "colorize": True},
            "top": {"h": 0, "s": 0, "b": 80, "c": 20, "colorize": True},
            "jacket": {"h": 192, "s": 75, "b": 2, "c": 15, "colorize": True},
            "pants": {"h": 215, "s": 40, "b": -25, "c": 10, "colorize": True},
        },
    },
    # === Div 3: Crypto 24/7 Alpha Vault (Gold / Teal / Obsidian) ===
    "crypto_macro_onchain": {
        "body": "flat", "eyes": "plain", "hair": "long_bangs", "top": "turtleneck",
        "jacket": "long_coat", "pants": "jeans", "shoes": "boots",
        "colors": {
            "hair": {"h": 195, "s": 35, "b": -25, "c": 12, "colorize": True},
            "top": {"h": 220, "s": 20, "b": -45, "c": 10, "colorize": True},
            "jacket": {"h": 38, "s": 72, "b": -8, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 20, "b": -50, "c": 10, "colorize": True},
        },
    },
    "crypto_derivatives_sniper": {
        "body": "flat", "eyes": "stern", "hair": "spiky", "top": "tshirt",
        "jacket": "bomber", "pants": "low_cut_jeans", "shoes": "sneakers", "shades": "shades",
        "colors": {
            "hair": {"h": 42, "s": 75, "b": 22, "c": 15, "colorize": True},
            "top": {"h": 0, "s": 0, "b": -45, "c": 10, "colorize": True},
            "jacket": {"h": 175, "s": 70, "b": -12, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 25, "b": -45, "c": 10, "colorize": True},
        },
    },
    "crypto_risk_officer": {
        "body": "bust", "eyes": "stern", "hair": "low_ponytail", "full": "suit_and_tie",
        "shoes": "boots", "shades": "glasses",
        "colors": {
            "hair": {"h": 0, "s": 0, "b": -55, "c": 15, "colorize": True},
            "full": {"h": 220, "s": 18, "b": -45, "c": 15, "colorize": True},
            "tie": {"h": 38, "s": 88, "b": 10, "c": 20, "colorize": True},
        },
    },
    "crypto_paper_trader": {
        "body": "flat", "eyes": "plain", "hair": "bowl_cut", "top": "long_sleeved_shirt",
        "jacket": "vest", "pants": "jeans", "shoes": "sneakers", "hat": "plain_cap",
        "colors": {
            "hair": {"h": 28, "s": 40, "b": -35, "c": 10, "colorize": True},
            "top": {"h": 42, "s": 80, "b": 25, "c": 15, "colorize": True},
            "jacket": {"h": 220, "s": 30, "b": -38, "c": 12, "colorize": True},
            "hat": {"h": 38, "s": 82, "b": 5, "c": 15, "colorize": True},
            "pants": {"h": 220, "s": 30, "b": -38, "c": 10, "colorize": True},
        },
    },
    # === Div 4: Isolated Quant Strategy Lab (Cleanroom White Lab Coats & Emerald/Teal Accents) ===
    "quant_alpha_architect": {
        "body": "flat", "eyes": "plain", "hair": "parted", "top": "turtleneck",
        "jacket": "long_coat", "pants": "jeans", "shoes": "boots", "shades": "glasses",
        "colors": {
            "hair": {"h": 215, "s": 25, "b": -38, "c": 10, "colorize": True},
            "top": {"h": 168, "s": 68, "b": -8, "c": 15, "colorize": True},
            "jacket": {"h": 200, "s": 12, "b": 76, "c": 22, "colorize": True},
            "pants": {"h": 218, "s": 28, "b": -40, "c": 10, "colorize": True},
        },
    },
    "cross_market_data_engineer": {
        "body": "flat", "eyes": "plain", "hair": "mop", "top": "long_sleeved_shirt",
        "jacket": "long_coat", "pants": "jeans", "shoes": "sneakers", "lanyard": "lanyard",
        "colors": {
            "hair": {"h": 25, "s": 45, "b": -32, "c": 10, "colorize": True},
            "top": {"h": 202, "s": 72, "b": 5, "c": 15, "colorize": True},
            "jacket": {"h": 200, "s": 10, "b": 74, "c": 22, "colorize": True},
            "pants": {"h": 220, "s": 30, "b": -35, "c": 10, "colorize": True},
        },
    },
    "regime_microstructure_analyst": {
        "body": "bust", "eyes": "lashes", "hair": "long", "top": "turtleneck",
        "jacket": "long_coat", "pants": "skirt", "shoes": "boots",
        "colors": {
            "hair": {"h": 18, "s": 35, "b": -45, "c": 10, "colorize": True},
            "top": {"h": 152, "s": 60, "b": -5, "c": 15, "colorize": True},
            "jacket": {"h": 200, "s": 10, "b": 76, "c": 22, "colorize": True},
            "pants": {"h": 215, "s": 25, "b": -38, "c": 10, "colorize": True},
        },
    },
    "quant_devil_auditor": {
        "body": "flat", "eyes": "stern", "hair": "slicked_back", "beard": "full_beard",
        "top": "turtleneck", "jacket": "long_coat", "pants": "jeans", "shoes": "boots",
        "shades": "glasses", "props_paper": True,
        "colors": {
            "hair": {"h": 0, "s": 0, "b": 35, "c": 20, "colorize": True},
            "beard": {"h": 0, "s": 0, "b": 30, "c": 20, "colorize": True},
            "top": {"h": 355, "s": 72, "b": -15, "c": 18, "colorize": True},
            "jacket": {"h": 215, "s": 22, "b": -42, "c": 18, "colorize": True},
            "pants": {"h": 220, "s": 20, "b": -50, "c": 12, "colorize": True},
        },
    },
    "forward_paper_verifier": {
        "body": "bust", "eyes": "plain", "hair": "bob", "top": "long_sleeved_shirt",
        "jacket": "long_coat", "pants": "jeans", "shoes": "sneakers", "props_paper": True,
        "colors": {
            "hair": {"h": 32, "s": 50, "b": -15, "c": 12, "colorize": True},
            "top": {"h": 40, "s": 75, "b": 12, "c": 15, "colorize": True},
            "jacket": {"h": 200, "s": 10, "b": 75, "c": 22, "colorize": True},
            "pants": {"h": 215, "s": 28, "b": -36, "c": 10, "colorize": True},
        },
    },
}


def build_character_sheet(cfg: dict, swaps: dict) -> Image.Image:
    sheet = Image.new("RGBA", (128, 96), (0, 0, 0, 0))
    colors = cfg.get("colors", {})

    body_id = cfg.get("body", "flat")
    body_img = tint_part(
        Image.open(SRC_ART / f"body/{body_id}.png"),
        {"palette": cfg.get("skin_pal")} if cfg.get("skin_pal") else None,
        swaps.get(f"body/{body_id}"),
    )
    composite_over(sheet, body_img)

    # Eyes
    eye_shape = cfg.get("eyes", "lashes" if body_id == "bust" else "plain")
    for piece in ("whites.png", "iris.both.png", "lashes.png"):
        ep = SRC_ART / f"eyes/{eye_shape}/{piece}"
        if ep.exists():
            composite_over(sheet, Image.open(ep).convert("RGBA"))

    # Clothes & Accessories in exact LAYERS order
    drawn: dict[str, Image.Image] = {}
    layer_order = [
        ("pants", cfg.get("pants"), None),
        ("top", cfg.get("top"), None),
        ("full", cfg.get("full"), None),
        ("tie", cfg.get("full") if cfg.get("full") == "suit_and_tie" else None, None),
        ("jacket", cfg.get("jacket"), None),
        ("lanyard", cfg.get("lanyard"), None),
        ("necklace", cfg.get("necklace"), None),
        ("watch", cfg.get("watch"), None),
        ("shoes", cfg.get("shoes"), None),
        ("hair", cfg.get("hair"), None),
        ("earrings", cfg.get("earrings"), "hair"),
        ("beard", cfg.get("beard"), None),
        ("shades", cfg.get("shades"), None),
        ("hairshades", cfg.get("hairshades"), None),
        ("hat", cfg.get("hat"), None),
    ]
    for cat, part_id, behind_key in layer_order:
        if not part_id:
            continue
        p = SRC_ART / f"{cat}/{part_id}.png"
        if not p.exists():
            continue
        layer_img = tint_part(Image.open(p), colors.get(cat), swaps.get(f"{cat}/{part_id}"))
        composite_over(sheet, layer_img, drawn.get(behind_key) if behind_key else None)
        drawn[cat] = layer_img

    if cfg.get("props_paper"):
        paper_p = SRC_ART / "props/paper.png"
        if paper_p.exists():
            composite_over(sheet, Image.open(paper_p).convert("RGBA"))

    return sheet


def main() -> None:
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Copy MIT license attribution
    shutil.copy2(SRC_REPO / "LICENSE", OUT_DIR / "LICENSE-pixel-agents.txt")

    # 2. Copy furniture PNGs & manifests
    shutil.copytree(SRC_PUBLIC / "assets/furniture", OUT_DIR / "furniture")
    shutil.copytree(SRC_PUBLIC / "assets/pets", OUT_DIR / "pets")
    shutil.copytree(SRC_PUBLIC / "assets/carpets", OUT_DIR / "carpets")

    # 3. Bake pre-colorized division floor tiles (16x16)
    floors_out = OUT_DIR / "floors"
    floors_out.mkdir(parents=True, exist_ok=True)
    for f in (SRC_PUBLIC / "assets/floors").glob("*.png"):
        shutil.copy2(f, floors_out / f.name)

    floor_recipes = {
        "hq_oak": ("floor_1.png", 25, 48, -43, -82),          # Authentic pixel-agents Rich Warm Oak
        "lounge_tile": ("floor_2.png", 32, 24, -18, -82),     # Warm Cozy Sandstone Lounge
        "div1_walnut": ("floor_1.png", 20, 44, -56, -80),     # Indie Studio Deep Espresso Walnut
        "div2_navy": ("floor_3.png", 209, 39, -32, -80),      # Authentic pixel-agents Studio Slate Blue
        "div3_obsidian": ("floor_4.png", 222, 28, -62, -78),  # Crypto Vault Deep Obsidian Slate
        "div4_cleanroom": ("floor_2.png", 186, 32, -26, -80), # Quant Cleanroom Muted Teal-Slate
        "hall_corridor": ("floor_6.png", 215, 16, -54, -82),  # Central Corridor Dark Basalt
        "checker_lab": ("floor_8.png", 195, 14, -22, -45),    # Cleanroom Airlock Subtle Checker
    }
    for name, (src_file, h, s, b, c) in floor_recipes.items():
        src_im = Image.open(SRC_PUBLIC / "assets/floors" / src_file)
        colorize_image(src_im, h, s, b, c).save(floors_out / f"{name}.png")

    # 4. Bake pre-colorized 64x128 16-bitmask wall sheets (authentic dark slate caps & moody 3D faces)
    walls_out = OUT_DIR / "walls"
    walls_out.mkdir(parents=True, exist_ok=True)
    wall0 = Image.open(SRC_PUBLIC / "assets/walls/wall_0.png")
    shutil.copy2(SRC_PUBLIC / "assets/walls/wall_0.png", walls_out / "wall_0.png")
    wall_recipes = {
        "wall_slate": (214, 30, -96, -52),
        "wall_warm": (216, 26, -92, -52),
        "wall_quant": (192, 34, -88, -50),
    }
    for wname, (h, s, b, c) in wall_recipes.items():
        colorize_image(wall0, h, s, b, c).save(walls_out / f"{wname}.png")

    # 5. Bake all 23 bespoke 128x96 character sheets!
    chars_out = OUT_DIR / "chars"
    chars_out.mkdir(parents=True, exist_ok=True)
    swaps = load_swaps()
    for agent_id, cfg in AGENT_PROFILES.items():
        sheet = build_character_sheet(cfg, swaps)
        sheet.save(chars_out / f"{agent_id}.png")

    print(f"[BAKED] {len(AGENT_PROFILES)} character sheets, {len(floor_recipes)} custom floors, furniture & pets -> {OUT_DIR}")


if __name__ == "__main__":
    main()
