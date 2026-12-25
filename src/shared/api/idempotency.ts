import { useState } from "react";

export interface IdempotencyKeys {
  readonly keyFor: (body: unknown) => string;
  readonly reset: () => void;
}

export const createIdempotencyKeys = (): IdempotencyKeys => {
  let current: { readonly body: string; readonly key: string } | null = null;
  return {
    keyFor: (body) => {
      const serialized = JSON.stringify(body) ?? "";
      if (current?.body !== serialized) {
        current = { body: serialized, key: crypto.randomUUID() };
      }
      return current.key;
    },
    reset: () => {
      current = null;
    },
  };
};

export const useIdempotencyKey = (): IdempotencyKeys => useState(createIdempotencyKeys)[0];
