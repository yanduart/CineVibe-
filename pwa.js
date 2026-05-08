if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => console.log("✅ App instalável pronto!"))
      .catch((err) => console.log("❌ Erro:", err));
  });
}