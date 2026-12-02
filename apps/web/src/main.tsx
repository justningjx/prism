import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { resolveHost } from "./host";
import "./styles/base.css";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("找不到 #root 挂载点");

// 先解析宿主（桌面 / 安卓 / 鸿蒙 / 浏览器），拿到宿主能力后再渲染界面
resolveHost().then(() => {
  createRoot(root!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
