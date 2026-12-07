// middlewares/uploadMiddleware.js
// Multer in-memory upload middleware for avatars (images) and organizer verification files (images/PDF).
import multer from "multer";
import { AppError } from "../utils/AppError.js";

const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new AppError(
        "Unsupported file type. Upload JPG, PNG, WebP, or PDF only.",
        400,
        "INVALID_FILE_TYPE",
      ),
      false,
    );
  }
  cb(null, true);
}

export const uploadSingleFile = (fieldName, maxSizeMb = 1) =>
  multer({
    storage,
    fileFilter,
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
  }).single(fieldName);
