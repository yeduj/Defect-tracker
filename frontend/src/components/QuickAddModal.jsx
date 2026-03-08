import { useEffect, useRef, useState } from 'react';

const initialState = {
  title: '',
  priority: 'Medium',
  pending_with: '',
  tag: '',
};

export default function QuickAddModal({ open, onClose, onSubmit, loading }) {
  const [form, setForm] = useState(initialState);
  const titleRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(initialState);
    const timer = setTimeout(() => titleRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open]);

  if (!open) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-slate-900">Quick Add Task</h2>
          <button type="button" onClick={onClose} className="rounded bg-slate-100 px-2 py-1 text-xs">
            Close
          </button>
        </div>

        <p className="mb-3 text-xs text-slate-500">Goal: create a task in under 3 seconds.</p>

        <form className="grid grid-cols-1 gap-3 md:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-sm font-semibold text-slate-700 md:col-span-2">
            Title
            <input
              ref={titleRef}
              required
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Priority
            <select
              value={form.priority}
              onChange={(event) => setForm((prev) => ({ ...prev, priority: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Pending With
            <input
              value={form.pending_with}
              onChange={(event) => setForm((prev) => ({ ...prev, pending_with: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-semibold text-slate-700 md:col-span-2">
            Tag
            <input
              value={form.tag}
              onChange={(event) => setForm((prev) => ({ ...prev, tag: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="md:col-span-2 flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
            >
              {loading ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
