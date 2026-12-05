// Vercel serverless entry: every /api/* request is routed here (see vercel.json).
import { createApp } from '../backend/server.js';

const app = createApp();
export default app;
