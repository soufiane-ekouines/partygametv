import { useEffect, useState } from 'react';
import { ActivationPage } from './components/ActivationPage';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EtsyGuidePage } from './components/EtsyGuidePage';
import { GroupPlayMode } from './components/GroupPlayMode';
import { Header, type AppRoute } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { getStoredLicense, verifyStoredLicenseOnServer } from './lib/licenseClient';
import type { GameId, PublicLicenseInfo } from './types/partyplay';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [quickGameId, setQuickGameId] = useState<GameId | null>(null);
  const [license, setLicense] = useState<PublicLicenseInfo | null>(() => getStoredLicense());
  const [needsActivationNotice, setNeedsActivationNotice] = useState<boolean>(false);

  useEffect(() => {
    if (window.location.pathname === '/admin') {
      setRoute('admin');
    }

    verifyStoredLicenseOnServer().then((verified) => {
      setLicense(verified);
    });
  }, []);

  function handleNavigate(nextRoute: AppRoute, sectionId?: string) {
    if (nextRoute === 'tv' && !license) {
      setNeedsActivationNotice(true);
      setRoute('activate');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setNeedsActivationNotice(false);
    setRoute(nextRoute);
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleQuickTvGame(gameId: GameId) {
    setQuickGameId(gameId);
    if (!license) {
      setNeedsActivationNotice(true);
      setRoute('activate');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setNeedsActivationNotice(false);
    setRoute('tv');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const isActivated = Boolean(license && license.valid);
  const hideGlobalHeader = route === 'tv' && isActivated;

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#0B0718] text-slate-50">
        {!hideGlobalHeader && (
          <Header
            currentRoute={route}
            onNavigate={handleNavigate}
            hasLicense={isActivated}
          />
        )}

        {route === 'home' && (
          <LandingPage
            onNavigate={handleNavigate}
            onQuickTvGame={handleQuickTvGame}
            license={license}
          />
        )}

        {route === 'tv' &&
          (isActivated ? (
            <GroupPlayMode
              initialGameId={quickGameId}
              onNavigate={handleNavigate}
            />
          ) : (
            <ActivationPage
              license={null}
              requiresActivation
              onLicenseUpdated={(nextLic) => {
                setLicense(nextLic);
                if (nextLic) {
                  setNeedsActivationNotice(false);
                  setRoute('tv');
                }
              }}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'activate' && (
          <ActivationPage
            license={license}
            requiresActivation={needsActivationNotice}
            onLicenseUpdated={(nextLic) => {
              setLicense(nextLic);
              if (nextLic) {
                setNeedsActivationNotice(false);
                setRoute('tv');
              }
            }}
            onNavigate={handleNavigate}
          />
        )}

        {route === 'guide' && <EtsyGuidePage onNavigate={handleNavigate} />}

        {route === 'admin' && <AdminDashboard onNavigate={handleNavigate} />}
      </div>
    </ErrorBoundary>
  );
}
