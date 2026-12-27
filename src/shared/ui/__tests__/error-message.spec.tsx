import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ApiError, NetworkError } from "@/shared/api/api-error";
import { ErrorMessage } from "../error-message";

const apiError = (requestId: string | null) =>
  new ApiError({
    status: 500,
    code: "INTERNAL",
    message: "The server failed.",
    requestId,
    retryAfterSeconds: null,
    fieldErrors: [],
    problems: [],
  });

it("shows the API's message and request id", () => {
  render(<ErrorMessage error={apiError("req-1")} />);

  expect(screen.getByRole("alert")).toHaveTextContent("The server failed.Request ID: req-1");
});

it("leaves out a request id it doesn't have", () => {
  render(<ErrorMessage error={apiError(null)} />);

  expect(screen.queryByText(/Request ID/)).not.toBeInTheDocument();
});

it("explains a failed connection, and hides the text of other errors", () => {
  const { rerender } = render(<ErrorMessage error={new NetworkError("x")} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Can’t reach Lanx");

  rerender(<ErrorMessage error={new TypeError("x is undefined")} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong.");
});
