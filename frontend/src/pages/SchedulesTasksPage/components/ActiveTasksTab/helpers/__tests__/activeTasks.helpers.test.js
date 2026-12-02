import { describe, expect, it } from 'vitest';

import {
  formatBytes,
  formatDuration,
} from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/helpers/activeTasks.helpers';

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(42)).toBe('42s');
    expect(formatDuration(61)).toBe('1m');
    expect(formatDuration(3660)).toBe('1h 1m');
    expect(formatDuration(4320)).toBe('1h 12m');
  });

  it('returns null for missing values', () => {
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(undefined)).toBeNull();
  });
});

describe('formatBytes', () => {
  it('shows MB below 1 GB and GB above', () => {
    expect(formatBytes(182 * 1024 * 1024)).toBe('182 MB');
    expect(formatBytes(1.2 * 1024 ** 3)).toBe('1.2 GB');
    expect(formatBytes(null)).toBe('—');
  });
});
