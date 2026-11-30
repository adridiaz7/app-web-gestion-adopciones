import { describe, expect, it } from "vitest";
import { isSamePageAnchor } from "../../src/client/route-match.js";

const here = { pathname: "/protectora/solicitudes", search: "" };

describe("T-47 client router: links that only jump within the page (review of 30/11/2026)", () => {
  it("a link to a section of the same page is left to the browser", () => {
    expect(isSamePageAnchor({ pathname: "/protectora/solicitudes", search: "", hash: "#bandeja-decide" }, here)).toBe(true);
  });

  it("a link to another page is still the router's, with or without a section", () => {
    expect(isSamePageAnchor({ pathname: "/protectora/mascotas", search: "", hash: "" }, here)).toBe(false);
    expect(isSamePageAnchor({ pathname: "/protectora/mascotas", search: "", hash: "#x" }, here)).toBe(false);
  });

  it("the same page without a section, or with other query parameters, is a navigation", () => {
    expect(isSamePageAnchor({ pathname: "/protectora/solicitudes", search: "", hash: "" }, here)).toBe(false);
    expect(isSamePageAnchor({ pathname: "/protectora/solicitudes", search: "?estado=1", hash: "#x" }, here)).toBe(false);
  });
});
