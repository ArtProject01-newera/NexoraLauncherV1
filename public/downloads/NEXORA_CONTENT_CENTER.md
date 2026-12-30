# Nexora Launcher — Content Center Report

- **Application:** Nexora Launcher (`com.nexora.launcher`)
- **Upstream Base Plan:** `Star1xr/ZalithLauncher2Plus` (GPL-3.0)
- **Web Runtime:** Vite + React + TypeScript workbench (live browser client)

## 1. Integrated Providers

| Provider | Status | Mode | Notes |
| --- | --- | --- | --- |
| **Modrinth REST API v2** | ✅ **Integrated & Live** | Primary | Official HTTPS CORS API (`https://api.modrinth.com/v2`), zero dummy data |
| **CurseForge API v1** | ⏳ **Adapter + Backend Proxy Ready** | Secondary | Requires server-side `CURSEFORGE_API_KEY` via `curseforge-proxy.example.ts` (never embedded in APK or JS bundle) |

## 2. Official API Endpoints Used (Modrinth v2)

- `GET /v2/search` — live search, facets (`project_type`, `versions`, `categories`, `author`), sort (`downloads`, `follows`, `updated`, `newest`, `relevance`), pagination (`offset`, `limit`, `total_hits`)
- `GET /v2/project/{id|slug}` — full details, description, license, gallery, loaders, game versions, source/issue/wiki links
- `GET /v2/project/{id|slug}/members` — real author & contributor attribution
- `GET /v2/project/{id|slug}/version` — full version listing, release channel, files, SHA-1/SHA-512 hashes, dependencies
- `GET /v2/version/{id}` — pinned dependency resolution
- `GET /v2/tag/game_version` — live Minecraft release version filter list

**User-Agent Policy:**
- Android Kotlin (`NexoraContentApiClient.kt`): `NexoraLauncher/1.0.0 (com.nexora.launcher; contact@nexoralauncher.local)`
- Browser `fetch()`: browsers prohibit overriding `User-Agent` per Fetch spec; documented honestly.

## 3. Working Features

- **Overview, Mods, Resource Packs, Shaders, Modpacks, Downloads, Installed** navigation
- 350ms debounced search, pagination, TTL in-memory cache, `AbortController`, retry & HTTP `429 Retry-After` handling
- Live **Compatibility Engine**: MC version, mod loader, Java runtime, shader loader + Android renderer matrix (`MobileGlues`, `LTW`, `Zink/Turnip`, `VirGL`, `GL4ES`), `arm64-v8a` vs `armeabi-v7a` constraints, required/incompatible dependencies, trusted HTTPS CDN allowlist (`cdn.modrinth.com`, `edge.forgecdn.net`, `mediafilez.forgecdn.net`)
- Explicit override gate: blocks incompatible downloads unless the user confirms manually
- Live **Dependency Resolver** querying Modrinth API for required/optional dependencies
- Real **Streaming Download Manager**: live progress, speed, HTTP `Range` pause/resume (when supported by server), cancel, retry, duplicate detection, **real Web Crypto API `SHA-1` & `SHA-512` verification** before completing, browser file save
- **Modpack `.mrpack` Safe Inspector**: parses `modrinth.index.json` locally using `DecompressionStream('deflate-raw')` and checks trusted URLs, hashes, dependencies, and ZipSlip path traversal
- **Installed Content Registry**: enable/disable toggle, resource pack load-order priority (Up/Down), live **Check Updates** against Modrinth, confirmation-gated removal, manifest JSON export
- **Android Kotlin Reference Artifacts**: `NexoraContentApiClient.kt`, `NexoraCompatibilityEngine.kt`, `NexoraContentDownloadManager.kt`

## 4. Not Yet Available / Honest Limitations

- **Live CurseForge search** is inactive until a backend proxy with `CURSEFORGE_API_KEY` is deployed (`VITE_CURSEFORGE_PROXY_URL`).
- **Direct `.minecraft/` disk installation on Android** requires migrating the real `Star1xr/ZalithLauncher2Plus` Android/Gradle source into this repository (currently Vite/React web).
- **Automated full `.mrpack` multi-file extraction & dependency installer** runs as manifest inspection + individual download queuing in the browser workbench; full isolated-instance unpacking belongs in the Android Kotlin runtime.
- **Physical ARMv7 / ARM64 runtime verification** has not been executed on real Android hardware.
