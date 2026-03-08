import { useState } from 'react';

export default function AuthPage({ onLogin, onRegister, loading, error }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    username: '',
    password: '',
    full_name: '',
    email: '',
  });

  const isLogin = mode === 'login';

  const submit = async (event) => {
    event.preventDefault();

    if (isLogin) {
      await onLogin({ username: form.username, password: form.password });
      return;
    }

    await onRegister({
      username: form.username,
      password: form.password,
      full_name: form.full_name,
      email: form.email || null,
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card">
        <h1 className="text-2xl font-extrabold text-slate-900">Developer Tracker Login</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in to access your tasks and timers.</p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className={`rounded px-3 py-1.5 text-xs font-semibold ${isLogin ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-700'}`}
            onClick={() => setMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            className={`rounded px-3 py-1.5 text-xs font-semibold ${!isLogin ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-700'}`}
            onClick={() => setMode('register')}
          >
            Register
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          {!isLogin ? (
            <label className="block text-sm font-medium text-slate-700">
              Full Name
              <input
                required
                value={form.full_name}
                onChange={(event) => setForm((prev) => ({ ...prev, full_name: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          ) : null}

          <label className="block text-sm font-medium text-slate-700">
            Username
            <input
              required
              value={form.username}
              onChange={(event) => setForm((prev) => ({ ...prev, username: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          {!isLogin ? (
            <label className="block text-sm font-medium text-slate-700">
              Email (optional)
              <input
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          ) : null}

          <label className="block text-sm font-medium text-slate-700">
            Password
            <input
              required
              type="password"
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}

          <button
            disabled={loading}
            type="submit"
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loading ? 'Please wait...' : isLogin ? 'Login' : 'Create account'}
          </button>
        </form>

        <div className="mt-4 text-xs text-slate-500">
          <p>Master login: <strong>master / master123</strong></p>
          <p>User login: <strong>yedu / yedu123</strong></p>
        </div>
      </div>
    </div>
  );
}
