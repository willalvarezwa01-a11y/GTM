export const APP_VERSION = '1.4.0';
export const APP_BUILD = 14;
export const DEFAULT_GITHUB_REPO = 'willalvarezwa01-a11y/GTM';

const UPDATE_REPO_KEY = 'gtm_update_repo_v1';
const LAST_CHECK_KEY = 'gtm_update_last_check_v1';

export interface RemoteVersionManifest {
  version: string;
  build?: number;
  updatedAt?: string;
  notes?: string;
  apkUrl?: string;
  releasePageUrl?: string;
}

export interface UpdateCheckResult {
  checkedAt: string;
  currentVersion: string;
  currentBuild: number;
  isNativeAndroid: boolean;
  webUpdateAvailable: boolean;
  swWaiting: boolean;
  remoteVersion: string | null;
  remoteBuild: number | null;
  remoteNotes: string | null;
  remoteDate: string | null;
  apkAvailable: boolean;
  apkUrl: string | null;
  apkFileName: string | null;
  releasePageUrl: string | null;
  repoUsed: string;
  error: string | null;
  source: 'manifest' | 'github' | 'sw' | 'none';
}

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  };
  try {
    if (w.Capacitor?.isNativePlatform?.() && w.Capacitor?.getPlatform?.() === 'android') {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function normalizeRepo(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/github\.com\/([^/\s]+\/[^/\s#?]+)/i);
  const repo = match ? match[1] : trimmed;
  return repo.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
}

export function isValidRepo(repo: string): boolean {
  return /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo);
}

export function getSavedUpdateRepo(): string {
  try {
    return normalizeRepo(localStorage.getItem(UPDATE_REPO_KEY) || DEFAULT_GITHUB_REPO);
  } catch {
    return DEFAULT_GITHUB_REPO;
  }
}

export function saveUpdateRepo(raw: string): string {
  const clean = normalizeRepo(raw);
  try {
    if (clean) localStorage.setItem(UPDATE_REPO_KEY, clean);
    else localStorage.removeItem(UPDATE_REPO_KEY);
  } catch {
    // ignore
  }
  return clean;
}

export function getLastCheckTime(): string | null {
  try {
    return localStorage.getItem(LAST_CHECK_KEY);
  } catch {
    return null;
  }
}

export function parseSemver(ver: string): number[] {
  const clean = ver.trim().replace(/^v/i, '').split('-')[0];
  return clean
    .split('.')
    .map((p) => {
      const n = parseInt(p, 10);
      return Number.isFinite(n) ? n : 0;
    });
}

/** Returns 1 if a > b, -1 if a < b, 0 if equal */
export function compareVersions(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

async function checkServiceWorkerUpdate(): Promise<{ waiting: boolean; updated: boolean }> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { waiting: false, updated: false };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return { waiting: false, updated: false };
    if (reg.waiting) return { waiting: true, updated: true };

    await reg.update().catch(() => {});
    if (reg.waiting) return { waiting: true, updated: true };

    const installing = reg.installing;
    if (installing) {
      const becameWaiting = await new Promise<boolean>((resolve) => {
        const timer = window.setTimeout(() => resolve(false), 3500);
        const onState = () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            window.clearTimeout(timer);
            installing.removeEventListener('statechange', onState);
            resolve(true);
          } else if (installing.state === 'redundant' || installing.state === 'activated') {
            window.clearTimeout(timer);
            installing.removeEventListener('statechange', onState);
            resolve(installing.state === 'activated');
          }
        };
        installing.addEventListener('statechange', onState);
      });
      return { waiting: Boolean(reg.waiting), updated: becameWaiting };
    }
    return { waiting: false, updated: false };
  } catch {
    return { waiting: false, updated: false };
  }
}

async function fetchManifest(): Promise<RemoteVersionManifest | null> {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as RemoteVersionManifest;
    if (!data || typeof data.version !== 'string') return null;
    return data;
  } catch {
    return null;
  }
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

async function fetchGitHubLatestRelease(repo: string): Promise<{
  version: string;
  notes: string | null;
  date: string | null;
  apkUrl: string | null;
  apkFileName: string | null;
  releasePageUrl: string | null;
}> {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error('No se encontraron releases publicados en ese repositorio.');
    }
    throw new Error(`No se pudo consultar GitHub (código ${res.status}).`);
  }
  const data = (await res.json()) as GitHubReleasePayload;
  const tag = (data.tag_name || data.name || '').trim();
  if (!tag) {
    throw new Error('El release más reciente no contiene número de versión.');
  }
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apkAsset =
    assets.find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk')) ||
    null;

  return {
    version: tag.replace(/^v/i, ''),
    notes: data.body ? data.body.trim().slice(0, 500) : null,
    date: data.published_at ? data.published_at.slice(0, 10) : null,
    apkUrl: apkAsset?.browser_download_url || null,
    apkFileName: apkAsset?.name || null,
    releasePageUrl: data.html_url || `https://github.com/${repo}/releases/latest`,
  };
}

export async function checkForUpdates(repoOverride?: string): Promise<UpdateCheckResult> {
  const checkedAt = new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  });
  try {
    localStorage.setItem(LAST_CHECK_KEY, checkedAt);
  } catch {
    // ignore
  }

  const repo = normalizeRepo(repoOverride ?? getSavedUpdateRepo());
  const native = isNativeAndroid();

  let swWaiting = false;
  let webUpdateAvailable = false;
  let remoteVersion: string | null = null;
  let remoteBuild: number | null = null;
  let remoteNotes: string | null = null;
  let remoteDate: string | null = null;
  let apkAvailable = false;
  let apkUrl: string | null = null;
  let apkFileName: string | null = null;
  let releasePageUrl: string | null = null;
  let error: string | null = null;
  let source: UpdateCheckResult['source'] = 'none';

  const [swResult, manifest] = await Promise.all([
    native ? Promise.resolve({ waiting: false, updated: false }) : checkServiceWorkerUpdate(),
    fetchManifest(),
  ]);

  if (swResult.waiting || swResult.updated) {
    swWaiting = swResult.waiting;
    webUpdateAvailable = true;
    source = 'sw';
  }

  if (manifest) {
    remoteVersion = manifest.version;
    remoteBuild = typeof manifest.build === 'number' ? manifest.build : null;
    remoteNotes = manifest.notes || null;
    remoteDate = manifest.updatedAt || null;
    if (manifest.apkUrl) {
      apkUrl = manifest.apkUrl;
      apkFileName = 'GT-Madera.apk';
    }
    if (manifest.releasePageUrl) {
      releasePageUrl = manifest.releasePageUrl;
    }
    const verCmp = compareVersions(manifest.version, APP_VERSION);
    const newerBuild = typeof manifest.build === 'number' && manifest.build > APP_BUILD;
    if (verCmp > 0 || (verCmp === 0 && newerBuild)) {
      webUpdateAvailable = true;
      if (apkUrl) apkAvailable = true;
      source = 'manifest';
    } else if (source === 'none') {
      source = 'manifest';
    }
  }

  if (repo) {
    if (!isValidRepo(repo)) {
      error = 'El formato del repositorio debe ser usuario/repositorio.';
    } else {
      try {
        const gh = await fetchGitHubLatestRelease(repo);
        const ghCmp = compareVersions(gh.version, remoteVersion || APP_VERSION);
        const newerThanLocal = compareVersions(gh.version, APP_VERSION) > 0;
        if (ghCmp > 0 || newerThanLocal || !remoteVersion) {
          remoteVersion = gh.version;
          remoteNotes = gh.notes || remoteNotes;
          remoteDate = gh.date || remoteDate;
        }
        if (gh.apkUrl) {
          apkUrl = gh.apkUrl;
          apkFileName = gh.apkFileName || 'GT-Madera.apk';
        }
        if (gh.releasePageUrl) {
          releasePageUrl = gh.releasePageUrl;
        }
        if (newerThanLocal) {
          webUpdateAvailable = true;
          apkAvailable = Boolean(apkUrl || releasePageUrl);
          source = 'github';
        } else if (source === 'none' || source === 'manifest') {
          source = 'github';
        }
      } catch (e) {
        error = e instanceof Error ? e.message : 'No se pudo consultar GitHub Releases.';
      }
    }
  }

  return {
    checkedAt,
    currentVersion: APP_VERSION,
    currentBuild: APP_BUILD,
    isNativeAndroid: native,
    webUpdateAvailable,
    swWaiting,
    remoteVersion,
    remoteBuild,
    remoteNotes,
    remoteDate,
    apkAvailable,
    apkUrl,
    apkFileName,
    releasePageUrl,
    repoUsed: repo,
    error,
    source,
  };
}

/**
 * Applies a waiting Service Worker update (if present) or clears runtime caches
 * and reloads the app cleanly without deleting user save data in localStorage.
 */
export async function applyWebUpdate(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.waiting) {
        let reloaded = false;
        const onControllerChange = () => {
          if (reloaded) return;
          reloaded = true;
          window.location.reload();
        };
        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        window.setTimeout(() => {
          if (!reloaded) window.location.reload();
        }, 1200);
        return;
      }
      await reg?.update().catch(() => {});
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore errors before reload
  }
  window.location.reload();
}
