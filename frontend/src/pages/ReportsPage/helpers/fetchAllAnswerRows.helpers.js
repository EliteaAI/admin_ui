const ANSWERS_PAGE_SIZE = 1000;

// Safety stop (500,000 rows per pass) in case the server ever ignores the cursor
const MAX_PAGES = 500;

const TOO_LARGE = 'The report is too large to load';

const getRowKey = row => row.id ?? `${row.user_id}:${row.question_id}`;

/**
 * An older `social` does not know cursors: its answer has `total` and `rows` and neither cursor field. For that
 * server the list is read by `offset` up to `total`. It is the report as it was before cursors: an answer that
 * arrives while it loads is not in it, and a row that moves down a page is read twice and kept once.
 */
const loadByOffset = async ({ first, fetchPage, pageSize, signal, addRows }) => {
  const total = first?.total ?? 0;
  let offset = first?.rows?.length ?? 0;
  let pageNumber = 1;

  while (offset > 0 && offset < total) {
    if (pageNumber >= MAX_PAGES) throw new Error(TOO_LARGE);
    signal?.throwIfAborted();

    const page = await fetchPage({ offset, limit: pageSize });
    const pageRows = page?.rows ?? [];

    // A server that stops answering rows before `total` ends the list, instead of looping on it
    if (pageRows.length === 0) break;

    addRows(pageRows);
    offset += pageRows.length;
    pageNumber += 1;
  }
};

/**
 * Loads every answer row of a report. `fetchPage({ cursor, direction, offset, limit })` returns
 * `{ total, rows, head_cursor, next_cursor }`. Any failed page rejects, so the caller never gets a partial report.
 *
 * Pages follow a cursor, not an offset, so answers added while the report loads cannot shift a page. The
 * report is the newest-first list at the moment of the first request, then one more pass picks up whatever
 * arrived after that moment (also answers that were submitted again and moved to the top). A row seen twice
 * is kept once, by `id`.
 *
 * A server that sends no cursor fields (an older `social`) is read by `offset` instead, so `admin_ui` and
 * `social` can be deployed in either order.
 *
 * `signal` stops the load: once it is aborted no further page is requested and the call rejects.
 */
export const fetchAllAnswerRows = async ({ fetchPage, pageSize = ANSWERS_PAGE_SIZE, signal }) => {
  const rowsByKey = new Map();

  const addRows = rows => rows.forEach(row => rowsByKey.set(getRowKey(row), row));

  const first = await fetchPage({ limit: pageSize });
  addRows(first?.rows ?? []);

  const canPageByCursor = Boolean(first) && ('head_cursor' in first || 'next_cursor' in first);

  if (!canPageByCursor) {
    await loadByOffset({ first, fetchPage, pageSize, signal, addRows });

    return Array.from(rowsByKey.values());
  }

  // Older rows, following the cursor down the list
  let cursor = first.next_cursor;
  for (let pageNumber = 1; cursor && pageNumber < MAX_PAGES; pageNumber += 1) {
    signal?.throwIfAborted();
    const page = await fetchPage({ cursor, limit: pageSize });
    addRows(page?.rows ?? []);
    cursor = page?.next_cursor;
  }
  if (cursor) throw new Error(TOO_LARGE);

  // Newer rows: everything that arrived after the first page was read
  cursor = first.head_cursor;
  for (let pageNumber = 0; cursor && pageNumber < MAX_PAGES; pageNumber += 1) {
    signal?.throwIfAborted();
    const page = await fetchPage({ cursor, direction: 'newer', limit: pageSize });
    addRows(page?.rows ?? []);
    cursor = page?.next_cursor;
  }
  if (cursor) throw new Error(TOO_LARGE);

  return Array.from(rowsByKey.values());
};
