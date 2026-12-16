import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { DemoOrder, Product } from "../src/models.js";
const env = process.env,
  base = env.BOWLISTRY_TEST_URL;
test(
  "demo checkout is private, repeatable and isolated from inventory",
  {
    skip:
      !base ||
      !env.TEST_DATABASE_URI?.startsWith(
        "mongodb://127.0.0.1:27027/bowlistry?",
      ) ||
      !env.TEST_USER_A_EMAIL ||
      !env.TEST_USER_B_EMAIL,
  },
  async () => {
    async function session(key) {
      const { csrfToken } = await (await fetch(base + "/api/auth/csrf")).json();
      let token;
      const request = (path, body) =>
        fetch(base + "/api" + path, {
          method: body ? "POST" : "GET",
          headers: {
            origin: base,
            "content-type": "application/json",
            "x-csrf-token": csrfToken,
            cookie: "csrf=" + csrfToken,
            ...(token ? { authorization: "Bearer " + token } : {}),
          },
          body: JSON.stringify(body),
        });
      const login = await request("/auth/login", {
        email: env["TEST_USER_" + key + "_EMAIL"],
        password: env["TEST_USER_" + key + "_PASSWORD"],
      });
      assert.equal(login.status, 200);
      token = (await login.json()).accessToken;
      return request;
    }
    await mongoose.connect(env.TEST_DATABASE_URI);
    const key = crypto.randomUUID();
    try {
      const a = await session("A"),
        b = await session("B"),
        p = await Product.findOne({ active: true, stock: { $gt: 0 } });
      const input = {
        lines: [{ product: p.id, quantity: 1 }],
        address: {
          name: "Demo Shopper",
          line1: "Demo Road",
          city: "Mumbai",
          state: "Maharashtra",
          phone: "9000000000",
          pin: "400001",
        },
        method: "online",
        idempotencyKey: key,
      };
      assert.equal((await a("/orders", input)).status, 403);
      assert.equal(
        (
          await a("/orders/demo", {
            ...input,
            address: { ...input.address, pin: "000000" },
          })
        ).status,
        400,
      );
      const result = await a("/orders/demo", input);
      assert.equal(result.status, 200);
      const o = await result.json();
      assert.ok(o._id);
      assert.equal(o.address, undefined);
      assert.equal((await (await a("/orders/demo", input)).json())._id, o._id);
      assert.ok(
        (await (await a("/orders/demos")).json()).some((x) => x._id === o._id),
      );
      assert.equal((await b("/orders/demo/" + o._id)).status, 404);
      assert.equal((await Product.findById(p.id)).stock, p.stock);
    } finally {
      await DemoOrder.deleteMany({ idempotencyKey: key });
      await mongoose.disconnect();
    }
  },
);
