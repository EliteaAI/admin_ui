const ANSWERS_PAGE_SIZE = 1000;

// Safety stop (500,000 rows) in case the server ever ignores `offset`
const MAX_PAGES = 500;

/**
 * Loads every answer row of a report. `fetchPage({ offset, limit })` must return `{ total, rows }`.
 * Any failed page rejects, so the caller never gets a partial report.
 */
export const fetchAllAnswerRows = async ({ fetchPage, pageSize = ANSWERS_PAGE_SIZE }) => {
  const rowsByKey = new Map();
  let offset = 0;

  for (let pageNumber = 0; pageNumber < MAX_PAGES; pageNumber += 1) {
    const page = await fetchPage({ offset, limit: pageSize });
    const pageRows = page?.rows ?? [];

    // Answers submitted while the report loads shift later pages, so a row can come back twice
    pageRows.forEach(row => rowsByKey.set(row.id ?? `${row.user_id}:${row.question_id}`, row));
    offset += pageRows.length;

    if (pageRows.length === 0 || offset >= (page?.total ?? 0)) return Array.from(rowsByKey.values());
  }

  throw new Error('The report is too large to load');
};
