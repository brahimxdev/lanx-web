const isChanged = (dirty: unknown): boolean =>
  dirty === true ||
  (typeof dirty === "object" && dirty !== null && Object.values(dirty).some(isChanged));

const blankToNull = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? null : value;

export const changedFields = <T extends object>(
  values: T,
  dirty: Partial<Record<keyof T, unknown>>,
): Partial<T> =>
  Object.fromEntries(
    Object.entries(values)
      .filter(([name]) => isChanged(dirty[name as keyof T]))
      .map(([name, value]) => [name, blankToNull(value)]),
  ) as Partial<T>;
