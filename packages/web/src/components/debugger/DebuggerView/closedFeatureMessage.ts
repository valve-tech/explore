import { isClosedFeature, visitorError } from "../../../lib/visitorError";

/**
 * The message for a tab whose data can be closed on this public site. A closed
 * feature gets the short "turned off" sentence for `subject`; any other reason
 * keeps the tab's own message.
 *
 * @param error - The error the data request returned, or null when it did not fail.
 * @param subject - Opens the closed sentence, for example "Opcode traces are".
 * @param fallback - The tab's message when the data is missing for another reason.
 * @returns The message to show inside the tab.
 */
export function closedFeatureMessage(
  error: string | null,
  subject: string,
  fallback: string,
): string {
  if (error && isClosedFeature(error)) return visitorError(error, subject);
  return fallback;
}
