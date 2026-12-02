import { STATUS_RANK } from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/constants/activeTasks.constants';

export const statusRank = status => {
  const rank = STATUS_RANK[(status || '').toLowerCase()];
  return rank == null ? 2 : rank;
};

export const parseMeta = meta => {
  if (!meta) return '';
  try {
    const match = meta.match(/'task':\s*'([^']+)'/);
    if (match) return match[1];
  } catch {
    // ignore
  }
  return String(meta).length > 60 ? String(meta).substring(0, 60) + '...' : String(meta);
};

// Backend timestamp is naive UTC (server wall-clock); force UTC parse and read
// UTC components so display matches the stored time regardless of viewer tz.
export const formatUtc = value => {
  if (!value) return '—';
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return value;
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return (
    `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`
  );
};

// Clock time (UTC) of an epoch ms value, for the "last refreshed" indicator.
export const formatClockUtc = ts => {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`;
};

// Case-insensitive match across every visible task field, including the
// UTC-formatted time so searching the value the user sees works. Hidden columns
// are excluded so search matches only what's on screen.
export const taskMatchesSearch = (task, lowerQuery, hidden) => {
  if (!lowerQuery) return true;
  const parts = [
    task.project_id,
    task.user_id,
    formatUtc(task.started_at),
    task.status,
    task.user_input_preview,
  ];
  if (!hidden?.task_id) parts.push(task.task_id);
  if (!hidden?.meta) parts.push(task.meta);
  if (!hidden?.runner) parts.push(task.runner);
  if (!hidden?.memory_bytes) parts.push(formatBytes(task.memory_bytes));
  const haystack = parts
    .map(v => (v == null ? '' : String(v)))
    .join(' ')
    .toLowerCase();
  return haystack.includes(lowerQuery);
};

// Reports arrive every `interval` s; older than three of them means the indexer is struggling.
export const isStaleReport = report =>
  report?.age_seconds != null && report.age_seconds > 3 * (report.interval || 5);

export const formatBytes = bytes => {
  if (bytes == null || Number.isNaN(Number(bytes))) return '\u2014';
  const mb = Number(bytes) / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
};

// Per-task memory state, keyed by who runs the task (pylon_main thread vs an indexer).
export const attachMemory = (tasks, memory) => {
  const local = new Set(memory?.local_runner_idents || []);
  const memTasks = memory?.tasks || {};
  return (tasks || []).map(task => {
    const entry = memTasks[task.task_id];
    let memoryState = 'missing';
    if (!memory) memoryState = 'loading';
    else if (local.has(task.runner)) memoryState = 'thread';
    else if (entry?.mode === 'thread') memoryState = 'indexer_thread';
    else if (entry) memoryState = 'ok';
    const ok = memoryState === 'ok';
    return { ...task, memory: ok ? entry : null, memory_bytes: ok ? entry.pss_bytes : null, memoryState };
  });
};

// Live-task runners that no indexer reply claimed.
export const unreportedRunners = (nodes, memory) => {
  if (!memory) return [];
  const known = new Set([
    ...(memory.local_runner_idents || []),
    ...(memory.nodes || []).flatMap(n => n.runner_idents || []),
  ]);
  const runners = new Set((nodes || []).flatMap(n => (n.tasks || []).map(t => t.runner)).filter(Boolean));
  return [...runners].filter(r => !known.has(r));
};

export const formatDuration = seconds => {
  if (seconds == null || Number.isNaN(Number(seconds))) return null;
  const total = Math.max(Math.round(Number(seconds)), 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${total}s`;
};
