// routes/index.js
// Mounts all versioned API routers.
import { Router } from "express";
import authRouter from "./authRoutes.js";
import userRouter from "./userRoutes.js";
import organizerRouter from "./organizerRoutes.js";
import adminRouter from "./adminRoutes.js";
import eventRouter from "./eventRoutes.js";
import orderRouter from "./orderRoutes.js";
import webhookRouter from "./webhookRoutes.js";
import gateRouter from "./gateRoutes.js";

import affiliateRouter from "./affiliateRoutes.js";

const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/organizers", organizerRouter);
apiRouter.use("/admin", adminRouter);

apiRouter.use("/events", eventRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/webhooks", webhookRouter);

apiRouter.use("/gate", gateRouter);

apiRouter.use("/affiliates", affiliateRouter);

export default apiRouter;
