import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { authStore, api } from "./api";
import { useShop } from "./store";

const lines = (items) =>
  items.map((x) => ({ product: x._id, quantity: x.quantity }));
export function requestAdd(product, quantity, element, fly) {
  if (authStore.getState().user) {
    if (useShop.getState().syncing) return;
    fly(element);
    useShop.getState().add(product, quantity);
    return;
  }
  sessionStorage.pendingBag = JSON.stringify({
    product: product._id,
    quantity,
  });
  useShop.setState({ prompt: true });
}
function cancel() {
  sessionStorage.removeItem("pendingBag");
  sessionStorage.removeItem("mergeId");
  useShop.setState({ prompt: false });
}
export function BagSession({ Login }) {
  const user = authStore((s) => s.user),
    prompt = useShop((s) => s.prompt),
    ref = useRef(),
    location = useLocation();
  const [error, fail] = useState(""),
    [retry, reload] = useState(0);
  useEffect(() => {
    useShop.setState({ prompt: false });
  }, [location.pathname]);
  useEffect(() => {
    if (!prompt || user) return;
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, [prompt, user]);
  useEffect(() => {
    if (!user) {
      if (useShop.getState().owner)
        useShop.setState({
          cart: [],
          owner: null,
          drawer: false,
          syncing: false,
        });
      return;
    }
    const state = useShop.getState();
    const pending = JSON.parse(sessionStorage.pendingBag || "null");
    const merge = (sessionStorage.mergeId ??= crypto.randomUUID());
    const input = state.owner ? [] : lines(state.cart);
    if (pending) input.push(pending);
    useShop.setState({ syncing: true, prompt: false });
    let alive = true,
      unsubscribe,
      queue = Promise.resolve();
    async function start() {
      const cart = await api("/cart", {
        method: "POST",
        body: { merge, lines: input },
      });
      if (!alive) return;
      fail("");
      sessionStorage.removeItem("pendingBag");
      sessionStorage.removeItem("mergeId");
      if (pending && !cart.some((x) => x._id === pending.product))
        fail("This item is no longer available.");
      useShop.setState({
        owner: user.id,
        cart,
        drawer: !!pending && !!cart.length,
        syncing: false,
      });
      unsubscribe = useShop.subscribe((next, prev) => {
        if (next.cart === prev.cart || !alive || next.owner !== user.id) return;
        const body = { lines: lines(next.cart) };
        queue = queue
          .then(async () => {
            if (alive) await api("/cart", { method: "POST", body });
          })
          .catch((e) => {
            if (alive) fail(e.message);
          });
      });
    }
    start().catch((e) => {
      if (alive) fail(e.message);
    });
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [user?.id, retry]);
  return (
    <>
      {prompt && !user && (
        <dialog
          aria-label="Sign in to add to bag"
          data-lenis-prevent
          ref={ref}
          className="bagLogin"
          onCancel={cancel}
        >
          <button className="textlink" onClick={cancel}>
            Close ×
          </button>
          <p>Sign in to add this item to your bag.</p>
          <Login modal />
        </dialog>
      )}
      {error && (
        <div className="toast" role="alert">
          {error}{" "}
          <button
            onClick={() => {
              fail("");
              reload((v) => v + 1);
            }}
          >
            Reload bag
          </button>
        </div>
      )}
    </>
  );
}
