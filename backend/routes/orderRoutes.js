// routes/orderRoutes.js
import { Router } from "express";
import {
  createCheckoutOrder,
  getOrderTickets,
  verifyOrderPayment,
} from "../controllers/orderController.js";
import { optionalAuth } from "../middlewares/optionalAuthMiddleware.js";

const orderRouter = Router();

// optionalAuth allows both logged-in users and guest (non-registered) buyers
orderRouter.post("/checkout", optionalAuth, createCheckoutOrder);
orderRouter.get("/:orderRef/verify", verifyOrderPayment);
orderRouter.get("/:orderRef/tickets", optionalAuth, getOrderTickets);

export default orderRouter;
