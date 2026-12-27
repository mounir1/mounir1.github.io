/**
 * Conversion events for Google Analytics. index.html defines the gtag stub
 * before any app code, so calls are queued even before gtag.js has loaded.
 * Never throws: analytics must not break a user action.
 */
export type TrackEvent =
  | "cv_download"
  | "book_call_open"
  | "generate_lead"
  | "book_call_request"
  | "project_details"
  | "project_link"
  | "command_palette"
  | "testimonial_submit";

export function track(event: TrackEvent, params: Record<string, string | number | undefined> = {}): void {
  try {
    window.gtag?.("event", event, params);
  } catch {
    // ignore
  }
}
