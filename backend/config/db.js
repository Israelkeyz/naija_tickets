// config/db.js
// Prisma 7 PostgreSQL client setup using @prisma/adapter-pg.
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../prisma/generated/prisma/client.js";
import { envConfig } from "./env.js";

// Prevent JSON.stringify() from throwing "Do not know how to serialize a BigInt"
// when returning kobo amounts (like minOrganizerPayoutKobo) in JSON responses.
if (!BigInt.prototype.toJSON) {
  BigInt.prototype.toJSON = function () {
    return this.toString();
  };
}

// Create a PostgreSQL connection pool
const pool = new pg.Pool({
  connectionString: envConfig.databaseUrl,
});

// Create the Prisma 7 driver adapter
const adapter = new PrismaPg(pool);

// Instantiate PrismaClient once (singleton pattern)
const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__prismaClient ||
  new PrismaClient({
    adapter,
    log: envConfig.nodeEnv === "development" ? ["warn", "error"] : ["error"],
  });

if (envConfig.nodeEnv !== "production") {
  globalForPrisma.__prismaClient = prisma;
}

export { pool };
export default prisma;
