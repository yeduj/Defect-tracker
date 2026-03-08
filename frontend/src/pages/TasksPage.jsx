import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import TaskFormModal from '../components/TaskFormModal';
import TaskTable from '../components/TaskTable';
import TaskDetailPanel from '../components/TaskDetailPanel';

const initialFilters = {
  search: '',
  priority: '',
  status: '',
  sort_by: 'updated_at',
  sort_order: 'desc',
  page: 1,
  limit: 25,
};

export default function TasksPage({ refreshToken, onTaskChanged, onFocusRequest, notify }) {
  const [filters, setFilters] = useState(initialFilters);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [editingTask, setEditingTask] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / filters.limit)), [total, filters.limit]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.getTasks(filters);
      setTasks(response.items);
      setTotal(response.total);
    } catch (error) {
      notify(error.message || 'Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, notify]);

  const loadTaskDetail = useCallback(
    async (taskId) => {
      try {
        const detail = await api.getTask(taskId);
        setSelectedTask(detail);
      } catch (error) {
        notify(error.message || 'Failed to load task detail', 'error');
      }
    },
    [notify]
  );

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshToken]);

  useEffect(() => {
    const timer = setInterval(loadTasks, 5000);
    return () => clearInterval(timer);
  }, [loadTasks]);

  useEffect(() => {
    if (!selectedTaskId) {
      return;
    }

    loadTaskDetail(selectedTaskId);
  }, [selectedTaskId, loadTaskDetail]);

  const handleSort = (sort_by, sort_order) => {
    setFilters((prev) => ({ ...prev, sort_by, sort_order, page: 1 }));
  };

  const runTimerAction = async (taskId, action) => {
    try {
      if (action === 'start') await api.startTaskTimer(taskId);
      if (action === 'pause') await api.pauseTaskTimer(taskId);
      if (action === 'resume') await api.resumeTaskTimer(taskId);
      if (action === 'stop') await api.stopTaskTimer(taskId);

      await loadTasks();
      if (selectedTaskId === taskId) {
        await loadTaskDetail(taskId);
      }
      onTaskChanged();
    } catch (error) {
      notify(error.message || 'Timer action failed', 'error');
    }
  };

  const handleOpenCreate = () => {
    setFormMode('create');
    setEditingTask(null);
    setFormOpen(true);
  };

  const handleOpenEdit = async (taskId) => {
    try {
      const detail = await api.getTask(taskId);
      setEditingTask(detail);
      setFormMode('edit');
      setFormOpen(true);
    } catch (error) {
      notify(error.message || 'Failed to load task for edit', 'error');
    }
  };

  const handleSubmitForm = async (payload) => {
    setFormLoading(true);
    try {
      if (formMode === 'create') {
        await api.createTask(payload);
        notify('Task created', 'success');
      } else if (editingTask) {
        await api.updateTask(editingTask.id, payload);
        notify('Task updated', 'success');
      }
      setFormOpen(false);
      await loadTasks();
      onTaskChanged();
    } catch (error) {
      notify(error.message || 'Unable to save task', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (taskId) => {
    const ok = window.confirm('Delete this task?');
    if (!ok) {
      return;
    }

    try {
      await api.deleteTask(taskId);
      notify('Task deleted', 'success');
      await loadTasks();
      if (selectedTaskId === taskId) {
        setDetailOpen(false);
        setSelectedTaskId(null);
        setSelectedTask(null);
      }
      onTaskChanged();
    } catch (error) {
      notify(error.message || 'Delete failed', 'error');
    }
  };

  const handleSelectTask = async (taskId) => {
    setSelectedTaskId(taskId);
    setDetailOpen(true);
    await loadTaskDetail(taskId);
  };

  const handleQuickUpdate = async (taskId, payload) => {
    try {
      const cleaned = {
        ...payload,
        remark: payload.remark?.trim(),
      };

      if (!cleaned.remark) {
        delete cleaned.remark;
      }

      await api.quickUpdateTask(taskId, cleaned);
      await loadTasks();
      await loadTaskDetail(taskId);
      onTaskChanged();
      notify('Quick update saved', 'success');
    } catch (error) {
      notify(error.message || 'Quick update failed', 'error');
    }
  };

  const handleAddSubtask = async (taskId, payload) => {
    try {
      await api.addSubtask(taskId, payload);
      await loadTaskDetail(taskId);
      notify('Subtask added', 'success');
    } catch (error) {
      notify(error.message || 'Could not add subtask', 'error');
    }
  };

  const handleSubtaskTimer = async (taskId, subtaskId, action) => {
    try {
      if (action === 'start') await api.startSubtaskTimer(taskId, subtaskId);
      if (action === 'pause') await api.pauseSubtaskTimer(taskId, subtaskId);
      if (action === 'stop') await api.stopSubtaskTimer(taskId, subtaskId);

      await loadTaskDetail(taskId);
      notify('Subtask timer updated', 'success');
    } catch (error) {
      notify(error.message || 'Subtask timer failed', 'error');
    }
  };

  const handleSubtaskUpdate = async (taskId, subtaskId, payload) => {
    try {
      await api.updateSubtask(taskId, subtaskId, payload);
      await loadTaskDetail(taskId);
      notify('Subtask updated', 'success');
    } catch (error) {
      notify(error.message || 'Subtask update failed', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-extrabold text-slate-900">Tasks</h2>
        <button type="button" onClick={handleOpenCreate} className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white">
          Create Task
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-2xl bg-white p-3 shadow-card md:grid-cols-6">
        <input
          placeholder="Search tasks..."
          value={filters.search}
          onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2"
        />

        <select
          value={filters.priority}
          onChange={(event) => setFilters((prev) => ({ ...prev, priority: event.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Priority</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={filters.status}
          onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Status</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Waiting">Waiting</option>
          <option value="Blocked">Blocked</option>
          <option value="Completed">Completed</option>
        </select>

        <button
          type="button"
          onClick={() => setFilters(initialFilters)}
          className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          Reset
        </button>

        <button
          type="button"
          onClick={loadTasks}
          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
        >
          Refresh
        </button>
      </div>

      {loading ? <p className="text-sm text-slate-500">Loading tasks...</p> : null}

      <TaskTable
        tasks={tasks}
        onSort={handleSort}
        sortBy={filters.sort_by}
        sortOrder={filters.sort_order}
        onSelectTask={handleSelectTask}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
        onTimer={runTimerAction}
      />

      <div className="flex items-center justify-between text-xs text-slate-600">
        <p>
          {total} tasks • page {filters.page} of {totalPages}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={filters.page <= 1}
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
            className="rounded bg-slate-100 px-2 py-1 disabled:opacity-50"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={filters.page >= totalPages}
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
            className="rounded bg-slate-100 px-2 py-1 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      <TaskFormModal
        open={formOpen}
        mode={formMode}
        initialTask={editingTask}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmitForm}
        loading={formLoading}
      />

      <TaskDetailPanel
        open={detailOpen}
        task={selectedTask}
        loading={loading}
        onClose={() => setDetailOpen(false)}
        onTimer={runTimerAction}
        onQuickUpdate={handleQuickUpdate}
        onAddSubtask={handleAddSubtask}
        onSubtaskTimer={handleSubtaskTimer}
        onSubtaskUpdate={handleSubtaskUpdate}
        onSetFocusTask={onFocusRequest}
      />
    </div>
  );
}
