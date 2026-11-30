import "dotenv/config";
import express from "express";
import { waitUntil } from "@vercel/functions";
import { createApp } from "./dist/app.js";

// The build type-checks and compiles the API before Vercel traces this ESM entry.
const app = express();
app.use(createApp({ afterResponse: waitUntil }));
export default app;
