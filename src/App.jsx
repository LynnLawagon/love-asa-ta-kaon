import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { CoupleProvider } from './lib/couple';
import { PreferencesProvider } from './lib/prefs';
import { ToastProvider } from './lib/toast';
import { RequireAuth } from './components/RequireAuth';
import { AppShell } from './components/AppShell';
import { Logo } from './components/Icon';
import { Spinner } from './components/ui';
import Landing from './pages/Landing';
import { Login, Signup } from './pages/Auth';
import Discover from './pages/Discover';
import Surprise from './pages/Surprise';
import Favorites from './pages/Favorites';
import Vote from './pages/Vote';
import Journal from './pages/Journal';
import Couple from './pages/Couple';

function BootScreen() {
  return (
    <div className="boot">
      <Logo />
      <Spinner size={24} />
      <p>Setting the table…</p>
    </div>
  );
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <BootScreen />;
  if (user) return <Navigate to="/app/discover" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PreferencesProvider>
          <CoupleProvider>
            <Routes>
              <Route
                path="/"
                element={
                  <PublicOnly>
                    <Landing />
                  </PublicOnly>
                }
              />
              <Route
                path="/login"
                element={
                  <PublicOnly>
                    <Login />
                  </PublicOnly>
                }
              />
              <Route
                path="/signup"
                element={
                  <PublicOnly>
                    <Signup />
                  </PublicOnly>
                }
              />
              <Route
                path="/app"
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route index element={<Navigate to="/app/discover" replace />} />
                <Route path="discover" element={<Discover />} />
                <Route path="surprise" element={<Surprise />} />
                <Route path="favorites" element={<Favorites />} />
                <Route path="vote" element={<Vote />} />
                <Route path="journal" element={<Journal />} />
                <Route path="couple" element={<Couple />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </CoupleProvider>
        </PreferencesProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
