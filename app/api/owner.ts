/** The signed-in person's email address. The Worker sets this header after Cloudflare's login, never the browser. */
export function getOwner(request: Request) {
  return request.headers.get("x-little-lunchbox-owner")?.trim().toLowerCase() || null;
}

export function unauthorized() {
  return Response.json(
    { error: "Sign in through Cloudflare Access to use Little Lunchbox." },
    { status: 401 },
  );
}

/** A page on another website must not be able to change anything here with a friend's sign-in. */
export function fromAnotherSite(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

export const otherSiteRefused = () => Response.json({ error: "Open Little Lunchbox itself to do this." }, { status: 403 });
