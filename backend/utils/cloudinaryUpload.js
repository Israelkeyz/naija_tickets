// utils/cloudinaryUpload.js
// Uploads a file buffer to Cloudinary (or falls back to a data URI in local dev if keys are unset).
import { v2 as cloudinary } from "cloudinary";
import { envConfig } from "../config/env.js";

const hasCloudinaryConfig = Boolean(
  envConfig.cloudinaryCloudName &&
  envConfig.cloudinaryApiKey &&
  envConfig.cloudinaryApiSecret,
);

if (hasCloudinaryConfig) {
  cloudinary.config({
    cloud_name: envConfig.cloudinaryCloudName,
    api_key: envConfig.cloudinaryApiKey,
    api_secret: envConfig.cloudinaryApiSecret,
  });
}

export async function uploadBufferToCloudinary(file, folder = "naija_tickets") {
  if (!file) return null;

  if (!hasCloudinaryConfig) {
    const base64 = file.buffer.toString("base64");
    return `data:${file.mimetype};base64,${base64}`;
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "auto",
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      },
    );
    stream.end(file.buffer);
  });
}
