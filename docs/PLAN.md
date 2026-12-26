# Little Lunchbox: plan to finish

26 December 2026. Nothing here is live. The first redesigned screen is on the local branch `redesign-weekly-menu`.

## What "finished" means

- Anyone can open the app and plan a week at once, with no login page.
- Signing in is optional, takes one button, and never loses a kitchen.
- Recipe ideas by cuisine, each with a reason, a credit and a link. One press adds the dish and its groceries.
- All four screens are easy to use on a phone, with a keyboard and with a screen reader.
- The bugs below are fixed, the tests pass and the README is true.

## What I found

| | Finding | How I know |
|---|---|---|
| **Urgent** | If loading fails once, the app can save an empty kitchen over the saved one. | Made it happen on a local copy |
| **Before Cloudflare's login is removed** | The app trusts a login note without checking it is real. With no login page in front, a stranger could open or change someone's kitchen. | Made it happen on a local copy |
| Bug | "Complete meal" dishes, such as pho, are never put in the week. | Ran the planner |
| Bug | The Leftovers screen can name the wrong cooking day. | Ran the same steps |
| Bug | The plan has no date, so last week's menu shows again on Monday as if it were new. | Read the code |
| Missing | A dish cannot be edited. Removing one remixes the whole week without asking. | Read the code |
| Old design | On a phone the menu had to be scrolled sideways, and the Add a dish form ran off the screen. Both are fixed on the branch. | Looked at every screen |
| Small print | The three other screens still have text under 12 px and small buttons. | Measured |

The app builds. Its 3 old tests pass, and so do 4 new ones. The type check has 3 old errors about Cloudflare settings.

## The order

1. **Make saving safe.** Never save before a load has worked. Refuse to save over a newer copy. Keep the previous copy.
2. **Finish the design.** Kitchen, groceries and leftovers in the new style, with the bugs above fixed.
3. **Sign-in.** Add Google sign-in and real checks in the code first. Test old kitchens on a local copy. Only then remove Cloudflare's login page.
4. **Recipes.** Ideas by cuisine, then "paste a link".
5. **Tidy and go live.** Update the README. Remove unused files, after a yes: `app/chatgpt-auth.ts`, `examples/` and three starter icons. `.openai/` stays, because the build uses it.

## Decisions for Adelynn

**1. Is the new weekly menu the right direction?** I recommend yes: today first, and each meal drawn as a lunchbox. White boxes are cooked today, blue ones are leftovers.

**2. How should people sign in?** I recommend an optional "Continue with Google" button.
- It gives us a checked email address, so an old kitchen can be found again. Google only vouches for Gmail and Google Workspace addresses, so any other address needs an extra check.
- Email links: Cloudflare's free plan can only send to addresses you have verified yourself, so this would cost money.
- Passkeys (fingerprint or face): safe and free, but they do not prove an email address, so they cannot find an old kitchen.
- If this browser and the account both have a kitchen, the app asks: keep both together, use the saved one, or use this one. It keeps a backup whichever is chosen.

**3. Where should recipes come from?** I recommend about 60 hand-picked recipes from the Wikibooks Cookbook, plus "paste a link" for everything else.
- Wikibooks is free to reuse, also in a public app, with credit and the same licence on the recipe text. It is uneven: 123 Italian and 149 Indian pages, but only 15 Vietnamese and 8 Korean. Amounts need checking by hand.
- "Paste a link" copies the name and ingredients and links to the site for the steps. It does not copy photos or steps.
- TheMealDB has tidier data and photos, and 27 Vietnamese meals. It asks public apps to pay £10 once, so it is only an option if you want to pay.
- Spoonacular forbids storing ingredients, which our grocery list needs. Edamam starts at $9 a month.

**4. May I do step 1 first and put it live by itself?** I recommend yes, because it protects the kitchen you have now.

## What only Adelynn can do

- Say which kind of address you use on the Cloudflare page now: Gmail or another kind. No need to share the address.
- Later: create a free Google sign-in ID, about ten clicks. I will write the steps.
- Later: say yes to each push, each release and the Cloudflare change.

## Pages I read

- Sign-in: [Google: checking a sign-in](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), [Google: getting an ID](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), [Cloudflare: checking its login note](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Cloudflare email prices](https://developers.cloudflare.com/email-service/platform/pricing/), [About passkeys](https://passkeys.dev/docs/intro/what-are-passkeys/)
- Recipes: [Wikibooks copyright](https://en.wikibooks.org/wiki/Wikibooks:Copyrights) and its page counts, TheMealDB [terms](https://www.themealdb.com/terms_of_use.php) and [guide](https://www.themealdb.com/documentation), Spoonacular [terms](https://spoonacular.com/food-api/terms) and [prices](https://spoonacular.com/food-api/pricing), [Edamam](https://developer.edamam.com/edamam-recipe-api), [US Copyright Office on recipes](https://www.copyright.gov/help/faq/faq-protect.html)
