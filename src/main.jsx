import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "react-toastify/dist/ReactToastify.css";
import "./style.css";
import { App } from "./App.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { OfflineBar } from "./components/OfflineBar.jsx";
import { ToastHost } from "./components/ToastHost.jsx";
import { TooltipHost } from "./components/TooltipHost.jsx";
import { installValidation } from "./components/validation.js";

installValidation();

createRoot(document.getElementById("root")).render(
  <>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <OfflineBar />
    <ToastHost />
    <TooltipHost />
  </>,
);
