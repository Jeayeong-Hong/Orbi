import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppState } from "./AppState";
import "./shell.css";
import "./motion.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing Orbi mount point");

createRoot(root).render(<StrictMode><AppState /></StrictMode>);
