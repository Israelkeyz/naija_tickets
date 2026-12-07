// config/cloudinary.js
// Cloudinary configuration and helper for uploading event flyers/banners.
import { v2 as cloudinary } from "cloudinary";
import { envConfig } from "./env.js";
import { AppError } from "../utils/AppError.js";

const hasCloudinaryConfig =
  Boolean(envConfig.cloudinaryCloudName) &&
  Boolean(envConfig.cloudinaryApiKey) &&
  Boolean(envConfig.cloudinaryApiSecret);

if (hasCloudinaryConfig) {
  cloudinary.config({
    cloud_name: envConfig.cloudinaryCloudName,
    api_key: envConfig.cloudinaryApiKey,
    api_secret: envConfig.cloudinaryApiSecret,
    secure: true,
  });
}

// Uploads a data URI (e.g. "data:image/png;base64,...") or image URL to Cloudinary.
export async function uploadEventBanner(imageInput) {
  if (!imageInput) return null;

  if (!hasCloudinaryConfig) {
    throw new AppError(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env",
      500,
      "CLOUDINARY_NOT_CONFIGURED",
    );
  }

  const result = await cloudinary.uploader.upload(imageInput, {
    folder: "naija-tickets/events",
    resource_type: "image",
    transformation: [{ quality: "auto", fetch_format: "auto" }],
  });

  return {
    bannerUrl: result.secure_url,
    bannerPublicId: result.public_id,
  };
}

// Deletes an old flyer from Cloudinary when replaced or deleted
export async function deleteCloudinaryImage(publicId) {
  if (!publicId || !hasCloudinaryConfig) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.warn(
      "Failed to remove old Cloudinary image:",
      publicId,
      err.message,
    );
  }
}
