/**
 * Debugger routes.
 *
 * Provides endpoints for transaction tracing and gas profiling.
 */

import { Router, type Request, type Response } from "express";
import {
  traceTransaction,
  traceTransactionOpcodes,
  traceOpcodesSkeleton,
  getOpcodeDetail,
  traceCall,
} from "../services/tracer.js";
import { profileGas, profileOpcodes } from "../services/gasProfiler.js";
import { ApiError, asyncRoute, respond } from "../lib/respond.js";
import { ipRateLimit } from "../middleware/auth.js";
import { traceRateLimitPerMinute } from "../config/traceRateLimit.js";
import { traceFailureStatus } from "../services/tracer/traceFailure.js";
import { traceUpstreamBudget } from "../services/tracer/upstreamBudget.js";
import { traceCallSchema, opcodeDetailQuerySchema } from "./debugger/schemas.js";

const router = Router();

const TX_HASH_RE = /^0x[0-9a-fA-F]{64}$/;

function requireHash(raw: string | string[] | undefined): string {
  const hash = String(raw ?? "");
  if (!TX_HASH_RE.test(hash)) {
    throw new ApiError(
      400,
      "Invalid transaction hash. Must be a 0x-prefixed 64-character hex string.",
    );
  }
  return hash;
}

// ---------------------------------------------------------------------------
// GET /api/debug/tx/:hash/trace — Call-tree trace
// ---------------------------------------------------------------------------

router.get(
  "/tx/:hash/trace",
  ipRateLimit("trace", traceRateLimitPerMinute),
  asyncRoute(async (req: Request, res: Response) => {
    const hash = requireHash(req.params.hash);
    const result = await traceTransaction(hash);

    if (result.busy) {
      res.set("Retry-After", String(traceUpstreamBudget.retryAfterSeconds()));
    }
    if (!result.trace) {
      throw new ApiError(
        traceFailureStatus(result),
        result.error ?? "Failed to obtain call trace",
        { debugAvailable: result.debugAvailable, busy: result.busy === true },
      );
    }

    respond.ok(res, {
      trace: result.trace,
      debugAvailable: result.debugAvailable,
      source: "debug_traceTransaction",
    });
  }, "debug/trace"),
);

// ---------------------------------------------------------------------------
// GET /api/debug/tx/:hash/opcodes — Opcode-level trace
// ---------------------------------------------------------------------------

router.get(
  "/tx/:hash/opcodes",
  asyncRoute(async (req: Request, res: Response) => {
    const hash = requireHash(req.params.hash);

    // Skeleton: every step, no per-step state. Drives nav, the call tree,
    // the opcode list, and gas. Stack/memory/storage are fetched lazily per
    // step via /opcodes/detail — fetching them for all 100k+ steps up front
    // is what forced the old 50k truncation that broke navigation.
    const result = await traceOpcodesSkeleton(hash);

    if (!result.debugAvailable && result.steps.length === 0) {
      throw new ApiError(503, result.error ?? "debug RPC unavailable", {
        debugAvailable: false,
      });
    }

    if (result.error && result.steps.length === 0) {
      throw new ApiError(500, result.error, {
        debugAvailable: result.debugAvailable,
      });
    }

    // Pad to the wire OpcodeStep shape (empty per-step state). The client
    // merges lazily-loaded detail into the current step for the panels.
    const steps = result.steps.map((s) => ({
      ...s,
      stack: [],
      memory: [],
      storage: {},
    }));

    respond.ok(res, {
      steps,
      gas: result.gas,
      returnValue: result.returnValue,
      debugAvailable: result.debugAvailable,
    });
  }, "debug/opcodes"),
);

// ---------------------------------------------------------------------------
// GET /api/debug/tx/:hash/opcodes/detail?from=&to= — Per-step state window
// ---------------------------------------------------------------------------

router.get(
  "/tx/:hash/opcodes/detail",
  asyncRoute(async (req: Request, res: Response) => {
    const hash = requireHash(req.params.hash);
    const parsed = opcodeDetailQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid query");
    }
    const from = parsed.data.from ?? 0;
    // Default `to` to a single-step request and cap the span so a bad query
    // can't ask for the whole 100k-step trace's stacks at once.
    const to = Math.min(parsed.data.to ?? from + 1, from + 2000);

    const result = await getOpcodeDetail(hash, from, to);

    if (!result.debugAvailable) {
      throw new ApiError(503, result.error ?? "debug RPC unavailable", {
        debugAvailable: false,
      });
    }

    respond.ok(res, {
      detail: result.detail,
      debugAvailable: result.debugAvailable,
    });
  }, "debug/opcodes-detail"),
);

// ---------------------------------------------------------------------------
// GET /api/debug/tx/:hash/gas-profile — Gas profiler data
// ---------------------------------------------------------------------------

router.get(
  "/tx/:hash/gas-profile",
  asyncRoute(async (req: Request, res: Response) => {
    const hash = requireHash(req.params.hash);
    const traceResult = await traceTransaction(hash);

    if (!traceResult.trace) {
      throw new ApiError(
        traceResult.debugAvailable ? 500 : 503,
        traceResult.error ?? "Failed to obtain call trace for gas profiling",
        { debugAvailable: traceResult.debugAvailable },
      );
    }

    const gasProfile = await profileGas(traceResult.trace);

    // Opcode profiling is optional — don't fail the whole request
    let opcodeProfile = null;
    try {
      const opcodeResult = await traceTransactionOpcodes(hash, 10000);
      if (opcodeResult.steps.length > 0) {
        opcodeProfile = profileOpcodes(opcodeResult.steps);
      }
    } catch {
      // intentional swallow
    }

    respond.ok(res, {
      gasProfile,
      opcodeProfile,
      debugAvailable: true,
    });
  }, "debug/gas-profile"),
);

// ---------------------------------------------------------------------------
// POST /api/debug/trace — Trace a simulated call
// ---------------------------------------------------------------------------

router.post(
  "/trace",
  asyncRoute(async (req: Request, res: Response) => {
    const { from, to, value, data, gas } = traceCallSchema.parse(req.body);

    if (!to && !data) {
      throw new ApiError(400, "At least 'to' or 'data' must be provided.");
    }

    const result = await traceCall({ from, to, value, data, gas });

    if (!result.debugAvailable && !result.trace) {
      throw new ApiError(503, result.error ?? "debug RPC unavailable", {
        debugAvailable: false,
      });
    }

    if (result.error && !result.trace) {
      throw new ApiError(500, result.error, {
        debugAvailable: result.debugAvailable,
      });
    }

    let gasProfile = null;
    if (result.trace) {
      gasProfile = await profileGas(result.trace);
    }

    respond.ok(res, {
      trace: result.trace,
      gasProfile,
      debugAvailable: result.debugAvailable,
    });
  }, "debug/trace-call"),
);

export default router;
