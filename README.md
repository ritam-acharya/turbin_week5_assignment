# Turbin Week 5 Assignment

An Anchor program for creating Metaplex Core NFT collections, minting NFTs, and staking those NFTs to earn SPL-token rewards. The program also supports reward claims, unstaking after a configurable freeze period, and burning a staked NFT.

## Features

- Create a Metaplex Core collection and mint NFTs into it.
- Initialize a staking configuration with a points-per-stake rate and freeze period.
- Stake and unstake collection NFTs.
- Claim accumulated rewards as SPL tokens.
- Burn a staked NFT and claim its applicable rewards.

## Program ID

```text
8obztnSkorp3fUrxWGW4vRQ9M4S1EM1Ysvb9rwVn3WAZ
```

The configured Anchor provider targets `localnet` (`Anchor.toml`).

## Prerequisites

- Rust 1.89.0 (selected by `rust-toolchain.toml`)
- Solana CLI and Anchor CLI
- Node.js and Yarn
- A local validator compatible with Surfpool's `surfnet_timeTravel` RPC method to run the test suite

## Build and test

Install the JavaScript dependencies and build the program:

```sh
yarn install
anchor build
```

Start a Surfpool local validator configured for the repository's localnet, then run the tests in a separate terminal:

```sh
anchor test
```

The tests exercise collection creation, NFT minting, staking, reward claims, burning, and unstaking. They advance local chain time through `surfnet_timeTravel`; a standard Solana test validator without that RPC method will not support these tests.

Check TypeScript formatting with:

```sh
yarn lint
```

## Project layout

```text
programs/turbin_week5_assignment/  Anchor program source
  src/instructions/               Collection, NFT, and staking instructions
  src/state/                      Staking configuration state
tests/                            TypeScript integration tests
migrations/                       Anchor migration entry point
Anchor.toml                       Anchor workspace and local validator settings
```
