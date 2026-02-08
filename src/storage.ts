// ── Simple IndexedDB wrapper for Focus Anchor ──

const DB_NAME = 'focus-anchor';
const DB_VERSION = 2;

export interface StoredTask {
  id: string;
  text: string;
  createdDate: string;        // ISO date string (YYYY-MM-DD)
  completedDate: string | null;
  scheduledDate: string;      // ISO date string
  sortOrder: number;
  isCarriedOver: boolean;
}

export interface ParkingLotItem {
  id: string;
  text: string;
  createdDate: string;        // ISO date string (YYYY-MM-DD)
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('tasks')) {
        const store = db.createObjectStore('tasks', { keyPath: 'id' });
        store.createIndex('scheduledDate', 'scheduledDate', { unique: false });
      }
      if (!db.objectStoreNames.contains('parkingLot')) {
        const store = db.createObjectStore('parkingLot', { keyPath: 'id' });
        store.createIndex('createdDate', 'createdDate', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ── Debug: set to number of days offset (0 = today, 1 = tomorrow, etc.) ──
const DEBUG_DAY_OFFSET = 0;

export function todayString(): string {
  const d = new Date();
  d.setDate(d.getDate() + DEBUG_DAY_OFFSET);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function tomorrowString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1 + DEBUG_DAY_OFFSET);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function getTasksForDate(date: string): Promise<StoredTask[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readonly');
    const idx = tx.objectStore('tasks').index('scheduledDate');
    const req = idx.getAll(date);
    req.onsuccess = () => {
      const tasks = (req.result as StoredTask[])
        .filter(t => t.completedDate === null)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      resolve(tasks);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveTasks(tasks: StoredTask[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readwrite');
    const store = tx.objectStore('tasks');
    for (const task of tasks) {
      store.put(task);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveTask(task: StoredTask): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readwrite');
    tx.objectStore('tasks').put(task);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteTaskById(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readwrite');
    tx.objectStore('tasks').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function markTaskCompleted(id: string, date: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readwrite');
    const store = tx.objectStore('tasks');
    const req = store.get(id);
    req.onsuccess = () => {
      const task = req.result as StoredTask | undefined;
      if (task) {
        task.completedDate = date;
        store.put(task);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function pushTaskToDate(id: string, targetDate: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readwrite');
    const store = tx.objectStore('tasks');
    const req = store.get(id);
    req.onsuccess = () => {
      const task = req.result as StoredTask | undefined;
      if (task) {
        task.scheduledDate = targetDate;
        task.isCarriedOver = true;
        store.put(task);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCompletedTasksByDate(): Promise<Map<string, StoredTask[]>> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tasks', 'readonly');
    const req = tx.objectStore('tasks').getAll();
    req.onsuccess = () => {
      const all = req.result as StoredTask[];
      const map = new Map<string, StoredTask[]>();
      for (const t of all) {
        if (t.completedDate) {
          const list = map.get(t.completedDate) ?? [];
          list.push(t);
          map.set(t.completedDate, list);
        }
      }
      resolve(map);
    };
    req.onerror = () => reject(req.error);
  });
}

// ── Parking Lot ──

export async function getParkingLotItems(date: string): Promise<ParkingLotItem[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('parkingLot', 'readonly');
    const idx = tx.objectStore('parkingLot').index('createdDate');
    const req = idx.getAll(date);
    req.onsuccess = () => resolve(req.result as ParkingLotItem[]);
    req.onerror = () => reject(req.error);
  });
}

export async function saveParkingLotItem(item: ParkingLotItem): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('parkingLot', 'readwrite');
    tx.objectStore('parkingLot').put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteParkingLotItem(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('parkingLot', 'readwrite');
    tx.objectStore('parkingLot').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
