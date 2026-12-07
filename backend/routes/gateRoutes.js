// routes/gateRoutes.js
// Usher Gate Mode routes: PIN login, offline ticket manifest, code/QR lookup, and sync.
import { Router } from "express";
import {
  authenticateGateUsher,
  getGateManifest,
  lookupTicketAtGate,
  syncGateCheckins,
} from "../controllers/gateController.js";
import { requireGateAuth } from "../middlewares/gateAuthMiddleware.js";

const gateRouter = Router();

// Public to ushers holding the eventSlug + 6-digit Gate PIN
gateRouter.post("/auth", authenticateGateUsher);

// Protected by scoped Usher Gate JWT
gateRouter.get("/manifest", requireGateAuth, getGateManifest);
gateRouter.post("/lookup", requireGateAuth, lookupTicketAtGate);
gateRouter.post("/sync", requireGateAuth, syncGateCheckins);

export default gateRouter;
