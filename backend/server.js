// server.js
// Express application entrypoint: security middleware, custom res helpers,
// routes, 404 handler, and global error handler.
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { envConfig } from "./config/env.js";
import { responseHelpers } from "./middlewares/responseHelpers.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { AppError } from "./utils/AppError.js";
import apiRoutes from "./routes/index.js";

const app = express();

// 1. Security & request logging middleware
app.use(helmet());
app.use(cors());
app.use(morgan(envConfig.nodeEnv === "production" ? "combined" : "dev"));

// 2. Parse JSON request bodies
// [UPDATE] - Preserve raw request body buffer so Paystack webhook HMAC signature can be verified accurately
app.use(
  express.json({
    limit: "10mb", // Allows base64 event flyers when uploading to Cloudinary
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  }),
);
// app.use(express.json({ limit: "1mb" }));

// 3. Attach custom res.ok(), res.created(), res.fail() methods
app.use(responseHelpers);

// Root welcome route (prevents 404 when opening the base backend URL in a browser)
app.get("/", (req, res) => {
  return res.ok(
    {
      service: "NaijaTickets API",
      status: "UP",
      healthEndpoint: "/api/health",
      timestamp: new Date().toISOString(),
    },
    "NaijaTickets Backend API is running",
  );
});

// 4. Health check route
app.get("/health", (req, res) => {
  return res.ok(
    {
      service: "naija-tickets-api",
      environment: envConfig.nodeEnv,
      timestamp: new Date().toISOString(),
    },
    "API is healthy",
  );
});

// 5. Versioned API routes
app.use("/api/v1", apiRoutes);

// [UPDATE] - Phase 4
// Dynamic XML sitemap for Google SEO indexing of published Nigerian events
app.get("/sitemap.xml", async (req, res, next) => {
  try {
    const events = await prisma.event.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });

    const urls = events
      .map(
        (ev) => `
      <url>
        <loc>${envConfig.clientUrl}/events/${ev.slug}</loc>
        <lastmod>${ev.updatedAt.toISOString()}</lastmod>
        <changefreq>daily</changefreq>
        <priority>0.8</priority>
      </url>`,
      )
      .join("");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>${envConfig.clientUrl}/</loc><priority>1.0</priority></url>
      ${urls}
    </urlset>`;

    res.header("Content-Type", "application/xml");
    return res.send(xml);
  } catch (err) {
    next(err);
  }
});

// 6. Catch-all for unknown routes (forwards to global errorHandler)
// With Express v5-safe catch-all middleware
app.use((req, res, next) => {
  next(
    new AppError(`Route ${req.originalUrl} not found`, 404, "ROUTE_NOT_FOUND"),
  );
});
// app.all("*", (req, res, next) => {
//   next(
//     new AppError(`Route ${req.originalUrl} not found`, 404, "ROUTE_NOT_FOUND"),
//   );
// });

// 7. Global error handler (must be registered LAST)
app.use(errorHandler);

// for deployment to vercel
if (process.env.VERCEL !== "1") {
  app.listen(envConfig.port, () => {
    console.log(
      `Server running on http://localhost:${envConfig.port} (${envConfig.nodeEnv})`,
    );
  });
}

export default app;
