import { Link, Outlet, createRootRoute } from "@tanstack/react-router";
import { Button, buttonVariants } from "@/shared/ui/button";
import { RequestId } from "@/shared/ui/error-message";
import { MessagePage } from "@/shared/ui/message-page";

const NotFound = () => (
  <MessagePage
    title="Page not found"
    action={
      <Link to="/" className={buttonVariants()}>
        Go to home
      </Link>
    }
  >
    <p>This page doesn’t exist, or its address has changed.</p>
  </MessagePage>
);

const UnexpectedError = ({ error }: { readonly error: unknown }) => (
  <MessagePage
    title="Something went wrong"
    action={<Button onClick={() => window.location.reload()}>Reload page</Button>}
  >
    <p>Reload the page to try again.</p>
    <RequestId error={error} />
  </MessagePage>
);

export const Route = createRootRoute({
  component: Outlet,
  notFoundComponent: NotFound,
  errorComponent: UnexpectedError,
});
