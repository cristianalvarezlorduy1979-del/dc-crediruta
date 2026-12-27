import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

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

  const handleInstallClick = async () => {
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

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors'
            : 'w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors'
        }
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>Instalar App (Android / iOS)</span>
      </button>

      {showHelp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/icon-192.png"
                  alt="DC CrediRuta"
                  className="w-12 h-12 rounded-xl shadow-sm"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900">Instalar DC CrediRuta</h3>
                  <p className="text-xs text-slate-500">Acceso directo como app nativa</p>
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
                <p>1. Toca el botón <strong>Compartir</strong> (cuadro con flecha hacia arriba).</p>
                <p>2. Desliza y selecciona <strong>"Agregar a pantalla de inicio"</strong>.</p>
                <p>3. Pulsa <strong>Agregar</strong> y el ícono <strong>DC</strong> aparecerá en tu inicio.</p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-800 space-y-1.5">
                <p className="font-bold text-blue-900">En Android (Chrome):</p>
                <p>1. Toca los <strong>3 puntos (⋮)</strong> arriba a la derecha del navegador.</p>
                <p>2. Selecciona <strong>"Instalar aplicación"</strong> o <strong>"Agregar a la pantalla principal"</strong>.</p>
                <p>3. Confirma y la app quedará instalada con el ícono <strong>DC</strong>.</p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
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
