// prisma.config.js
// Prisma 7 CLI configuration file located at project root.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  // Path to the main Prisma schema file
  schema: "prisma/schema.prisma",

  // Migrations directory and seed command
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js",
  },

  // Database connection URL read via Prisma's env() helper
  datasource: {
    url: env("DATABASE_URL"),
  },
});
