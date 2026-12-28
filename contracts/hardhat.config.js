require('@nomicfoundation/hardhat-ethers');
// evmVersion "paris": no PUSH0, so the bytecode runs whatever fork the chain is on.
module.exports = {
  solidity: { version: '0.8.28', settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: 'paris' } },
  networks: { hardhat: { chainId: 677, mining: { auto: true } } },
};
