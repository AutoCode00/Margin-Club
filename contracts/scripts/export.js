// Writes ABI + bytecode where the site, the deploy page and the Worker read them.
const fs = require('fs'), path = require('path');
const a = require('../artifacts/contracts/MarginClub.sol/MarginClub.json');
for (const d of ['../../web/src/chain', '../../web/src/deploy', '../../worker/src']) fs.mkdirSync(path.join(__dirname, d), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../../web/src/chain/abi.json'), JSON.stringify(a.abi));
fs.writeFileSync(path.join(__dirname, '../../worker/src/abi.json'), JSON.stringify(a.abi.filter((x) => ['getClub', 'membersOf', 'notesOf'].includes(x.name))));
fs.writeFileSync(path.join(__dirname, '../../web/src/deploy/bytecode.json'), JSON.stringify({ bytecode: a.bytecode }));
console.log('bytecode bytes', a.deployedBytecode.length / 2 - 1);
