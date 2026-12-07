// config/env.js
// Centralizes environment variable access and validates required secrets on startup.
// config/env.js
import "dotenv/config";

const requiredVars = [
  "DATABASE_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
];

for (const key of requiredVars) {
  if (!process.env[key]) {
    console.error(`FATAL: Missing required environment variable ${key}`);
    process.exit(1);
  }
}

export const envConfig = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY || "",
  paystackWebhookSecret:
    process.env.PAYSTACK_WEBHOOK_SECRET ||
    process.env.PAYSTACK_SECRET_KEY ||
    "",
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
  qrSigningSecret:
    process.env.QR_SIGNING_SECRET ||
    "dev_qr_signing_secret_change_in_production",
  clientUrl: process.env.CLIENT_URL,
  brevoApiKey: process.env.BREVO_API_KEY,
  brevoSenderName: process.env.BREVO_SENDER_NAME,
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL,
};
