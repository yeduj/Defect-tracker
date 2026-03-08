import { useEffect, useState } from 'react';
import { api } from '../api';

const emptyForm = {
  external_defect_id: '',
  title: '',
  description: '',
  priority: 'Medium',
  status: 'Open',
  assigned_to: '',
  pending_with: '',
  source: 'Internal',
  remarks: '',
  tags: '',
  jira_ticket_link: '',
  alm_defect_link: '',
  email_reference: '',
  defect_url: '',
};

export default function TaskFormModal({
  open,
  mode = 'create',
  initialTask = null,
  onClose,
  onSubmit,
  loading,
}) {
  const [form, setForm] = useState(emptyForm);
  const [suggestion, setSuggestion] = useState({ suggested_priority: 'Medium', matched_keywords: [] });

  useEffect(() => {
    if (!open) {
      return;
    }

    if (mode === 'edit' && initialTask) {
      setForm({
        external_defect_id: initialTask.external_defect_id || '',
        title: initialTask.title || '',
        description: initialTask.description || '',
        priority: initialTask.priority || 'Medium',
        status: initialTask.status || 'Open',
        assigned_to: initialTask.assigned_to || '',
        pending_with: initialTask.pending_with || '',
        source: initialTask.source || 'Internal',
        remarks: initialTask.remarks || '',
        tags: (initialTask.tags || []).join(', '),
        jira_ticket_link: initialTask.jira_ticket_link || '',
        alm_defect_link: initialTask.alm_defect_link || '',
        email_reference: initialTask.email_reference || '',
        defect_url: initialTask.defect_url || '',
      });
      return;
    }

    setForm(emptyForm);
  }, [open, mode, initialTask]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const result = await api.suggestPriority({
          title: form.title,
          description: form.description,
        });
        setSuggestion(result);
      } catch {
        setSuggestion({ suggested_priority: 'Medium', matched_keywords: [] });
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [form.title, form.description, open]);

  if (!open) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      ...form,
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{mode === 'edit' ? 'Edit Task' : 'Create Task'}</h2>
          <button type="button" className="rounded bg-slate-100 px-2 py-1 text-xs" onClick={onClose}>
            Close
          </button>
        </div>

        <form className="grid grid-cols-1 gap-3 md:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-sm font-medium text-slate-700 md:col-span-2">
            Title
            <input
              required
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700 md:col-span-2">
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
            External Defect ID
            <input
              value={form.external_defect_id}
              onChange={(event) => setForm((prev) => ({ ...prev, external_defect_id: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
            Assigned To
            <input
              value={form.assigned_to}
              onChange={(event) => setForm((prev) => ({ ...prev, assigned_to: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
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
            <p className="mt-1 text-xs text-slate-500">
              Suggested: <strong>{suggestion.suggested_priority}</strong>
              {suggestion.matched_keywords?.length ? ` (matched: ${suggestion.matched_keywords.join(', ')})` : ''}
            </p>
          </label>

          <label className="text-sm font-medium text-slate-700">
            Status
            <select
              value={form.status}
              onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option>Open</option>
              <option>In Progress</option>
              <option>Waiting</option>
              <option>Blocked</option>
              <option>Completed</option>
            </select>
          </label>

          <label className="text-sm font-medium text-slate-700">
            Source
            <select
              value={form.source}
              onChange={(event) => setForm((prev) => ({ ...prev, source: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option>Email</option>
              <option>Jira</option>
              <option>ALM</option>
              <option>Internal</option>
            </select>
          </label>

          <label className="text-sm font-medium text-slate-700">
            Pending With
            <input
              value={form.pending_with}
              onChange={(event) => setForm((prev) => ({ ...prev, pending_with: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700 md:col-span-2">
            Tags (comma separated)
            <input
              value={form.tags}
              onChange={(event) => setForm((prev) => ({ ...prev, tags: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700 md:col-span-2">
            Remarks
            <textarea
              rows={2}
              value={form.remarks}
              onChange={(event) => setForm((prev) => ({ ...prev, remarks: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
            Jira Link
            <input
              value={form.jira_ticket_link}
              onChange={(event) => setForm((prev) => ({ ...prev, jira_ticket_link: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
            ALM Link
            <input
              value={form.alm_defect_link}
              onChange={(event) => setForm((prev) => ({ ...prev, alm_defect_link: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
            Email Reference
            <input
              value={form.email_reference}
              onChange={(event) => setForm((prev) => ({ ...prev, email_reference: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-slate-700">
            Defect URL
            <input
              value={form.defect_url}
              onChange={(event) => setForm((prev) => ({ ...prev, defect_url: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              disabled={loading}
              type="submit"
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? 'Saving...' : mode === 'edit' ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
