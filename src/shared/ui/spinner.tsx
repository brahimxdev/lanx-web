import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

const DELAY_MS = 300;

/** Stays hidden at first, so a quick load doesn't flash. */
export const Spinner = () => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return visible ? (
    <output>
      <LoaderCircle aria-hidden className="text-muted-foreground size-6 animate-spin" />
      <span className="sr-only">Loading</span>
    </output>
  ) : null;
};
