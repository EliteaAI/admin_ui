const ANSWERS_PAGE_SIZE = 1000;

// Safety stop (500,000 rows per pass) in case the server ever ignores the cursor
const MAX_PAGES = 500;

const CURSOR_UNSUPPORTED =
  'The server cannot page the report by cursor yet. Update the social plugin before using this report.';

/**
 * Loads every answer row of a report. `fetchPage({ cursor, direction, limit })` must return
 * `{ rows, head_cursor, next_cursor }`. Any failed page rejects, so the caller never gets a partial report.
 *
 * Pages follow a cursor, not an offset, so answers added while the report loads cannot shift a page. The
 * report is the newest-first list at the moment of the first request, then one more pass picks up whatever
 * arrived after that moment (also answers that were submitted again and moved to the top). A row seen twice
 * is kept once, by `id`.
 *
 * `signal` stops the load: once it is aborted no further page is requested and the call rejects. A server
 * that cannot page by cursor yet (it sends neither cursor field and has more rows than it returned) is refused
 * with an error, not read as a complete report.
 */
export const fetchAllAnswerRows = async ({ fetchPage, pageSize = ANSWERS_PAGE_SIZE, signal }) => {
  const rowsByKey = new Map();

  const addRows = rows =>
    rows.forEach(row => rowsByKey.set(row.id ?? `${row.user_id}:${row.question_id}`, row));

  const first = await fetchPage({ limit: pageSize });
  addRows(first?.rows ?? []);

  const canPageByCursor = first && ('head_cursor' in first || 'next_cursor' in first);
  if (!canPageByCursor && (first?.total ?? 0) > (first?.rows?.length ?? 0))
    throw new Error(CURSOR_UNSUPPORTED);

  // Older rows, following the cursor down the list
  let cursor = first?.next_cursor;
  for (let pageNumber = 1; cursor && pageNumber < MAX_PAGES; pageNumber += 1) {
    signal?.throwIfAborted();
    const page = await fetchPage({ cursor, limit: pageSize });
    addRows(page?.rows ?? []);
    cursor = page?.next_cursor;
  }
  if (cursor) throw new Error('The report is too large to load');

  // Newer rows: everything that arrived after the first page was read
  cursor = first?.head_cursor;
  for (let pageNumber = 0; cursor && pageNumber < MAX_PAGES; pageNumber += 1) {
    signal?.throwIfAborted();
    const page = await fetchPage({ cursor, direction: 'newer', limit: pageSize });
    addRows(page?.rows ?? []);
    cursor = page?.next_cursor;
  }
  if (cursor) throw new Error('The report is too large to load');

  return Array.from(rowsByKey.values());
};
