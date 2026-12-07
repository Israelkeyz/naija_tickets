// routes/userRoutes.js
import { Router } from "express";
import {
  getMyTickets,
  updateMyProfile,
} from "../controllers/userController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { uploadSingleFile } from "../middlewares/uploadMiddleware.js";

const userRouter = Router();

userRouter.patch(
  "/me",
  requireAuth,
  uploadSingleFile("avatar", 1),
  updateMyProfile,
);
userRouter.get("/me/tickets", requireAuth, getMyTickets);

export default userRouter;
