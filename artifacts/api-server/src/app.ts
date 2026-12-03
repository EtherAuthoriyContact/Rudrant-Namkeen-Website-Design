import cookieParser from "cookie-parser";
import express, { type ErrorRequestHandler, type Express } from "express";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
const trustProxy = process.env.TRUST_PROXY;
if (trustProxy) {
  app.set("trust proxy", trustProxy === "true" ? 1 : Number(trustProxy));
}
app.disable("x-powered-by");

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
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api", router);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found." });
});

const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const statusCode =
    typeof error === "object" && error !== null && "status" in error
      ? Number(error.status)
      : undefined;
  if (statusCode === 413) {
    res.status(413).json({ error: "Product photos must be 8 MB or smaller." });
    return;
  }
  const databaseCode =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : undefined;
  if (databaseCode === "23505") {
    res.status(409).json({ error: "That name or URL is already in use." });
    return;
  }
  if (databaseCode === "23503") {
    res.status(409).json({
      error: "The selected category still has products assigned to it.",
    });
    return;
  }

  req.log.error({ err: error }, "Unhandled API error");
  res.status(500).json({ error: "Something went wrong. Please try again." });
};
app.use(errorHandler);

export default app;
