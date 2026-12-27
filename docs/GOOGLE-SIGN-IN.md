# Turning on Google sign-in

Adelynn does this by hand, once. It takes two websites: Google makes a "key" for the app, and Cloudflare uses it at the door. Both are free. Button names come from the official guides of December 2026.

Signing in with Cloudflare itself keeps working until the last part, so a mistake cannot lock Adelynn out.

**Never put the client secret in this project, in a chat or in a screenshot.** It is a password.

`TEAM` below stands for the Cloudflare team name: Cloudflare > Zero Trust > Settings > Team name and domain.

## Part 1: Google

1. Open <https://console.cloud.google.com/> and sign in. Make a new project called `Little Lunchbox`.
2. Go to **APIs & Services** > **Credentials** > **Configure consent screen** > **Get started**.
3. App name: `Little Lunchbox`. Support email: your own. Audience: **External**. Contact: your own email. Agree, **Continue**, **Create**.
4. Press **Create OAuth client**. Type: **Web application**. Name: `Little Lunchbox`.
5. Under **Authorized JavaScript origins** add `https://TEAM.cloudflareaccess.com`
6. Under **Authorized redirect URIs** add `https://TEAM.cloudflareaccess.com/cdn-cgi/access/callback`
7. Press **Create** and leave the page open. Google shows the client secret only once.

The app asks Google for nothing but a name and an email address, so Google does not need to review it.

## Part 2: Cloudflare

1. Open <https://dash.cloudflare.com/> > **Zero Trust** > **Integrations** > **Identity providers** > **Add new identity provider** > **Google**.
2. Paste the client ID into **App ID** and the client secret into **Client secret**. Press **Save**.
3. Press **Test** beside Google. It should say the connection works.

## Part 3: the guest list

1. **Zero Trust** > **Access controls** > **Applications** > Little Lunchbox > its Allow policy.
2. The list should name each friend's exact Google address. Never choose "Everyone" or "Login method: Google" as an Include rule: that would let in anyone with a Google account.
3. Add friends only after the new version of the app is live. The old version can lose a kitchen when loading fails.
4. Use the address you use now for yourself. Kitchens are stored by address, so another address opens an empty kitchen.

## Part 4: try it before switching

1. Open the app in a private window, choose **Google** and check that your kitchen is there.
2. In a private window, try a Google account that is not on the list. It must be refused.

## Part 5: go straight to Google

Only after part 4 works.

1. In the Little Lunchbox application, find the login methods. Leave only **Google** on and turn on **Apply instant authentication**.
2. Set **Session Duration** to 1 month, so friends rarely have to sign in again.
3. Try a private window once more.

To go back, turn Cloudflare on again in the same place and turn instant authentication off.

Sources: [Cloudflare: Google](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/google/), [Cloudflare: application settings](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/), [Google: OAuth clients](https://support.google.com/cloud/answer/15549257), [Google: audience](https://support.google.com/cloud/answer/15549945), [Google: when review is needed](https://support.google.com/cloud/answer/13463073)
