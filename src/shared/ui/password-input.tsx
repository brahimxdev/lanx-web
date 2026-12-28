import { type ComponentProps, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { Input } from "./input";

type Selection = readonly [start: number | null, end: number | null];

export const PasswordInput = ({ className, ...props }: Omit<ComponentProps<"input">, "type">) => {
  const [isShown, setIsShown] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const selection = useRef<Selection>(null);
  const input = () => wrapper.current?.querySelector("input") ?? null;

  // Browsers move the cursor when an input's type changes.
  useLayoutEffect(() => {
    if (selection.current) input()?.setSelectionRange(...selection.current);
    selection.current = null;
  }, [isShown]);

  return (
    <div ref={wrapper} className="relative">
      <Input
        autoCapitalize="none"
        spellCheck={false}
        {...props}
        type={isShown ? "text" : "password"}
        className={cn("pr-16", className)}
      />
      <button
        type="button"
        aria-label={isShown ? "Hide password" : "Show password"}
        disabled={props.disabled}
        className="text-muted-foreground hover:text-foreground rounded-control absolute inset-y-0 right-0 cursor-pointer px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed"
        // Keeps the focus, and a phone's keyboard, on the input.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          const element = input();
          selection.current = element && [element.selectionStart, element.selectionEnd];
          setIsShown(!isShown);
        }}
      >
        {isShown ? "Hide" : "Show"}
      </button>
    </div>
  );
};
