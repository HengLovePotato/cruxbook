import { createBrowserRouter, type RouteObject } from 'react-router';
import { PublicOnly, RequireAuth } from './components/guards';
import { Layout } from './components/Layout';
import { ClimbPage } from './pages/ClimbPage';
import { ClimbsPage } from './pages/ClimbsPage';
import { DashboardPage } from './pages/DashboardPage';
import { LocationsPage } from './pages/LocationsPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { NewClimbPage } from './pages/NewClimbPage';
import { NewSessionPage } from './pages/NewSessionPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PyramidPage } from './pages/PyramidPage';
import { SessionPage } from './pages/SessionPage';
import { SessionsPage } from './pages/SessionsPage';
import { SettingsPage } from './pages/SettingsPage';

export const routes: RouteObject[] = [
  {
    element: <PublicOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/sessions', element: <SessionsPage /> },
          { path: '/sessions/new', element: <NewSessionPage /> },
          { path: '/sessions/:id', element: <SessionPage /> },
          { path: '/climbs', element: <ClimbsPage /> },
          { path: '/climbs/new', element: <NewClimbPage /> },
          { path: '/climbs/:id', element: <ClimbPage /> },
          { path: '/pyramid', element: <PyramidPage /> },
          { path: '/locations', element: <LocationsPage /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
