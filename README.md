# Alopecia Diagnostic Tool

A dermatopathology decision support tool for alopecia diagnosis. Built with Next.js and deployable on Vercel.

## Project Structure

```
/
├── app/
│   ├── layout.tsx        # Root layout with metadata
│   ├── page.tsx          # Entry point — renders AlopeciaApp
│   └── globals.css       # CSS reset
├── components/
│   └── AlopeciaApp.tsx   # Main application component
├── package.json
├── next.config.ts
├── tsconfig.json
├── eslint.config.mjs
└── .gitignore
```

## Extending the App

All clinical logic lives in `components/AlopeciaApp.tsx` in clearly marked config sections at the top of the file.

**Add a diagnosis:**
```ts
// In the DIAGNOSES object
NEW_DIAGNOSIS: { id: "NEW_DIAGNOSIS", label: "New Diagnosis Name", scarring: true },
```

**Add a clue:**
```ts
// In the CLUES array
{ id: "new_clue", label: "New histological finding", supports: ["NEW_DIAGNOSIS"] },
```

**Add an infiltrate branch:**
```ts
// In INFILTRATE_RULES
mixed: ["DISSECTING", "FOLLICULITIS_D", "NEW_DIAGNOSIS"],
```

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying to Vercel

### Option A — Via GitHub (recommended)

1. Push this project to a GitHub repository
2. Go to [vercel.com](https://vercel.com) and click **Add New Project**
3. Import your GitHub repository
4. Leave all settings as defaults — Vercel auto-detects Next.js
5. Click **Deploy**

Every subsequent push to `main` will trigger an automatic redeploy.

### Option B — Via Vercel CLI

```bash
npm install -g vercel
vercel
```

Follow the prompts. Run `vercel --prod` to deploy to production.

## Requirements

- Node.js >= 20.9.0
- npm >= 10
