import { api } from "./api";
let sdk;
function load() {
  if (window.Razorpay) return Promise.resolve();
  return (sdk ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => {
      sdk = null;
      reject(Error("Checkout could not load. Try again."));
    };
    document.head.append(s);
  }));
}
export async function pay(body, user, expected) {
  await load();
  const order = await api("/orders/create", { method: "POST", body });
  const cancel = () =>
    api("/orders/" + order.id + "/cancel", { method: "POST" });
  if (order.amount !== expected) {
    await cancel();
    throw Error("Prices changed. Refresh the quote first.");
  }
  return new Promise((resolve, reject) => {
    let settled = false,
      widget;
    async function failed(message) {
      if (settled) return;
      settled = true;
      try {
        widget?.close();
        await cancel();
        reject(Error(message + " Your bag is saved. Retry when ready."));
      } catch {
        reject(Error("Check your order status before trying again."));
      }
    }
    try {
      widget = new window.Razorpay({
        key: order.key,
        order_id: order.order_id,
        amount: order.amount,
        currency: "INR",
        name: "Bowlistry",
        prefill: {
          name: body.address.name,
          email: user.email,
          contact: "+91" + body.address.phone,
        },
        retry: { enabled: false },
        modal: { ondismiss: () => failed("Payment cancelled.") },
        handler: async ({
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
        }) => {
          if (settled) return;
          settled = true;
          try {
            resolve(
              await api("/orders/verify", {
                method: "POST",
                body: {
                  razorpay_order_id,
                  razorpay_payment_id,
                  razorpay_signature,
                },
              }),
            );
          } catch {
            resolve({ status: "pending", id: order.id });
          }
        },
      });
      widget.on("payment.failed", () => failed("Payment failed."));
      widget.open();
    } catch {
      failed("Unable to open checkout.");
    }
  });
}
