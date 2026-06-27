import express, { json } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import logger from "./utils/logger.js";
import swaggerSpec from "./config/swagger.js";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/user/user.routes.js";
import employeeRoutes from "./modules/employee/employee.routes.js";
import customerRoutes from "./modules/customer/customer.routes.js";
import taskRoutes from "./modules/task/task.routes.js";
import { authenticate } from "./middlewares/authenticate.js";
import tenantGuard from "./middlewares/tenantGuard.js";
import notFoundHandler from "./middlewares/notFound.js";
import errorHandler from "./middlewares/errorHandler.js";
import tenantRoutes from "./modules/tenant/tenant.routes.js";
import healthRoute from "./routes/health.route.js";
import metricsRoute from "./routes/metrics.route.js";
import { metricsMiddleware } from "./middleware/metricsMiddleware.js";
const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  }),
);
app.use(cookieParser(env.COOKIE_SECRET));
app.use(json());
app.use(
  pinoHttp({
    logger,
    redact: ["req.headers.cookie", "req.headers.authorization"],
    customLogLevel: (res, err) => {
      if (res.statusCode! >= 500 || err) {
        return "error";
      }
      if (res.statusCode! >= 400) {
        return "warn";
      }
      return "info";
    },
  }),
);

// Metrics middleware — registered early to capture every request's duration
// and count. Must come before route handlers so the finish event fires after
// the response is complete.
app.use(metricsMiddleware);

// Public routes — no auth required, must be before authenticate middleware
app.use("/api/health", healthRoute);
app.use("/api/metrics", metricsRoute);

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use("/api/auth", authRoutes);

app.use(authenticate);
app.use(tenantGuard);

app.use("/api/users", userRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/tenants", tenantRoutes);
app.use("/api/tasks", taskRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
