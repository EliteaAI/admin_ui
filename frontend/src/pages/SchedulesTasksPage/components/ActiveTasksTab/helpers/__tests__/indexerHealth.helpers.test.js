import { describe, expect, it } from 'vitest';

import { indexerHealth } from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/helpers/indexerHealth.helpers';

const GB = 1024 ** 3;
const report = overrides => ({
  used_net_bytes: 2 * GB,
  limit_bytes: 8 * GB,
  pressure_avg10: 0,
  age_seconds: 2,
  ...overrides,
});

describe('indexerHealth', () => {
  it('is healthy when every signal is low', () => {
    const h = indexerHealth(report());
    expect(h.state).toBe('ok');
    expect(h.lastKnown).toBe(false);
  });

  it('flags memory at the 75 % and 85 % lines', () => {
    expect(indexerHealth(report({ used_net_bytes: 6 * GB })).state).toBe('degraded'); // 75 %
    expect(indexerHealth(report({ used_net_bytes: 6.8 * GB })).state).toBe('critical'); // 85 %
    expect(indexerHealth(report({ used_net_bytes: 6.8 * GB })).signals.memory.level).toBe('critical');
  });

  it('flags pressure on its own, even with memory below the lines', () => {
    const h = indexerHealth(report({ pressure_avg10: 22 }));
    expect(h.state).toBe('degraded');
    expect(h.signals.memory.level).toBe('ok');
    expect(indexerHealth(report({ pressure_avg10: 89.5 })).state).toBe('critical');
  });

  it('flags a growing report age and marks values as last known once critical', () => {
    expect(indexerHealth(report({ age_seconds: 20 })).state).toBe('degraded');
    const old = indexerHealth(report({ age_seconds: 61 }));
    expect(old.state).toBe('critical');
    expect(old.lastKnown).toBe(true);
  });

  it('takes the worst signal', () => {
    // the stale-but-calm report seen in the 60-run burst: 55 % full, 0 % pressure, 54 s old
    const h = indexerHealth(report({ used_net_bytes: 4.4 * GB, age_seconds: 54 }));
    expect(h.state).toBe('critical');
    expect(h.signals.memory.level).toBe('ok');
    expect(h.signals.age.level).toBe('critical');
  });

  it('ignores missing signals (no limit, no pressure file)', () => {
    const h = indexerHealth(report({ limit_bytes: null, pressure_avg10: null }));
    expect(h.state).toBe('ok');
    expect(h.signals.memory.level).toBeNull();
  });

  it('reports a failed collection as error', () => {
    expect(indexerHealth({ error: 'memory report failed: boom' }).state).toBe('error');
  });
});
