export type ContentProviderId = 'modrinth' | 'curseforge';

export type ContentProjectType = 'mod' | 'resourcepack' | 'shader' | 'modpack';

export type ContentSortIndex = 'relevance' | 'downloads' | 'follows' | 'newest' | 'updated';

export type LoaderId =
  | 'fabric'
  | 'forge'
  | 'neoforge'
  | 'quilt'
  | 'iris'
  | 'optifine'
  | 'canvas'
  | 'minecraft';

export type ReleaseChannel = 'release' | 'beta' | 'alpha';

export type TargetAbi = 'arm64-v8a' | 'armeabi-v7a';

export type AndroidRendererId =
  | 'mobileglues'
  | 'ltw'
  | 'zink_turnip'
  | 'virgl'
  | 'gl4es';

export interface NexoraInstanceProfile {
  id: string;
  name: string;
  mcVersion: string;
  loader: 'fabric' | 'forge' | 'neoforge' | 'quilt' | 'vanilla';
  loaderVersion: string;
  javaVersion: number;
  abi: TargetAbi;
  renderer: AndroidRendererId;
  shaderLoader: 'iris' | 'optifine' | 'none';
  ramMb: number;
}

export interface ContentGalleryItem {
  url: string;
  rawUrl?: string;
  featured: boolean;
  title?: string | null;
  description?: string | null;
}

export interface ContentLicense {
  id: string;
  name?: string | null;
  url?: string | null;
}

export interface ContentMember {
  username: string;
  role: string;
  avatarUrl?: string | null;
}

export interface ContentSearchHit {
  provider: ContentProviderId;
  projectId: string;
  slug: string;
  projectType: ContentProjectType;
  title: string;
  description: string;
  author: string;
  iconUrl: string | null;
  featuredGallery: string | null;
  categories: string[];
  displayCategories: string[];
  gameVersions: string[];
  loaders: string[];
  downloads: number;
  follows: number;
  dateCreated: string;
  dateModified: string;
  latestVersion: string | null;
  license: string | null;
  clientSide: string;
  serverSide: string;
  projectUrl: string;
}

export interface ContentSearchResult {
  provider: ContentProviderId;
  hits: ContentSearchHit[];
  offset: number;
  limit: number;
  totalHits: number;
  cached: boolean;
  fetchedAt: number;
}

export interface ContentProjectDetails {
  provider: ContentProviderId;
  projectId: string;
  slug: string;
  projectType: ContentProjectType;
  title: string;
  description: string;
  body: string;
  author: string;
  members: ContentMember[];
  iconUrl: string | null;
  categories: string[];
  loaders: string[];
  gameVersions: string[];
  downloads: number;
  follows: number;
  published: string;
  updated: string;
  license: ContentLicense;
  sourceUrl: string | null;
  issuesUrl: string | null;
  wikiUrl: string | null;
  discordUrl: string | null;
  projectUrl: string;
  gallery: ContentGalleryItem[];
  clientSide: string;
  serverSide: string;
}

export interface ContentDependency {
  versionId: string | null;
  projectId: string | null;
  fileName: string | null;
  dependencyType: 'required' | 'optional' | 'incompatible' | 'embedded';
}

export interface ContentFile {
  url: string;
  filename: string;
  primary: boolean;
  size: number;
  fileType?: string | null;
  hashes: {
    sha1?: string;
    sha512?: string;
  };
}

export interface ContentVersion {
  provider: ContentProviderId;
  id: string;
  projectId: string;
  name: string;
  versionNumber: string;
  changelog: string;
  datePublished: string;
  downloads: number;
  versionType: ReleaseChannel;
  gameVersions: string[];
  loaders: string[];
  featured: boolean;
  dependencies: ContentDependency[];
  files: ContentFile[];
}

export interface CompatibilityIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

export interface CompatibilityReport {
  status: 'COMPATIBLE' | 'WARNING' | 'INCOMPATIBLE';
  canInstallDirectly: boolean;
  requiredJavaVersion: number;
  issues: CompatibilityIssue[];
  requiredDependencies: ContentDependency[];
  optionalDependencies: ContentDependency[];
  incompatibleDependencies: ContentDependency[];
  expectedInstallPath: string;
  trustedSource: boolean;
  checkedAt: number;
}

export type DownloadTaskStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'verified'
  | 'installed'
  | 'failed'
  | 'cancelled';

export interface DownloadTask {
  id: string;
  provider: ContentProviderId;
  projectId: string;
  projectSlug: string;
  projectTitle: string;
  projectType: ContentProjectType;
  versionId: string;
  versionNumber: string;
  filename: string;
  url: string;
  installPath: string;
  totalBytes: number;
  receivedBytes: number;
  speedBytesPerSec: number;
  supportsResume: boolean;
  expectedSha1?: string;
  expectedSha512?: string;
  actualSha1?: string;
  actualSha512?: string;
  hashVerified: boolean;
  status: DownloadTaskStatus;
  error?: string;
  attempts: number;
  startedAt: number;
  completedAt?: number;
  iconUrl?: string | null;
  author?: string;
  license?: string | null;
  projectUrl?: string;
  gameVersions?: string[];
  loaders?: string[];
  instanceId?: string;
}

export interface InstalledContentItem {
  id: string;
  provider: ContentProviderId;
  projectId: string;
  slug: string;
  title: string;
  projectType: ContentProjectType;
  author: string;
  iconUrl: string | null;
  versionId: string;
  versionNumber: string;
  filename: string;
  sizeBytes: number;
  sha1?: string;
  sha512?: string;
  installPath: string;
  enabled: boolean;
  priority: number; // used for resource packs load order (lower = higher priority)
  instanceId: string;
  gameVersions: string[];
  loaders: string[];
  license: string | null;
  projectUrl: string;
  installedAt: number;
  latestVersionId?: string | null;
  latestVersionNumber?: string | null;
  updateAvailable?: boolean;
  savedBlobAvailable?: boolean;
}

export interface ModrinthTagCategory {
  name: string;
  projectType: string;
  header: string;
}

export interface ModrinthTagGameVersion {
  version: string;
  versionType: 'release' | 'snapshot' | 'alpha' | 'beta';
  date: string;
  major: boolean;
}

export interface RateLimitInfo {
  remaining: number | null;
  limit: number | null;
  resetSeconds: number | null;
  lastUpdated: number | null;
}

export interface MrpackManifest {
  formatVersion: number;
  game: string;
  versionId: string;
  name: string;
  summary?: string;
  dependencies: Record<string, string>;
  files: Array<{
    path: string;
    hashes: { sha1?: string; sha512?: string };
    env?: { client?: string; server?: string };
    downloads: string[];
    fileSize: number;
  }>;
  trustedUrlsCount: number;
  untrustedUrls: string[];
  hasTraversalPaths: boolean;
}

export interface CurseForgeProxyStatus {
  state: 'unconfigured' | 'ready' | 'error';
  proxyBase: string;
  message: string;
}
