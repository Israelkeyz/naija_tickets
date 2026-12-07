// routes/organizerRoutes.js
import { Router } from "express";
import {
  getMyOrganizerEvents,
  getMyOrganizerProfile,
  getOrganizerBalances,
  requestOrganizerPayout,
  resolveBankAccount,
  syncTransferRecipient,
  upsertOrganizerProfile,
} from "../controllers/organizerController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { uploadSingleFile } from "../middlewares/uploadMiddleware.js";

const organizerRouter = Router();

organizerRouter.use(requireAuth);
organizerRouter.post("/resolve-bank", resolveBankAccount);
organizerRouter.get("/me", getMyOrganizerProfile);
organizerRouter.put(
  "/profile",
  uploadSingleFile("kycDocument", 1),
  upsertOrganizerProfile,
);

organizerRouter.get("/balances", getOrganizerBalances);
organizerRouter.post("/payouts/request", requestOrganizerPayout);

organizerRouter.post("/sync-recipient", syncTransferRecipient);

organizerRouter.get("/events", getMyOrganizerEvents);

export default organizerRouter;
