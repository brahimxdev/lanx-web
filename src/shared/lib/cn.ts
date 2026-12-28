import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: { theme: { radius: ["control", "button", "panel"] } },
});

export const cn = (...classes: ClassValue[]): string => merge(clsx(classes));
