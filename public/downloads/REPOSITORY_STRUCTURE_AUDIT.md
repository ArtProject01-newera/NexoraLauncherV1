# Nexora Launcher — Repository Structure Audit

> **AUDIT CONCLUSION:** Repository `NexoraLauncherV1` saat ini adalah **aplikasi web Vite + React + TypeScript** (workbench audit, dokumentasi, dan simulasi UI), **BUKAN** native Android Minecraft Java Launcher yang dapat dikompilasi menjadi APK.
>
> Karena pohon proyek Android/Gradle belum ada di root repository, **`.github/workflows/android-apk.yml` sengaja BELUM dibuat** agar tidak menjadi workflow Gradle palsu.

---

## 1. Hasil Pemeriksaan 10 Poin Aktual di Disk

| # | Item Audit | Status Aktual | Bukti di Repository |
| ---: | --- | :---: | --- |
| 1 | Source `Star1xr/ZalithLauncher2Plus` | **BELUM ADA** | Hanya ada referensi parsial di `public/downloads/` — tidak ada clone/modul Android asli. |
| 2 | `settings.gradle.kts` (root) | **TIDAK ADA** | Tidak ada di root. Hanya salinan referensi `public/downloads/settings.gradle.kts`. |
| 3 | `build.gradle.kts` (root & modul) | **TIDAK ADA** | Tidak ada di root atau `ZalithLauncher/`. Hanya salinan `public/downloads/ZalithLauncher.build.gradle.kts`. |
| 4 | `gradle.properties` (root & modul) | **TIDAK ADA** | Tidak ada di root. Hanya salinan `public/downloads/ZalithLauncher.gradle.properties`. |
| 5 | `gradlew` / `gradle/wrapper/` | **TIDAK ADA** | Tidak ada `gradlew`, `gradlew.bat`, atau `gradle-wrapper.jar` di repository. |
| 6 | Folder Android application module | **TIDAK ADA** | Seluruh 6 modul (`:ZalithLauncher`, `:LWJGL`, `:LayerController`, `:ColorPicker`, `:Terracotta`, `:InputMap`) belum tersedia. |
| 7 | Kotlin source code | **PARSIAL (Referensi)** | `0` file `.kt` di `src/`. Hanya `30` file `.kt` berdiri sendiri di `public/downloads/` (bukan di bawah `src/main/java/`). |
| 8 | Native libraries (`.so`, `.aar`, C/C++) | **TIDAK ADA** | `0` file `.so`, `0` `.aar`, `0` `.jar`, `0` `Android.mk`, `0` `CMakeLists.txt` di repository. |
| 9 | Java Runtime (`.tar.xz`) | **TIDAK ADA** | `0` file `jre-8`, `jre-17`, `jre-21`, `jre-25` (`bin-arm.tar.xz` / `bin-arm64.tar.xz`) di repository. |
| 10 | Konfigurasi ARMv7 & ARM64 | **REFERENSI SAJA** | `abiFilters += listOf("armeabi-v7a", "arm64-v8a")` hanya tercatat di file referensi `public/downloads/ZalithLauncher.build.gradle.kts`. |

### Pemeriksaan Tambahan
- **`.github/workflows/`**: **TIDAK ADA** di root repository (`nexora_debug_arm.yml` dan `nexora_release_v1.yml` hanya tersimpan sebagai template di `public/downloads/`).
- **`LICENSE` di root**: **TIDAK ADA** di root repository (hanya `public/downloads/LICENSE_GPL3.txt`). Saat migrasi, file `LICENSE` GPL-3.0 dari upstream **wajib** dipertahankan di root.
- **Catatan Keamanan `public/downloads/ZalithLauncher.gradle.properties`**: Berisi string password debug default dari upstream (`default_store_password`, `default_key_password`). Saat migrasi ke repo Android asli, pindahkan ke environment variable / GitHub Secrets dan jangan simpan keystore release di repository.

---

## 2. Daftar File & Modul yang Belum Tersedia

Untuk menjadi project Android native yang benar-benar bisa di-build:

1. **Root Gradle files:** `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties`, `gradlew`, `gradlew.bat`, `gradle/wrapper/gradle-wrapper.{jar,properties}`, `gradle/libs.versions.toml`.
2. **Lisensi di root:** `LICENSE` (GPL-3.0 asli dari `Star1xr/ZalithLauncher2Plus`).
3. **6 Modul Gradle lengkap:**
   - `:ZalithLauncher/` (~720 file Kotlin, 26 Java, 49 C/C++ `src/main/jni/` + `Android.mk`, `res/`, `assets/`, `jniLibs/`, `libs/`).
   - `:LWJGL/` (38 file Java + 16 JAR di `libs/`).
   - `:LayerController/` (55 file Kotlin).
   - `:ColorPicker/` (9 file Kotlin).
   - `:Terracotta/` (1 Java + 4 `.so` di `jniLibs/`).
   - `:InputMap/` (1 Kotlin + 6 Java).
4. **Native Binaries & AAR/JAR:**
   - `ZalithLauncher/src/main/jniLibs/arm64-v8a/*.so` & `armeabi-v7a/*.so`
   - `ZalithLauncher/libs/*.aar` (`kopper-zink-release.aar`, `lwjgl3-natives-release.aar`, `openal-soft-release.aar`, `spirv-cross-natives.aar`) dan `opennbt-1.6.jar`
5. **Java Runtime & JNA Assets:**
   - `ZalithLauncher/src/main/assets/runtimes/jre-{8,17,21,25}/bin-{arm,arm64}.tar.xz`
   - `ZalithLauncher/src/main/assets/runtimes/jna/jna-arm64.zip` (dan tambahkan `jna-arm.zip` jika ingin dukungan JNA penuh pada `armeabi-v7a`).
6. **File template yang tetap dipertahankan (jangan dihapus):** `src/`, `package.json`, `vite.config.ts`, `index.html`, dan `public/downloads/`.

---

## 3. Rencana Migrasi ke Source Fork `ZalithLauncher2Plus`

Gunakan skrip bantu `public/downloads/migrate_zalith_upstream.sh` pada komputer lokal yang memiliki Git & koneksi internet (tidak bisa dijalankan di dalam container web ini):

1. Clone `https://github.com/Star1xr/ZalithLauncher2Plus` ke direktori kerja terpisah (`android-upstream/`).
2. Verifikasi commit SHA, keberadaan `LICENSE` (GPL-3.0), `gradlew`, dan seluruh 6 modul.
3. Simpan kode web yang ada di repo ini (misalnya tetap di root atau dipindah ke subfolder `workbench/` tanpa menghapus satu pun file).
4. Salin seluruh source Android, Gradle wrapper, `jniLibs/`, `libs/`, dan `assets/runtimes/` dari upstream ke cabang migrasi (mis. `feat/android-source-migration`).
5. Terapkan file kustomisasi Nexora (`com.nexora.launcher`, `NexoraFileGuard.kt`, `NexoraWorldBackupManager.kt`, `NexoraStoragePermissions.kt`, `NexoraPerformanceConfig.kt`, `NexoraPreferences.kt`, dll.).
6. Perbaiki blocker pra-build dari Phase 13:
   - Selesaikan duplikasi `libopenal.so` (`pickFirsts` atau hapus salinan duplikat).
   - Evaluasi penambahan `jna-arm.zip` untuk `armeabi-v7a`.
   - Hapus password hardcoded & keystore debug yang tidak diperlukan dari `gradle.properties` (gunakan env vars / GitHub Secrets).
7. **Baru setelah seluruh file Android/Gradle aktual masuk ke repository**, buat `.github/workflows/android-apk.yml` yang sesuai dengan struktur Gradle aktual dan uji build `arm64`, `arm`, serta pengujian perangkat fisik.

---

## 4. Daftar Pekerjaan Berikutnya (Urutan Prioritas)

1. **[P0]** Impor source lengkap `Star1xr/ZalithLauncher2Plus` (6 modul, `gradlew`, `jni/`, `jniLibs/`, `libs/`, `assets/runtimes/`, dan `LICENSE` GPL-3.0 di root).
2. **[P0]** Pastikan tidak ada release keystore/password di repository; gunakan GitHub Secrets.
3. **[P0]** Selesaikan konflik duplikasi `libopenal.so` antara `jniLibs/` dan `openal-soft-release.aar`.
4. **[P1]** Integrasikan 30 file `.kt` kustomisasi Nexora ke paket `src/main/java/com/movtery/zalithlauncher/...` yang benar dan sesuaikan `applicationId = "com.nexora.launcher"`.
5. **[P1]** Buat `.github/workflows/android-apk.yml` berdasarkan konfigurasi Gradle aktual yang sudah ada di repository.
6. **[P1]** Jalankan `./gradlew :ZalithLauncher:assembleDebug -Darch=arm64` dan `-Darch=arm` di runner CI/lokal.
7. **[P2]** Uji instalasi dan seluruh 12 skenario Phase 13 (`compatibility_check.sh`) pada perangkat fisik `arm64-v8a` dan `armeabi-v7a`.
8. **[P2]** Evaluasi penambahan `jna-arm.zip` (`armeabi-v7a`), helper VirGL (`arm64-v8a`), dan perataan 16 KB page-size (Android 15+).
