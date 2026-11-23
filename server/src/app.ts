import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes";
import { env } from "./config/env";

const app = express();

// Middleware
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use("/api/health", healthRoutes);

// Root route
app.get("/", (_req, res) => {
  res.status(200).json({
    message: "Welcome to ReachInbox Email Scheduler API",
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

export default app;