export default function SettingsPage({ user, users = [] }) {
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-extrabold text-slate-900">Settings</h2>
      <div className="rounded-2xl bg-white p-4 shadow-card">
        <p className="text-sm text-slate-700">Signed in as: <strong>{user?.username || '-'}</strong></p>
        <p className="mt-2 text-sm text-slate-700">Role: <strong>{user?.role || '-'}</strong></p>
        <p className="mt-2 text-sm text-slate-700">API auth uses Bearer token (JWT).</p>
        <p className="mt-2 text-sm text-slate-700">Idle detection: prompts after 5 minutes of inactivity when timers are running.</p>
      </div>

      {user?.role === 'master' ? (
        <div className="rounded-2xl bg-white p-4 shadow-card">
          <h3 className="text-sm font-bold text-slate-900">All Users (Master View)</h3>
          <div className="mt-2 space-y-2">
            {users.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 text-sm">
                <span>
                  {item.username} ({item.role})
                </span>
                <span className="text-slate-600">owned tasks: {item.owned_tasks}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
