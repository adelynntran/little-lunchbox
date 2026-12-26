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
