import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APP_BUILD,
  APP_VERSION,
  applyWebUpdate,
  checkForUpdates,
  getLastCheckTime,
  getSavedUpdateRepo,
  isNativeAndroid,
  isValidRepo,
  saveUpdateRepo,
  UpdateCheckResult,
} from '../game/updater';

interface UpdateModalProps {
  onClose: () => void;
}

export function UpdateModal({ onClose }: UpdateModalProps) {
  const [repoInput, setRepoInput] = useState(() => getSavedUpdateRepo());
  const [savedRepo, setSavedRepo] = useState(() => getSavedUpdateRepo());
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [lastCheck, setLastCheck] = useState<string | null>(() => getLastCheckTime());
  const [repoSavedMsg, setRepoSavedMsg] = useState<string | null>(null);
  const native = isNativeAndroid();

  const runCheck = useCallback(async (repoToUse?: string) => {
    setChecking(true);
    setRepoSavedMsg(null);
    try {
      const res = await checkForUpdates(repoToUse);
      setResult(res);
      setLastCheck(res.checkedAt);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void runCheck(savedRepo);
  }, [runCheck, savedRepo]);

  const handleSaveRepo = () => {
    const clean = saveUpdateRepo(repoInput);
    setRepoInput(clean);
    setSavedRepo(clean);
    if (!clean) {
      setRepoSavedMsg('Repositorio limpiado. Se usará el canal web integrado.');
    } else if (!isValidRepo(clean)) {
      setRepoSavedMsg('Formato inválido. Usa usuario/repositorio.');
    } else {
      setRepoSavedMsg(`Repositorio guardado: ${clean}`);
    }
  };

  const handleApplyWebUpdate = async () => {
    setApplying(true);
    await applyWebUpdate();
  };

  const hasNewUpdate = Boolean(result?.webUpdateAvailable || result?.apkAvailable);
  const hasApkLink = Boolean(result?.apkUrl || result?.releasePageUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2 sm:p-4">
      <div className="w-full max-w-md [@media(max-height:520px)]:max-w-xl max-h-[92dvh] flex flex-col rounded-lg bg-[#0d141a] border border-white/15 text-[#eef2f5] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 sm:py-3 border-b border-white/10 bg-[#121c24] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Download className="w-4 h-4 text-[#f5b841] shrink-0" />
            <h2 className="text-sm font-bold tracking-wide truncate">
              Actualizar juego y APK
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 text-[#eef2f5]/75 hover:text-white cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="gtm-scroll flex-1 overflow-y-auto p-3 sm:p-4 flex flex-col gap-3 text-xs">
          {/* Current version summary */}
          <div className="rounded-lg bg-[#121d27] border border-white/10 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#eef2f5]/60">
                Versión instalada
              </div>
              <div className="text-base font-extrabold text-[#eef2f5] font-mono tabular-nums mt-0.5">
                v{APP_VERSION} <span className="text-xs font-semibold text-[#f5b841]">· build {APP_BUILD}</span>
              </div>
              {lastCheck && (
                <div className="text-[10px] text-[#eef2f5]/55 mt-0.5">
                  Última revisión: {lastCheck}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#182633] border border-white/12 text-[10px] font-bold text-[#48c6ff] shrink-0">
              <Smartphone className="w-3.5 h-3.5" />
              <span>{native ? 'Android APK' : 'Web / PWA'}</span>
            </div>
          </div>

          {/* Check button */}
          <button
            type="button"
            onClick={() => void runCheck(repoInput)}
            disabled={checking || applying}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#f5b841] hover:bg-[#ffca5c] disabled:opacity-60 text-[#0b1014] font-bold text-xs sm:text-sm cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Buscando actualizaciones...' : 'Buscar actualizaciones'}</span>
          </button>

          {/* Status card */}
          {result && (
            <div
              className={`rounded-lg border p-3 flex flex-col gap-2 ${
                hasNewUpdate
                  ? 'bg-[#14251c] border-[#38d36e]/45'
                  : result.error
                    ? 'bg-[#261a14] border-[#f5b841]/40'
                    : 'bg-[#101a24] border-white/12'
              }`}
            >
              <div className="flex items-start gap-2">
                {hasNewUpdate ? (
                  <Sparkles className="w-4 h-4 text-[#38d36e] shrink-0 mt-0.5" />
                ) : result.error ? (
                  <AlertCircle className="w-4 h-4 text-[#f5b841] shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#48c6ff] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs sm:text-[13px] text-[#eef2f5]">
                    {hasNewUpdate
                      ? `Nueva versión disponible${result.remoteVersion ? `: v${result.remoteVersion}` : ''}`
                      : result.error
                        ? 'Revisión completada con aviso'
                        : 'Ya tienes la versión más reciente'}
                  </div>
                  {result.remoteDate && (
                    <div className="text-[10px] text-[#eef2f5]/60 mt-0.5">
                      Publicada: {result.remoteDate}
                    </div>
                  )}
                  {result.remoteNotes && (
                    <p className="text-[11px] text-[#eef2f5]/80 leading-snug mt-1.5 whitespace-pre-line">
                      {result.remoteNotes}
                    </p>
                  )}
                  {result.error && (
                    <p className="text-[11px] text-[#ffd166] mt-1">{result.error}</p>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                {!native && (
                  <button
                    type="button"
                    onClick={() => void handleApplyWebUpdate()}
                    disabled={applying}
                    className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-md font-bold text-xs cursor-pointer transition-colors ${
                      result.webUpdateAvailable
                        ? 'bg-[#38d36e] hover:bg-[#4ee182] text-[#08150d]'
                        : 'bg-[#1a2936] hover:bg-[#24384a] text-[#eef2f5] border border-white/15'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${applying ? 'animate-spin' : ''}`} />
                    <span>
                      {applying
                        ? 'Actualizando...'
                        : result.webUpdateAvailable
                          ? 'Aplicar actualización web'
                          : 'Recargar y limpiar caché'}
                    </span>
                  </button>
                )}

                {hasApkLink && (
                  <a
                    href={result.apkUrl || result.releasePageUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[140px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-[#48c6ff] hover:bg-[#6bd1ff] text-[#06131a] font-bold text-xs transition-colors"
                  >
                    {result.apkUrl ? (
                      <Download className="w-3.5 h-3.5" />
                    ) : (
                      <ExternalLink className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {result.apkUrl
                        ? result.apkAvailable
                          ? 'Descargar APK nuevo'
                          : 'Descargar APK actual'
                        : 'Abrir releases APK'}
                    </span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* GitHub Releases APK source configuration */}
          <div className="rounded-lg bg-[#101922] border border-white/12 p-3 flex flex-col gap-2">
            <div className="font-bold text-[#eef2f5]">Canal de APK (GitHub Releases)</div>
            <p className="text-[11px] text-[#eef2f5]/68 leading-snug">
              Ingresa tu repositorio en formato <span className="font-mono text-[#f5b841]">usuario/repositorio</span> para comprobar y descargar el último APK publicado directamente desde aquí. Tu partida guardada no se borra al actualizar.
            </p>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="tu-usuario/grand-theft-madera"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#0a1016] border border-white/15 text-[#eef2f5] placeholder:text-[#eef2f5]/35 text-xs font-mono focus:outline-none focus:border-[#f5b841]"
              />
              <button
                type="button"
                onClick={handleSaveRepo}
                className="px-3 py-1.5 rounded bg-[#1d2d3b] hover:bg-[#283d4f] text-[#eef2f5] font-semibold border border-white/15 cursor-pointer shrink-0"
              >
                Guardar
              </button>
            </div>
            {repoSavedMsg && (
              <div className="text-[10px] text-[#7dd3fc]">{repoSavedMsg}</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/10 bg-[#121c24] shrink-0">
          <span className="text-[10px] text-[#eef2f5]/55">
            Tus partidas guardadas se conservan al actualizar
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-[#1f2d38] hover:bg-[#293c4b] text-[#eef2f5] text-xs font-bold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
