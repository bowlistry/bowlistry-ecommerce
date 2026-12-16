// Google Tag Manager loads only after the visitor accepts analytics cookies (see Consent banner).
(function (w, d) {
  var ID = "GTM-NN9SBVCL";
  var loaded = false;
  function load() {
    if (loaded || w.location.pathname.indexOf("/admin") === 0) return;
    loaded = true;
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    var s = d.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtm.js?id=" + ID;
    d.head.appendChild(s);
  }
  function choice() {
    try {
      return localStorage.getItem("analyticsConsent");
    } catch (e) {
      return null;
    }
  }
  w.bowlistryAnalytics = {
    choice: choice,
    set: function (value) {
      try {
        localStorage.setItem("analyticsConsent", value);
      } catch (e) {}
      if (value === "granted") load();
      // Withdrawing consent takes full effect on the next page load.
    },
  };
  if (choice() === "granted") load();
})(window, document);
