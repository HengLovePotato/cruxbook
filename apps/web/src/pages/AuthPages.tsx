import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useLogin, useRegister } from '../api/hooks';
import { Logo } from '../components/Layout';
import { ErrorBanner, Field } from '../components/ui';

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-stone-900 p-12 text-stone-100 lg:flex lg:flex-col lg:justify-between">
        <Logo />
        <svg
          viewBox="0 0 400 260"
          className="absolute inset-x-0 bottom-0 w-full opacity-90"
          aria-hidden
        >
          <path
            d="M0 260 L70 120 L120 180 L190 40 L260 150 L300 100 L400 230 L400 260 Z"
            fill="#44403c"
          />
          <path
            d="M0 260 L90 170 L150 210 L220 110 L290 200 L340 160 L400 250 L400 260 Z"
            fill="#292524"
          />
          <circle cx="190" cy="40" r="5" fill="#ea580c" />
        </svg>
        <div className="relative max-w-md">
          <p className="text-3xl font-bold leading-tight">
            Every burn, every send, in the right style.
          </p>
          <p className="mt-4 text-stone-300">
            Log sessions at the gym or the crag. Cruxbook works out onsight, flash, redpoint or
            repeat from your history and shows the grades to climb next.
          </p>
        </div>
      </aside>
      <main className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="mb-6 text-2xl font-bold tracking-tight">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password }, { onSuccess: () => navigate(from, { replace: true }) });
  };

  return (
    <AuthShell title="Sign in">
      <ErrorBanner error={login.error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <button type="submit" className="btn-primary w-full" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-4 rounded-xl bg-stone-100 px-3 py-2 text-xs text-stone-600">
        Demo: <code>demo@cruxbook.app</code> / <code>cruxbook-demo</code>
      </p>
      <p className="mt-6 text-sm text-stone-600">
        New here?{' '}
        <Link to="/register" className="font-semibold text-rope hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const register = useRegister();
  const navigate = useNavigate();
  const [form, setForm] = useState({ displayName: '', email: '', password: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    register.mutate(
      { ...form, timezone },
      { onSuccess: () => navigate('/locations', { replace: true }) },
    );
  };

  return (
    <AuthShell title="Create your logbook">
      <ErrorBanner error={register.error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" htmlFor="displayName">
          <input
            id="displayName"
            required
            maxLength={60}
            className="input"
            value={form.displayName}
            onChange={set('displayName')}
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={form.email}
            onChange={set('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 10 characters.">
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            className="input"
            value={form.password}
            onChange={set('password')}
          />
        </Field>
        <button type="submit" className="btn-primary w-full" disabled={register.isPending}>
          {register.isPending ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-sm text-stone-600">
        Already logging?{' '}
        <Link to="/login" className="font-semibold text-rope hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
