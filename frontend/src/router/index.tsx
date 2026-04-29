import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import { AdminRoute }   from './AdminRoute';
import AppShell         from '@/components/layout/AppShell';
import LoginPage        from '@/pages/LoginPage';
import { Loader2 }      from 'lucide-react';

const ServersPage      = lazy(() => import('@/pages/ServersPage'));
const ServerDetailPage = lazy(() => import('@/pages/ServerDetailPage'));
const SettingsPage     = lazy(() => import('@/pages/SettingsPage'));
const AdminUsersPage   = lazy(() => import('@/pages/admin/AdminUsersPage'));
const AdminAuditPage   = lazy(() => import('@/pages/admin/AdminAuditPage'));
const AdminReportsPage = lazy(() => import('@/pages/admin/AdminReportsPage'));

const Fallback = () => (
  <div className="flex items-center justify-center h-screen" style={{ background: '#080808' }}>
    <Loader2 size={20} className="animate-spin" style={{ color: '#00ffb2' }} />
  </div>
);

const S = (el: React.ReactNode) => <Suspense fallback={<Fallback />}>{el}</Suspense>;

export const router = createBrowserRouter([
  /* ── Public ─────────────────────────────────────────────────────────────── */
  { path: '/login', element: <LoginPage /> },

  /* ── Private (wrapped in AppShell) ─────────────────────────────────────── */
  {
    element: <PrivateRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true,           element: <Navigate to="/servers" replace /> },
          { path: '/servers',      element: S(<ServersPage />) },
          { path: '/servers/:serverId', element: S(<ServerDetailPage />) },
          { path: '/settings',     element: S(<SettingsPage />) },

          /* Admin-only */
          {
            element: <AdminRoute />,
            children: [
              { path: '/admin/users',   element: S(<AdminUsersPage />) },
              { path: '/admin/audit',   element: S(<AdminAuditPage />) },
              { path: '/admin/reports', element: S(<AdminReportsPage />) },
            ],
          },
        ],
      },
    ],
  },

  { path: '*', element: <Navigate to="/login" replace /> },
]);
