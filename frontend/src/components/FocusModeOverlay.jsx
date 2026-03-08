import { formatDuration } from '../utils/time';

export default function FocusModeOverlay({ task, onClose, onTimer }) {
  if (!task) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950 text-white">
      <p className="mb-2 text-xs uppercase tracking-[0.22em] text-brand-100">Focus Mode</p>
      <h2 className="max-w-3xl text-center text-3xl font-extrabold md:text-5xl">{task.title}</h2>
      <p className="mt-6 text-6xl font-black tracking-tight md:text-7xl">{formatDuration(task.total_seconds)}</p>
      <p className="mt-2 text-sm text-slate-300">{task.task_code} | {task.status}</p>

      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={() => onTimer(task.id, task.is_running ? 'pause' : 'start')}
          className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white"
        >
          {task.is_running ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          onClick={() => onTimer(task.id, 'stop')}
          className="rounded-xl bg-rose-500 px-6 py-3 text-sm font-bold text-white"
        >
          Stop
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-white/10 px-6 py-3 text-sm font-bold text-white"
        >
          Exit Focus
        </button>
      </div>
    </div>
  );
}
