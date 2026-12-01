import type { FailureReason } from "../client/http-client";
import { apiUrl } from "../storage/paths";

export function failureText(reason: FailureReason): string {
  if (reason === "insecure-url") {
    return `The club URL ${apiUrl()} is not allowed. Use https, or http only for localhost and 127.0.0.1.`;
  }
  if (reason === "locked") {
    return "Another afteroffice process is setting up your identity. Try again in a moment.";
  }
  if (reason === "network") {
    return `Could not reach the club at ${apiUrl()}. Set AFTEROFFICE_URL if the club moved, then try again.`;
  }
  return `Could not reach the club (${reason}). Try again later.`;
}
