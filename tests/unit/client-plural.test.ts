import { describe, expect, it } from "vitest";
import { pluralEs } from "../../src/client/plural.js";

describe("T-47 client: the plural of a species name (CU-46: the admin can add new species)", () => {
  it("CU-46: a name ending in a vowel adds -s", () => {
    expect(pluralEs("Perro")).toBe("Perros");
    expect(pluralEs("gato")).toBe("gatos");
    expect(pluralEs("Ave")).toBe("Aves");
  });

  it("CU-46: a name ending in a consonant adds -es", () => {
    expect(pluralEs("Roedor")).toBe("Roedores");
    expect(pluralEs("reptil")).toBe("reptiles");
  });

  it("CU-46: a stressed last vowel loses its accent when -es is added", () => {
    expect(pluralEs("Hurón")).toBe("Hurones");
    expect(pluralEs("camaleón")).toBe("camaleones");
  });

  it("CU-46: a name ending in -z changes it to -ces", () => {
    expect(pluralEs("Pez")).toBe("Peces");
  });

  it("CU-46: a name ending in -í or -ú adds -es", () => {
    expect(pluralEs("Jabalí")).toBe("Jabalíes");
  });
});
