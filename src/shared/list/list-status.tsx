interface ListStatusProps {
  readonly children: string;
}

/** Announced, not seen. Keep it mounted: a region added with its text isn't always read out. */
export const ListStatus = ({ children }: ListStatusProps) => (
  <output className="sr-only">{children}</output>
);
