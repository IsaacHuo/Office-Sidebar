import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { initOffice } from "./office.ts";
import "./styles.css";

const env = await initOffice();
document.documentElement.classList.toggle("dark", env.dark);

const root = document.getElementById("root");
if (!root) throw new Error("#root missing");
createRoot(root).render(
  <StrictMode>
    <App host={env.host} />
  </StrictMode>,
);
