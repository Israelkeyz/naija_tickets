// routes/affiliateRoutes.js
import { Router } from "express";
import {
  generateAffiliateLink,
  getAffiliateDashboard,
  listAffiliateEnabledEvents,
  requestAffiliatePayout,
  trackAffiliateClick,
} from "../controllers/affiliateController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";

const affiliateRouter = Router();

affiliateRouter.get("/events", listAffiliateEnabledEvents);
affiliateRouter.post("/links/:referralCode/click", trackAffiliateClick);

affiliateRouter.post("/links", requireAuth, generateAffiliateLink);
affiliateRouter.get("/dashboard", requireAuth, getAffiliateDashboard);
affiliateRouter.post("/payouts/request", requireAuth, requestAffiliatePayout);

export default affiliateRouter;
