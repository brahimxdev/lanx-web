import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { NetworkError } from "@/shared/api/api-error";
import { LoadMore } from "..";

const failure = new NetworkError(null);

const setup = (initial: { hasMore?: boolean; isLoading?: boolean; error?: unknown } = {}) => {
  const onLoadMore = vi.fn<() => void>();
  const at = ({ hasMore = true, isLoading = false, error = null }: typeof initial) => (
    <LoadMore hasMore={hasMore} isLoading={isLoading} error={error} onLoadMore={onLoadMore} />
  );
  const { rerender } = render(at(initial));
  return { onLoadMore, show: (next: typeof initial) => rerender(at(next)) };
};

it("shows nothing when there is no more", () => {
  setup({ hasMore: false });

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("is off while loading, but keeps the focus", async () => {
  const { onLoadMore, show } = setup();
  await userEvent.click(screen.getByRole("button", { name: "Load more" }));
  show({ isLoading: true });
  const button = screen.getByRole("button", { name: "Loading…" });
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Enter}");

  expect(onLoadMore).toHaveBeenCalledOnce();
});

it("shows the error and Retry in place of the button, and moves the focus there", async () => {
  const { onLoadMore, show } = setup();
  await userEvent.click(screen.getByRole("button", { name: "Load more" }));
  show({ isLoading: true });
  show({ error: failure });
  expect(screen.getByRole("alert")).toHaveTextContent("Can’t reach Lanx.");
  expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  const retry = screen.getByRole("button", { name: "Retry" });
  expect(retry).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onLoadMore).toHaveBeenCalledTimes(2);
  show({ error: failure, isLoading: true });

  expect(retry).toHaveFocus();
  expect(retry).toHaveAttribute("aria-disabled", "true");
});

it("keeps the focus when the error goes away on Retry", async () => {
  const { show } = setup({ error: failure });
  await userEvent.click(screen.getByRole("button", { name: "Retry" }));
  show({ isLoading: true });

  expect(screen.getByRole("button", { name: "Loading…" })).toHaveFocus();
});

it("doesn't take the focus when it wasn't pressed", () => {
  const { show } = setup();
  show({ error: failure });

  expect(document.body).toHaveFocus();
});
