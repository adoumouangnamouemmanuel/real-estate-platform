import "dotenv/config";
import express from "express";
import { waitUntil } from "@vercel/functions";
import { createApp } from "./src/app.js";

// Vercel invokes this Express app. Docker uses the persistent src/server.ts entry.
const app = express();
app.use(createApp({ afterResponse: waitUntil }));
export default app;
