from __future__ import annotations

import os
import shutil
import subprocess
import sys
import urllib.parse
import zipfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
ANDROID_DIR = ROOT_DIR / "android"
OUTPUT_APK = ROOT_DIR / "cosori-kucharka.apk"


def detect_paths() -> tuple[str | None, str | None, str | None]:
    java_home = os.environ.get("JAVA_HOME")
    sdk_root = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    gradle_bin = shutil.which("gradle")

    if os.name == "nt":
        local_app = Path(os.environ.get("LOCALAPPDATA", ""))
        cand_jdk = local_app / "Programs" / "jdk-17"
        if not java_home and (cand_jdk / "bin" / "java.exe").is_file():
            java_home = str(cand_jdk)
        cand_sdk = local_app / "Android" / "Sdk"
        if not sdk_root and cand_sdk.is_dir():
            sdk_root = str(cand_sdk)
        cand_gradle = local_app / "Programs" / "gradle-8.10.2" / "bin" / "gradle.bat"
        if not gradle_bin and cand_gradle.is_file():
            gradle_bin = str(cand_gradle)

    return java_home, sdk_root, gradle_bin


def build_gradle_jvm_args(java_home: str | None) -> list[str]:
    extra: list[str] = []
    ssl_cert = os.environ.get("SSL_CERT_FILE")
    if ssl_cert and Path(ssl_cert).is_file() and java_home:
        jdk_path = Path(java_home)
        keytool = jdk_path / "bin" / ("keytool.exe" if os.name == "nt" else "keytool")
        src_cacerts = jdk_path / "lib" / "security" / "cacerts"
        if keytool.is_file() and src_cacerts.is_file():
            tmp_ts = Path(os.environ.get("TEMP", "/tmp")) / "cosori_gradle_cacerts"
            shutil.copy2(src_cacerts, tmp_ts)
            subprocess.run(
                [
                    str(keytool),
                    "-importcert",
                    "-noprompt",
                    "-trustcacerts",
                    "-alias",
                    "proxy_ca",
                    "-file",
                    ssl_cert,
                    "-keystore",
                    str(tmp_ts),
                    "-storepass",
                    "changeit",
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            extra.append(f"-Djavax.net.ssl.trustStore={tmp_ts}")
            extra.append("-Djavax.net.ssl.trustStorePassword=changeit")

    proxy_url = os.environ.get("https_proxy") or os.environ.get("HTTPS_PROXY")
    if proxy_url:
        p = urllib.parse.urlparse(proxy_url)
        if p.hostname and p.port:
            extra.extend([
                f"-Dhttp.proxyHost={p.hostname}",
                f"-Dhttp.proxyPort={p.port}",
                f"-Dhttps.proxyHost={p.hostname}",
                f"-Dhttps.proxyPort={p.port}",
            ])
    return extra


def main() -> None:
    java_home, sdk_root, gradle_bin = detect_paths()
    env = os.environ.copy()
    if java_home:
        env["JAVA_HOME"] = java_home
        env["PATH"] = str(Path(java_home) / "bin") + os.pathsep + env.get("PATH", "")
    if sdk_root:
        env["ANDROID_HOME"] = sdk_root
        env["ANDROID_SDK_ROOT"] = sdk_root

    jvm_args = build_gradle_jvm_args(java_home)
    if jvm_args:
        env["GRADLE_OPTS"] = " ".join(jvm_args)

    gradlew = ANDROID_DIR / ("gradlew.bat" if os.name == "nt" else "gradlew")
    if not gradlew.is_file():
        if not gradle_bin:
            print("CHYBA: Chybí gradlew i lokální instalace Gradle.", file=sys.stderr)
            sys.exit(1)
        print("[GRADLE] Generuji Gradle Wrapper (8.10.2)...")
        subprocess.run(
            [gradle_bin, "wrapper", "--gradle-version", "8.10.2", "--no-daemon"],
            cwd=str(ANDROID_DIR),
            env=env,
            check=True,
        )

    if os.name != "nt":
        gradlew.chmod(0o755)

    print("[ANDROID] Kompiluji offline Android aplikaci Cosori Kuchařka (assembleRelease)...")
    subprocess.run(
        [str(gradlew), "assembleRelease", "--no-daemon", *jvm_args],
        cwd=str(ANDROID_DIR),
        env=env,
        check=True,
    )

    built_apk = ANDROID_DIR / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"
    if not built_apk.is_file():
        candidates = list((ANDROID_DIR / "app" / "build" / "outputs" / "apk").rglob("*.apk"))
        if not candidates:
            print("CHYBA: Výstupní .apk nebyl po kompilaci nalezen.", file=sys.stderr)
            sys.exit(1)
        built_apk = candidates[0]

    shutil.copy2(built_apk, OUTPUT_APK)

    # Kontrola zabalených offline assetů uvnitř APK
    with zipfile.ZipFile(OUTPUT_APK) as zf:
        names = set(zf.namelist())
        webp_in_apk = [n for n in names if n.startswith("assets/images/") and n.endswith(".webp")]
        has_json = "assets/data/recipes_cs.json" in names
        has_html = "assets/index.html" in names

    size_mb = OUTPUT_APK.stat().st_size / (1024 * 1024)
    print("=" * 60)
    print(f"HOTOVO! Instalační balíček: {OUTPUT_APK}")
    print(f"Velikost .apk:              {size_mb:.2f} MB")
    print(f"Vložené offline assety:     HTML={has_html}, JSON={has_json}, WebP fotek={len(webp_in_apk)}")
    print("=" * 60)


if __name__ == "__main__":
    main()
