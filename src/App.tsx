import { useCallback, useState } from 'react';
import { Navbar, type AppRoute } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { SubmitComplaintPage } from './components/SubmitComplaintPage';
import { TrackComplaintPage } from './components/TrackComplaintPage';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { DocsModal } from './components/DocsModal';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [pendingTrackId, setPendingTrackId] = useState<string | undefined>(undefined);
  // Session token is held strictly in JS memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [docsOpen, setDocsOpen] = useState(false);

  const navigate = useCallback((route: AppRoute) => {
    setActiveRoute(route);
    if (route !== 'track') {
      setPendingTrackId(undefined);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleTrackId = useCallback((trackingId: string) => {
    setPendingTrackId(trackingId);
    setActiveRoute('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F1E8] text-[#1C1F1D] flex flex-col">
      <Navbar activeRoute={activeRoute} onNavigate={navigate} />

      <main className="flex-1">
        {activeRoute === 'home' && (
          <LandingPage
            onNavigate={navigate}
            onTrackId={handleTrackId}
            onOpenDocs={() => setDocsOpen(true)}
          />
        )}
        {activeRoute === 'submit' && (
          <SubmitComplaintPage onTrackId={handleTrackId} />
        )}
        {activeRoute === 'track' && (
          <TrackComplaintPage initialTrackingId={pendingTrackId} />
        )}
        {activeRoute === 'admin' && (
          <AdminDashboardPage
            adminToken={adminToken}
            onTokenChange={setAdminToken}
          />
        )}
      </main>

      <DocsModal open={docsOpen} onClose={() => setDocsOpen(false)} />
    </div>
  );
}
