import { Search } from "lucide-react";
import { type KeyboardEvent, type Ref, useEffect, useEffectEvent, useState } from "react";
import { Input } from "@/shared/ui/input";

const WAIT_MS = 300;
const MAX_LENGTH = 100;

interface SearchInputProps {
  readonly label: string;
  readonly value: string;
  readonly onSearch: (text: string) => void;
  readonly ref?: Ref<HTMLInputElement>;
}

export const SearchInput = ({ label, value, onSearch, ref }: SearchInputProps) => {
  const [text, setText] = useState(value);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [lastValue, setLastValue] = useState(value);
  // Searches that haven't come back through `value` yet, oldest first.
  const [sent, setSent] = useState<readonly string[]>([]);

  if (value !== lastValue) {
    setLastValue(value);
    const index = sent.indexOf(value);
    setSent(index === -1 ? [] : sent.slice(index + 1));
    if (index === -1) {
      setText(value);
      setWaiting(null);
    }
  }

  const search = (typed: string) => {
    setWaiting(null);
    const next = typed.trim();
    if (next === (sent.at(-1) ?? value)) return;
    setSent([...sent, next]);
    onSearch(next);
  };
  const searchAfterWait = useEffectEvent(search);

  useEffect(() => {
    if (waiting === null) return undefined;
    const timer = setTimeout(() => searchAfterWait(waiting), WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) search(text);
  };

  return (
    <div className="relative w-full">
      <Search
        aria-hidden
        strokeWidth={1.75}
        className="text-muted-foreground pointer-events-none absolute inset-y-0 left-3 my-auto size-5"
      />
      <Input
        ref={ref}
        type="search"
        aria-label={label}
        placeholder={label}
        maxLength={MAX_LENGTH}
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setWaiting(event.target.value);
        }}
        onKeyDown={onKeyDown}
        className="pl-10"
      />
    </div>
  );
};
