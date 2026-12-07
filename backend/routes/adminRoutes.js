// routes/adminRoutes.js
import { Router } from "express";
import {
  getAdminOverview,
  getPlatformSettings,
  getUserDetailsForModal,
  listAllPayouts,
  listUsers,
  toggleUserStatus,
  updatePayoutStatusByAdmin,
  updatePlatformSettings,
  verifyOrganizer,
} from "../controllers/adminController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireRole } from "../middlewares/roleMiddleware.js";

const adminRouter = Router();

// All admin routes require a valid JWT and the SUPER_ADMIN role
adminRouter.use(requireAuth, requireRole("SUPER_ADMIN"));

adminRouter.get("/overview", getAdminOverview);

// Users management tab & user modal endpoints
adminRouter.get("/users", listUsers);
adminRouter.get("/users/:id", getUserDetailsForModal);
adminRouter.patch("/users/:id/status", toggleUserStatus);

// Manual organizer verification
adminRouter.patch("/organizers/:userId/verify", verifyOrganizer);

// Platform settings (5% fee default, minimum payout amounts)
adminRouter.get("/settings", getPlatformSettings);
adminRouter.patch("/settings", updatePlatformSettings);

// Payout queues & status updates
adminRouter.patch("/payouts/:payoutId/status", updatePayoutStatusByAdmin);
adminRouter.get("/payouts", listAllPayouts);

export default adminRouter;
