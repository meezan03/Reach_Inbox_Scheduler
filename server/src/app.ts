import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes";
import emailRoutes from "./routes/email.routes";
import { env } from "./config/env";

import slackRoutes from "./routes/slack.routes";

const app = express();

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/health", healthRoutes);
app.use("/api/emails", emailRoutes);
app.use("/api/slack", slackRoutes);

app.get("/", (_req, res) => {
  res.status(200).json({
    message: "Welcome to ReachInbox Email Scheduler API",
  });
});

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

export default app;
