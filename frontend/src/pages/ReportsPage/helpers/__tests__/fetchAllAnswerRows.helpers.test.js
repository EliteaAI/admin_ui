import { describe, expect, it, vi } from 'vitest';

import { fetchAllAnswerRows } from '@/pages/ReportsPage/helpers/fetchAllAnswerRows.helpers';

const makeRows = (from, count) =>
  Array.from({ length: count }, (_, index) => ({
    id: from + index,
    user_id: Math.floor((from + index) / 4),
    question_id: (from + index) % 4,
  }));

/** A server with a newest-first list that pages by cursor, like the real endpoint. */
const makeServer = initialRows => {
  let rows = [...initialRows];
  const cursorOf = row => `c${row.id}`;
  const idOf = cursor => Number(cursor.slice(1));

  const fetchPage = vi.fn(async ({ cursor, direction, limit }) => {
    const ordered = [...rows].sort((a, b) => b.order - a.order);
    let pool = ordered;
    if (cursor) {
      const anchor = rows.find(row => row.id === idOf(cursor));
      pool =
        direction === 'newer'
          ? ordered.filter(row => row.order > anchor.order).reverse()
          : ordered.filter(row => row.order < anchor.order);
    }
    const page = pool.slice(0, limit);
    return {
      rows: page,
      head_cursor: page.length ? cursorOf(page[0]) : null,
      next_cursor: pool.length > limit ? cursorOf(page[page.length - 1]) : null,
    };
  });

  return {
    fetchPage,
    // a new answer, or an old row submitted again (it moves to the top of the list)
    submit: row => {
      rows = rows.filter(existing => existing.id !== row.id);
      rows.push(row);
    },
  };
};

const ordered = rows => rows.map((row, index) => ({ ...row, order: index + 1 }));

describe('fetchAllAnswerRows', () => {
  it('loads every page: 1,200 rows come from two requests, then the check for newer rows', async () => {
    const server = makeServer(ordered(makeRows(0, 1200)));

    const rows = await fetchAllAnswerRows({ fetchPage: server.fetchPage });

    expect(rows).toHaveLength(1200);
    expect(new Set(rows.map(row => row.user_id)).size).toBe(300);
    expect(server.fetchPage).toHaveBeenCalledTimes(3);
    expect(server.fetchPage).toHaveBeenNthCalledWith(1, { limit: 1000 });
    expect(server.fetchPage).toHaveBeenNthCalledWith(2, { cursor: 'c200', limit: 1000 });
    expect(server.fetchPage).toHaveBeenNthCalledWith(3, { cursor: 'c1199', direction: 'newer', limit: 1000 });
  });

  it('rejects when a later page fails, so there is no partial report', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ rows: makeRows(0, 2), head_cursor: 'c1', next_cursor: 'c0' })
      .mockRejectedValueOnce(new Error('page failed'));

    await expect(fetchAllAnswerRows({ fetchPage })).rejects.toThrow('page failed');
  });

  it('returns an empty list for an empty first page without a second request', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ rows: [], head_cursor: null, next_cursor: null });

    expect(await fetchAllAnswerRows({ fetchPage })).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows of an answer that arrives while the report loads', async () => {
    const server = makeServer(ordered(makeRows(0, 6)));
    const original = server.fetchPage.getMockImplementation();
    let calls = 0;
    server.fetchPage.mockImplementation(async args => {
      calls += 1;
      // after the first page is read, a new answer arrives at the top of the list
      if (calls === 2) server.submit({ id: 100, user_id: 50, question_id: 0, order: 100 });
      return original(args);
    });

    const rows = await fetchAllAnswerRows({ fetchPage: server.fetchPage, pageSize: 2 });

    expect(rows.map(row => row.id).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 100]);
  });

  it('does not lose a row that was submitted again before its page was read', async () => {
    const server = makeServer(ordered(makeRows(0, 6)));
    const original = server.fetchPage.getMockImplementation();
    let calls = 0;
    server.fetchPage.mockImplementation(async args => {
      calls += 1;
      // row 0 is the oldest and still unloaded: its user submits again, so it jumps to the top
      if (calls === 2) server.submit({ id: 0, user_id: 0, question_id: 0, order: 200 });
      return original(args);
    });

    const rows = await fetchAllAnswerRows({ fetchPage: server.fetchPage, pageSize: 2 });

    expect(rows.map(row => row.id).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('keeps a row once when it is seen on two pages', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 3 }, { id: 2 }], head_cursor: 'c3', next_cursor: 'c2' })
      .mockResolvedValueOnce({ rows: [{ id: 2 }, { id: 1 }], head_cursor: 'c2', next_cursor: null })
      .mockResolvedValueOnce({ rows: [{ id: 3 }], head_cursor: 'c3', next_cursor: null });

    const rows = await fetchAllAnswerRows({ fetchPage, pageSize: 2 });

    expect(rows.map(row => row.id).sort()).toEqual([1, 2, 3]);
  });

  it('stops after the page cap when the server never ends the list', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ rows: [{ id: 1 }], head_cursor: 'c1', next_cursor: 'c1' });

    await expect(fetchAllAnswerRows({ fetchPage })).rejects.toThrow('too large');
    expect(fetchPage).toHaveBeenCalledTimes(500);
  });

  describe('against an older server that does not know cursors', () => {
    // it answers `{ total, rows }` for `limit` and `offset`, newest first, and ignores `cursor`
    const makeOldServer = total => {
      const all = makeRows(0, total);
      return vi.fn(async ({ limit, offset = 0 }) => ({ total, rows: all.slice(offset, offset + limit) }));
    };

    it('reads every row by offset', async () => {
      const fetchPage = makeOldServer(2500);

      const rows = await fetchAllAnswerRows({ fetchPage });

      expect(rows).toHaveLength(2500);
      expect(fetchPage).toHaveBeenCalledTimes(3);
      expect(fetchPage).toHaveBeenNthCalledWith(1, { limit: 1000 });
      expect(fetchPage).toHaveBeenNthCalledWith(2, { offset: 1000, limit: 1000 });
      expect(fetchPage).toHaveBeenNthCalledWith(3, { offset: 2000, limit: 1000 });
    });

    it('does not ask for a second page when the first holds every row', async () => {
      const fetchPage = makeOldServer(3);

      expect(await fetchAllAnswerRows({ fetchPage })).toHaveLength(3);
      expect(fetchPage).toHaveBeenCalledTimes(1);
    });

    it('stops when the server answers no more rows before the total is reached', async () => {
      const fetchPage = vi
        .fn()
        .mockResolvedValueOnce({ total: 5000, rows: makeRows(0, 1000) })
        .mockResolvedValueOnce({ total: 5000, rows: [] });

      expect(await fetchAllAnswerRows({ fetchPage })).toHaveLength(1000);
      expect(fetchPage).toHaveBeenCalledTimes(2);
    });

    it('keeps a row once when a new answer pushes it onto the next page', async () => {
      const fetchPage = vi
        .fn()
        .mockResolvedValueOnce({ total: 4, rows: [{ id: 4 }, { id: 3 }] })
        // a new answer arrived: row 3 is now the first row of the next page
        .mockResolvedValueOnce({ total: 5, rows: [{ id: 3 }, { id: 2 }] });

      const rows = await fetchAllAnswerRows({ fetchPage, pageSize: 2 });

      expect(rows.map(row => row.id).sort()).toEqual([2, 3, 4]);
    });

    it('requests no further page once the signal is aborted', async () => {
      const controller = new AbortController();
      const fetchPage = vi.fn().mockImplementation(async () => {
        controller.abort();
        return { total: 5000, rows: makeRows(0, 1000) };
      });

      await expect(fetchAllAnswerRows({ fetchPage, signal: controller.signal })).rejects.toThrow();
      expect(fetchPage).toHaveBeenCalledTimes(1);
    });

    it('stops after the page cap when the total never ends', async () => {
      const fetchPage = vi.fn().mockResolvedValue({ total: 1e9, rows: [{ id: 1 }] });

      await expect(fetchAllAnswerRows({ fetchPage, pageSize: 1 })).rejects.toThrow('too large');
      expect(fetchPage).toHaveBeenCalledTimes(500);
    });
  });

  it('accepts a server without cursor fields when the first page holds every row', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ total: 3, rows: makeRows(0, 3) });

    expect(await fetchAllAnswerRows({ fetchPage })).toHaveLength(3);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('requests no further page once the signal is aborted', async () => {
    const controller = new AbortController();
    const fetchPage = vi.fn().mockImplementation(async () => {
      controller.abort();
      return { rows: [{ id: 3 }], head_cursor: 'c3', next_cursor: 'c3' };
    });

    await expect(fetchAllAnswerRows({ fetchPage, signal: controller.signal })).rejects.toThrow();
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
