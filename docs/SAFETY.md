# Keeping Little Lunchbox safe

Short recipes for Adelynn. Button names come from Cloudflare's guides of December 2026.

`FRIEND` stands for a person's exact Google address. Never write real addresses in this project: anyone can read it.

## Add a friend

1. Cloudflare > **Zero Trust** > **Access controls** > **Policies** > **Friends** > **Edit**.
2. Under **Include**, next to **Emails**, add FRIEND. Never add "Everyone" or "Login Methods": those let strangers in.
3. **Save**, then send them the link and the note below.

> Little Lunchbox saves your email address, dishes, week plan and grocery list. Adelynn runs it and could see them, so please don't put anything private in your notes. Tell Adelynn if you lose your phone or want everything deleted.

## Remove a friend

Do it in this order. The other way round, they could sign straight back in.

1. Take FRIEND off the **Friends** list and **Save**.
2. **Zero Trust** > **Team & Resources** > **Users** > tick FRIEND > **Action** > **Revoke**. This ends the sign-ins they still have.

## A lost phone

1. The owner of the phone first signs that phone out: <https://myaccount.google.com/device-activity>. Otherwise it can walk back in through Google.
2. Then **Revoke** them as above. They stay on the list and can sign in again on a new phone.

## Bring back a kitchen

The app keeps the first copy of each day for 30 days. Ask Claude to do this, with a yes from Adelynn first. It changes one kitchen only.

See which days there are:

```sql
SELECT day, length(dishes_json) FROM app_state_backup WHERE owner = 'FRIEND' ORDER BY day DESC;
```

Bring one back:

```sql
UPDATE app_state SET
  (dishes_json, plan_json, pantry_items_json, checked_items_json, seed) =
    (SELECT dishes_json, plan_json, pantry_items_json, checked_items_json, seed
     FROM app_state_backup WHERE owner = 'FRIEND' AND day = 'YYYY-MM-DD'),
  revision = revision + 1
WHERE owner = 'FRIEND'
  AND EXISTS (SELECT 1 FROM app_state_backup WHERE owner = 'FRIEND' AND day = 'YYYY-MM-DD');
```

Cloudflare can also turn the whole database back to any minute of the last 7 days ("Time Travel"). That changes everyone's kitchen, so it is only for when everything is broken.

A copy kept outside Cloudflare holds friends' addresses. Never put it in this project folder.

## Delete everything about a friend

Remove them first, then:

```sql
DELETE FROM app_state WHERE owner = 'FRIEND';
DELETE FROM app_state_backup WHERE owner = 'FRIEND';
DELETE FROM share_tries WHERE owner IN ('FRIEND', 'making codes: FRIEND');
```

Dishes they shared carry no name. They stop working after 24 hours and are cleared about a week later, the next time anyone uses a code. Cloudflare's own 7-day history keeps the rest for up to a week longer.

## How the app checks who you are

Cloudflare gives every signed-in visitor a signed note. `worker/login.ts` checks the signature, that the note is for this app and that it has not run out, and takes the address only from inside it. Only `/app-icon/*` opens without a login, because iPhones fetch the icon without one. Never make `/*` public.

If the Little Lunchbox application in Cloudflare is ever deleted and made again, its tag changes. Put the new one in `vite.config.ts` under `POLICY_AUD`, or nobody can open a kitchen.

Sources: [removing people and sessions](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/), [checking the note](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
