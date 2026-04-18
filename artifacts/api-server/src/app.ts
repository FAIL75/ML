import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { createProxyMiddleware } from "http-proxy-middleware";
import router from "./routes";
import { logger } from "./lib/logger";

const PYTHON_API_PORT = process.env.PYTHON_API_PORT || "8001";
const PYTHON_API_URL = `http://127.0.0.1:${PYTHON_API_PORT}`;

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// Proxy to Python FastAPI server — mount at root level to preserve full paths
// Python server handles: POST /api/analyze, POST /api/chat, GET /api/healthz (also handled below)
const pythonProxy = createProxyMiddleware<Request, Response>({
  target: PYTHON_API_URL,
  changeOrigin: true,
  on: {
    error: (err, req, res) => {
      logger.error({ err }, "Proxy error to Python API");
      if (!res.headersSent) {
        (res as Response).status(502).json({ detail: "Python API unavailable. Please try again." });
      }
    },
  },
});

// Use route-level matching to avoid path rewriting issues
app.post("/api/analyze", pythonProxy);
app.post("/api/chat", pythonProxy);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
