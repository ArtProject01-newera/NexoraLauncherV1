import type {
  CompatibilityIssue,
  CompatibilityReport,
  ContentProjectType,
  ContentVersion,
  NexoraInstanceProfile,
} from '../types/content';

export const TRUSTED_CONTENT_HOSTS = [
  'cdn.modrinth.com',
  'edge.forgecdn.net',
  'mediafilez.forgecdn.net',
] as const;

export function isTrustedContentUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return TRUSTED_CONTENT_HOSTS.some(
      (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

export function getRequiredJavaForMcVersion(mcVersion: string): number {
  const parts = mcVersion.split('.').map((p) => Number.parseInt(p, 10));
  if (Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return 21;
  const [, minor, patch = 0] = parts;
  if (minor <= 16) return 8;
  if (minor === 17) return 16;
  if (minor >= 18 && minor <= 19) return 17;
  if (minor === 20 && patch <= 4) return 17;
  return 21;
}

export function getInstallPathForType(type: ContentProjectType, instanceName?: string): string {
  switch (type) {
    case 'mod':
      return '.minecraft/mods/';
    case 'resourcepack':
      return '.minecraft/resourcepacks/';
    case 'shader':
      return '.minecraft/shaderpacks/';
    case 'modpack': {
      const safe = (instanceName || 'modpack')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
      return `.minecraft/instances/${safe || 'modpack'}/`;
    }
  }
}

export function evaluateCompatibility(
  version: ContentVersion,
  projectType: ContentProjectType,
  instance: NexoraInstanceProfile,
  installedProjectIds: Set<string>,
  projectTitle?: string
): CompatibilityReport {
  const issues: CompatibilityIssue[] = [];
  const requiredJavaVersion = getRequiredJavaForMcVersion(instance.mcVersion);

  // 1. Official HTTPS host & integrity hash checks
  const primaryFile = version.files.find((f) => f.primary) ?? version.files[0];
  const trustedSource = primaryFile ? isTrustedContentUrl(primaryFile.url) : false;

  if (!primaryFile) {
    issues.push({
      severity: 'error',
      code: 'NO_FILES',
      message: 'This version contains no downloadable files from the provider.',
    });
  } else {
    if (!trustedSource) {
      issues.push({
        severity: 'error',
        code: 'UNTRUSTED_URL',
        message: `Blocked non-official download host: ${primaryFile.url}`,
      });
    }
    if (!primaryFile.hashes.sha512 && !primaryFile.hashes.sha1) {
      issues.push({
        severity: 'warning',
        code: 'MISSING_HASH',
        message: 'Provider did not publish SHA-1/SHA-512 checksums for this file.',
      });
    }
  }

  // 2. Minecraft version compatibility
  if (
    version.gameVersions.length > 0 &&
    !version.gameVersions.includes(instance.mcVersion)
  ) {
    issues.push({
      severity: 'error',
      code: 'MC_VERSION_MISMATCH',
      message: `Targets Minecraft ${version.gameVersions.slice(0, 4).join(', ')}${version.gameVersions.length > 4 ? '…' : ''}, but active instance is ${instance.mcVersion}.`,
    });
  }

  // 3. Java runtime compatibility
  if (instance.javaVersion < requiredJavaVersion) {
    issues.push({
      severity: 'error',
      code: 'JAVA_TOO_OLD',
      message: `Minecraft ${instance.mcVersion} requires Java ${requiredJavaVersion}+, but active instance uses Java ${instance.javaVersion}.`,
    });
  }

  // 4. Loader / Shader compatibility
  const lowerLoaders = version.loaders.map((l) => l.toLowerCase());
  if (projectType === 'mod' || projectType === 'modpack') {
    if (instance.loader === 'vanilla') {
      issues.push({
        severity: 'error',
        code: 'VANILLA_INSTANCE',
        message: `Active instance is Vanilla. A mod loader (${lowerLoaders.join(' / ') || 'Fabric/Forge/NeoForge'}) is required.`,
      });
    } else if (lowerLoaders.length > 0 && !lowerLoaders.includes(instance.loader)) {
      issues.push({
        severity: 'error',
        code: 'LOADER_MISMATCH',
        message: `Requires loader ${version.loaders.join(' / ')}, but active instance uses ${instance.loader}.`,
      });
    }
  } else if (projectType === 'shader') {
    if (instance.shaderLoader === 'none') {
      issues.push({
        severity: 'error',
        code: 'SHADER_LOADER_MISSING',
        message: `No shader loader configured on active instance. Install Iris (recommended for Fabric/NeoForge) or OptiFine first.`,
      });
    } else if (
      lowerLoaders.length > 0 &&
      !lowerLoaders.includes(instance.shaderLoader) &&
      !lowerLoaders.includes('minecraft')
    ) {
      issues.push({
        severity: 'warning',
        code: 'SHADER_LOADER_MISMATCH',
        message: `Shader declares support for ${version.loaders.join(' / ')}; active shader loader is ${instance.shaderLoader}.`,
      });
    }

    // Honest Android mobile renderer matrix notes
    if (instance.renderer === 'gl4es' || instance.renderer === 'virgl') {
      issues.push({
        severity: 'error',
        code: 'RENDERER_SHADER_UNSUPPORTED',
        message: `Renderer "${instance.renderer}" has severely limited GLSL/shader support on Android. Switch to MobileGlues or Zink/Turnip (ARM64) before expecting shaders to render.`,
      });
    } else if (instance.renderer === 'mobileglues' || instance.renderer === 'ltw') {
      issues.push({
        severity: 'warning',
        code: 'MOBILE_RENDERER_VERIFY',
        message: `Shader compatibility on Android (${instance.renderer}) varies by GPU driver. Heavy PBR/raytraced packs may crash or show black screens.`,
      });
    } else if (instance.renderer === 'zink_turnip') {
      issues.push({
        severity: 'info',
        code: 'TURNIP_ADRENO_ONLY',
        message: 'Zink/Turnip requires ARM64 with Qualcomm Adreno GPU; Mali/PowerVR devices must use another renderer.',
      });
    }
  }

  // 5. ABI / ARMv7 honest constraints
  if (instance.abi === 'armeabi-v7a') {
    issues.push({
      severity: 'warning',
      code: 'ARMV7_CONSTRAINTS',
      message:
        'ARMv7 (32-bit) limits JVM heap to ≤2048 MB and upstream ZalithLauncher2Plus is missing jna-arm.zip. Mods using native x86/ARM64 libraries or JNA may fail.',
    });
    if (projectType === 'modpack' && instance.ramMb <= 2048) {
      issues.push({
        severity: 'warning',
        code: 'ARMV7_MODPACK_RAM',
        message: 'Modpacks often require 3–6 GB RAM and are prone to OutOfMemory crashes on 32-bit armeabi-v7a.',
      });
    }
  }

  // 6. Dependencies
  const requiredDependencies = version.dependencies.filter((d) => d.dependencyType === 'required');
  const optionalDependencies = version.dependencies.filter((d) => d.dependencyType === 'optional');
  const incompatibleDependencies = version.dependencies.filter((d) => d.dependencyType === 'incompatible');

  const missingRequired = requiredDependencies.filter(
    (d) => d.projectId && !installedProjectIds.has(d.projectId)
  );
  if (missingRequired.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'MISSING_REQUIRED_DEPS',
      message: `${missingRequired.length} required dependenc${missingRequired.length === 1 ? 'y is' : 'ies are'} not installed yet. Resolve and install them alongside this item.`,
    });
  }

  const activeConflicts = incompatibleDependencies.filter(
    (d) => d.projectId && installedProjectIds.has(d.projectId)
  );
  if (activeConflicts.length > 0) {
    issues.push({
      severity: 'error',
      code: 'INCOMPATIBLE_DEP_INSTALLED',
      message: `Conflicts with ${activeConflicts.length} already-installed project${activeConflicts.length === 1 ? '' : 's'} on this instance.`,
    });
  }

  // 7. Release channel notice
  if (version.versionType === 'alpha' || version.versionType === 'beta') {
    issues.push({
      severity: 'info',
      code: 'NON_RELEASE_CHANNEL',
      message: `This is a ${version.versionType.toUpperCase()} build and may contain bugs or breaking changes.`,
    });
  }

  // 8. Modpack instance isolation notice
  if (projectType === 'modpack') {
    issues.push({
      severity: 'info',
      code: 'ISOLATED_INSTANCE',
      message: `Modpack will target isolated directory ${getInstallPathForType('modpack', projectTitle)} so existing worlds and configs stay untouched.`,
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  return {
    status: hasError ? 'INCOMPATIBLE' : hasWarning ? 'WARNING' : 'COMPATIBLE',
    canInstallDirectly: !hasError,
    requiredJavaVersion,
    issues,
    requiredDependencies,
    optionalDependencies,
    incompatibleDependencies,
    expectedInstallPath: getInstallPathForType(projectType, projectTitle),
    trustedSource,
    checkedAt: Date.now(),
  };
}
