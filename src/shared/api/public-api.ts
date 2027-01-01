import { config } from "@/shared/config";
import { createApiClient } from "./client";

export const publicApi = createApiClient({ baseUrl: config.apiUrl });
