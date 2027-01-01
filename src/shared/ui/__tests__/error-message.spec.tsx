import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ApiError, NetworkError } from "@/shared/api/api-error";
import { ErrorMessage } from "../error-message";

const apiError = (
  requestId: string | null,
  status = 500,
  retryAfterSeconds: number | null = null,
) =>
  new ApiError({
    status,
    code: "INTERNAL",
    message: "The server failed.",
    requestId,
    retryAfterSeconds,
    fieldErrors: [],
    problems: [],
  });

it("shows its own words, not the API's, and the request id", () => {
  render(<ErrorMessage error={apiError("req-1")} />);

  expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong.Request ID: req-1");
});

it("leaves out a request id it doesn't have", () => {
  render(<ErrorMessage error={apiError(null)} />);

  expect(screen.queryByText(/Request ID/)).not.toBeInTheDocument();
});

it.each([
  [503, null, "Can’t reach Lanx. Try again in a moment."],
  [429, null, "Too many attempts. Try again later."],
  [429, 120, "Too many attempts. Try again in 2 minutes."],
])("explains a %i with Retry-After %s", (status, retryAfterSeconds, words) => {
  render(<ErrorMessage error={apiError(null, status, retryAfterSeconds)} />);

  expect(screen.getByRole("alert")).toHaveTextContent(words);
});

it("explains a failed connection, and hides the text of other errors", () => {
  const { rerender } = render(<ErrorMessage error={new NetworkError("x")} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Can’t reach Lanx");

  rerender(<ErrorMessage error={new TypeError("x is undefined")} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong.");
});
