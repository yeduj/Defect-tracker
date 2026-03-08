import { useCallback, useEffect, useState } from 'react';
import { api, clearAuthToken, getAuthToken, setAuthToken } from './api';
import Sidebar from './components/Sidebar';
import QuickAddModal from './components/QuickAddModal';
import FocusModeOverlay from './components/FocusModeOverlay';
import IdlePrompt from './components/IdlePrompt';
import AuthPage from './components/AuthPage';
import useIdleDetection from './hooks/useIdleDetection';
import DashboardPage from './pages/DashboardPage';
import TasksPage from './pages/TasksPage';
import ActiveTimersPage from './pages/ActiveTimersPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

function Toast({ toast, onClose }) {
  if (!toast) return null;

  const className = toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600';

  return (
    <div className="fixed bottom-4 right-4 z-[80]">
      <div className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${className}`}>
        <div className="flex items-center gap-2">
          <span>{toast.message}</span>
          <button type="button" onClick={onClose} className="rounded bg-white/20 px-2 py-0.5 text-xs">
            x
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState('dashboard');

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddLoading, setQuickAddLoading] = useState(false);

  const [dashboardData, setDashboardData] = useState(null);
  const [activeTimers, setActiveTimers] = useState([]);
  const [reportSummary, setReportSummary] = useState(null);
  const [users, setUsers] = useState([]);

  const [refreshToken, setRefreshToken] = useState(0);
  const [toast, setToast] = useState(null);
  const [focusTask, setFocusTask] = useState(null);
  const [idlePromptOpen, setIdlePromptOpen] = useState(false);

  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authFormLoading, setAuthFormLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const forceLogout = useCallback(() => {
    clearAuthToken();
    setAuthUser(null);
    setUsers([]);
    setDashboardData(null);
    setActiveTimers([]);
    setReportSummary(null);
    setPage('dashboard');
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      const data = await api.getDashboard();
      setDashboardData(data);
    } catch (error) {
      if (String(error.message || '').toLowerCase().includes('authentication')) {
        forceLogout();
        return;
      }
      notify(error.message || 'Failed to load dashboard', 'error');
    }
  }, [notify, forceLogout]);

  const refreshTimers = useCallback(async () => {
    try {
      const timers = await api.getActiveTimers();
      setActiveTimers(timers);
    } catch (error) {
      if (String(error.message || '').toLowerCase().includes('authentication')) {
        forceLogout();
        return;
      }
      notify(error.message || 'Failed to load active timers', 'error');
    }
  }, [notify, forceLogout]);

  const refreshSummary = useCallback(
    async (period = 'daily') => {
      try {
        const data = await api.getReportSummary(period);
        setReportSummary(data);
      } catch (error) {
        notify(error.message || 'Failed to load report summary', 'error');
      }
    },
    [notify]
  );

  const refreshUsers = useCallback(async () => {
    if (authUser?.role !== 'master') {
      setUsers([]);
      return;
    }

    try {
      const allUsers = await api.listUsers();
      setUsers(allUsers);
    } catch (error) {
      notify(error.message || 'Failed to load users', 'error');
    }
  }, [authUser?.role, notify]);

  const refreshAll = useCallback(async () => {
    if (!authUser) {
      return;
    }
    await Promise.all([refreshDashboard(), refreshTimers()]);
  }, [authUser, refreshDashboard, refreshTimers]);

  useEffect(() => {
    const bootstrapAuth = async () => {
      setAuthLoading(true);
      try {
        if (!getAuthToken()) {
          setAuthUser(null);
          return;
        }

        const me = await api.me();
        setAuthUser(me.user);
      } catch {
        clearAuthToken();
        setAuthUser(null);
      } finally {
        setAuthLoading(false);
      }
    };

    bootstrapAuth();
  }, []);

  useEffect(() => {
    if (!authUser) {
      return;
    }

    refreshAll();
    refreshSummary('daily');
    refreshUsers();
  }, [authUser, refreshAll, refreshSummary, refreshUsers]);

  useEffect(() => {
    if (!authUser) {
      return;
    }

    const timer = setInterval(() => {
      refreshTimers();
      if (page === 'dashboard') {
        refreshDashboard();
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [authUser, page, refreshDashboard, refreshTimers]);

  useEffect(() => {
    if (!authUser) {
      return;
    }

    const onShortcut = (event) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 't') {
        event.preventDefault();
        setQuickAddOpen(true);
      }
    };

    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [authUser]);

  useIdleDetection({
    enabled: !!authUser && activeTimers.length > 0 && !idlePromptOpen,
    idleMs: 5 * 60 * 1000,
    onIdle: () => {
      setIdlePromptOpen(true);
    },
  });

  const handleLogin = async (payload) => {
    setAuthFormLoading(true);
    setAuthError('');
    try {
      const result = await api.login(payload);
      setAuthToken(result.token);
      setAuthUser(result.user);
      notify(`Welcome ${result.user.username}`, 'success');
    } catch (error) {
      setAuthError(error.message || 'Login failed');
    } finally {
      setAuthFormLoading(false);
    }
  };

  const handleRegister = async (payload) => {
    setAuthFormLoading(true);
    setAuthError('');
    try {
      const result = await api.register(payload);
      setAuthToken(result.token);
      setAuthUser(result.user);
      notify('Account created', 'success');
    } catch (error) {
      setAuthError(error.message || 'Register failed');
    } finally {
      setAuthFormLoading(false);
    }
  };

  const handleLogout = () => {
    forceLogout();
    notify('Logged out', 'success');
  };

  const handleQuickAdd = async (payload) => {
    setQuickAddLoading(true);

    try {
      await api.quickAddTask({
        title: payload.title,
        priority: payload.priority,
        pending_with: payload.pending_with || null,
        tag: payload.tag || null,
      });

      setQuickAddOpen(false);
      setRefreshToken((prev) => prev + 1);
      await refreshAll();
      notify('Task added', 'success');
    } catch (error) {
      notify(error.message || 'Quick add failed', 'error');
    } finally {
      setQuickAddLoading(false);
    }
  };

  const handleTaskChanged = async () => {
    setRefreshToken((prev) => prev + 1);
    await refreshAll();
    await refreshUsers();
  };

  const handleActiveTimerAction = async (taskId, action) => {
    try {
      if (action === 'start') await api.startTaskTimer(taskId);
      if (action === 'resume') await api.resumeTaskTimer(taskId);
      if (action === 'pause') await api.pauseTaskTimer(taskId);
      if (action === 'stop') await api.stopTaskTimer(taskId);
      await handleTaskChanged();
      notify('Timer updated', 'success');
    } catch (error) {
      notify(error.message || 'Timer action failed', 'error');
    }
  };

  const handlePauseAll = async () => {
    try {
      await api.pauseAllTimers();
      setIdlePromptOpen(false);
      await handleTaskChanged();
      notify('All timers paused', 'success');
    } catch (error) {
      notify(error.message || 'Failed to pause all timers', 'error');
    }
  };

  const handleReportExport = async (params) => {
    const { blob, filename } = await api.exportReport(params);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (!focusTask?.id || !authUser) {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const detail = await api.getTask(focusTask.id);
        setFocusTask(detail);
      } catch {
        // Ignore transient fetch errors in focus overlay.
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [focusTask?.id, authUser]);

  if (authLoading) {
    return <div className="p-6 text-sm text-slate-600">Loading authentication...</div>;
  }

  if (!authUser) {
    return <AuthPage onLogin={handleLogin} onRegister={handleRegister} loading={authFormLoading} error={authError} />;
  }

  return (
    <div className="min-h-screen md:flex">
      <Sidebar current={page} onChange={setPage} onQuickAdd={() => setQuickAddOpen(true)} user={authUser} onLogout={handleLogout} />
      <main className="flex-1 p-4 md:p-6">
        {page === 'tasks' ? (
          <TasksPage
            refreshToken={refreshToken}
            onTaskChanged={handleTaskChanged}
            onFocusRequest={setFocusTask}
            notify={notify}
          />
        ) : null}

        {page === 'timers' ? (
          <ActiveTimersPage
            timers={activeTimers}
            onRefresh={refreshTimers}
            onPauseAll={handlePauseAll}
            onAction={handleActiveTimerAction}
          />
        ) : null}

        {page === 'reports' ? (
          <ReportsPage
            summary={reportSummary}
            onLoadSummary={refreshSummary}
            onExport={handleReportExport}
            notify={notify}
          />
        ) : null}

        {page === 'settings' ? <SettingsPage user={authUser} users={users} /> : null}
        {page === 'dashboard' ? <DashboardPage data={dashboardData} onRefresh={refreshDashboard} /> : null}
      </main>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSubmit={handleQuickAdd}
        loading={quickAddLoading}
      />

      <FocusModeOverlay task={focusTask} onClose={() => setFocusTask(null)} onTimer={handleActiveTimerAction} />

      <IdlePrompt open={idlePromptOpen} onContinue={() => setIdlePromptOpen(false)} onPause={handlePauseAll} />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
