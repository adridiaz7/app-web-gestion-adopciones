import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { truncateAll } from "../helpers/db.js";
import { createShelter } from "../helpers/factories.js";

interface ShelterCardBody {
  name: string;
}

async function searchAsVisitor(query: string): Promise<string[]> {
  const res = await request(createApp()).get(`/api/shelters${query}`);
  expect(res.status).toBe(200);
  return (res.body.shelters as ShelterCardBody[]).map((c) => c.name).sort();
}

beforeEach(async () => {
  await truncateAll();
});

describe("T-63 RN-187 the visitor sees the shelter cards", () => {
  it("T-63, RN-187, RN-69: a visitor filters shelters by province", async () => {
    await createShelter({ name: "Valencia", provinceId: 46 });
    await createShelter({ name: "Gipuzkoa", provinceId: 20 });
    expect(await searchAsVisitor("?provinceId=20")).toEqual(["Gipuzkoa"]);
  });

  it("T-63, RN-187: a visitor searches shelters by name", async () => {
    await createShelter({ name: "Protectora Huellas" });
    await createShelter({ name: "Bigotes Libres" });
    expect(await searchAsVisitor("?name=huellas")).toEqual(["Protectora Huellas"]);
  });

  it("T-63, RN-187, RN-24: a visitor only sees validated shelters", async () => {
    await createShelter({ name: "Validada" });
    await createShelter({ name: "Pendiente", validationStatus: "PENDING" });
    expect(await searchAsVisitor("")).toEqual(["Validada"]);
  });

  it("T-63: a visitor's malformed filters are rejected with 400", async () => {
    const res = await request(createApp()).get("/api/shelters?provinceId=abc");
    expect(res.status).toBe(400);
  });

  it("T-63, RN-187: a visitor still cannot open a shelter's page", async () => {
    const shelter = await createShelter();
    const res = await request(createApp()).get(`/api/shelters/${String(shelter.id)}`);
    expect(res.status).toBe(401);
  });
});
