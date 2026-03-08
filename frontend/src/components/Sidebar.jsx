const items = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'timers', label: 'Active Timers' },
  { key: 'reports', label: 'Reports' },
  { key: 'settings', label: 'Settings' },
];

export default function Sidebar({ current, onChange, onQuickAdd, user, onLogout }) {
  return (
    <aside className="w-full border-b border-slate-200 bg-white/80 p-4 backdrop-blur md:h-screen md:w-64 md:border-b-0 md:border-r">
      <div className="mb-6 flex items-center justify-between md:block">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Tracker</p>
          <h1 className="text-lg font-extrabold text-slate-900">Developer Time Hub</h1>
        </div>
        <button
          type="button"
          onClick={onQuickAdd}
          className="rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          Quick Add
        </button>
      </div>

      <nav className="grid grid-cols-2 gap-2 md:grid-cols-1">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={`rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
              current === item.key
                ? 'bg-brand-500 text-white shadow-card'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <p className="mt-6 hidden text-xs text-slate-500 md:block">Shortcut: Ctrl + Shift + T</p>

      {user ? (
        <div className="mt-4 rounded-lg bg-slate-100 p-2">
          <p className="text-xs font-semibold text-slate-700">{user.full_name || user.username}</p>
          <p className="text-[11px] text-slate-500">
            {user.username} • {user.role}
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-2 w-full rounded bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-700"
          >
            Logout
          </button>
        </div>
      ) : null}
    </aside>
  );
}
