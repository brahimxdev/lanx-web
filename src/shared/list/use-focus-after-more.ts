import { useLayoutEffect, useRef } from "react";

interface PagedList {
  readonly isFetchingNextPage: boolean;
  readonly isFetchNextPageError: boolean;
}

/** After "Load more", focuses the first new row's `data-row-title`. */
export const useFocusAfterMore = (
  { isFetchingNextPage, isFetchNextPageError }: PagedList,
  count: number,
) => {
  const results = useRef<HTMLElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const countBefore = useRef<number | null>(null);

  useLayoutEffect(() => {
    const before = countBefore.current;
    if (before === null || isFetchingNextPage) return;
    countBefore.current = null;
    const { activeElement } = document;
    const hasMovedOn = activeElement !== document.body && !more.current?.contains(activeElement);
    if (hasMovedOn || isFetchNextPageError) return;
    const titles = table.current?.querySelectorAll<HTMLElement>("[data-row-title]");
    (titles?.[before] ?? results.current)?.focus();
  }, [count, isFetchingNextPage, isFetchNextPageError]);

  const rememberCount = () => {
    countBefore.current = count;
  };

  return { results, table, more, rememberCount };
};
