const express = require("express");
const { authRouter, setAuthUser } = require("./routes/authRouter.js");
const orderRouter = require("./routes/orderRouter.js");
const franchiseRouter = require("./routes/franchiseRouter.js");
const userRouter = require("./routes/userRouter.js");
const version = require("./version.json");
const config = require("./config.js");
const metrics = require("./metrics.js");
const logger = require("./logger.js");

const app = express();

if (process.env.NODE_ENV !== "test") {
  metrics.sendMetricsPeriodically(5000);
}

app.use(express.json());
app.use(metrics.requestTracker);
app.use(setAuthUser);
app.use(logger.contextMiddleware);
app.use(logger.httpLogger);

app.use((req, res, next) => {
  if (req.user) {
    metrics.trackActiveUser(req.user.id, true);
  }
  next();
});

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  next();
});

const apiRouter = express.Router();
app.use("/api", apiRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/user", userRouter);
apiRouter.use("/order", orderRouter);
apiRouter.use("/franchise", franchiseRouter);

apiRouter.use("/docs", (req, res) => {
  res.json({
    version: version.version,
    endpoints: [
      ...authRouter.docs,
      ...userRouter.docs,
      ...orderRouter.docs,
      ...franchiseRouter.docs,
    ],
    config: { factory: config.factory.url, db: config.db.connection.host },
  });
});

app.get("/", (req, res) => {
  res.json({
    message: "welcome to JWT Pizza",
    version: version.version,
  });
});

app.use("*", (req, res) => {
  res.status(404).json({
    message: "unknown endpoint",
  });
});

// Default error handler for all exceptions and errors.
app.use((err, req, res, next) => {
  const statusCode = err.statusCode ?? 500;
  logger.log(statusCode >= 500 ? "error" : "warn", "error", {
    message: err.message,
    stack: err.stack,
    statusCode,
    user: req.user?.name,
  });
  res.status(statusCode).json({
    message: statusCode >= 500 ? "Internal server error" : "Request failed",
  });
  next();
});

module.exports = app;
