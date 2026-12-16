import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes";
import emailRoutes from "./routes/email.routes";
import slackRoutes from "./routes/slack.routes";
import authRoutes from "./routes/auth.routes";

import gmailRoutes from "./routes/gmail.routes";

import { authenticateUser } from "./middleware/auth.middleware";

import { env } from "./config/env";

const app = express();

// Middleware
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes
app.use("/api/health", healthRoutes);
app.use("/api/emails", authenticateUser, emailRoutes);
app.use("/api/slack", slackRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/gmail", gmailRoutes);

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
