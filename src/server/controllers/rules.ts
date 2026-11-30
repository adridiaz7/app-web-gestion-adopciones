import type { RequestHandler } from "express";
import type { RulesResponse } from "../../shared/api.js";
import { getConfig } from "../config.js";

/**
 * GET /api/rules: public and read-only. Only the deadlines the interface shows the user,
 * never the rest of the configuration (T-61).
 */
export const getRules: RequestHandler = (_req, res) => {
  const rules = getConfig().rules;
  const body: RulesResponse = {
    emailVerificationValidityHours: rules.emailVerificationValidityHours, // RN-177
    passwordResetValidityMinutes: rules.passwordResetValidityMinutes, // RN-178
    verificationResendWaitMinutes: rules.verificationResendWaitMinutes, // RN-180
    visitMinNoticeHours: rules.visitMinNoticeHours, // RN-87
    visitResponseDeadlineHours: rules.visitResponseDeadlineHours, // RN-94
  };
  res.json(body);
};
