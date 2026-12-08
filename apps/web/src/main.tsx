import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./index.css";

import { applyTheme } from "./lib/theme";

applyTheme();
window.addEventListener("storage", applyTheme.bind(null, document.documentElement));

const root = document.getElementById("root");
if (!root) throw new Error("Falta #root");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
