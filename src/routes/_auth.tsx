import { QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import { AuthColumn } from "@/features/auth";
import { queryClient } from "@/shared/api/session";

const AuthLayout = () => (
  <QueryClientProvider client={queryClient}>
    <AuthColumn>
      <Outlet />
    </AuthColumn>
  </QueryClientProvider>
);

export const Route = createFileRoute("/_auth")({ component: AuthLayout });
