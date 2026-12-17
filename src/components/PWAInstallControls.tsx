import { useEffect, useState } from 'react';
import {
  faArrowUpRightFromSquare,
  faCheck,
  faCopy,
  faDesktop,
  faDownload,
  faMobileScreenButton,
  faWifi,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const fullTabUrl =
    typeof window !== 'undefined' ? window.location.href : '/';

  const handleCopyLink = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border border-slate-200 text-slate-700 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <FontAwesomeIcon icon={faDownload} className="text-xs text-emerald-700" />
          <span>{isInstallable ? 'Install App' : 'Install on Device'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Install Clearflow app"
          title="Install Clearflow on phone or PC"
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium border border-slate-200 text-slate-700 bg-white rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <FontAwesomeIcon
            icon={faDownload}
            className="text-xs text-emerald-700"
          />
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-install-guide-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Install Clearflow on Phone or PC
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Install as a standalone app (WebAPK) with offline access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            {isInIframe && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3.5 space-y-2.5 text-xs text-amber-950">
                <p className="font-semibold">
                  Open in a standalone Chrome tab first
                </p>
                <p className="text-amber-900 leading-relaxed">
                  Preview frames only allow bookmark shortcuts. Open the
                  published app directly in Google Chrome (not an in-app
                  browser) so Android can install it as an app.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={fullTabUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-emerald-700 text-white rounded-md hover:bg-emerald-800 transition-colors"
                  >
                    <span>Open Full Tab</span>
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="text-[11px]"
                    />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-white text-amber-950 border border-amber-300 rounded-md hover:bg-amber-100/60 transition-colors"
                  >
                    <FontAwesomeIcon
                      icon={copiedLink ? faCheck : faCopy}
                      className="text-[11px]"
                    />
                    <span>{copiedLink ? 'Copied Link' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3 text-xs text-slate-600">
              <div className="rounded-lg bg-slate-50 p-3.5 space-y-1.5">
                <p className="font-semibold text-slate-900 flex items-center gap-2">
                  <FontAwesomeIcon
                    icon={faMobileScreenButton}
                    className="text-emerald-700"
                  />
                  <span>
                    {isIOS
                      ? 'iPhone & iPad (Safari)'
                      : isAndroid
                      ? 'Android (Google Chrome)'
                      : 'Phone (Android / iOS)'}
                  </span>
                </p>
                {isIOS ? (
                  <p className="leading-relaxed">
                    Tap the <strong>Share</strong> button in Safari&apos;s
                    toolbar, then scroll down and tap{' '}
                    <strong>Add to Home Screen</strong>.
                  </p>
                ) : (
                  <div className="space-y-1.5 leading-relaxed">
                    <p>
                      <strong>Android (Chrome):</strong> Open the app&apos;s{' '}
                      <strong>public published URL</strong> in{' '}
                      <strong>Google Chrome</strong> (not WhatsApp/Google
                      in-app view or Incognito), tap <strong>⋮ Menu → Add to Home screen → Install</strong>.
                    </p>
                    <p className="text-slate-500">
                      Only seeing <em>Create shortcut</em>? Make sure the app is{' '}
                      <strong>Published publicly</strong> (Chrome&apos;s WebAPK
                      installer cannot fetch private login-gated preview URLs).
                      To export a standalone <code>.apk</code> file, package the
                      published URL with <strong>PWABuilder</strong> or{' '}
                      <strong>Bubblewrap</strong>.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-lg bg-slate-50 p-3.5 space-y-1">
                <p className="font-semibold text-slate-900 flex items-center gap-2">
                  <FontAwesomeIcon
                    icon={faDesktop}
                    className="text-emerald-700"
                  />
                  <span>PC &amp; Mac (Chrome / Edge)</span>
                </p>
                <p className="leading-relaxed">
                  Click the <strong>Install</strong> icon on the right side of
                  the address bar, or open the browser menu and select{' '}
                  <strong>Install Clearflow</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isInIframe && (
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 text-slate-700 bg-white rounded-lg hover:bg-slate-50 transition-colors shrink-0"
                >
                  <FontAwesomeIcon
                    icon={copiedLink ? faCheck : faCopy}
                    className="text-[11px]"
                  />
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 rounded-lg bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
    >
      <FontAwesomeIcon icon={faWifi} className="text-xs" />
      <span>Offline Mode — Cached data is active.</span>
    </div>
  );
}
