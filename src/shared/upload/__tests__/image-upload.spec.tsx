import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { problem } from "@/shared/api/session/__tests__/support";
import { ApiError } from "@/shared/api/api-error";
import { ImageUpload } from "..";
import { answerUpload, fileAnswer, image, never } from "./support";

const saveError = (code: string, status: number) =>
  new ApiError({
    status,
    code,
    message: "API text",
    requestId: "req-1",
    retryAfterSeconds: null,
    fieldErrors: [],
    problems: [],
  });

const setup = (initiallyHasImage = false) => {
  const onUploaded = vi.fn<(fileId: string) => Promise<unknown>>().mockResolvedValue(undefined);
  const onRemove = vi.fn<() => Promise<unknown>>().mockResolvedValue(undefined);
  const Page = () => {
    const [hasImage, setHasImage] = useState(initiallyHasImage);
    return (
      <ImageUpload
        purpose="avatar"
        hasImage={hasImage}
        onUploaded={async (id) => {
          await onUploaded(id);
          setHasImage(true);
        }}
        onRemove={async () => {
          await onRemove();
          setHasImage(false);
        }}
      >
        <span>AO</span>
      </ImageUpload>
    );
  };
  return { ...render(<Page />), onUploaded, onRemove };
};

const input = () => screen.getByLabelText<HTMLInputElement>("Choose a photo");
const choose = (file: File) => userEvent.setup({ applyAccept: false }).upload(input(), file);
const button = (name: string) => screen.getByRole("button", { name });
const tryAgain = () => userEvent.click(button("Try again"));

it("uploads, saves the id and announces each step", async () => {
  let finishSending = () => {};
  const seen = answerUpload({
    put: () =>
      new Promise((resolve) => {
        finishSending = () => resolve(new HttpResponse(null));
      }),
  });
  const { onUploaded } = setup();
  let finishSaving = () => {};
  onUploaded.mockReturnValue(
    new Promise<void>((resolve) => {
      finishSaving = resolve;
    }),
  );
  expect(button("Add a photo")).toHaveAccessibleDescription(
    "JPEG, PNG or WebP, up to 5 MB. Anyone with the link can see this image.",
  );
  await choose(image());

  expect(screen.getByRole("status")).toHaveTextContent("Uploading…");
  await waitFor(() => expect(seen.puts).toHaveLength(1));
  finishSending();
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saving…"));
  expect(button("Add a photo")).toHaveAttribute("aria-disabled", "true");
  finishSaving();

  expect(await screen.findByRole("button", { name: "Change photo" })).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent("The photo is saved.");
  expect(onUploaded.mock.calls).toEqual([["file-1"]]);
});

it("says when the image is being checked", async () => {
  answerUpload({ complete: () => fileAnswer("processing"), polls: [never] });
  setup();
  await choose(image());

  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Checking the image…"));
});

it.each([
  ["a PDF", image("cv.pdf", 10, "application/pdf"), "Use a JPEG, PNG or WebP image."],
  ["6 MB", image("big.png", 6 * 1024 * 1024), "This image is larger than 5 MB."],
  ["an empty file", image("empty.png", 0), "This image can’t be read. Try another one."],
])("refuses %s before any request", async (_name, file, words) => {
  const seen = answerUpload();
  setup();
  const openChooser = vi.spyOn(input(), "click");
  await choose(file);

  expect(screen.getByRole("alert")).toHaveTextContent(words);
  expect(seen.starts).toHaveLength(0);
  await tryAgain();
  expect(openChooser).toHaveBeenCalledOnce();
});

const UNFINISHED = "The upload didn’t finish. Try again.";

describe("trying again", () => {
  it.each([
    ["starting", { start: () => HttpResponse.error() }, "Can’t reach Lanx. Try again in a moment."],
    ["sending", { put: () => HttpResponse.error() }, UNFINISHED],
    ["completing", { complete: () => problem(410, "FILE_UPLOAD_EXPIRED") }, UNFINISHED],
    ["processing", { complete: () => fileAnswer("rejected", "processing_failed") }, UNFINISHED],
  ])("starts a new upload after %s fails", async (_name, answers, words) => {
    const failed = answerUpload(answers);
    const { onUploaded } = setup();
    await choose(image());
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    const seen = answerUpload();
    await tryAgain();

    await waitFor(() => expect(onUploaded).toHaveBeenCalledOnce());
    expect(button("Change photo")).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(seen.starts[0]?.key).not.toBe(failed.starts[0]?.key);
  });

  it.each([
    ["type_mismatch", "Use a JPEG, PNG or WebP image."],
    ["image_too_large", "This image has too many pixels. Use a smaller one."],
    ["corrupt", "This image can’t be read. Try another one."],
  ])("asks for another file when it is rejected as %s", async (reason, words) => {
    const seen = answerUpload({ complete: () => fileAnswer("rejected", reason) });
    const { onUploaded } = setup();
    await choose(image());
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    const openChooser = vi.spyOn(input(), "click");
    await tryAgain();

    expect(openChooser).toHaveBeenCalledOnce();
    expect(seen.starts).toHaveLength(1);
    expect(onUploaded).not.toHaveBeenCalled();
  });
});

it("shows the request id of an unexpected error", async () => {
  answerUpload({
    start: () => HttpResponse.json({ errorCode: "INTERNAL", requestId: "req-9" }, { status: 500 }),
  });
  setup();
  await choose(image());

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Something went wrong.Request ID: req-9",
  );
});

it("gives the same file a new key each time, and can choose it twice", async () => {
  const seen = answerUpload();
  const { onUploaded } = setup();
  const file = image();
  await choose(file);
  await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(1));
  expect(input().value).toBe("");
  await choose(file);
  await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(2));

  expect(new Set(seen.starts.map(({ key }) => key)).size).toBe(2);
});

describe("dropping an upload", () => {
  it("saves only the second file when another is chosen", async () => {
    let sent = 0;
    const seen = answerUpload({
      put: () => {
        sent += 1;
        return sent === 1 ? never() : new HttpResponse(null);
      },
    });
    const { onUploaded } = setup();
    await choose(image("first.png"));
    await waitFor(() => expect(seen.puts).toHaveLength(1));
    await choose(image("second.png"));

    await waitFor(() => expect(onUploaded).toHaveBeenCalled());
    expect(seen.puts[0]?.signal.aborted).toBe(true);
    expect(onUploaded.mock.calls).toEqual([["file-2"]]);
    expect(seen.completes).toEqual(["file-2"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("stops when the page is left", async () => {
    const seen = answerUpload({ put: never });
    const { onUploaded, unmount } = setup();
    await choose(image());
    await waitFor(() => expect(seen.puts).toHaveLength(1));
    unmount();

    await waitFor(() => expect(seen.puts[0]?.signal.aborted).toBe(true));
    expect(onUploaded).not.toHaveBeenCalled();
    expect(seen.completes).toHaveLength(0);
  });
});

it.each([
  ["NOT_FOUND", 404, "This image is no longer available. Choose it again."],
  ["FILE_ALREADY_ATTACHED", 409, "This image can’t be used. Choose it again."],
])("shows why saving failed with %s", async (code, status, words) => {
  answerUpload();
  const { onUploaded } = setup();
  onUploaded.mockRejectedValue(saveError(code, status));
  await choose(image());

  expect(await screen.findByRole("alert")).toHaveTextContent(words);
});

describe("removing", () => {
  it("removes at once by keyboard, and keeps the focus on the control", async () => {
    const { onRemove } = setup(true);
    await userEvent.tab();
    expect(button("Change photo")).toHaveFocus();
    await userEvent.tab();
    expect(button("Remove photo")).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    expect(await screen.findByRole("button", { name: "Add a photo" })).toHaveFocus();
    expect(onRemove).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("The photo is removed.");
  });

  it("says when it failed, and tries again", async () => {
    const { onRemove } = setup(true);
    onRemove.mockRejectedValueOnce(saveError("SERVICE_UNAVAILABLE", 503));
    await userEvent.click(button("Remove photo"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Can’t reach Lanx.");
    await tryAgain();

    expect(await screen.findByRole("button", { name: "Add a photo" })).toBeInTheDocument();
    expect(onRemove).toHaveBeenCalledTimes(2);
  });
});

it("opens the chooser with the keyboard", async () => {
  setup();
  const openChooser = vi.spyOn(input(), "click");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");

  expect(openChooser).toHaveBeenCalledOnce();
});
