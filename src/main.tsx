import React from "react";
import { createRoot } from "react-dom/client";
import { SocialApprovalDashboard } from "./components/SocialApprovalDashboard";

const container = document.getElementById("root");
if (!container) 
{
  // If the root element is not found, log an error and throw an exception.
  console.error("Root element #root not found");
  throw new Error("Root element #root not found");
}
// Create the React root and render the application.
createRoot(container).render(
  <React.StrictMode>
    <SocialApprovalDashboard />
  </React.StrictMode>
);
