# Little Lunchbox: plan to finish

26 December 2026. The painted version went live today, from the branch `log-in`. Google sign-in works on the live app.

**Who it is for:** Adelynn and a few friends, fewer than 10 people. It stays private.

## What "finished" means

- A friend on the guest list opens the link, picks their Google account and is in. No code to type.
- Each person has their own kitchen, on every device, and it is never lost.
- Recipe ideas by cuisine, each with a reason, a credit and a link. One press adds the dish and its groceries.
- All four screens are easy to use on a phone, with a keyboard and with a screen reader.
- The bugs below are fixed, the tests pass and the README is true.

## Where it stands

**Agreed:** Google sign-in through Cloudflare, an empty kitchen for everyone, TheMealDB recipes as suggestions only. All friends have Google accounts and start fresh.

**Live since 26 December 2026:**
- Safe saving. A failed load can no longer wipe a kitchen, an old device cannot overwrite a newer copy, and the first copy of each day is kept for 30 days.
- Recipe ideas as swipe cards: left adds to the kitchen, right puts back, a tap shows the ingredients.
- A Today and a Calendar view of the week. The menu now knows which week it belongs to.
- Dishes can be edited. Removing one can be undone and leaves the rest of the week alone.
- Complete meals such as pho are planned.
- Leftovers shows what is in the fridge: only cooked food that is not eaten yet, oldest first, with portions left and an eat-by day 3 days after cooking. "Ate it", "Freeze it" and "Threw it out" take one portion each and can be undone. Planned meals count as eaten after 2 pm and 8 pm, unless the person says they did not eat or cook them. Extra portions are listed, and cooked food survives a new mix, a new week and a removed dish. Breakfasts are left out because the app plans them fresh each day.

**Look:** the painted tablecloth, cat and fish are the design. Every frame, button, line, icon and food picture is a small watercolour picture in `public/art/paint/`, stretched to fit, so nothing is a plain computer shape. One sheet of paper per screen, a photo or small painting on every dish, headings in brush lettering (Mansalva), small text in plain, clear letters (Andika). Dark red marks the main button, the number to buy and what needs doing; yellow marks where you are. Adelynn will draw their own pictures later.

**Sharing a recipe by code. Live since 26 December 2026.** Kitchens stay separate. "Share" on a dish makes a 6-character code that lasts 24 hours. A friend presses "Add a dish" in My kitchen, then "From a code", types it, sees the full card, then picks "Add to my kitchen" or "No thanks". They get their own copy, so later changes on either side do not touch the other. No inbox or notifications.
- My choices, easy to change: no lookalike characters (O, 0, I, 1, L, S, Z, U), capitals do not matter, one code works for several friends, and 20 tries an hour per person.
- A dish with a web link travels as ingredients and link. Its note stays behind, because it may hold copied steps. TheMealDB dishes keep their photo and credit.
- The server never tells a friend who shared a dish. A code that has run out is deleted after 7 days.

**Login, the part inside the app. Live since 26 December 2026.** The signed-in address with "Sign out" sits under the side menu, and at the bottom of each screen on a phone. When a sign-in ends, a card asks to sign in again and says whether the last changes are saved. It waits until an open form is closed.
- The page before sign-in belongs to Cloudflare. Its free plan allows a name, a logo, colours and a short text. A fully painted login or "not on the guest list" page needs [their paid plan](https://developers.cloudflare.com/cloudflare-one/reusable-components/custom-pages/access-custom-pages/).

**Home screen app. Live since 26 December 2026.** The icon is the lunchbox cat, named "Lunchbox". It is the same website with its own icon, opened full screen. "Put it on your home screen" at the bottom of each phone screen shows the steps. App stores were left out: Apple costs $99 a year and Google $25 once.
- Still to test on a real iPhone and Android phone once it is online: signing in from the icon, the icon itself, and signing out. Cloudflare guards the icon and app file too, so a phone may show a plain icon. If so, those files can be made public, after a yes.
- It needs internet to open. Opening without internet would be a separate job.

**Safety, built and tested on this Mac, not live.** Worked out with little-lunchbox-ideas. Recipes for adding, removing and restoring are in `docs/SAFETY.md`.
- The app checks the signature on Cloudflare's login note itself. A made-up note, an ended one or one for another app opens nothing. Two pretend people could not read or change each other's kitchen in the built version.
- Other websites cannot save here or show the app inside themselves. Very large saves, more than 20 new codes an hour and database details in error messages are stopped.
- Signing out clears the kitchen from that browser once everything is saved. An empty kitchen says which address is signed in.
- Before friends join, by Adelynn: two-step login on Google, Cloudflare and GitHub; branch preview pages off, because they use the real database; GitHub secret scanning, push protection, Dependabot and a rule against force pushes on `main`; a try with an address that is not on the list.
- Later: "Download my kitchen" and "Delete my kitchen" buttons, a separate test database, limits on where scripts come from.

**Still to do:** check Cloudflare's login note, turn on Google sign-in with [these steps](GOOGLE-SIGN-IN.md), "paste a link", tidy up.

**Good to know:** the new version adds three tables to the live database by itself: one for the daily copies, and two for sharing. It changes nothing in the existing one.

## What I found on the first day

| | Finding | How I know |
|---|---|---|
| **Urgent** | If loading fails once, the app can save an empty kitchen over the saved one. | Made it happen on a local copy |
| Important | The app trusts Cloudflare's login note without checking it is real. Without Cloudflare in front, a stranger could open or change someone's kitchen. So Cloudflare stays, and the app should check too. | Made it happen on a local copy |
| Bug | "Complete meal" dishes, such as pho, are never put in the week. | Ran the planner |
| Bug | The Leftovers screen can name the wrong cooking day. | Ran the same steps |
| Bug | The plan has no date, so last week's menu shows again on Monday as if it were new. | Read the code |
| Missing | A dish cannot be edited. Removing one remixes the whole week without asking. | Read the code |
| Old design | On a phone the menu had to be scrolled sideways, and the Add a dish form ran off the screen. Both are fixed on the branch. | Looked at every screen |
| Small print | The three other screens still have text under 12 px and small buttons. | Measured |

The app builds and all 30 tests pass. The type check has 3 old errors about Cloudflare settings.

## The order

1. **Make saving safe.** Never save before a load has worked. Refuse to save over a newer copy. Keep the previous copy.
2. **Finish the design.** Kitchen, groceries and leftovers in the new style, with the bugs above fixed.
3. **Sign-in.** Make the app check the login note. Then Adelynn turns on Google in Cloudflare, with my steps.
4. **Recipes.** "Paste a link", then ideas by cuisine.
5. **Tidy.** Update the README. Remove unused files, after a yes: `app/chatgpt-auth.ts`, `examples/` and three starter icons. `.openai/` stays, because the build uses it.

## Decisions for Adelynn

**1. Is the new weekly menu the right direction?** I recommend yes: today first, and each meal drawn as a lunchbox. White boxes are cooked today, blue ones are leftovers.

**2. How should people sign in?** I recommend keeping Cloudflare as the locked door and letting it send people straight to Google.
- Cloudflare can skip its own page when Google is the only way in. It can remember people for up to a month, and its free plan covers 50 users.
- Only addresses on your guest list get in. Kitchens are already stored by email address, so a person who signs in with the same address keeps their kitchen.
- The catch: each friend needs a Google account, and nobody can look around without signing in.
- A Google button built into the app would suit a public app. For 10 people it is more work and more risk to the saved kitchens.
- If a browser and the account both hold a kitchen, the app asks which to keep, or keeps both. It never replaces one silently.

**3. Where should recipes come from?** I recommend TheMealDB for ideas, plus "paste a link" for everything else.
- TheMealDB says its free access is for "testing and personal projects". A private app for friends fits that, as I read it. If the app ever becomes public, they ask for £10 once.
- Meals I counted with the free key: Vietnamese 27, Chinese 27, Thai 27, Italian 21, Indian 15, Japanese 9, Mexican 6, Korean 0.
- "Paste a link" copies the name and ingredients and links to the site for the steps. It does not copy photos or steps.
- Wikibooks is free to reuse with credit, and can fill gaps later. It has only 8 Korean pages, so links are the better answer there.
- Spoonacular forbids storing ingredients, which our grocery list needs. Edamam starts at $9 a month.

**4. May I do step 1 first and put it live by itself?** I recommend yes, because it protects the kitchen you have now.

## What only Adelynn can do

- Check that your friends have Google accounts, and that people with a kitchen already can use the same email address. No need to share the addresses.
- Later: create a free Google sign-in ID, paste it into Cloudflare and add your friends to the guest list. I will write the steps. The ID comes with a secret, which must never go in chat or in this public project.
- Later: say yes to each push, each release and the Cloudflare change.

## Pages I read

- Sign-in: [Google: checking a sign-in](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), [Google: getting an ID](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), [Cloudflare: checking its login note](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Cloudflare: adding Google](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/google/), [Cloudflare: skipping its page](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/), [Cloudflare: how long a login lasts](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/), [Cloudflare login prices](https://www.cloudflare.com/plans/zero-trust-services/), [Cloudflare email prices](https://developers.cloudflare.com/email-service/platform/pricing/), [About passkeys](https://passkeys.dev/docs/intro/what-are-passkeys/)
- Recipes: [Wikibooks copyright](https://en.wikibooks.org/wiki/Wikibooks:Copyrights) and its page counts, TheMealDB [terms](https://www.themealdb.com/terms_of_use.php) and [guide](https://www.themealdb.com/documentation), Spoonacular [terms](https://spoonacular.com/food-api/terms) and [prices](https://spoonacular.com/food-api/pricing), [Edamam](https://developer.edamam.com/edamam-recipe-api), [US Copyright Office on recipes](https://www.copyright.gov/help/faq/faq-protect.html)
