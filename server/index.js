import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { initDatabase } from "./db.js";
import authRoutes from "./routes/auth.js";
import overviewRoutes from "./routes/overview.js";
import peopleRoutes from "./routes/people.js";
import academicsRoutes from "./routes/academics.js";
import campusRoutes from "./routes/campus.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 4000);

initDatabase();

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "edupulse-college-erp", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api", overviewRoutes);
app.use("/api", peopleRoutes);
app.use("/api", academicsRoutes);
app.use("/api", campusRoutes);

// Serve built React app if dist/ exists
const distDir = path.resolve(__dirname, "../dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`EduPulse College ERP API listening on http://localhost:${PORT}`);
});
