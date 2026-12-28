/** The one place to paste the mainnet address after deploying. Everything reads it from here. */
export const CONTRACT: string = import.meta.env.VITE_CONTRACT ?? '';

/** URL of the deployed Cloudflare Worker, without a trailing slash. */
export const WORKER: string = import.meta.env.VITE_WORKER ?? '';

export const CHAIN = {
  id: 677,
  hex: '0x2a5',
  name: 'BOT Chain',
  rpc: import.meta.env.VITE_RPC ?? 'https://rpc.botchain.ai',
  explorer: 'https://scan.botchain.ai',
  currency: { name: 'BOT', symbol: 'BOT', decimals: 18 },
};

export const LINKS = {
  chain: 'https://botchain.ai',
  docs: 'https://dev-docs.botchain.ai/docs/intro',
  faucet: 'https://faucet.botchain.ai/basic',
  telegram: 'https://t.me/BOTChainNetwork',
  metamask: 'https://metamask.io/download/',
  contract: CONTRACT ? `${CHAIN.explorer}/address/${CONTRACT}` : CHAIN.explorer,
};

export const LIMITS = { chapters: 40, members: 30, note: 280, closing: 140, name: 24, title: 120, author: 80, quoteWords: 20 };

export const INKS = [
  { name: 'Olive', hex: '#5B6F00' },
  { name: 'Plum', hex: '#7A3B69' },
  { name: 'Blue', hex: '#2F5D8C' },
  { name: 'Rust', hex: '#B4532A' },
  { name: 'Pine', hex: '#1F6A5B' },
  { name: 'Umber', hex: '#7A5A14' },
];
export const ink = (i: number) => INKS[i]?.hex ?? INKS[0].hex;
