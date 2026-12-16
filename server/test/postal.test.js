import { test } from "node:test";
import assert from "node:assert/strict";
import { postal } from "../src/postal.js";
import { address } from "../src/validate.js";
test("postal validation, offline fallback and caching", async () => {
  const down = async () => {
    throw Error("offline");
  };
  assert.equal((await postal("000000", down)).status, "invalid");
  assert.equal((await postal("110001", down)).status, "offline");
  assert.equal(
    (
      await postal("999999", async () => ({
        ok: true,
        json: async () => [{ Status: "Error", Message: "No records found" }],
      }))
    ).status,
    "invalid",
  );
  const lookup = async () => ({
    ok: true,
    json: async () => [
      {
        Status: "Success",
        PostOffice: [
          {
            Name: "Bazargate",
            District: "Mumbai",
            State: "Maharashtra",
            Pincode: "400001",
          },
        ],
      },
    ],
  });
  assert.equal((await postal("400001", lookup)).offices[0].city, "Mumbai");
  assert.equal((await postal("400001", down)).status, "ok");
  const valid = {
    name: "Test",
    phone: "9000000000",
    line1: "Demo",
    city: "Mumbai",
    state: "Maharashtra",
    pin: "400001",
  };
  assert.ok(address.safeParse(valid).success);
  for (const change of [
    { phone: "1234567890" },
    { state: "unknown" },
    { city: " " },
    { pin: "010101" },
  ])
    assert.ok(!address.safeParse({ ...valid, ...change }).success);
});
