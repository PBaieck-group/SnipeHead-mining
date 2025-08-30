# SnipeHead Mining Decentralized

## Contract Addresses
- **SnipeHead**: `0x7E5A488756c3FEe54248f97a36dF5B0e9cf27d8d` - Main
- **SnipeHeadMining**: `0xF5e97b7167Fa1618965f36C08f1263b722FE60Ea` - Mainnet
- **SnipeHeadMining**: `0x9404f213638f94169F0a6180224E4717CDE6C246` - Testnet

**SnipeHead Mining Fallback**: https://ipfs.io/ipfs/bafkreiasesrdgmhx77v2k5lcwbzs4wxd3a5flnu775xzxjcipb37mthgt4/

**bafkreiasesrdgmhx77v2k5lcwbzs4wxd3a5flnu775xzxjcipb37mthgt4** 

## Overview

**SnipeHead Mining Decentralized** is a smart contract-based staking (mining) system for the **SnipeHead (SHD)** token on the **PulseChain blockchain**. Users can "mine" by depositing SHD tokens into the contract, earning rewards in additional SHD tokens over time based on a fixed reward rate. 

The system is designed to be decentralized, secure, and non-reentrant, leveraging OpenZeppelin libraries for ERC20 handling and permit-based approvals.

The SHD token is an **ERC20 token** with a total supply of **21,000,000,000 tokens**. The mining contract allows users to stake their SHD tokens, accumulate rewards proportional to their staked amount and the time staked, and withdraw (unmine) at any time while claiming accrued rewards.

### Key Features:
- **Staking (Mining)**: Deposit SHD tokens using **EIP-2612 permit** for gas-efficient, approval-free transactions.
- **Rewards**: Earn SHD rewards at a fixed rate of approximately `0.000000031771820820 SHD` per block per staked SHD.
- **Unstaking (Unmining)**: Withdraw staked tokens and claim rewards anytime.
- **Claim Rewards**: Harvest rewards without unstaking.
- **Security**: Uses **ReentrancyGuard** to prevent attacks, and **SafeERC20** for secure token transfers.
- **Deployment**: Optimized for **PulseChain**, a high-performance Ethereum fork.

Visit the official portal: [https://www.snipehead.xyz](https://www.snipehead.xyz)

## Smart Contracts

- **SnipeHead.sol**: The ERC20 token contract for SHD, including permit support.
- **SnipeheadMiningDecentralized.sol**: The core mining/staking contract where users deposit SHD to earn rewards.
- **MaliciousContract.sol**: A test contract for simulating reentrancy attacks during development.

## Reward Mechanism

Rewards are calculated using the formula:

```plaintext
Reward per block = (blocks elapsed) × rewardRate × totalMined / 1e18
User's share = (user's minedAmount × accRewardPerShare) / 1e18 - user's rewardDebt

Installation
This project uses Hardhat for development, testing, and deployment. Prerequisites:

Node.js (v18+ recommended)
Yarn or npm


Clone the repository:
git clone <repository-url>
cd snipehead-mining


Install dependencies:
npm install



Usage
Local Development

Start a local Hardhat node (simulates PulseChain/Ethereum):
npx hardhat node


Deploy contracts locally:
npx hardhat run scripts/deploy.js --network localhost



Testing
Run the full test suite using Chai and Hardhat:
npx hardhat test

The tests cover:

Basic mining/unmining/claiming functionality.
Reward calculations across multiple blocks and users.
Edge cases like zero-amount operations, insufficient balances, and invalid permits.
Security checks for reentrancy, reward manipulation, and unauthorized access.

For code coverage:
npx hardhat coverage

Deployment to PulseChain

Configure your Hardhat config (hardhat.config.js) with PulseChain network details:
networks: {
  pulsechain: {
    url: "https://rpc.pulsechain.com",
    accounts: [process.env.PRIVATE_KEY],
    chainId: 369,
  },
},


Deploy the token and mining contract:
npx hardhat run scripts/deploy.js --network pulsechain


First deploy SnipeHead.sol to get the token address.
Then deploy SnipeheadMiningDecentralized.sol with the token address as constructor argument.
Fund the mining contract with SHD tokens for rewards.


Verify contracts on PulseScan (PulseChain's explorer) using Hardhat Verify:
npx hardhat verify --network pulsechain <contract-address> <constructor-args>



Security Considerations

The contract uses ReentrancyGuard to mitigate reentrancy attacks, as tested with MaliciousContract.sol.
Permit-based mining prevents front-running and reduces gas costs.
Safe transfers ensure rewards are capped by the contract's balance.
Audits: This is a development project; conduct a professional audit before production use.

Contributing
Contributions are welcome! Please fork the repository and submit pull requests. Ensure all tests pass and add new tests for features/bug fixes.
License
This project is licensed under the MIT License. See the LICENSE file for details.
Disclaimer
This contract is provided as-is. Interacting with smart contracts involves risk; always verify code and test thoroughly. The SnipeHead project is not responsible for any losses.