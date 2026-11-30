// Pure route matching, with no DOM, so it can be unit-tested in Node.

/** Parameters captured from the path, like { id: "7" } for /mascotas/:id. */
export type RouteParams = Record<string, string>;

const segments = (path: string): string[] => path.split("/").filter((segment) => segment !== "");

/** Whether `path` matches `pattern` (with `:name` parameters). Returns the parameters, or null. */
export function matchPath(pattern: string, path: string): RouteParams | null {
  const expected = segments(pattern);
  const actual = segments(path);
  if (expected.length !== actual.length) return null;

  const params: RouteParams = {};
  for (const [i, part] of expected.entries()) {
    const value = actual[i] ?? "";
    if (part.startsWith(":")) params[part.slice(1)] = decodeURIComponent(value);
    else if (part !== value) return null;
  }
  return params;
}

/**
 * T-47 (review of 30/11/2026): a link that only jumps to a section of the page already shown
 * (`#…` on the same path and query) is left to the browser: no new render, no scroll to the top.
 */
export function isSamePageAnchor(
  link: { pathname: string; search: string; hash: string },
  location: { pathname: string; search: string },
): boolean {
  return link.hash !== "" && link.pathname === location.pathname && link.search === location.search;
}
