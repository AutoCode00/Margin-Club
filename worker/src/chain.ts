import { Interface } from 'ethers';
import abi from './abi.json';

const iface = new Interface(abi);

export interface MarginNote { n: number; chapter: number; index: number; name: string; text: string; page: number; same: number; newView: number }

async function call(rpc: string, to: string, fn: string, args: unknown[]) {
  const res = await fetch(rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data: iface.encodeFunctionData(fn, args) }, 'latest'] }),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json()) as { result?: string; error?: { message: string } };
  if (!json.result || json.result === '0x') throw new Error(json.error?.message ?? 'empty response from the chain');
  return iface.decodeFunctionResult(fn, json.result);
}

/** Reads the notes straight from the contract, so the Worker can never be used
 *  as an open text box to the model, and wallet addresses never leave this file. */
export async function readNotes(rpc: string, contract: string, club: number, chapters: number[]) {
  const [[info], members, ...lists] = await Promise.all([
    call(rpc, contract, 'getClub', [club]),
    call(rpc, contract, 'membersOf', [club]),
    ...chapters.map((ch) => call(rpc, contract, 'notesOf', [club, ch])),
  ]);
  const names = new Map<string, string>();
  members.who.forEach((a: string, i: number) => names.set(a.toLowerCase(), members.members[i].name));
  const notes: MarginNote[] = [];
  lists.forEach((r, i) => r[0].forEach((x: any, index: number) => {
    if (x.hidden) return;
    notes.push({ n: notes.length + 1, chapter: chapters[i], index, name: names.get(x.by.toLowerCase()) ?? 'A reader', text: x.text, page: Number(x.page), same: Number(x.same), newView: Number(x.newView) });
  }));
  return { title: info.title as string, notes };
}
