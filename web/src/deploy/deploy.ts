/** Deploys MarginClub from your own MetaMask, so a private key never sits in a file. */
import '@fontsource/besley/400.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '../styles.css';
import { BrowserProvider, Contract, ContractFactory, JsonRpcProvider, formatEther } from 'ethers';
import abi from '../chain/abi.json';
import { bytecode } from './bytecode.json';

const NETS = {
  test: { id: 968, name: 'BOT Chain Testnet', rpc: 'https://rpc.bohr.life', explorer: 'https://scan.bohr.life' },
  main: { id: 677, name: 'BOT Chain', rpc: import.meta.env.VITE_RPC ?? 'https://rpc.botchain.ai', explorer: 'https://scan.botchain.ai' },
};
let net: keyof typeof NETS = 'test';
const root = document.getElementById('deploy')!;
root.innerHTML = `<main class="prose wrap" style="max-width:760px"><h1>Put it on BOT Chain</h1>
<p>MetaMask signs this, so no private key is stored anywhere. Rehearse on the testnet first, then choose mainnet.</p>
<fieldset style="border:0;padding:0;margin:28px 0;display:grid;gap:12px"><legend class="hint">Network</legend>
<label><input type="radio" name="n" value="test" checked> Testnet (968), free BOT from the faucet</label>
<label><input type="radio" name="n" value="main"> Mainnet (677), real BOT. A contract can’t be edited or removed afterwards.</label></fieldset>
<button class="pill pill-olive pill-big" id="go">Connect and check the cost</button>
<div id="out" aria-live="polite" style="margin-top:28px;display:grid;gap:12px"></div></main>`;
const go = document.getElementById('go') as HTMLButtonElement, out = document.getElementById('out')!;
const say = (text: string, code = false) => { const el = document.createElement(code ? 'pre' : 'p'); el.textContent = text; if (code) el.style.cssText = 'background:#f7f7f2;padding:16px;border-radius:12px;overflow:auto;user-select:all;font-size:14px'; out.append(el); };
const factory = () => new ContractFactory(abi, bytecode);
let ready: BrowserProvider | null = null;
const reset = () => { ready = null; go.disabled = false; go.textContent = 'Connect and check the cost'; };
root.querySelectorAll<HTMLInputElement>('[name=n]').forEach((r) => r.addEventListener('change', () => { net = r.value as keyof typeof NETS; out.replaceChildren(); reset(); }));

async function check() {
  const eth = (window as any).ethereum, n = NETS[net];
  if (!eth) throw new Error('MetaMask isn’t in this browser.');
  const [from] = await eth.request({ method: 'eth_requestAccounts' });
  const chainId = '0x' + n.id.toString(16);
  try { await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] }); } catch (e: any) {
    if (e?.code === 4001) throw e;
    await eth.request({ method: 'wallet_addEthereumChain', params: [{ chainId, chainName: n.name, nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 }, rpcUrls: [n.rpc], blockExplorerUrls: [n.explorer] }] });
  }
  const p = new BrowserProvider(eth, 'any');
  const [balance, fee, gas] = await Promise.all([p.getBalance(from), p.getFeeData(), p.estimateGas({ from, ...(await factory().getDeployTransaction()) })]);
  const cost = gas * (fee.gasPrice ?? 0n);
  say(`${n.name}, from ${from}`); say(`About ${formatEther(cost)} BOT for gas. This wallet holds ${formatEther(balance)} BOT.`);
  if (balance < cost) throw new Error('That isn’t enough BOT. Top the wallet up and check again.');
  ready = p; go.textContent = `Deploy to ${net === 'main' ? 'mainnet' : 'testnet'}`;
}

async function deploy(p: BrowserProvider) {
  const n = NETS[net];
  if (Number((await p.getNetwork()).chainId) !== n.id) { reset(); throw new Error('The wallet changed network. Check again.'); }
  const c = await new ContractFactory(abi, bytecode, await p.getSigner()).deploy();
  say(`Sent: ${c.deploymentTransaction()!.hash}`);
  await c.waitForDeployment();
  const address = await c.getAddress();
  // Ask the public RPC rather than the wallet: this is what readers' browsers will do.
  const seen = new Contract(address, abi, new JsonRpcProvider(n.rpc, n.id, { staticNetwork: true }));
  let answers = false;
  for (let i = 0; i < 10 && !answers; i++) { try { answers = (await seen.stats())[0] === 0n; } catch { await new Promise((r) => setTimeout(r, 1500)); } }
  say(answers ? 'It’s live and answering on the public RPC.' : 'Deployed, but the public RPC hasn’t answered yet. Look on the explorer before using it.');
  say(`${n.explorer}/address/${address}`, true);
  if (net === 'main') { say('Paste it in two places. web/src/config.ts:'); say(`export const CONTRACT: string = import.meta.env.VITE_CONTRACT ?? '${address}';`, true); say('worker/wrangler.jsonc:'); say(`"CONTRACT": "${address}",`, true); }
  else say('That was the rehearsal. Choose mainnet above when you’re happy.');
  go.textContent = 'Done'; go.disabled = true; ready = null;
}
go.addEventListener('click', async () => {
  go.disabled = true;
  try { if (ready) return void (await deploy(ready)); out.replaceChildren(); await check(); go.disabled = false; }
  catch (e: any) { say(e?.code === 4001 || e?.code === 'ACTION_REJECTED' ? 'You closed the wallet request. Nothing was sent.' : e?.shortMessage ?? e?.message ?? 'Something went wrong.'); go.disabled = false; }
});
