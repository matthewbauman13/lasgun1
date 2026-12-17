import { Check, Download, ExternalLink, FolderArchive, Monitor, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  fullWidth?: boolean;
}

export function PWAInstallButton({ fullWidth = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, offlineReady, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  const isLocalFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
  if (isInstalled || isLocalFile) {
    return null;
  }

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        title="Download offline package or install desktop app"
        className={
          fullWidth
            ? 'w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded border border-amber-800/60 hover:bg-stone-800 text-stone-200 font-medium text-sm transition-colors whitespace-nowrap cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-3 py-2 rounded border border-amber-800/60 hover:bg-stone-800 text-stone-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
        <span>Download Offline</span>
      </button>

      {showModal && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/85"
        >
          <div className="relative w-full max-w-md bg-stone-900 border border-amber-700/55 rounded-md p-6 text-stone-100 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-wide text-amber-50">
                  Play Sunlance Offline
                </h2>
                <p className="mt-1 text-xs text-stone-400">
                  Download an extractable offline archive or install directly as an app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close download options"
                className="p-1.5 rounded text-stone-400 hover:text-amber-100 hover:bg-stone-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Extractable Offline ZIP */}
            <div className="mt-5 pt-4 border-t border-amber-800/35">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                <FolderArchive className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Downloadable Offline Bundle (.zip)</span>
              </div>
              <p className="mt-1.5 text-xs text-stone-300 leading-relaxed">
                Extract the archive and double-click <span className="font-mono text-amber-200">Play Sunlance.bat</span> on Windows (or <span className="font-mono text-amber-200">Sunlance.html</span> on any OS) to play locally with no internet required.
              </p>
              <a
                href="/sunlance-offline.zip"
                download="Sunlance-Offline.zip"
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Sunlance-Offline.zip</span>
              </a>
            </div>

            {/* Option 2: Native Browser / Desktop App Install */}
            <div className="mt-5 pt-4 border-t border-amber-800/35 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-200">
                <Monitor className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Desktop / Home Screen App Install</span>
              </div>

              {offlineReady && (
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Browser offline cache ready</span>
                </div>
              )}

              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await install();
                    if (accepted) setShowModal(false);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded border border-amber-700/60 bg-stone-800 hover:bg-stone-700 text-amber-100 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Install Browser App</span>
                </button>
              ) : isIOS ? (
                <p className="text-xs text-stone-400 leading-relaxed">
                  In Safari, tap <span className="text-amber-200 font-semibold">Share</span> then{' '}
                  <span className="text-amber-200 font-semibold">Add to Home Screen</span>.
                </p>
              ) : (
                <p className="text-xs text-stone-400 leading-relaxed">
                  {inIframe ? (
                    <>
                      Open{' '}
                      <a
                        href={standaloneUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 underline underline-offset-2"
                      >
                        <span>Sunlance in a new tab</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>{' '}
                      and click the Install icon in Chrome or Edge to create a desktop app shortcut.
                    </>
                  ) : (
                    'Use the Install icon in Chrome or Edge’s address bar to create a standalone desktop app.'
                  )}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded border border-stone-700 hover:bg-stone-800 text-stone-300 text-xs font-medium transition-colors whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
