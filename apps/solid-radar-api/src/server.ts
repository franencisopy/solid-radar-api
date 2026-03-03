import express from "express";
import cors from "cors";
import { ENV } from "./env.js";
import { trelloSyncHandler } from "./routes/trelloSync.js";
import { projectsAcceptedHandler } from "./routes/projectsAccepted.js";

const app = express();

// CORS configuration
app.use(cors({
  origin: ENV.ALLOWED_ORIGINS === "*" ? "*" : ENV.ALLOWED_ORIGINS.split(",").map(s => s.trim()),
  credentials: false
}));

// Health check
app.get("/health", (_req, res) => res.json({ ok: true }));

// API routes
app.get("/api/trello-sync", trelloSyncHandler);
app.get("/api/projects-accepted", projectsAcceptedHandler);

// Start server
const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`✅ SOLID Radar API listening on :${port}`);
  console.log(`📡 CORS: ${ENV.ALLOWED_ORIGINS}`);
  console.log(`🔑 Trello Board: ${ENV.TRELLO_BOARD_ID}`);
});
