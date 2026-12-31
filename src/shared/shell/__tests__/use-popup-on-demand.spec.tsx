import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { expect, it, vi } from "vitest";
import { Toaster } from "@/shared/ui/toast";
import { usePopupOnDemand } from "../use-popup-on-demand";

type Load = () => Promise<ComponentType<object>>;
const Popup = () => <p>Popup</p>;

const Example = ({ load }: { readonly load: Load }) => {
  const { Content, isOpen, onOpenChange, preload } = usePopupOnDemand(load);
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        onFocus={preload}
        onClick={() => onOpenChange(true)}
      >
        Open
      </button>
      {isOpen && Content && <Content />}
      <Toaster />
    </>
  );
};

it("opens once a slow popup arrives, without a second press", async () => {
  let resolve: (popup: ComponentType<object>) => void = () => undefined;
  const promise = new Promise<ComponentType<object>>((settle) => {
    resolve = settle;
  });
  render(<Example load={() => promise} />);
  await userEvent.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.queryByText("Popup")).not.toBeInTheDocument();
  resolve(Popup);

  expect(await screen.findByText("Popup")).toBeInTheDocument();
});

it("says so when the popup doesn't load, and lets the next press try again", async () => {
  const load = vi.fn<Load>().mockRejectedValue(new Error("offline"));
  render(<Example load={load} />);
  const button = screen.getByRole("button", { name: "Open" });
  await userEvent.click(button);
  expect((await screen.findAllByText("Couldn’t open the menu")).length).toBeGreaterThan(0);
  await waitFor(() => expect(button).toHaveAttribute("aria-expanded", "false"));
  load.mockResolvedValue(Popup);
  await userEvent.click(button);

  expect(await screen.findByText("Popup")).toBeInTheDocument();
});

it("stays quiet when only loading ahead fails", async () => {
  const load = vi.fn<Load>().mockRejectedValue(new Error("offline"));
  render(<Example load={load} />);
  await userEvent.tab();
  await waitFor(() => expect(load).toHaveBeenCalledOnce());

  expect(screen.queryByText("Couldn’t open the menu")).not.toBeInTheDocument();
});
