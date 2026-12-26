import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type NextFunction, type Request, type Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const UPSTREAM_TIMEOUT_MS = 90_000;
const MAX_MESSAGE_LENGTH = 4_000;
const MAX_SESSION_ID_LENGTH = 128;
const SESSION_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

interface RateLimitBucket {
  timestamps: number[];
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateLimitBucket>();

  // Periodically drop expired entries so memory stays bounded.
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, bucket] of buckets.entries()) {
      const recent = bucket.timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        buckets.delete(key);
      } else {
        bucket.timestamps = recent;
      }
    }
  }, windowMs);
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;

    const bucket = buckets.get(clientIp) ?? {timestamps: []};
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= maxRequests) {
      const oldest = bucket.timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Limit is ${maxRequests} requests per minute. Please wait ${retryAfterSec}s and try again.`,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(clientIp, bucket);
    next();
  };
}

function passwordsMatch(provided: string, expected: string): boolean {
  const providedHash = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

function getValidWebhookUrl(rawUrl: string | undefined): URL | null {
  if (!rawUrl || !rawUrl.trim()) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function hasServerConfig(): {ok: true; appPassword: string; webhookUrl: URL; n8nAppKey: string} | {ok: false; message: string} {
  const appPassword = process.env.APP_PASSWORD ?? '';
  const n8nAppKey = process.env.N8N_APP_KEY ?? '';
  const rawWebhookUrl = process.env.N8N_WEBHOOK_URL ?? '';

  if (!appPassword) {
    return {ok: false, message: 'Server is not configured: APP_PASSWORD is missing.'};
  }
  const webhookUrl = getValidWebhookUrl(rawWebhookUrl);
  if (!webhookUrl) {
    return {
      ok: false,
      message: 'Server is not configured: N8N_WEBHOOK_URL is missing or not a valid http/https URL.',
    };
  }
  if (!n8nAppKey) {
    return {ok: false, message: 'Server is not configured: N8N_APP_KEY is missing.'};
  }

  return {ok: true, appPassword, webhookUrl, n8nAppKey};
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({limit: '32kb'}));

  const authRateLimiter = createRateLimiter(RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS);
  const chatRateLimiter = createRateLimiter(RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS);

  app.post('/api/auth/verify', authRateLimiter, (req: Request, res: Response) => {
    const appPassword = process.env.APP_PASSWORD ?? '';
    if (!appPassword) {
      res.status(503).json({
        error: 'Server is not configured: APP_PASSWORD is missing. Add it in server environment variables.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password || !passwordsMatch(password, appPassword)) {
      res.status(401).json({error: 'Incorrect password.'});
      return;
    }

    res.json({ok: true});
  });

  app.post('/api/chat', chatRateLimiter, async (req: Request, res: Response) => {
    const appPassword = process.env.APP_PASSWORD ?? '';
    if (!appPassword) {
      res.status(503).json({
        error: 'Server is not configured: APP_PASSWORD is missing.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password || !passwordsMatch(password, appPassword)) {
      res.status(401).json({error: 'Incorrect password.'});
      return;
    }

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';

    if (!message) {
      res.status(400).json({error: 'Message is required.'});
      return;
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Message is too long. Maximum length is ${MAX_MESSAGE_LENGTH} characters.`,
      });
      return;
    }
    if (!sessionId || sessionId.length > MAX_SESSION_ID_LENGTH || !SESSION_ID_PATTERN.test(sessionId)) {
      res.status(400).json({error: 'A valid sessionId is required.'});
      return;
    }

    const config = hasServerConfig();
    if (!config.ok) {
      res.status(503).json({error: config.message});
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    try {
      const upstreamRes = await fetch(config.webhookUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Key': config.n8nAppKey,
        },
        body: JSON.stringify({message, sessionId}),
        signal: controller.signal,
      });

      const rawText = await upstreamRes.text();

      if (!upstreamRes.ok) {
        let upstreamDetail = '';
        try {
          const parsedErr = JSON.parse(rawText) as Record<string, unknown>;
          if (typeof parsedErr.error === 'string' && parsedErr.error.trim()) {
            upstreamDetail = ` (${parsedErr.error.trim().slice(0, 180)})`;
          } else if (typeof parsedErr.message === 'string' && parsedErr.message.trim()) {
            upstreamDetail = ` (${parsedErr.message.trim().slice(0, 180)})`;
          }
        } catch {
          // Ignore non-JSON error payloads
        }
        res.status(502).json({
          error: `The n8n workflow returned HTTP ${upstreamRes.status}${upstreamDetail}.`,
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'The n8n workflow returned an invalid JSON response.',
        });
        return;
      }

      const reply = (parsed as Record<string, unknown> | null)?.reply;
      if (typeof reply !== 'string') {
        res.status(502).json({
          error: 'The n8n workflow response did not include a "reply" text field.',
        });
        return;
      }

      res.json({reply});
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        res.status(504).json({
          error: 'The n8n workflow timed out after 90 seconds. Please try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Could not reach the n8n workflow. Verify N8N_WEBHOOK_URL and network connectivity.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // Catch invalid JSON bodies cleanly without stack traces.
  app.use((err: Error & {status?: number}, req: Request, res: Response, next: NextFunction) => {
    if (err && req.path.startsWith('/api/')) {
      const status = err.status && err.status >= 400 && err.status < 500 ? err.status : 400;
      res.status(status).json({error: 'Invalid JSON request body.'});
      return;
    }
    next(err);
  });

  // Return 404 JSON for unknown API routes.
  app.all('/api/*', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('*', (_req, res) => {
      res.status(503).send('Application build not found. Run npm run build first.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChurnGuard server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ChurnGuard server:', err);
  process.exit(1);
});
