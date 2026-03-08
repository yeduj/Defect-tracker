export default function IdlePrompt({ open, onContinue, onPause }) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-card">
        <h3 className="text-lg font-bold text-slate-900">You were inactive</h3>
        <p className="mt-2 text-sm text-slate-600">Should the running timer(s) continue?</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onContinue} className="rounded bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">
            Continue
          </button>
          <button type="button" onClick={onPause} className="rounded bg-amber-500 px-4 py-2 text-sm font-semibold text-white">
            Pause timer
          </button>
        </div>
      </div>
    </div>
  );
}
