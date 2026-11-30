import type { RulesResponse } from "../../shared/api.js";
import { apiRequest } from "./client.js";

/** T-61: the configured deadlines the interface shows the user (public, no session). */
export const getRules = () => apiRequest<RulesResponse>("GET", "/rules");
