import type { ReactNode } from "react";
import { Wordmark } from "./wordmark";

interface MessagePageProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly action?: ReactNode;
}

export const MessagePage = ({ title, children, action }: MessagePageProps) => (
  <main className="flex min-h-dvh items-center justify-center px-4 py-8">
    <div className="flex w-full max-w-100 flex-col items-start gap-6">
      <Wordmark className="text-[28px]/9" />
      <div className="flex w-full flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
        <div className="text-muted-foreground flex flex-col gap-2">{children}</div>
      </div>
      {action}
    </div>
  </main>
);
