import { BrowserProvider, type Signer } from 'ethers';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TxError } from '../chain/contract';
import { CHAIN } from '../config';
import { keep, recall } from './memory';

type Eth = { request(a: { method: string; params?: unknown[] }): Promise<any>; on?(e: string, f: (x: any) => void): void; removeListener?(e: string, f: (x: any) => void): void; isMetaMask?: boolean };

/** Several wallets can fight over window.ethereum. EIP-6963 lets us ask for MetaMask by name. */
let found: Eth | null = null;
addEventListener('eip6963:announceProvider', (e: any) => { if (e.detail?.info?.rdns === 'io.metamask') found = e.detail.provider; });
dispatchEvent(new Event('eip6963:requestProvider'));
const eth = (): Eth | null => found ?? (window as any).ethereum ?? null;

interface Wallet { address: string; wrongNetwork: boolean; available: boolean; busy: boolean; error: string; connect(): Promise<string>; switchChain(): Promise<void>; disconnect(): void; signer(): Promise<Signer>; clearError(): void }
const Ctx = createContext<Wallet>(null!);
export const useWallet = () => useContext(Ctx);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState('');
  const [chain, setChain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [available, setAvailable] = useState(!!eth());
  const addr = useRef(''); addr.current = address;

  useEffect(() => {
    let e: Eth | null = null;
    const accounts = (a: string[]) => { if (recall('connected', false)) setAddress(a[0] ?? ''); };
    const chainChanged = (c: string) => setChain(String(c).toLowerCase());
    const attach = async () => {
      if (e || !(e = eth())) return;
      setAvailable(true);
      e.on?.('accountsChanged', accounts); e.on?.('chainChanged', chainChanged);
      if (recall('connected', false)) try { accounts(await e.request({ method: 'eth_accounts' })); chainChanged(await e.request({ method: 'eth_chainId' })); } catch { /* locked */ }
    };
    void attach();
    const later = setTimeout(attach, 800); // MetaMask on phones injects late
    return () => { clearTimeout(later); e?.removeListener?.('accountsChanged', accounts); e?.removeListener?.('chainChanged', chainChanged); };
  }, []);

  const switchChain = useCallback(async () => {
    const e = eth(); if (!e) return;
    try { await e.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN.hex }] }); }
    catch (x: any) {
      const code = x?.code ?? x?.data?.originalError?.code;
      if (code === 4001) throw new TxError('Margin Club lives on BOT Chain. Switch networks to go on.', true);
      // 4902 means unknown chain; some wallets report it differently, so adding is the general fallback.
      await e.request({ method: 'wallet_addEthereumChain', params: [{ chainId: CHAIN.hex, chainName: CHAIN.name, nativeCurrency: CHAIN.currency, rpcUrls: [CHAIN.rpc], blockExplorerUrls: [CHAIN.explorer] }] });
    }
    const now = String(await e.request({ method: 'eth_chainId' })).toLowerCase();
    setChain(now);
    if (now !== CHAIN.hex) throw new TxError('Your wallet is still on another network. Switch to BOT Chain.');
  }, []);

  const connect = useCallback(async () => {
    const e = eth(); if (!e) { setError('install'); throw new TxError('MetaMask isn’t installed in this browser.'); }
    setBusy(true); setError('');
    try {
      const [a] = await e.request({ method: 'eth_requestAccounts' });
      keep('connected', true); setAddress(a ?? '');
      const c = String(await e.request({ method: 'eth_chainId' })).toLowerCase(); setChain(c);
      if (c !== CHAIN.hex) await switchChain();
      return a as string;
    } catch (x: any) {
      const m = x instanceof TxError ? x.message : x?.code === 4001 ? 'You closed the wallet request.' : x?.code === -32002 ? 'MetaMask already has a request open. Have a look there.' : 'The wallet didn’t answer. Try again.';
      setError(m); throw new TxError(m, x?.code === 4001);
    } finally { setBusy(false); }
  }, [switchChain]);

  const signer = useCallback(async () => {
    const e = eth(); if (!e || !addr.current) await connect(); else if (String(await e.request({ method: 'eth_chainId' })).toLowerCase() !== CHAIN.hex) await switchChain();
    return new BrowserProvider(eth() as any, 'any').getSigner();
  }, [connect, switchChain]);

  const value = useMemo<Wallet>(() => ({
    address, available, busy, error, connect, switchChain, signer, wrongNetwork: !!address && !!chain && chain !== CHAIN.hex,
    disconnect: () => { keep('connected', null); setAddress(''); }, clearError: () => setError(''),
  }), [address, available, busy, error, chain, connect, switchChain, signer]);
  return <Ctx value={value}>{children}</Ctx>;
}
