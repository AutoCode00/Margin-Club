# Margin Club

Read together, one margin note per chapter. Write yours to open everyone else's. AI finds three good questions in the notes, and the finished book goes on the club's shelf on BOT Chain.

| | |
|---|---|
| Contract (BOT Chain mainnet, 677) | _not deployed yet: paste the address here_ |
| Explorer | `https://scan.botchain.ai/address/<ADDRESS>` |
| Site | _not published yet_ |
| Sample club, no wallet | `/c/sample` |

## What's here

- `contracts/`: `MarginClub.sol`. No owner, tokens or payments. Tests run on Hardhat.
- `web/`: the site and the app. React, Vite, GSAP and Rive.
- `worker/`: a Cloudflare Worker that turns a club's notes into three questions.

## Run it

Needs Node 22.

```sh
cd contracts && npm ci && npm test
cd ../web && npm ci && npm run dev
```

The site works before the contract is deployed. Clubs stay closed and the sample club works in full.

## Put it live

**1. Contract.** In `web/`, run `npm run deploy`. A local page opens and MetaMask signs the deployment, so no private key goes in a file. Rehearse on the testnet, then choose mainnet. The page shows the cost before anything is sent. It takes about 2.15 million gas. BOT Chain's price moved between 20 and 80 gwei on 28 December 2026, so expect 0.04 to 0.17 BOT. A full-length note costs 0.01 to 0.03 BOT.

**2. Address.** Paste it in three places:
- `CONTRACT` in `web/src/config.ts` (footer, explorer links and app all read this)
- `CONTRACT` in `worker/wrangler.jsonc`
- the table at the top of this file

To verify the source on the explorer: Solidity 0.8.28, optimizer on with 200 runs, via IR on, EVM version `paris`, one file, no constructor arguments.

**3. Worker.** Set `ALLOWED_ORIGINS` in `worker/wrangler.jsonc` to the site's origin, such as `https://example.com`. Then:

```sh
cd worker && npm ci
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy
```

Paste the Worker's URL into `WORKER` in `web/src/config.ts`. Until then, "Meet up" shows the three notes people reacted to most.

**4. Site.** On GitHub, choose Settings → Pages → Source: GitHub Actions, then push to `main`. `.github/workflows/site.yml` tests the contract, then builds and publishes. Set a custom domain on the same settings page and run the workflow again.

## Good to know

- **Sealed notes are sealed on the site only.** Everything on a public chain can be read by anyone. The app says so before you join and never puts a sealed note's text in the page.
- **Hiding a note** hides it on the site. It stays on the chain.
- **"I'm just reading along"** is remembered in your browser. The chain doesn't know about it.
- **The Worker reads notes from the chain itself.** It takes a club number and chapter numbers, never text, so it can't be used as a free AI proxy. It sends the AI nicknames, notes, chapter numbers and reaction counts, and leaves out wallet addresses.
- **Questions are cached by their notes** for a week. Cloudflare's cache does nothing on `*.workers.dev`, so give the Worker a custom domain to save on repeat questions.
- **The AI model** is `claude-opus-5-6`, which needs an Anthropic organization with 30-day data retention. If a request is declined by its safety checks, Anthropic's default fallback model is tried.
- **Links to clubs** open through GitHub Pages' 404 page. They work for people, but some link previews may skip them.
- **GSAP and Rive** load no code from other servers. Fern is drawn and rigged in `web/rive/build-fern.mjs`; `npm run fern` rebuilds `fern.riv`.

## Differences from the PRD

- A club closes itself when every member has written a closing line. Closing stops new members only, so slow readers can still write.
- Length limits are counted in characters on the site and as bytes in the contract (four per character), so every alphabet gets the full 280.
- `hideNote` can also show a note again.
- The contract has a few extra read functions, so the site needs no indexer.

## Pictures

Paintings are from The Metropolitan Museum of Art's Open Access collection (CC0). They're listed with links on the site's privacy page. Everything else is drawn in code, apart from the BOT Chain logo, which belongs to BOT Chain.
