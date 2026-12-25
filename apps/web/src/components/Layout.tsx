import { NavLink, Outlet } from 'react-router';
import { useLogout, useMe } from '../api/hooks';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '◎', end: true },
  { to: '/sessions', label: 'Sessions', icon: '▤' },
  { to: '/climbs', label: 'Climbs', icon: '▲' },
  { to: '/pyramid', label: 'Pyramid', icon: '◭' },
  { to: '/locations', label: 'Places', icon: '⌖' },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight">
      <img src="/favicon.svg" alt="" className="h-7 w-7" />
      <span className="text-lg">Cruxbook</span>
    </span>
  );
}

export function Layout() {
  const { data: me } = useMe();
  const logout = useLogout();
  return (
    <div className="min-h-dvh pb-20 md:pb-0">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <NavLink to="/" aria-label="Cruxbook home">
            <Logo />
          </NavLink>
          <nav aria-label="Main" className="hidden flex-1 gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium ${
                    isActive
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <NavLink to="/sessions/new" className="btn-accent hidden sm:inline-flex">
              + Log session
            </NavLink>
            <NavLink
              to="/settings"
              className="rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
              title="Settings"
            >
              {me?.displayName ?? 'Settings'}
            </NavLink>
            <button
              type="button"
              className="rounded-lg px-2 py-1.5 text-sm text-stone-500 hover:bg-stone-100"
              onClick={() => logout.mutate()}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
      <nav
        aria-label="Main mobile"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                isActive ? 'text-rope' : 'text-stone-500'
              }`
            }
          >
            <span aria-hidden className="text-lg leading-none">
              {item.icon}
            </span>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
