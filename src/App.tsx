import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  StoredTask,
  ParkingLotItem,
  todayString,
  tomorrowString,
  getTasksForDate,
  saveTasks,
  saveTask,
  deleteTaskById,
  markTaskCompleted,
  pushTaskToDate,
  getParkingLotItems,
  saveParkingLotItem,
  deleteParkingLotItem,
  getCompletedTasksByDate,
} from './storage';
import './App.css';

const MAX_TASKS = 5;
const UNDO_DURATION = 10000;
type Theme = 'light' | 'dark' | 'vivid' | 'pastel' | 'neon';

const THEMES: { id: Theme; color: string }[] = [
  { id: 'light', color: '#ffffff' },
  { id: 'dark', color: '#111111' },
  { id: 'vivid', color: '#3b82f6' },
  { id: 'pastel', color: '#d4c5e2' },
  { id: 'neon', color: '#00ff88' },
];

type Screen = 'loading' | 'morning' | 'focus' | 'history';

interface UndoEntry {
  task: StoredTask;
  previousIndex: number;
  previousActiveId: string | null;
}

function App() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [tasks, setTasks] = useState<StoredTask[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [showBreakPrompt, setShowBreakPrompt] = useState(false);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  const [undoKey, setUndoKey] = useState(0);

  // Parking lot state
  const [parkingItems, setParkingItems] = useState<ParkingLotItem[]>([]);
  const [parkingInput, setParkingInput] = useState('');
  const [editingParkingId, setEditingParkingId] = useState<string | null>(null);
  const [editingParkingValue, setEditingParkingValue] = useState('');
  const [parkingOpen, setParkingOpen] = useState(false);

  // Theme state
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('focus-anchor-theme') as Theme) || 'light';
  });

  // History state
  const [historyData, setHistoryData] = useState<[string, StoredTask[]][]>([]);

  // Drag state
  const dragIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Timer refs
  const breakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const today = todayString();

  // ── Load tasks + parking lot for today on mount ──
  useEffect(() => {
    Promise.all([getTasksForDate(today), getParkingLotItems(today)]).then(
      ([loadedTasks, loadedParking]) => {
        setTasks(loadedTasks);
        setParkingItems(loadedParking);
        setScreen('morning');
      }
    );
  }, [today]);

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('focus-anchor-theme', theme);
  }, [theme]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (breakTimerRef.current) clearTimeout(breakTimerRef.current);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // ── Persist helper ──
  const persistTasks = useCallback((updated: StoredTask[]) => {
    // Update sort orders and save
    const withOrder = updated.map((t, i) => ({ ...t, sortOrder: i }));
    saveTasks(withOrder);
    return withOrder;
  }, []);

  const clearUndo = useCallback(() => {
    setUndoEntry(null);
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  // ── Task actions ──
  const addTask = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed || tasks.length >= MAX_TASKS) return;

    const newTask: StoredTask = {
      id: crypto.randomUUID(),
      text: trimmed,
      createdDate: today,
      completedDate: null,
      scheduledDate: today,
      sortOrder: tasks.length,
      isCarriedOver: false,
    };

    setTasks(prev => {
      const next = [...prev, newTask];
      persistTasks(next);
      return next;
    });
    setInputValue('');
  }, [inputValue, tasks.length, today, persistTasks]);

  const deleteTask = useCallback((id: string) => {
    setTasks(prev => {
      const next = prev.filter(t => t.id !== id);
      if (id === activeTaskId && next.length > 0) {
        setActiveTaskId(next[0].id);
      } else if (next.length === 0) {
        setActiveTaskId(null);
      }
      persistTasks(next);
      return next;
    });
    deleteTaskById(id);
  }, [activeTaskId, persistTasks]);

  const pushToTomorrow = useCallback((id: string) => {
    pushTaskToDate(id, tomorrowString());
    setTasks(prev => {
      const next = prev.filter(t => t.id !== id);
      if (id === activeTaskId && next.length > 0) {
        setActiveTaskId(next[0].id);
      } else if (id === activeTaskId && next.length === 0) {
        setActiveTaskId(null);
      }
      persistTasks(next);
      return next;
    });
  }, [activeTaskId, persistTasks]);

  const completeActiveTask = useCallback(() => {
    if (!activeTaskId || completing) return;

    setCompleting(true);

    setTimeout(() => {
      setTasks(prev => {
        const taskIndex = prev.findIndex(t => t.id === activeTaskId);
        if (taskIndex === -1) return prev;

        const completedTask = prev[taskIndex];
        const next = prev.filter(t => t.id !== activeTaskId);

        // Mark completed in DB
        markTaskCompleted(activeTaskId, today);

        // Clear existing undo
        if (undoTimerRef.current) clearTimeout(undoTimerRef.current);

        setUndoEntry({
          task: completedTask,
          previousIndex: taskIndex,
          previousActiveId: activeTaskId,
        });
        setUndoKey(k => k + 1);

        undoTimerRef.current = setTimeout(() => {
          setUndoEntry(null);
        }, UNDO_DURATION);

        if (next.length > 0) {
          setActiveTaskId(next[0].id);
          setShowBreakPrompt(true);
          if (breakTimerRef.current) clearTimeout(breakTimerRef.current);
          breakTimerRef.current = setTimeout(() => {
            setShowBreakPrompt(false);
          }, 5000);
        } else {
          setActiveTaskId(null);
        }

        persistTasks(next);
        return next;
      });
      setCompleting(false);
    }, 600);
  }, [activeTaskId, completing, today, persistTasks]);

  const undoComplete = useCallback(() => {
    if (!undoEntry) return;

    const { task, previousIndex, previousActiveId } = undoEntry;
    // Restore in DB (un-complete)
    const restoredTask: StoredTask = { ...task, completedDate: null };
    saveTask(restoredTask);

    setTasks(prev => {
      const next = [...prev];
      const insertAt = Math.min(previousIndex, next.length);
      next.splice(insertAt, 0, restoredTask);
      persistTasks(next);
      return next;
    });

    setActiveTaskId(previousActiveId);
    clearUndo();
    setShowBreakPrompt(false);
    if (breakTimerRef.current) clearTimeout(breakTimerRef.current);
  }, [undoEntry, clearUndo, persistTasks]);

  const dismissBreakPrompt = useCallback(() => {
    setShowBreakPrompt(false);
    if (breakTimerRef.current) clearTimeout(breakTimerRef.current);
  }, []);

  // ── Parking lot actions ──
  const addParkingItem = useCallback(() => {
    const trimmed = parkingInput.trim();
    if (!trimmed) return;

    const item: ParkingLotItem = {
      id: crypto.randomUUID(),
      text: trimmed,
      createdDate: today,
    };

    setParkingItems(prev => [...prev, item]);
    saveParkingLotItem(item);
    setParkingInput('');
  }, [parkingInput, today]);

  const removeParkingItem = useCallback((id: string) => {
    setParkingItems(prev => prev.filter(p => p.id !== id));
    deleteParkingLotItem(id);
  }, []);

  const promoteParkingItem = useCallback((item: ParkingLotItem) => {
    if (tasks.length >= MAX_TASKS) return;

    const newTask: StoredTask = {
      id: crypto.randomUUID(),
      text: item.text,
      createdDate: today,
      completedDate: null,
      scheduledDate: today,
      sortOrder: tasks.length,
      isCarriedOver: false,
    };

    setTasks(prev => {
      const next = [...prev, newTask];
      persistTasks(next);
      return next;
    });

    // Remove from parking lot
    setParkingItems(prev => prev.filter(p => p.id !== item.id));
    deleteParkingLotItem(item.id);
  }, [tasks.length, today, persistTasks]);

  const handleParkingKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') addParkingItem();
  };

  const startEditingParking = useCallback((item: ParkingLotItem) => {
    setEditingParkingId(item.id);
    setEditingParkingValue(item.text);
  }, []);

  const commitParkingEdit = useCallback(() => {
    if (editingParkingId === null) return;
    const trimmed = editingParkingValue.trim();
    if (trimmed) {
      setParkingItems(prev => {
        const updated = prev.map(p =>
          p.id === editingParkingId ? { ...p, text: trimmed } : p
        );
        const item = updated.find(p => p.id === editingParkingId);
        if (item) saveParkingLotItem(item);
        return updated;
      });
    }
    setEditingParkingId(null);
    setEditingParkingValue('');
  }, [editingParkingId, editingParkingValue]);

  const cancelParkingEdit = useCallback(() => {
    setEditingParkingId(null);
    setEditingParkingValue('');
  }, []);

  const handleParkingEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') commitParkingEdit();
    else if (e.key === 'Escape') cancelParkingEdit();
  };

  const openHistory = useCallback(() => {
    getCompletedTasksByDate().then(map => {
      // Sort by date descending, filter out days with no completions
      const entries = Array.from(map.entries())
        .sort((a, b) => b[0].localeCompare(a[0]));
      setHistoryData(entries);
      setScreen('history');
    });
  }, []);

  const closeHistory = useCallback(() => {
    if (activeTaskId) {
      setScreen('focus');
    } else if (tasks.length > 0) {
      setScreen('focus');
    } else {
      setScreen('morning');
    }
  }, [activeTaskId, tasks.length]);

  const startEditing = useCallback((task: StoredTask) => {
    setEditingId(task.id);
    setEditValue(task.text);
  }, []);

  const commitEdit = useCallback(() => {
    if (editingId === null) return;
    const trimmed = editValue.trim();
    if (trimmed) {
      setTasks(prev => {
        const next = prev.map(t => t.id === editingId ? { ...t, text: trimmed } : t);
        persistTasks(next);
        return next;
      });
    }
    setEditingId(null);
    setEditValue('');
  }, [editingId, editValue, persistTasks]);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditValue('');
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') addTask();
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') commitEdit();
    else if (e.key === 'Escape') cancelEdit();
  };

  const startFocusMode = () => {
    if (tasks.length === 0) return;
    setActiveTaskId(tasks[0].id);
    setScreen('focus');
  };

  // ── Drag handlers ──
  const handleDragStart = (e: React.DragEvent, index: number) => {
    dragIndexRef.current = index;
    e.dataTransfer.effectAllowed = 'move';
    requestAnimationFrame(() => {
      (e.target as HTMLElement).classList.add('dragging');
    });
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragLeave = () => setDragOverIndex(null);

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    const fromIndex = dragIndexRef.current;
    if (fromIndex === null || fromIndex === dropIndex) {
      cleanupDrag();
      return;
    }
    setTasks(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(dropIndex, 0, moved);
      return persistTasks(next);
    });
    cleanupDrag();
  };

  const handleDragEnd = (e: React.DragEvent) => {
    (e.target as HTMLElement).classList.remove('dragging');
    cleanupDrag();
  };

  const cleanupDrag = () => {
    dragIndexRef.current = null;
    setDragOverIndex(null);
  };

  // ── Focus screen drag handlers (operate on remaining tasks) ──
  const handleFocusDragStart = (e: React.DragEvent, remainingIndex: number) => {
    dragIndexRef.current = remainingIndex;
    e.dataTransfer.effectAllowed = 'move';
    requestAnimationFrame(() => {
      (e.target as HTMLElement).classList.add('dragging');
    });
  };

  const handleFocusDrop = (e: React.DragEvent, dropRemainingIndex: number) => {
    e.preventDefault();
    const fromRemainingIndex = dragIndexRef.current;
    if (fromRemainingIndex === null || fromRemainingIndex === dropRemainingIndex) {
      cleanupDrag();
      return;
    }
    setTasks(prev => {
      const next = [...prev];
      // Get the IDs of remaining tasks in current order (excluding active)
      const remainingIds = next.filter(t => t.id !== activeTaskId).map(t => t.id);
      // Reorder the remaining IDs
      const [movedId] = remainingIds.splice(fromRemainingIndex, 1);
      remainingIds.splice(dropRemainingIndex, 0, movedId);
      // Rebuild: active task stays at index 0, remaining follow in new order
      const activeTask = next.find(t => t.id === activeTaskId)!;
      const reordered = [activeTask, ...remainingIds.map(id => next.find(t => t.id === id)!)];
      return persistTasks(reordered);
    });
    cleanupDrag();
  };

  // ── Derived state ──
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const atHardCap = tasks.length >= MAX_TASKS;
  const inputHidden = atHardCap;
  const activeTask = tasks.find(t => t.id === activeTaskId) ?? null;
  const remainingTasks = activeTask ? tasks.filter(t => t.id !== activeTaskId) : [];
  const canPromote = tasks.length < MAX_TASKS;

  // ── Parking lot ──
  const parkingLot = (
    <div className="parking-lot">
      <div className="parking-input-row">
        <input
          className="parking-input"
          type="text"
          placeholder="Quick thought..."
          value={parkingInput}
          onChange={e => setParkingInput(e.target.value)}
          onKeyDown={handleParkingKeyDown}
        />
      </div>
      {parkingItems.length > 0 && (
        <>
          <button
            className="parking-toggle"
            onClick={() => setParkingOpen(prev => !prev)}
          >
            <span className={'parking-arrow' + (parkingOpen ? ' open' : '')}>&#9654;</span>
            {parkingItems.length} thought{parkingItems.length !== 1 ? 's' : ''}
          </button>
          {parkingOpen && (
            <ul className="parking-list">
              {parkingItems.map(item => (
                <li key={item.id} className="parking-item">
                  {editingParkingId === item.id ? (
                    <input
                      className="parking-edit-input"
                      type="text"
                      value={editingParkingValue}
                      onChange={e => setEditingParkingValue(e.target.value)}
                      onKeyDown={handleParkingEditKeyDown}
                      onBlur={commitParkingEdit}
                      autoFocus
                    />
                  ) : (
                    <span className="parking-item-text" onClick={() => startEditingParking(item)}>
                      {item.text}
                    </span>
                  )}
                  {canPromote && editingParkingId !== item.id && (
                    <button
                      className="parking-promote-btn"
                      onClick={() => promoteParkingItem(item)}
                      title="Add to tasks"
                    >
                      ↑
                    </button>
                  )}
                  {editingParkingId !== item.id && (
                    <button
                      className="parking-delete-btn"
                      onClick={() => removeParkingItem(item.id)}
                      aria-label={`Delete "${item.text}"`}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );

  // ── Undo toast ──
  const undoToast = undoEntry && (
    <div className="undo-toast" key={undoKey}>
      <div className="undo-content">
        <span className="undo-text">
          Completed <strong>{undoEntry.task.text}</strong>
        </span>
        <button className="undo-btn" onClick={undoComplete}>Undo</button>
      </div>
      <div className="undo-bar" style={{ animationDuration: `${UNDO_DURATION}ms` }} />
    </div>
  );

  // ── Loading ──
  if (screen === 'loading') {
    return <div className="app" />;
  }

  // ── History screen ──
  if (screen === 'history') {
    return (
      <div className="app">
        <header className="history-header">
          <span className="date date-small">History</span>
          <button className="history-link" onClick={closeHistory}>← back</button>
        </header>

        {historyData.length === 0 ? (
          <p className="history-empty">Nothing here yet</p>
        ) : (
          <div className="history-list">
            {historyData.map(([date, completedTasks]) => (
              <div key={date} className="history-day">
                <h3 className="history-date">
                  {new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </h3>
                <ul className="history-tasks">
                  {completedTasks.map(task => (
                    <li key={task.id} className="history-task">
                      <span className="history-check">✓</span>
                      {task.text}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── Focus screen ──
  if (screen === 'focus') {
    const goToPlan = () => {
      setScreen('morning');
    };

    const focusFooter = (
      <div className="focus-footer">
        <button className="footer-link" onClick={goToPlan}>← plan</button>
        <button className="footer-link" onClick={openHistory}>history</button>
      </div>
    );

    if (!activeTask) {
      return (
        <div className="app">
          <header className="date date-small">{todayFormatted}</header>
          <div className="all-done">
            <span className="all-done-check">✓</span>
            <p className="all-done-text">All done for today</p>
          </div>
          {parkingLot}
          {undoToast}
          {focusFooter}
        </div>
      );
    }

    return (
      <div className="app">
        <header className="date date-small">{todayFormatted}</header>

        <div className={'active-task' + (completing ? ' completing' : '')}>
          <div className="active-task-text-area">
            {editingId === activeTask.id ? (
              <input
                className="active-task-edit"
                type="text"
                value={editValue}
                onChange={e => setEditValue(e.target.value)}
                onKeyDown={handleEditKeyDown}
                onBlur={commitEdit}
                autoFocus
              />
            ) : (
              <span className="active-task-text" onClick={() => startEditing(activeTask)}>
                {activeTask.text}
              </span>
            )}
          </div>
          <div className="active-task-actions">
            <button
              className="complete-btn"
              onClick={completeActiveTask}
              aria-label="Mark task complete"
              disabled={completing}
            >
              <svg className="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </button>
            <button
              className="push-active-btn"
              onClick={() => pushToTomorrow(activeTask.id)}
            >
              tomorrow →
            </button>
          </div>
        </div>

        {showBreakPrompt && (
          <p className="break-prompt" onClick={dismissBreakPrompt}>nice work — take 5?</p>
        )}

        {remainingTasks.length > 0 && (
          <ul className="remaining-list">
            {remainingTasks.map((task, index) => (
              <li
                key={task.id}
                className={
                  'remaining-item' +
                  (dragOverIndex === index && screen === 'focus' ? ' drag-over' : '')
                }
                draggable
                onDragStart={e => handleFocusDragStart(e, index)}
                onDragOver={e => handleDragOver(e, index)}
                onDragLeave={handleDragLeave}
                onDrop={e => handleFocusDrop(e, index)}
                onDragEnd={handleDragEnd}
              >
                <span className="drag-handle" aria-hidden="true">⠿</span>
                <span
                  className="remaining-item-text"
                  onClick={() => setActiveTaskId(task.id)}
                >
                  {task.text}
                </span>
                <button
                  className="push-btn"
                  onClick={() => pushToTomorrow(task.id)}
                  aria-label="Push to tomorrow"
                  title="Push to tomorrow"
                >
                  →
                </button>
              </li>
            ))}
          </ul>
        )}

        {parkingLot}
        {undoToast}
        {focusFooter}
      </div>
    );
  }

  // ── Morning Ritual screen ──
  return (
    <div className="app">
      <header className="date">{todayFormatted}</header>

      <main className="task-area">
        {!inputHidden && (
          <div className="input-row">
            <input
              className="task-input"
              type="text"
              placeholder="What needs to happen today?"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
            />
          </div>
        )}

        {inputHidden && (
          <p className="cap-message">That's enough for today</p>
        )}

        <ul className="task-list">
          {tasks.map((task, index) => (
            <li
              key={task.id}
              className={
                'task-item' +
                (dragOverIndex === index ? ' drag-over' : '')
              }
              draggable={editingId !== task.id}
              onDragStart={e => handleDragStart(e, index)}
              onDragOver={e => handleDragOver(e, index)}
              onDragLeave={handleDragLeave}
              onDrop={e => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
            >
              <span className="drag-handle" aria-hidden="true">⠿</span>
              <span className="task-number">{index + 1}</span>
              {task.isCarriedOver && (
                <span className="carried-over-dot" title="Carried over">•</span>
              )}
              {editingId === task.id ? (
                <input
                  className="task-edit-input"
                  type="text"
                  value={editValue}
                  onChange={e => setEditValue(e.target.value)}
                  onKeyDown={handleEditKeyDown}
                  onBlur={commitEdit}
                  autoFocus
                />
              ) : (
                <span className="task-text" onClick={() => startEditing(task)}>
                  {task.text}
                </span>
              )}
              <button
                className="delete-btn"
                onClick={() => deleteTask(task.id)}
                aria-label={`Delete "${task.text}"`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>

        {tasks.length > 0 && (
          <button className="start-day-btn" onClick={startFocusMode}>
            Start my day
          </button>
        )}
      </main>

      <div className="theme-selector">
        {THEMES.map(t => (
          <button
            key={t.id}
            className={'theme-btn' + (theme === t.id ? ' active' : '')}
            onClick={() => setTheme(t.id)}
            aria-label={`${t.id} theme`}
            title={t.id}
          >
            <span
              className="theme-dot"
              style={{ background: t.color }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export default App;
