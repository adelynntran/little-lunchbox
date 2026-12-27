/// <reference types="vite/client" />
/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { KeysUnavailable, readLogin } from "./login";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  TEAM_DOMAIN: string;
  POLICY_AUD: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const PROTECTION = {
  // No other website may show this one inside itself.
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  // Recipe websites are not told where a visitor came from.
  "referrer-policy": "no-referrer",
};

const OWNER_HEADER = "x-little-lunchbox-owner";

/**
 * Tells the app who is signed in. The address comes from inside Cloudflare's signed login note,
 * so a request that only claims to be someone gets nobody's kitchen.
 */
async function withVerifiedOwner(request: Request, env: Env) {
  const headers = new Headers(request.headers);
  headers.delete(OWNER_HEADER);

  const note = request.headers.get("cf-access-jwt-assertion");
  const email = import.meta.env.DEV
    // The preview on this Mac has no Cloudflare in front. This line is not in the version that goes online.
    ? note && request.headers.get("cf-access-authenticated-user-email")
    : await readLogin(note, { teamDomain: env.TEAM_DOMAIN, appTag: env.POLICY_AUD });
  if (email) headers.set(OWNER_HEADER, email.trim().toLowerCase());

  return new Request(request, { headers });
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    let checked: Request;
    try {
      checked = await withVerifiedOwner(request, env);
    } catch (error) {
      if (!(error instanceof KeysUnavailable)) throw error;
      return Response.json({ error: "Could not check your sign-in. Try again in a minute." }, { status: 503 });
    }
    const response = await handler.fetch(checked, env, ctx);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(PROTECTION)) headers.set(name, value);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

export default worker;
