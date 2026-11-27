import { useEffect, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { Toaster } from 'sonner';
import { getProfile, logout as logoutRequest } from './services/authService.js';
import { TOKEN_STORAGE_KEY } from './services/api.js';
import MainLayout from './components/layout/MainLayout.jsx';
import Catalog from './pages/Catalog/Catalog.jsx';
import Product from './pages/Product/Product.jsx';
import Designer from './pages/Designer/Designer.jsx';
import Gallery from './pages/Gallery/Gallery.jsx';
import Login from './pages/Auth/Login.jsx';
import Signup from './pages/Auth/Signup.jsx';
import Customer from './pages/Customer/Customer.jsx';
import Admin from './pages/Admin/Admin.jsx';

function Page({ component: Component, kind, value }) {
  const data = useOutletContext();
  const { id } = useParams();
  const pageProps = { ...data };

  if (kind === 'product') pageProps.selectedDivisionId = id || data.selectedDivisionId;
  if (kind === 'customer') pageProps.initialTab = value;
  if (kind === 'admin') pageProps.initialSection = value;
  return <Component {...pageProps} />;
}

function RootRoute({ user, sessionStatus, sessionError, retrySession }) {
  if (sessionStatus === 'checking') {
    return <div className="flex min-h-screen items-center justify-center bg-stone-100 p-8 text-center text-sm text-zinc-600">Checking your session...</div>;
  }
  if (sessionStatus === 'unavailable') {
    return (
      <div className="p-8 text-center text-sm text-zinc-700" role="alert">
        <p>We could not verify your session. Check your connection and try again.</p>
        {sessionError && <p className="mt-2 text-xs text-zinc-500">{sessionError}</p>}
        <button type="button" onClick={retrySession} className="mt-4 rounded bg-zinc-900 px-4 py-2 font-semibold text-white">
          Retry session check
        </button>
      </div>
    );
  }
  if (sessionStatus === 'authenticated') {
    return <Navigate to={user?.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  }
  return <Navigate to="/login" replace />;
}

function ProtectedRoute({ user, sessionStatus, sessionError, retrySession, role }) {
  const location = useLocation();
  const outletContext = useOutletContext();
  if (sessionStatus === 'checking') return <div className="p-8 text-center text-sm text-zinc-600">Checking your session...</div>;
  if (sessionStatus === 'unavailable') {
    return (
      <div className="p-8 text-center text-sm text-zinc-700" role="alert">
        <p>We could not verify your session. Check your connection and try again.</p>
        {sessionError && <p className="mt-2 text-xs text-zinc-500">{sessionError}</p>}
        <button type="button" onClick={retrySession} className="mt-4 rounded bg-zinc-900 px-4 py-2 font-semibold text-white">
          Retry session check
        </button>
      </div>
    );
  }
  const adminPath = location.pathname.startsWith('/admin');
  if (!user) return <Navigate to={adminPath ? '/admin/login' : '/login'} replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  return <Outlet context={outletContext} />;
}

function GuestRoute({ user, sessionStatus, sessionError, retrySession, onLogin, audience }) {
  if (sessionStatus === 'checking') {
    return <div className="p-8 text-center text-sm text-zinc-600">Checking your session...</div>;
  }
  if (sessionStatus === 'unavailable') {
    return (
      <div className="p-8 text-center text-sm text-zinc-700" role="alert">
        <p>We could not verify your session. Check your connection and try again.</p>
        {sessionError && <p className="mt-2 text-xs text-zinc-500">{sessionError}</p>}
        <button type="button" onClick={retrySession} className="mt-4 rounded bg-zinc-900 px-4 py-2 font-semibold text-white">
          Retry session check
        </button>
      </div>
    );
  }
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  }
  return <Login onLogin={onLogin} audience={audience} />;
}

function SignupRoute({ user, sessionStatus }) {
  if (sessionStatus === 'checking') {
    return <div className="flex min-h-screen items-center justify-center bg-stone-100 p-8 text-center text-sm text-zinc-600">Checking your session...</div>;
  }
  if (user && sessionStatus === 'authenticated') {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  }
  return <Signup />;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [sessionStatus, setSessionStatus] = useState(() => (
    localStorage.getItem(TOKEN_STORAGE_KEY) ? 'checking' : 'anonymous'
  ));
  const [sessionError, setSessionError] = useState('');
  const [sessionRetry, setSessionRetry] = useState(0);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_STORAGE_KEY)) {
      setUser(null);
      setSessionError('');
      setSessionStatus('anonymous');
      return;
    }
    const controller = new AbortController();
    setSessionStatus('checking');
    setSessionError('');

    getProfile({ signal: controller.signal })
      .then(payload => {
        const profile = payload?.data;
        if (!profile?.role || !['customer', 'admin'].includes(profile.role)) {
          throw new Error('The profile response did not contain a valid account role.');
        }
        setUser(profile);
        setSessionStatus('authenticated');
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setUser(null);
          setSessionError('');
          setSessionStatus('anonymous');
          return;
        }
        setSessionError(error.response?.data?.message || error.message || 'Session verification failed.');
        setSessionStatus('unavailable');
      });
    return () => controller.abort();
  }, [sessionRetry]);

  useEffect(() => {
    const revalidateSession = () => {
      setUser(null);
      setSessionError('');
      setSessionStatus(localStorage.getItem(TOKEN_STORAGE_KEY) ? 'checking' : 'anonymous');
      setSessionRetry(value => value + 1);
    };
    const handlePageShow = event => {
      if (event.persisted) revalidateSession();
    };
    const handleUnauthorized = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setUser(null);
      setSessionError('');
      setSessionStatus('anonymous');
    };

    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', revalidateSession);
    window.addEventListener('digital-heroes:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', revalidateSession);
      window.removeEventListener('digital-heroes:unauthorized', handleUnauthorized);
    };
  }, []);

  const handleLogin = authenticatedUser => {
    setUser(authenticatedUser);
    setSessionError('');
    setSessionStatus('authenticated');
  };

  const logout = () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const logoutRequestPromise = token
      ? logoutRequest({ headers: { Authorization: `Bearer ${token}` } }).catch(() => {})
      : Promise.resolve();

    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setSessionError('');
    setSessionStatus('anonymous');
    return logoutRequestPromise;
  };

  return (
    <>
      <Toaster position="top-right" richColors />
      <Routes>
        <Route path="/login" element={<GuestRoute user={user} sessionStatus={sessionStatus} sessionError={sessionError} retrySession={() => setSessionRetry(value => value + 1)} onLogin={handleLogin} audience="customer" />} />
        <Route path="/admin/login" element={<GuestRoute user={user} sessionStatus={sessionStatus} sessionError={sessionError} retrySession={() => setSessionRetry(value => value + 1)} onLogin={handleLogin} audience="admin" />} />
        <Route path="/signup" element={<SignupRoute user={user} sessionStatus={sessionStatus} />} />
        <Route path="/" element={<RootRoute user={user} sessionStatus={sessionStatus} sessionError={sessionError} retrySession={() => setSessionRetry(value => value + 1)} />} />

        <Route element={<MainLayout user={user} logout={logout} />}>
          <Route path="/catalog" element={<Page component={Catalog} />} />
          <Route path="/product/:id" element={<Page component={Product} kind="product" />} />
          <Route path="/gallery" element={<Page component={Gallery} />} />

          <Route element={<ProtectedRoute user={user} sessionStatus={sessionStatus} sessionError={sessionError} retrySession={() => setSessionRetry(value => value + 1)} role="customer" />}>
            <Route path="/designer" element={<Page component={Designer} />} />
            <Route path="/dashboard" element={<Page component={Customer} kind="customer" value="proofs" />} />
            <Route path="/orders" element={<Page component={Customer} kind="customer" value="orders" />} />
            <Route path="/designs" element={<Page component={Customer} kind="customer" value="designs" />} />
            <Route path="/profile" element={<Page component={Customer} kind="customer" value="profile" />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute user={user} sessionStatus={sessionStatus} sessionError={sessionError} retrySession={() => setSessionRetry(value => value + 1)} role="admin" />}>
          <Route element={<MainLayout user={user} logout={logout} adminMode />}>
            <Route path="/admin/dashboard" element={<Page component={Admin} kind="admin" value="overview" />} />
            <Route path="/admin/orders" element={<Page component={Admin} kind="admin" value="orders" />} />
            <Route path="/admin/products" element={<Page component={Admin} kind="admin" value="products" />} />
            <Route path="/admin/designs" element={<Page component={Admin} kind="admin" value="designs" />} />
            <Route path="/admin/users" element={<Page component={Admin} kind="admin" value="users" />} />
            <Route path="/admin/notifications" element={<Page component={Admin} kind="admin" value="notifications" />} />
            <Route path="/admin/proofs" element={<Page component={Admin} kind="admin" value="proofs" />} />
            <Route path="/admin/production" element={<Page component={Admin} kind="admin" value="pipeline" />} />
            <Route path="/admin/files" element={<Page component={Admin} kind="admin" value="files" />} />
            <Route path="/admin/reports" element={<Page component={Admin} kind="admin" value="reports" />} />
            <Route path="/admin/site-content" element={<Page component={Admin} kind="admin" value="site-content" />} />
            <Route path="/admin/archive" element={<Page component={Admin} kind="admin" value="archive" />} />
            <Route path="/admin/payments" element={<Page component={Admin} kind="admin" value="payments" />} />
            <Route path="/admin/invoices" element={<Page component={Admin} kind="admin" value="invoices" />} />
            <Route path="/admin/settings" element={<Page component={Admin} kind="admin" value="settings" />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
