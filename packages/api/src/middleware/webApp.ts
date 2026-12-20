import path from "node:path";
import express, { type Router } from "express";

/** Serves the built web app from `distPath`, with index.html for its routes. */
export function webApp(distPath: string): Router {
  const router = express.Router();
  router.use(express.static(distPath));

  // A tab left open across a deploy asks for a script the new build no longer
  // has. index.html here would be cached under the script's name, so say 404.
  router.use("/assets", (_req, res) => {
    res.status(404).set("Cache-Control", "no-store").type("text").send("Not found");
  });

  // SPA fallback. Excludes the JSON surfaces so genuine API 404s are returned
  // as JSON instead of being masked by index.html.
  router.get("*", (req, res, next) => {
    if (
      req.path.startsWith("/api/") ||
      req.path === "/health" ||
      req.path.startsWith("/ws")
    ) {
      return next();
    }
    res.sendFile(path.join(distPath, "index.html"));
  });

  return router;
}
