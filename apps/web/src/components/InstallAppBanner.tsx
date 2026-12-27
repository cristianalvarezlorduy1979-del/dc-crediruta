import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const APK_DOWNLOAD_URL =
  'https://github.com/cristianalvarezlorduy1979-del/dc-crediruta/releases/download/android-v1.0.0/CrediRuta-Android.apk';

export const InstallAppBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isStandalone) return null;

  const isOnCollectorApp = window.location.pathname.startsWith('/app');

  const handleInstallClick = async () => {
    // En iOS Safari, el ícono de inicio guarda la URL actual: aseguramos llevar primero a /app
    if (isIOS && !isOnCollectorApp) {
      window.location.href = '/app?install=1';
      return;
    }

    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowHelp(true);
  };

  useEffect(() => {
    if (window.location.search.includes('install=1')) {
      setShowHelp(true);
    }
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors'
            : 'w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors'
        }
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>Instalar App de Cobros (Android / iOS)</span>
      </button>

      {showHelp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/icon-192.png"
                  alt="DC Cobros"
                  className="w-12 h-12 rounded-xl shadow-sm"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900">Instalar App de Cobros</h3>
                  <p className="text-xs text-slate-500">
                    Se abre directo en el login y ruta del cobrador
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowHelp(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-800 space-y-1.5">
                <p className="font-bold text-blue-900">En iPhone / iPad (Safari):</p>
                <p>1. Asegúrate de estar en la ruta <strong>/app</strong> (App de Cobros).</p>
                <p>2. Toca el botón <strong>Compartir (⬆)</strong> abajo en Safari.</p>
                <p>3. Selecciona <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong> y pulsa <strong>Agregar</strong>.</p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-800 space-y-1.5">
                <p className="font-bold text-blue-900">En Android (Chrome):</p>
                <p>1. Toca los <strong>3 puntos (⋮)</strong> arriba a la derecha del navegador.</p>
                <p>2. Selecciona <strong>&ldquo;Instalar aplicación&rdquo;</strong> o <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.</p>
                <p>3. Se instalará la <strong>App de Cobros DC</strong> lista para entrar con usuario y contraseña.</p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {!isOnCollectorApp && (
                <a
                  href="/app"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-4 h-4" /> Abrir Vista App de Cobros (/app)
                </a>
              )}
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" /> Descargar APK Nativo Android (.apk)
              </a>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="w-full py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
