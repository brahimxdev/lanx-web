import { Navigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";

export const SignInRedirect = () => {
  const router = useRouter();
  const [redirectTo] = useState(() => router.state.location.href);
  return <Navigate to="/sign-in" search={{ redirectTo }} replace />;
};
