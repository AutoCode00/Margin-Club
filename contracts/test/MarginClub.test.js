const { expect } = require('chai');
const { ethers } = require('hardhat');

const fails = async (p, name) => {
  try { await p; } catch (e) {
    // Compare the raw revert data, so the check doesn't depend on Hardhat's error text.
    const data = e.data ?? e.error?.data ?? e.info?.error?.data;
    const raw = typeof data === 'string' ? data : data?.data;
    if (raw) { expect(raw.slice(0, 10), e.message).to.equal(ethers.id(`${name}()`).slice(0, 10)); return; }
    expect(e.message).to.include(name); return;
  }
  throw new Error(`expected ${name}`);
};

describe('MarginClub', () => {
  let c, ana, ben, cy, rest;
  const start = (as, over = {}) => {
    const o = { title: 'The Yellow Wallpaper', chapters: 3, pace: 1, name: 'Ana', ink: 0, ...over };
    return c.connect(as).start(o.title, 'Charlotte Perkins Gilman', 'OL1W', o.chapters, 1767225600, o.pace, o.name, o.ink);
  };
  beforeEach(async () => {
    [ana, ben, cy, ...rest] = await ethers.getSigners();
    c = await (await ethers.getContractFactory('MarginClub')).deploy();
  });

  it('starts a club with the starter as first member', async () => {
    await start(ana);
    const club = await c.getClub(0);
    expect(club.starter).to.equal(ana.address);
    expect(club.members).to.equal(1n);
    expect((await c.membersOf(0)).members[0].name).to.equal('Ana');
    expect((await c.clubsOf(ana.address)).map(Number)).to.eql([0]);
  });

  it('rejects bad starts', async () => {
    await fails(start(ana, { chapters: 0 }), 'NoSuchChapter');
    await fails(start(ana, { chapters: 41 }), 'NoSuchChapter');
    await fails(start(ana, { pace: 0 }), 'BadPace');
    await fails(start(ana, { title: '' }), 'BadLength');
    await fails(start(ana, { name: '' }), 'BadLength');
    await fails(start(ana, { ink: 6 }), 'BadInk');
  });

  it('runs the whole book with three wallets', async () => {
    await start(ana);
    await c.connect(ben).join(0, 'Ben', 1);
    await c.connect(cy).join(0, 'Cy', 2);
    await fails(c.connect(ben).join(0, 'Ben', 1), 'AlreadyJoined');
    for (const [w, t] of [[ana, 'one'], [ben, 'two'], [cy, 'three']]) await c.connect(w).leaveNote(0, 1, t, 4);
    await fails(c.connect(ana).leaveNote(0, 1, 'again', 0), 'AlreadyWrote');
    expect((await c.notesOf(0, 1)).map((n) => n.text)).to.eql(['one', 'two', 'three']);

    await c.connect(ana).react(0, 1, 1, true);
    await c.connect(cy).react(0, 1, 1, false);
    await fails(c.connect(ana).react(0, 1, 1, false), 'AlreadyReacted');
    await fails(c.connect(ana).react(0, 1, 0, true), 'OwnNote');
    await fails(c.connect(ana).react(0, 1, 9, true), 'NoSuchNote');
    const n = (await c.notesOf(0, 1))[1];
    expect([n.same, n.newView]).to.eql([1n, 1n]);
    expect(await c.reactedOf(0, 1, ana.address)).to.eql([false, true, false]);

    await fails(c.connect(ana).finish(0, 'done'), 'LastChapterNeedsANote');
    for (const w of [ana, ben, cy]) await c.connect(w).leaveNote(0, 3, 'last', 0);
    await c.connect(ana).finish(0, 'I looked at my own walls.');
    await fails(c.connect(ana).finish(0, 'twice'), 'AlreadyFinished');
    expect((await c.getClub(0)).closed).to.equal(false);
    expect((await c.finishedClubs(0, 10)).ids.map(Number)).to.eql([0]);
    await c.connect(ben).finish(0, 'b');
    await c.connect(cy).finish(0, 'c');
    expect((await c.getClub(0)).closed).to.equal(true);
    expect((await c.stats()).map(Number)).to.eql([1, 6, 1]);
    expect((await c.noteCounts(0)).map(Number)).to.eql([3, 0, 3]);
    expect((await c.membersOf(0)).members.map((m) => Number(m.furthest))).to.eql([3, 3, 3]);
  });

  it('keeps strangers and bad chapters out', async () => {
    await start(ana);
    await fails(c.connect(ben).leaveNote(0, 1, 'hi', 0), 'NotAMember');
    await fails(c.connect(ana).leaveNote(0, 0, 'hi', 0), 'NoSuchChapter');
    await fails(c.connect(ana).leaveNote(0, 4, 'hi', 0), 'NoSuchChapter');
    await fails(c.connect(ana).leaveNote(7, 1, 'hi', 0), 'NoSuchClub');
    await fails(c.connect(ana).leaveNote(0, 1, '', 0), 'BadLength');
    await fails(c.getClub(3), 'NoSuchClub');
  });

  it('fits 280 characters in four-byte scripts, and no more', async () => {
    await start(ana);
    await c.connect(ana).leaveNote(0, 1, '𝄞'.repeat(280), 0);
    await fails(c.connect(ana).leaveNote(0, 2, '𝄞'.repeat(280) + 'a', 0), 'BadLength');
  });

  it('lets only the starter hide or close; late members still finish', async () => {
    await start(ana);
    await c.connect(ben).join(0, 'Ben', 1);
    await c.connect(ben).leaveNote(0, 1, 'rude', 0);
    await fails(c.connect(ben).hideNote(0, 1, 0, true), 'NotTheStarter');
    await c.connect(ana).hideNote(0, 1, 0, true);
    expect((await c.notesOf(0, 1))[0].hidden).to.equal(true);
    await fails(c.connect(ana).react(0, 1, 0, true), 'NoSuchNote');
    await fails(c.connect(ben).closeClub(0), 'NotTheStarter');
    await c.connect(ana).closeClub(0);
    await fails(c.connect(cy).join(0, 'Cy', 2), 'ClubIsClosed');
    await c.connect(ben).leaveNote(0, 3, 'late', 0);
    await c.connect(ben).finish(0, 'late but here');
  });

  it('stops at 30 members', async () => {
    await start(ana);
    const crowd = [];
    for (let i = 0; i < 30; i++) {
      const w = ethers.Wallet.createRandom().connect(ethers.provider);
      await ana.sendTransaction({ to: w.address, value: ethers.parseEther('1') });
      crowd.push(w);
    }
    for (let i = 0; i < 29; i++) await c.connect(crowd[i]).join(0, `M${i}`, i % 6);
    await fails(c.connect(crowd[29]).join(0, 'late', 0), 'ClubIsFull');
  });

  it('pages newest first', async () => {
    for (const t of ['a', 'b', 'c']) await start(ana, { title: t });
    expect((await c.latest(0, 2)).page.map((x) => x.title)).to.eql(['c', 'b']);
    expect((await c.latest(2, 9)).page.map((x) => x.title)).to.eql(['a']);
    expect((await c.latest(5, 9)).ids.length).to.equal(0);
  });

  it('stays affordable', async () => {
    const gas = async (tx) => Number((await (await tx).wait()).gasUsed);
    const g = { start: await gas(start(ana)), join: await gas(c.connect(ben).join(0, 'Ben', 1)),
      note280: await gas(c.connect(ana).leaveNote(0, 1, 'a'.repeat(280), 12)),
      react: await gas(c.connect(ben).react(0, 1, 0, true)) };
    console.log('      gas', g);
    expect(g.note280).to.be.below(500000);
  });
});
