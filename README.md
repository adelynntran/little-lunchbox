# Little Lunchbox

A small, hand-painted app that answers "what are we eating?" for the whole week.
Save the dishes you like, mix them into a week, and it writes the grocery list
and keeps track of leftovers. In English and Vietnamese.

![A walkthrough of the app: saving a recipe, mixing a week, ticking off groceries and switching to Vietnamese](docs/pictures/walkthrough.webp)

## Why I created it

Because I've been ordering takeout way too much, and I suck at thinking what to
eat haha.

## What it does

- **My kitchen:** keep the dishes you already cook, or swipe through recipe ideas
- **This week:** mix breakfast, lunch and dinner, and swap any meal you don't feel like
- **Grocery list:** everything for the week added up, minus what you have at home
- **Leftovers:** what's in the fridge, and what to eat first
- **Sharing:** send a friend a dish with a 6-character code that works for 24 hours
- **Your phone:** put it on your home screen and it opens like an app (iPhone: Safari,
  Share, Add to Home Screen. Android: Chrome, three dots, Install)

![Today, the week, the grocery list and the leftovers](docs/pictures/screens-en.webp)

![The same four screens in Vietnamese](docs/pictures/screens-vi.webp)

## Try it

https://little-lunchbox.adelynn-tr.workers.dev/

It's just for me and a few friends, so you can only sign in if you're on the
guest list.

## Run it on your computer

You need Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open the address it shows. Add `?sample` to the end to look around with
made-up dishes. To check a finished build, run `npm test`.

## Good to know

- Each person has their own private kitchen, saved online once they sign in. On
  your own computer, it stays in the browser.
- All words, in both languages, are in [app/words.ts](app/words.ts).
- How sign-in and backups work: [docs/SAFETY.md](docs/SAFETY.md)
- Recipe ideas and food photos come from [TheMealDB](https://www.themealdb.com/).

Made with React, TypeScript, vinext and Cloudflare Workers.
