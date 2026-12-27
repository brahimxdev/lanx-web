import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/shared/config";
import { reloadOnPreloadError } from "@/shared/lib/preload-error";
import "@/shared/ui/theme.css";
import { createAppRouter } from "./router";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

reloadOnPreloadError(() => window.location.reload());

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={createAppRouter()} />
  </StrictMode>,
);
