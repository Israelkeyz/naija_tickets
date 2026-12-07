// routes/webhookRoutes.js
import { Router } from "express";
import { handlePaystackWebhook } from "../controllers/webhookController.js";

const webhookRouter = Router();

webhookRouter.post("/paystack", handlePaystackWebhook);

export default webhookRouter;
