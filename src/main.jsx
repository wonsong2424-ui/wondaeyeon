import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/App";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// 서비스워커는 배포(프로덕션)에서만 등록합니다.
// dev에서는 등록하면 캐시가 갱신을 방해하므로 건너뜁니다.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("서비스워커 등록 실패", error);
    });
  });
}
