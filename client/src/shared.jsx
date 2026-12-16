import React, { useState, useEffect } from "react";
export const Button = ({ children, className = "", ...p }) => (
  <button className={"btn " + className} {...p}>
    {children}
  </button>
);
export function useLoad(fn, deps) {
  const [state, set] = useState({ loading: true });
  const key = JSON.stringify(deps);
  useEffect(() => {
    let current = true;
    set({ loading: true });
    Promise.resolve()
      .then(fn)
      .then((data) => current && set({ data, key, loading: false }))
      .catch((e) => current && set({ error: e.message, key, loading: false }));
    return () => {
      current = false;
    };
  }, deps);
  return state.key === key ? state : { loading: true };
}
export function Feedback({ error, notice }) {
  return (
    <>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </>
  );
}
