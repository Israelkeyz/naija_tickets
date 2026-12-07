// routes/eventRoutes.js
import { Router } from "express";
import {
  addTicketTier,
  cancelEventAndRefund,
  createEvent,
  generateGatePin,
  getEventBySlug,
  getNigerianTierPresets,
  listPublicEvents,
} from "../controllers/eventController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";

const eventRouter = Router();

eventRouter.get("/tier-presets", getNigerianTierPresets);
eventRouter.get("/", listPublicEvents);
eventRouter.get("/:slug", getEventBySlug);

eventRouter.post("/", requireAuth, createEvent);
eventRouter.post("/:eventId/tiers", requireAuth, addTicketTier);
eventRouter.post("/:eventId/gate-pin", requireAuth, generateGatePin);

eventRouter.post("/:eventId/cancel", requireAuth, cancelEventAndRefund);

export default eventRouter;
