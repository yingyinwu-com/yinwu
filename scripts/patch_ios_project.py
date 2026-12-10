#!/usr/bin/env python3
"""
Patch the generated Tauri v2 iOS project Info.plist after `tauri ios init`
to enable background audio playback (`UIBackgroundModes: ["audio"]`) and
HTTP/HTTPS audio stream compatibility (`NSAppTransportSecurity`).
"""

from __future__ import annotations

import plistlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IOS_GEN = ROOT / "src-tauri" / "gen" / "apple"


def patch_plist(plist_path: Path) -> None:
    with plist_path.open("rb") as f:
        data = plistlib.load(f)

    bg_modes = list(data.get("UIBackgroundModes", []))
    if "audio" not in bg_modes:
        bg_modes.append("audio")
    data["UIBackgroundModes"] = bg_modes

    ats = dict(data.get("NSAppTransportSecurity", {}))
    ats["NSAllowsArbitraryLoads"] = True
    ats["NSAllowsArbitraryLoadsInMedia"] = True
    data["NSAppTransportSecurity"] = ats

    with plist_path.open("wb") as f:
        plistlib.dump(data, f)

    print(f"Patched iOS Info.plist: {plist_path}")


def main() -> None:
    if not IOS_GEN.exists():
        raise FileNotFoundError(f"iOS project directory not found: {IOS_GEN}")

    plists = list(IOS_GEN.rglob("Info.plist"))
    if not plists:
        raise FileNotFoundError(f"No Info.plist found inside {IOS_GEN}")

    for p in plists:
        if "Tests" not in str(p):
            patch_plist(p)


if __name__ == "__main__":
    main()
