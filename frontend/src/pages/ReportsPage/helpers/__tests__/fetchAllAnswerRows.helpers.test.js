import { describe, expect, it, vi } from 'vitest';

import { fetchAllAnswerRows } from '@/pages/ReportsPage/helpers/fetchAllAnswerRows.helpers';

const makeRows = (from, count) =>
  Array.from({ length: count }, (_, index) => ({
    id: from + index,
    user_id: Math.floor((from + index) / 4),
    question_id: (from + index) % 4,
  }));

describe('fetchAllAnswerRows', () => {
  it('loads every page: 1,200 rows come from two requests', async () => {
    const all = makeRows(0, 1200);
    const fetchPage = vi.fn(async ({ offset, limit }) => ({
      total: all.length,
      rows: all.slice(offset, offset + limit),
    }));

    const rows = await fetchAllAnswerRows({ fetchPage });

    expect(rows).toHaveLength(1200);
    expect(new Set(rows.map(row => row.user_id)).size).toBe(300);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenNthCalledWith(1, { offset: 0, limit: 1000 });
    expect(fetchPage).toHaveBeenNthCalledWith(2, { offset: 1000, limit: 1000 });
  });

  it('rejects when a later page fails, so there is no partial report', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ total: 1200, rows: makeRows(0, 1000) })
      .mockRejectedValueOnce(new Error('page failed'));

    await expect(fetchAllAnswerRows({ fetchPage })).rejects.toThrow('page failed');
  });

  it('removes a row that comes back twice after the list shifted', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ total: 4, rows: makeRows(0, 3) })
      // one new answer pushed row 2 onto the next page; the total grew with it
      .mockResolvedValueOnce({ total: 5, rows: [{ id: 2 }, { id: 3 }] })
      .mockResolvedValueOnce({ total: 5, rows: [] });

    const rows = await fetchAllAnswerRows({ fetchPage, pageSize: 3 });

    expect(rows.map(row => row.id)).toEqual([0, 1, 2, 3]);
  });

  it('keeps going when the total grows between pages', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ total: 3, rows: makeRows(0, 2) })
      // two answers were added while the first page was loading: the latest total decides
      .mockResolvedValueOnce({ total: 5, rows: makeRows(2, 2) })
      .mockResolvedValueOnce({ total: 5, rows: makeRows(4, 1) });

    const rows = await fetchAllAnswerRows({ fetchPage, pageSize: 2 });

    expect(rows).toHaveLength(5);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('returns an empty list for an empty first page', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ total: 0, rows: [] });

    expect(await fetchAllAnswerRows({ fetchPage })).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('stops after the page cap when the server ignores the offset', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ total: 1_000_000, rows: [{ id: 1 }] });

    await expect(fetchAllAnswerRows({ fetchPage })).rejects.toThrow('too large');
    expect(fetchPage).toHaveBeenCalledTimes(500);
  });
});
