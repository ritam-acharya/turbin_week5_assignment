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

## Instruction workflows

The usual setup order is to create a collection, mint one or more NFTs into it, and initialize staking for that collection. NFT owners can then stake, claim rewards while staked, and eventually either unstake or burn the NFT.

1. **`create_collection`** — Creates a Metaplex Core collection. The program derives an update-authority PDA for it and initializes a `total_staked` collection attribute to `0`; this authority is used by later staking operations.
2. **`mint_nft`** — Creates a Core NFT inside the selected collection and assigns it to the transaction payer. Mint one NFT per asset you want to stake.
3. **`initialize_config`** — Validates the collection's update authority, then creates the collection's staking configuration and reward-token mint. Set `points_per_stake` as the reward amount earned per full day per staked NFT, and `freeze_period` as the minimum whole days an NFT must remain staked before it can be unstaked.
4. **`stake`** — The NFT owner stakes an NFT from the configured collection. The program records the stake and reward timestamps, freezes the NFT, and increments the collection's `total_staked` count. An NFT that is already staked cannot be staked again.
5. **`claim_rewards`** — While the NFT is staked, its owner can claim rewards for each complete day since the previous reward timestamp. The program mints `full days × points_per_stake` reward tokens and advances the timestamp, so later claims count only newly elapsed days. The first claim's timer starts when the NFT was staked.
6. **`unstake`** — Once the NFT has been staked for at least the configured freeze period, the owner can unstake it. This unfreezes the NFT, clears its staking timestamps, decrements `total_staked`, and mints any unclaimed rewards since the last claim (or since staking if no claim was made).
7. **`burn_staked_nft`** — This is an alternative to unstaking: the owner can burn a staked NFT, permanently removing it instead of returning it to an unstaked state. The program mints rewards for complete days since the last reward timestamp plus a fixed `50,000` base-unit bonus; the configured freeze period does not gate this instruction.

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
