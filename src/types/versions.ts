export type MojangVersionType = 'release' | 'snapshot' | 'old_beta' | 'old_alpha';

export interface MojangManifestVersion {
  id: string;
  type: MojangVersionType;
  url: string;
  time: string;
  releaseTime: string;
  sha1: string;
  complianceLevel: number;
}

export interface MojangVersionManifest {
  latest: {
    release: string;
    snapshot: string;
  };
  versions: MojangManifestVersion[];
}

export interface MojangManifestCacheRecord {
  manifest: MojangVersionManifest;
  fetchedAt: number;
  sourceUrl: string;
}

export interface MojangDownloadArtifact {
  sha1: string;
  size: number;
  url: string;
  path?: string;
}

export interface MojangLibrary {
  name: string;
  downloads?: {
    artifact?: MojangDownloadArtifact;
    classifiers?: Record<string, MojangDownloadArtifact>;
  };
  rules?: Array<{
    action: 'allow' | 'disallow';
    os?: { name?: string; arch?: string };
  }>;
  url?: string;
}

export interface MojangVersionDetails {
  id: string;
  type: MojangVersionType;
  mainClass?: string;
  minimumLauncherVersion?: number;
  releaseTime: string;
  time: string;
  complianceLevel?: number;
  javaVersion?: {
    component: string;
    majorVersion: number;
  };
  assetIndex?: {
    id: string;
    sha1: string;
    size: number;
    totalSize: number;
    url: string;
  };
  assets?: string;
  downloads?: {
    client?: MojangDownloadArtifact;
    client_mappings?: MojangDownloadArtifact;
    server?: MojangDownloadArtifact;
    server_mappings?: MojangDownloadArtifact;
  };
  libraries?: MojangLibrary[];
  logging?: {
    client?: {
      argument?: string;
      type?: string;
      file?: {
        id: string;
        sha1: string;
        size: number;
        url: string;
      };
    };
  };
  arguments?: {
    game?: Array<string | { rules?: unknown[]; value: string | string[] }>;
    jvm?: Array<string | { rules?: unknown[]; value: string | string[] }>;
  };
  minecraftArguments?: string;
}

export interface VerifiedVersionDetailsResult {
  details: MojangVersionDetails;
  rawText: string;
  computedSha1: string;
  expectedSha1: string;
  sha1Verified: boolean;
  metadataUrl: string;
}

export type ModLoaderProviderId = 'fabric' | 'quilt' | 'forge' | 'neoforge';

export interface ModLoaderVersionEntry {
  loader: ModLoaderProviderId;
  loaderVersion: string;
  mcVersion: string;
  stable: boolean;
  recommended: boolean;
  source: string;
}

export type InstallComponentKey = 'manifest_json' | 'asset_index' | 'logging_xml' | 'client_jar';

export type InstallTaskStatus =
  | 'idle'
  | 'downloading'
  | 'verifying'
  | 'installed'
  | 'failed'
  | 'cancelled';

export interface VersionInstallRecord {
  id: string;
  type: MojangVersionType;
  releaseTime: string;
  javaMajor: number;
  metadataSha1: string;
  clientSha1?: string;
  clientSize?: number;
  assetIndexId?: string;
  assetTotalSize?: number;
  librariesCount: number;
  verifiedComponents: InstallComponentKey[];
  installDir: string;
  installedAt: number;
  loader?: {
    id: ModLoaderProviderId;
    version: string;
  };
}

export interface ComponentDownloadState {
  key: InstallComponentKey;
  label: string;
  url: string;
  expectedSha1?: string;
  totalBytes: number;
  receivedBytes: number;
  speedBytesPerSec: number;
  status: InstallTaskStatus;
  verified: boolean;
  computedSha1?: string;
  error?: string;
}

export interface AvailableRuntimeInfo {
  majorVersion: number;
  label: string;
  arm64Available: boolean;
  armv7Available: boolean;
  note: string;
}
