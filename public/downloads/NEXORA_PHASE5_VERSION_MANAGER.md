# Nexora Launcher — Phase 5: Official Minecraft Version Manager Report

- **Source:** `https://piston-meta.mojang.com/mc/game/version_manifest_v2.json`
- **No hardcoded or dummy versions.** All data loaded dynamically from Mojang Manifest v2.

## Live Manifest Audit (2026-12-30)

- **Total Versions Read:** **936**
- **Latest Release:** **`26.4.1`**
- **Latest Snapshot:** **`26.4.1`**
- **Counts by Category:**
  - `release`: **105**
  - `snapshot`: **770**
  - `old_beta`: **26**
  - `old_alpha`: **35**

## Live Metadata & Download Verification (`26.4.1`)

- Version Metadata JSON (`piston-meta.mojang.com`): **HTTP 200**, CORS `*`, **SHA-1 MATCH: `true`**
- Required Java Runtime: **`java-runtime-epsilon` (Java 25)**
- Minimum Launcher Version: **`21`**
- Client JAR (`piston-data.mojang.com`): `42,629,497` bytes, `HEAD` **HTTP 200**, CORS `*`, `accept-ranges: bytes` (resumable), SHA-1 `c51ee711a01fe08367403248f57ab6be85b372ac`
- Asset Index (`id: 36`): `485,408,223` total asset size, **HTTP 200**, CORS `*`, **SHA-1 MATCH: `true`**
- Libraries Declared: **115**
- Logging XML Config: **HTTP 200**, CORS `*`

## Mod Loader Official API Status

- **Fabric Meta v2 (`meta.fabricmc.net/v2`)**: HTTP 200, CORS `*` — **Live in Web UI & Kotlin**
- **Quilt Meta v3 (`meta.quiltmc.org/v3`)**: HTTP 200, CORS `*` — **Live in Web UI & Kotlin**
- **Forge (`files.minecraftforge.net`)**: HTTP 200, CORS `null` — **Android Kotlin OkHttp only** (blocked by browser CORS)
- **NeoForge (`maven.neoforged.net`)**: HTTP 200, CORS `null` — **Android Kotlin OkHttp only** (blocked by browser CORS)

## Honest Architecture & Testing Status

- **Web Workbench**: Live fetch/cache/offline fallback, ALL 936 versions accessible via pagination & debounced search, SHA-1 metadata + streaming Client JAR/Asset Index/Logging XML download verification.
- **ARMv7 / ARM64 Execution**: Not yet tested on physical Android hardware; `java-runtime-epsilon` (Java 25) is flagged as needing ARMv7 32-bit build verification.
- **Full `.minecraft/libraries/` & `assets/objects/` unpacking + Minecraft launch**: Requires migrating `Star1xr/ZalithLauncher2Plus` Android/Gradle source into the repository.
