import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
const labels = {
  faq: "FAQ",
  register: "Create account",
  login: "Sign in",
  verify: "Verify email",
  reset: "Reset password",
  forgot: "Forgot password",
  track: "Order tracking",
  success: "Order confirmation",
  terms: "Terms of use",
  privacy: "Privacy and cookies",
  returns: "Returns and refunds",
  admin: "Admin dashboard",
};
const descriptions = {
  journal: "Read practical ideas for home, travel and play.",
  offers: "Compare discounts on in-stock products across all six collections.",
  "gift-cards": "Create a personalised printable demo gift card.",
  orders: "Review your order history and track individual orders.",
  profile: "Update your name and manage account security.",
  addresses: "Add and remove saved Indian delivery addresses.",
  success: "Review your order reference, items and total.",
  track: "Check the latest status and tracking reference.",
  faq: "Find answers about coupons, delivery, demos and accounts.",
  contact: "Send the Bowlistry team a question about a product or order.",
  shipping:
    "Check delivery PIN requirements and shipping charges across India.",
  returns: "Find out how to report an issue or ask about a refund.",
  terms: "Read the conditions for using this demo store.",
  privacy:
    "Find out how we handle account information and shopping preferences.",
  about: "Meet the six collections curated for everyday life in India.",
  checkout: "Validate a delivery address and preview an order without paying.",
  account: "Sign in, create an account or manage your orders.",
  "forgot-password": "Request a password reset link by email.",
};
export function Trail() {
  const { pathname, search } = useLocation();
  const [root, leaf] = pathname.split("/").filter(Boolean);
  const last = pathname.split("/").filter(Boolean).at(-1) || "";
  const known =
    "shop product category search cart checkout wishlist order account admin login register forgot reset verify forgot-password journal offers gift-cards about contact faq shipping returns privacy terms"
      .split(" ")
      .includes(root);
  let text = last;
  try {
    text = decodeURIComponent(last);
  } catch {}
  const title = !root
    ? "Everyday essentials. Extraordinary finds."
    : !known
      ? "Page not found"
      : labels[last] ||
        (root === "order"
          ? "Order status"
          : text.replaceAll("-", " ").replace(/^./, (s) => s.toUpperCase()));
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = title + " | Bowlistry";
    document.querySelector('meta[name="description"]').content =
      (descriptions[last] ||
        (!root
          ? "Explore six collections of everyday essentials."
          : title +
            " · Discover everyday essentials and extraordinary finds.")) +
      " Bowlistry India.";
  }, [pathname, search, title, last]);
  if (!root) return null;
  return (
    <nav aria-label="Breadcrumb" className="trail">
      <Link to="/">Home</Link>
      {["category", "product", "search"].includes(root) && (
        <Link to="/shop">Shop</Link>
      )}
      {((root === "account" && leaf) || root === "order") && (
        <Link to="/account">Account</Link>
      )}
      {root === "order" && <Link to="/account/orders">Orders</Link>}
      <span aria-current="page">{title}</span>
    </nav>
  );
}
