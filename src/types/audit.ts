export interface ModuleInfo {
  name: string;
  type: string;
  namespace: string;
  compileSdk: number | null;
  minSdk: number | null;
  jvmTarget: string;
  ktFiles: number;
  javaFiles: number;
  nativeFiles: number;
  soFiles: number;
  localJars: number;
  localAars: number;
  kept: boolean;
}

export interface PluginInfo {
  alias: string;
  id: string;
  version: string;
}

export interface LibraryInfo {
  alias: string;
  group: string;
  name: string;
  version: string;
}

export interface LocalArtifact {
  path: string;
  name: string;
  type: string;
  size: number;
}

export interface ElfLibInfo {
  file: string;
  size: number;
  class: string;
  machine: string;
  loadAlign: string[];
  aligned16k: boolean;
  needed: string[];
  abi: string;
  source: string;
}

export interface FileEntry {
  name: string;
  size: number;
}

export interface RuntimeInfo {
  name: string;
  version: string;
  files: FileEntry[];
}

export interface ComponentInfo {
  name: string;
  version: string;
  files: FileEntry[];
}

export interface DiffFile {
  path: string;
  diff: string;
}

export interface AuditData {
  upstream: {
    repoUrl: string;
    commitSha: string;
    commitDate: string;
    commitAuthor: string;
    commitMessage: string;
    license: string;
    totalFiles: number;
    gradleVersion: string;
    agpVersion: string;
    kotlinVersion: string;
    ndkVersion: string;
    targetSdk: number;
    minSdk: number;
    compileSdk: number;
    locales: string[];
  };
  nexora: {
    appName: string;
    identifier: string;
    shortName: string;
    applicationId: string;
    internalNamespace: string;
    versionName: string;
    versionCode: number;
    developer: string;
    targetAbis: string[];
    minApi: number;
  };
  modules: ModuleInfo[];
  versions: Record<string, string>;
  plugins: PluginInfo[];
  libraries: LibraryInfo[];
  localArtifacts: LocalArtifact[];
  elfLibs: ElfLibInfo[];
  runtimes: RuntimeInfo[];
  components: ComponentInfo[];
  jniBindingCount: number;
  jniBindings: string[];
  diffFiles: DiffFile[];
  manifestXml: string;
  fullPatch: string;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
