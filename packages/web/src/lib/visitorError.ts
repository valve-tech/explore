/** True for the reply our public host gives on routes it keeps closed to everyone. */
export function isClosedFeature(error: string): boolean {
  return error.includes("unavailable on this deployment");
}

/**
 * An error as a visitor should read it. `subject` opens the sentence for a
 * closed feature: "Simulations are", "Full traces are".
 */
export function visitorError(error: string, subject: string): string {
  if (!isClosedFeature(error)) return error;
  return `${subject} turned off on this public site because they need heavy computing.`;
}
