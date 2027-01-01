import { type ReactNode, useId } from "react";

interface FormSectionProps {
  readonly title: string;
  readonly children: ReactNode;
}

export const FormSection = ({ title, children }: FormSectionProps) => {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-6">
      <h2 id={titleId} className="text-lg/7 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
};
