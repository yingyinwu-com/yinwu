#!/usr/bin/env python3
"""
Patch the generated Tauri v2 Android project (`src-tauri/gen/android`) after
`tauri android init` to add required network, cleartext audio stream, wake-lock,
foreground media service permissions, and release keystore signing config.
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
APP_GRADLE_KTS = ANDROID_GEN / "app" / "build.gradle.kts"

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


def patch_gradle_signing() -> None:
    if not APP_GRADLE_KTS.exists():
        print(f"Skipping Gradle signing patch (not found: {APP_GRADLE_KTS})")
        return

    content = APP_GRADLE_KTS.read_text(encoding="utf-8")
    if "keystore.properties" in content:
        print("Gradle signing config already present.")
        return

    imports_block = (
        "import java.io.FileInputStream\n"
        "import java.util.Properties\n\n"
    )
    if "import java.util.Properties" not in content:
        content = imports_block + content

    signing_snippet = """
    signingConfigs {
        create("release") {
            val propsFile = rootProject.file("keystore.properties")
            if (propsFile.exists()) {
                val props = Properties()
                props.load(FileInputStream(propsFile))
                storeFile = props["storeFile"]?.toString()?.let { file(it) }
                storePassword = props["storePassword"]?.toString()
                keyAlias = props["keyAlias"]?.toString()
                keyPassword = props["keyPassword"]?.toString()
            }
        }
    }
"""

    if "buildTypes {" in content:
        content = content.replace("buildTypes {", signing_snippet + "\n    buildTypes {", 1)
        content = content.replace(
            'getByName("release") {',
            'getByName("release") {\n            signingConfig = signingConfigs.getByName("release")',
            1,
        )

    APP_GRADLE_KTS.write_text(content, encoding="utf-8")
    print(f"Patched release signing configuration in {APP_GRADLE_KTS}")


def main() -> None:
    patch_manifest()
    patch_gradle_signing()


if __name__ == "__main__":
    main()
