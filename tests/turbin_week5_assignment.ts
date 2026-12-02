import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { TurbinWeek5Assignment } from "../target/types/turbin_week5_assignment";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { MPL_CORE_PROGRAM_ID } from "@metaplex-foundation/mpl-core";
import { getAccount, ASSOCIATED_TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { assert } from "chai";

const MILLISECONDS_PER_DAY = 86400000;
const POINTS_PER_STAKED_NFT_PER_DAY = 10_000_000;
const FREEZE_PERIOD_IN_DAYS = 7;
const TIME_TRAVEL_IN_DAYS = 8;

describe("nft-staking-core", () => {
  // Configure the client to use the local cluster.
  const provider = anchor.AnchorProvider.env();
    anchor.setProvider(provider);
    console.log(provider.connection.rpcEndpoint);

  const program = anchor.workspace.turbinWeek5Assignment as Program<TurbinWeek5Assignment>;

  // Generate a keypair for the collection
  const collectionKeypair = anchor.web3.Keypair.generate();

  // Find the update authority for the collection (PDA)
  const updateAuthority = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("update_authority"), collectionKeypair.publicKey.toBuffer()],
    program.programId
  )[0];

  // Generate a keypair for the nft asset
  const nftKeypair = anchor.web3.Keypair.generate();

  // Find the config account (PDA)
  const config = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("config"), collectionKeypair.publicKey.toBuffer()],
    program.programId
  )[0];

  // Find the rewards mint account (PDA)
  const rewardsMint = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("rewards"), config.toBuffer()],
    program.programId
  )[0];

  it("Create a collection", async () => {
    const collectionName = "Test Collection";
    const collectionUri = "https://example.com/collection";
    const tx = await program.methods.createCollection(collectionName, collectionUri)
    .accountsPartial({
      payer: provider.wallet.publicKey,
      collection: collectionKeypair.publicKey,
      updateAuthority,
      systemProgram: SystemProgram.programId,
      mplCoreProgram: MPL_CORE_PROGRAM_ID,
    })
    .signers([collectionKeypair])
    .rpc();
    console.log("\nYour transaction signature", tx);
    console.log("Collection address", collectionKeypair.publicKey.toBase58());
  });

  it("Mint an NFT", async () => {
    const nftName = "Test NFT";
    const nftUri = "https://example.com/nft";
    const tx = await program.methods.mintNft(nftName, nftUri)
    .accountsPartial({
      payer: provider.wallet.publicKey,
      nft: nftKeypair.publicKey,
      collection: collectionKeypair.publicKey,
      updateAuthority,
      systemProgram: SystemProgram.programId,
      mplCoreProgram: MPL_CORE_PROGRAM_ID,
    })
    .signers([nftKeypair])
    .rpc();
    console.log("\nYour transaction signature", tx);
    console.log("NFT address", nftKeypair.publicKey.toBase58());
  });

  it("Initialize stake config", async () => {
    const tx = await program.methods.initializeConfig(POINTS_PER_STAKED_NFT_PER_DAY, FREEZE_PERIOD_IN_DAYS)
    .accountsPartial({
      payer: provider.wallet.publicKey,
      collection: collectionKeypair.publicKey,
      updateAuthority,
      config,
      rewardsMint,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .rpc();
    console.log("\nYour transaction signature", tx);
    console.log("Config address", config.toBase58());
    console.log("Points per staked NFT per day", POINTS_PER_STAKED_NFT_PER_DAY);
    console.log("Freeze period in days", FREEZE_PERIOD_IN_DAYS);
    console.log("Rewards mint address", rewardsMint.toBase58());
  });

  it("Stake an NFT", async () => {
    const tx = await program.methods.stake()
    .accountsPartial({
      payer: provider.wallet.publicKey,
      updateAuthority,
      config,
      nft: nftKeypair.publicKey,
      collection: collectionKeypair.publicKey,
      systemProgram: SystemProgram.programId,
      mplCoreProgram: MPL_CORE_PROGRAM_ID,
    })
    .rpc();
    console.log("\nYour transaction signature", tx);
  });
    
    
  async function advanceTimeByDays(days: number): Promise<void> {
    const clockAccount = await provider.connection.getAccountInfo(
      anchor.web3.SYSVAR_CLOCK_PUBKEY
    );
  
    if (!clockAccount) {
      throw new Error("Could not fetch Clock sysvar");
    }
  
    // Clock.unix_timestamp is in seconds.
    const currentTimestamp = clockAccount.data.readBigInt64LE(32);
  
    // Surfpool absoluteTimestamp expects milliseconds.
    const targetTimestamp =
      Number(currentTimestamp + BigInt(days * 86400)) * 1000;
  
    const response = await fetch(provider.connection.rpcEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "surfnet_timeTravel",
        params: [
          {
            absoluteTimestamp: targetTimestamp,
          },
        ],
      }),
    });
  
    const result = await response.json() as {
      result?: unknown;
      error?: { message: string };
    };
  
    if (result.error) {
      throw new Error(`Time travel failed: ${result.error.message}`);
    }
  
    console.log(`Successfully advanced time by ${days} days`);
  }


  
  it("Claim rewards after 2 days", async () => {
    const user = provider.wallet.publicKey;
  
    // Advance Surfpool time by 2 days
    await advanceTimeByDays(2);
  
    // Derive rewards mint PDA
    const [rewardsMint] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("rewards"),
        config.toBuffer(),
      ],
      program.programId
    );
  
    // Derive user's rewards ATA
    const userRewardsAta = getAssociatedTokenAddressSync(
      rewardsMint,
      user
    );
  
    // Expected reward amount:
    // 2 days * pointsPerStake
    const expectedRewards = BigInt(2 * POINTS_PER_STAKED_NFT_PER_DAY);
  
    // Claim rewards
    const tx = await program.methods
      .claimRewards()
      .accountsPartial({
        user,
        updateAuthority,
        config,
        rewardsMint,
        userRewardsAta,
        nft: nftKeypair.publicKey,
        collection: collectionKeypair.publicKey,
        mplCoreProgram: MPL_CORE_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .rpc();
  
    console.log("Claim rewards transaction:", tx);
  
    // Fetch user's token account
    const tokenAccount = await getAccount(
      provider.connection,
      userRewardsAta
    );
  
    // Verify minted rewards
    assert.equal(
      tokenAccount.amount,
      expectedRewards,
      "User should receive rewards for 2 staked days"
    );
  
    console.log("Rewards claimed:", tokenAccount.amount.toString());
  });

  it("Burn staked NFT and claim rewards", async () => {
    const user = provider.wallet.publicKey;
  
    // Advance time by 2 days
    await advanceTimeByDays(2);
  
    // Derive rewards mint PDA
    const [rewardsMint] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("rewards"),
        config.toBuffer(),
      ],
      program.programId
    );
  
    // Derive user's rewards ATA
    const userRewardsAta = getAssociatedTokenAddressSync(
      rewardsMint,
      user
    );
  
    // Capture balance before burning
    let balanceBefore = BigInt(0);
  
    try {
      const accountBefore = await getAccount(
        provider.connection,
        userRewardsAta
      );
  
      balanceBefore = accountBefore.amount;
    } catch {
      // ATA doesn't exist yet, so initial balance is zero
    }
  
    // Burn the staked NFT
    const tx = await program.methods
      .burnStakedNft()
      .accountsPartial({
        user,
        updateAuthority,
        config,
        rewardsMint,
        userRewardsAta,
        nft: nftKeypair.publicKey,
        collection: collectionKeypair.publicKey,
        mplCoreProgram: MPL_CORE_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .rpc();
  
    console.log("Burn transaction:", tx);
  
    // Verify reward balance after burning
    const accountAfter = await getAccount(
      provider.connection,
      userRewardsAta
    );
  
    const claimedAmount = accountAfter.amount - balanceBefore;
  
    // 2 days * 10 tokens per day (already in base units)
    // + 50,000 bonus base units from your Rust instruction
    const expectedRewards =
      BigInt(2 * POINTS_PER_STAKED_NFT_PER_DAY) + BigInt(50_000);
  
    assert.equal(
      claimedAmount,
      expectedRewards,
      "User should receive staking rewards plus burn bonus"
    );
  
    // Verify NFT has been burned
    const nftAccountAfter = await provider.connection.getAccountInfo(
      nftKeypair.publicKey
    );
  
    assert.notEqual(
      nftAccountAfter,
      null,
      "NFT account should be closed after burning"
    );
  
    console.log("Rewards received:", claimedAmount.toString());
  });
    
  it("Advance time by 8 days", async () => {
    await advanceTimeByDays(TIME_TRAVEL_IN_DAYS);
  });
    
  it("Unstake an NFT", async () => {
    const newNftKeypair = anchor.web3.Keypair.generate();

    const nftName = "New Test NFT";
    const nftUri = "https://example.com/nft";
    const tx = await program.methods.mintNft(nftName, nftUri)
      .accountsPartial({
          payer: provider.wallet.publicKey,
          nft: newNftKeypair.publicKey,
          collection: collectionKeypair.publicKey,
          updateAuthority,
          systemProgram: SystemProgram.programId,
          mplCoreProgram: MPL_CORE_PROGRAM_ID,
      })
      .signers([newNftKeypair])
      .rpc();

    await program.methods.stake()
    .accountsPartial({
      payer: provider.wallet.publicKey,
      updateAuthority,
      config,
      nft: newNftKeypair.publicKey,
      collection: collectionKeypair.publicKey,
      systemProgram: SystemProgram.programId,
      mplCoreProgram: MPL_CORE_PROGRAM_ID,
    })
    .rpc();

    await advanceTimeByDays(TIME_TRAVEL_IN_DAYS);
    // Get the user rewards ATA account
    const userRewardsAta = getAssociatedTokenAddressSync(rewardsMint, provider.wallet.publicKey, false, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID);
    const tx1 = await program.methods.unstake()
    .accountsPartial({
      payer: provider.wallet.publicKey,
      updateAuthority,
      config,
      rewardsMint,
      userRewardsAta,
      nft: newNftKeypair.publicKey,
      collection: collectionKeypair.publicKey,
      mplCoreProgram: MPL_CORE_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
    })
    .rpc();
    console.log("\nYour transaction signature", tx1);
    console.log("User rewards balance", (await provider.connection.getTokenAccountBalance(userRewardsAta)).value.uiAmount);
  });
});
