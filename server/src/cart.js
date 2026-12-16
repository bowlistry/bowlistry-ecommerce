import { published } from "./models.js";
import express from "express";
import { z } from "zod";
import { User, Product, mongoose } from "./models.js";
import { requireUser } from "./security.js";
import { wrap, assert, shopView } from "./core.js";
import { parse, id } from "./validate.js";
export const cart = express.Router();
const lines = z
  .array(
    z
      .object({ product: id, quantity: z.number().int().min(1).max(10) })
      .strict(),
  )
  .max(31);
cart.use(requireUser);
cart.post(
  "/",
  wrap(async (req, res) => {
    const d = parse(
      z.object({ lines, merge: z.string().uuid().optional() }).strict(),
      req.body,
    );
    let items;
    await mongoose.connection.transaction(async (session) => {
      const user = await User.findById(req.user._id).session(session);
      const merged = new Map();
      for (const item of [
        ...(d.merge ? user.cart : []),
        ...(d.merge && user.merges.includes(d.merge) ? [] : d.lines),
      ]) {
        const key = String(item.product);
        merged.set(key, Math.min(10, (merged.get(key) || 0) + item.quantity));
      }
      assert(
        merged.size <= 30,
        400,
        "A bag can contain up to 30 different products.",
      );
      const products = await Product.find({
        _id: { $in: [...merged.keys()] },
        ...(await published(session)),
        stock: { $gt: 0 },
      })
        .select("name price images stock held slug")
        .session(session)
        .lean();
      items = products
        .map(shopView)
        .filter((p) => p.stock > 0)
        .map((p) => ({
          ...p,
          quantity: Math.min(p.stock, merged.get(String(p._id))),
        }));
      user.cart = items.map((p) => ({ product: p._id, quantity: p.quantity }));
      if (d.merge) user.merges = [...user.merges, d.merge].slice(-20);
      await user.save({ session });
    });
    res.json(items);
  }),
);
