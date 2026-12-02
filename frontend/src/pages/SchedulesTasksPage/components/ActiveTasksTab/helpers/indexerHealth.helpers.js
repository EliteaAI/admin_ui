// Starting points: 85 % matches the SDK sandbox gate; pressure/age lines come from local burst tests.
export const HEALTH_THRESHOLDS = {
  memoryPct: { degraded: 75, critical: 85 },
  pressurePct: { degraded: 10, critical: 40 },
  ageSeconds: { degraded: 15, critical: 30 },
};

export const HEALTH_RANK = { ok: 0, degraded: 1, critical: 2 };

export const HEALTH_LABEL = {
  ok: 'Healthy',
  degraded: 'Degraded',
  critical: 'Critical',
  error: 'Report failed',
};

const level = (value, { degraded, critical }) => {
  if (value == null || Number.isNaN(value)) return null;
  if (value >= critical) return 'critical';
  if (value >= degraded) return 'degraded';
  return 'ok';
};

const worst = levels =>
  levels.filter(Boolean).reduce((acc, l) => (HEALTH_RANK[l] > HEALTH_RANK[acc] ? l : acc), 'ok');

// One health state per indexer report: the worst of memory, pressure and report age.
export const indexerHealth = (report, thresholds = HEALTH_THRESHOLDS) => {
  const memoryPct =
    report?.limit_bytes && report.used_net_bytes != null
      ? (report.used_net_bytes / report.limit_bytes) * 100
      : null;
  const pressurePct = report?.pressure_avg10 ?? null;
  const ageSeconds = report?.age_seconds ?? null;
  const signals = {
    memory: { value: memoryPct, level: level(memoryPct, thresholds.memoryPct) },
    pressure: { value: pressurePct, level: level(pressurePct, thresholds.pressurePct) },
    age: { value: ageSeconds, level: level(ageSeconds, thresholds.ageSeconds) },
  };
  if (report?.error) return { state: 'error', signals, lastKnown: true };
  return {
    state: worst(Object.values(signals).map(s => s.level)),
    signals,
    // Values in an old report no longer describe the indexer; only the age does.
    lastKnown: signals.age.level === 'critical',
  };
};

export const HEALTH_PALETTE_KEY = { ok: 'success', degraded: 'warning', critical: 'error', error: 'error' };

export const LEVEL_TEXT = { ok: 'OK', degraded: 'Degraded', critical: 'Critical' };

export const shortPylonId = id => (id && id.length > 22 ? `${id.substring(0, 22)}…` : id);

export const formatAge = seconds => {
  if (seconds == null) return '—';
  if (seconds < 90) return `${Math.round(seconds)}s ago`;
  return `${Math.round(seconds / 60)} min ago`;
};
