/** A row that changed while paging can come back on a later page. */
export const uniqueById = <Row extends { readonly id: string }>(
  rows: readonly Row[],
): readonly Row[] => {
  const seen = new Set<string>();
  return rows.filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};
