/**
 * One answer per request path, for one story. A stub returns the JSON body,
 * a `Response` (for an error status), or a promise that never settles (for a
 * loading state).
 */
export type ApiStubs = Record<string, (url: URL) => unknown>;

let stubs: ApiStubs = {};

/** Set the stubs for the story that is about to render. */
export function setApiStubs(next: ApiStubs | undefined): void {
  stubs = next ?? {};
}

/** A stub that keeps its request pending, so the component stays in its loading state. */
export const pendingForever = (): Promise<never> => new Promise(() => {});

/** A stub that answers with an error status and the API's error envelope. */
export const failWith =
  (status: number, error: string) => (): Response =>
    Response.json({ ok: false, error }, { status });

/**
 * Replace `fetch` for the preview frame. A request with no stub gets a 501
 * and a console error, so a missing stub shows up in the console check.
 */
export function installOfflineFetch(): void {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const raw = input instanceof Request ? input.url : String(input);
    const url = new URL(raw, window.location.href);
    // Storybook and Vite load their own modules with fetch.
    if (url.origin === window.location.origin && !url.pathname.startsWith("/api")) {
      return realFetch(input, init);
    }
    const path = Object.keys(stubs).find((prefix) => url.pathname.startsWith(prefix));
    if (path === undefined) {
      console.error(`[storybook] request with no stub: ${url.href}`);
      return Response.json({ ok: false, error: "No stub for this request" }, { status: 501 });
    }
    const body = await stubs[path]!(url);
    return body instanceof Response ? body : Response.json(body);
  };
}
