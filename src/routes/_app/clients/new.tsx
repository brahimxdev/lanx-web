import { createFileRoute } from "@tanstack/react-router";
import { NewClient } from "@/features/clients";

export const Route = createFileRoute("/_app/clients/new")({ component: NewClient });
