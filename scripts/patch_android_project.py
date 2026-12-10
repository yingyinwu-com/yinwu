#!/usr/bin/env python3
"""
Patch the generated Tauri v2 Android project (`src-tauri/gen/android`) after
`tauri android init` to add required network, cleartext audio stream, wake-lock,
foreground media service, and notification permissions.
Note: APK release signing is handled cleanly via `zipalign` + `apksigner` in CI,
so `app/build.gradle.kts` is left untouched to avoid Kotlin DSL conflicts.
"""

from __future__ import annotations

import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANDROID_GEN = ROOT / "src-tauri" / "gen" / "android"
MANIFEST_PATH = ANDROID_GEN / "app" / "src" / "main" / "AndroidManifest.xml"
RES_XML_DIR = ANDROID_GEN / "app" / "src" / "main" / "res" / "xml"
NET_SEC_TEMPLATE = ROOT / "src-tauri" / "mobile" / "android" / "network_security_config.xml"

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)

REQUIRED_PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.WAKE_LOCK",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "android.permission.POST_NOTIFICATIONS",
]


def patch_manifest() -> None:
    if not MANIFEST_PATH.exists():
        raise FileNotFoundError(f"AndroidManifest.xml not found at {MANIFEST_PATH}")

    tree = ET.parse(MANIFEST_PATH)
    root = tree.getroot()

    existing_perms = {
        el.get(f"{{{ANDROID_NS}}}name")
        for el in root.findall("uses-permission")
    }

    for perm in REQUIRED_PERMISSIONS:
        if perm not in existing_perms:
            el = ET.Element("uses-permission")
            el.set(f"{{{ANDROID_NS}}}name", perm)
            root.insert(0, el)

    app_el = root.find("application")
    if app_el is not None:
        app_el.set(f"{{{ANDROID_NS}}}usesCleartextTraffic", "true")
        app_el.set(
            f"{{{ANDROID_NS}}}networkSecurityConfig",
            "@xml/network_security_config",
        )

    tree.write(MANIFEST_PATH, encoding="utf-8", xml_declaration=True)

    RES_XML_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(NET_SEC_TEMPLATE, RES_XML_DIR / "network_security_config.xml")
    print(f"Patched {MANIFEST_PATH} and copied network_security_config.xml")


def main() -> None:
    patch_manifest()


if __name__ == "__main__":
    main()
