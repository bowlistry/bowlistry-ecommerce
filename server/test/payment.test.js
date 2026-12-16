import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import Razorpay from "razorpay";
import { randomBytes, randomUUID } from "node:crypto";
import { hmac } from "../src/core.js";
import { postal } from "../src/postal.js";
test(
  "mock gateway: server pricing, signed capture, duplicate events, failure and cancellation",
  {
    skip: !process.env.TEST_DATABASE_URI?.startsWith(
      "mongodb://127.0.0.1:27027/",
    ),
  },
  async (t) => {
    const env = process.env;
    const uri = new URL(env.TEST_DATABASE_URI);
    uri.pathname = "/bowlistry_payment_" + randomBytes(8).toString("hex");
    Object.assign(env, {
      MONGO_URI: uri.href,
      NODE_ENV: "test",
      RAZORPAY_MODE: "test",
      RAZORPAY_KEY_ID: "rzp_test_" + randomUUID(),
      RAZORPAY_KEY_SECRET: randomUUID(),
      RAZORPAY_WEBHOOK_SECRET: randomUUID(),
    });
    let payment;
    t.mock.method(Razorpay.prototype, "addResources", function () {
      this.orders = {
        create: async (data) => ({ ...data, id: "order_" + randomUUID() }),
      };
      this.payments = { fetch: async () => payment };
    });
    await postal("400001", async () => ({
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
    }));
    const { orders, webhook } = await import("../src/orders.js");
    const { mongoose, Product, User, Category, Order } =
      await import("../src/models.js");
    const { issue } = await import("../src/security.js");
    await mongoose.connect(uri.href);
    try {
      await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
      await Category.create({ name: "Test", slug: "test", active: true });
      const p = await Product.create({
        slug: "test-item",
        category: "Test",
        name: "Sample",
        price: 150000,
        active: true,
        stock: 5,
      });
      const user = await User.create({
        email: "test@example.test",
        verified: true,
        cart: [{ product: p.id, quantity: 1 }],
      });
      const { accessToken } = await issue(user, { cookie() {} });
      const app = express();
      app.post("/webhook", express.raw({ type: "application/json" }), webhook);
      app.use(express.json(), orders);
      app.use((err, req, res, next) =>
        res.status(err.status || 500).json({ error: err.message }),
      );
      const post = (url, body) =>
        request(app)
          .post(url)
          .set("authorization", "Bearer " + accessToken)
          .send(body);
      const create = () => ({
        lines: [{ product: p.id, quantity: 1 }],
        method: "online",
        idempotencyKey: randomUUID(),
        address: {
          name: "Shopper",
          phone: "9000000000",
          line1: "Test Road",
          city: "Mumbai",
          state: "Maharashtra",
          pin: "400001",
        },
      });
      const event = async (type, entity, id = randomUUID()) => {
        const raw = JSON.stringify({
          event: type,
          payload: { payment: { entity } },
        });
        await request(app)
          .post("/webhook")
          .set("content-type", "application/json")
          .set("X-Razorpay-Event-Id", id)
          .set("X-Razorpay-Signature", hmac(env.RAZORPAY_WEBHOOK_SECRET, raw))
          .send(raw)
          .expect(200);
      };
      await post("/create", { ...create(), total: 1 }).expect(400);
      const data = create(),
        first = await post("/create", data);
      assert.equal(first.status, 200, first.body.error);
      const order = first.body;
      assert.equal(order.amount, 150000);
      assert.equal((await post("/create", data)).body.id, order.id);
      assert.equal((await Product.findById(p.id)).stock, 5);
      payment = {
        id: "pay_" + randomUUID(),
        amount: order.amount,
        currency: "INR",
        status: "captured",
        order_id: order.order_id,
      };
      const fields = {
        razorpay_payment_id: payment.id,
        razorpay_order_id: payment.order_id,
      };
      await post("/verify", {
        ...fields,
        razorpay_signature: "0".repeat(64),
      }).expect(400);
      await post("/verify", {
        ...fields,
        razorpay_signature: hmac(
          env.RAZORPAY_KEY_SECRET,
          payment.order_id + "|" + payment.id,
        ),
      }).expect(200);
      const eventId = randomUUID();
      await event("payment.captured", payment, eventId);
      await event("payment.captured", payment, eventId);
      await event("payment.failed", payment);
      assert.equal((await Order.findById(order.id)).paymentStatus, "paid");
      assert.equal((await User.findById(user.id)).cart.length, 0);
      const failed = (await post("/create", create()).expect(200)).body;
      await event("payment.failed", { order_id: failed.order_id });
      assert.equal((await Order.findById(failed.id)).paymentStatus, "failed");
      const cancel = (await post("/create", create()).expect(200)).body;
      await post("/" + cancel.id + "/cancel", {}).expect(200);
      assert.equal((await Order.findById(cancel.id)).paymentStatus, "failed");
      const stock = await Product.findById(p.id);
      assert.equal(stock.stock, 4);
      assert.equal(stock.held, 0);
    } finally {
      if (mongoose.connection.name === uri.pathname.slice(1))
        await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  },
);
