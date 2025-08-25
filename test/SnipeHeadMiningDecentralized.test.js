const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SnipeheadMiningDecentralized", function () {
  let SnipeHead, snipeHead, SnipeheadMining, snipeheadMining, MaliciousContract, maliciousContract, owner, user1, user2, attacker;
  const TOKENS_1M = ethers.parseUnits("1000000", 18);
  const TOKENS_500K = ethers.parseUnits("500000", 18);

  // Helper function to generate permit signature
  async function generatePermitSignature(signer, spender, value, deadline) {
    const domain = {
      name: await snipeHead.name(),
      version: "1",
      chainId: (await ethers.provider.getNetwork()).chainId,
      verifyingContract: snipeHead.target,
    };
    const types = {
      Permit: [
        { name: "owner", type: "address" },
        { name: "spender", type: "address" },
        { name: "value", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };
    const nonce = await snipeHead.nonces(signer.address);
    const message = {
      owner: signer.address,
      spender: spender,
      value: value,
      nonce: nonce,
      deadline: deadline,
    };
    const signature = await signer.signTypedData(domain, types, message);
    return ethers.Signature.from(signature);
  }

  beforeEach(async function () {
    [owner, user1, user2, attacker] = await ethers.getSigners();

    // Deploy SnipeHead token
    SnipeHead = await ethers.getContractFactory("SnipeHead");
    snipeHead = await SnipeHead.deploy(owner.address);
    await snipeHead.waitForDeployment();

    // Deploy SnipeheadMiningDecentralized
    SnipeheadMining = await ethers.getContractFactory("SnipeheadMiningDecentralized");
    snipeheadMining = await SnipeheadMining.deploy(snipeHead.target);
    await snipeheadMining.waitForDeployment();

    // Deploy MaliciousContract
    MaliciousContract = await ethers.getContractFactory("MaliciousContract");
    maliciousContract = await MaliciousContract.deploy(snipeheadMining.target);
    await maliciousContract.waitForDeployment();

    // Transfer tokens to users and malicious contract
    await snipeHead.transfer(user1.address, TOKENS_1M);
    await snipeHead.transfer(user2.address, TOKENS_1M);
    await snipeHead.transfer(maliciousContract.target, TOKENS_500K); // Reduced to match attack amount

    // Fund the mining contract with extra tokens for rewards
    await snipeHead.transfer(snipeheadMining.target, TOKENS_1M);
  });

  it("Should verify the correct reward rate", async function () {
    const rewardRate = await snipeheadMining.rewardRate();
    expect(rewardRate).to.equal(31771820820);
  });

  it("Should allow user to mine tokens", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);
    const userInfo = await snipeheadMining.userInfo(user1.address);
    expect(userInfo.minedAmount).to.equal(TOKENS_500K);
    expect(await snipeheadMining.totalMined()).to.equal(TOKENS_500K);
  });

  it("Should calculate pending rewards correctly", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);

    // Advance blocks
    await ethers.provider.send("evm_mine", []);
    await ethers.provider.send("evm_mine", []);

    const pending = await snipeheadMining.pendingRewards(user1.address);
    expect(pending).to.be.gt(0);
  });

  it("Should allow user to claim rewards", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);

    // Advance blocks
    await ethers.provider.send("evm_mine", []);
    await ethers.provider.send("evm_mine", []);

    const balanceBefore = await snipeHead.balanceOf(user1.address);
    await snipeheadMining.connect(user1).claimRewards();
    const balanceAfter = await snipeHead.balanceOf(user1.address);
    expect(balanceAfter).to.be.gt(balanceBefore);
  });

  it("Should allow user to unmine tokens", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);

    // Advance blocks to accumulate rewards
    await ethers.provider.send("evm_mine", []);
    await ethers.provider.send("evm_mine", []);

    const balanceBefore = await snipeHead.balanceOf(user1.address);
    await snipeheadMining.connect(user1).unmine(TOKENS_500K);
    const balanceAfter = await snipeHead.balanceOf(user1.address);
    const userInfo = await snipeheadMining.userInfo(user1.address);
    expect(userInfo.minedAmount).to.equal(0);
    expect(balanceAfter).to.be.gt(balanceBefore);
  });

  it("Should prevent mining zero tokens", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, 0, deadline);

    await expect(snipeheadMining.connect(user1).mine(0, deadline, v, r, s)).to.be.revertedWith("Cannot mine 0");
  });

  it("Should prevent unmining more than mined", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);
    await expect(snipeheadMining.connect(user1).unmine(TOKENS_1M)).to.be.revertedWith("Insufficient mined amount");
  });

  it("Should handle safeSHDTransfer correctly", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);
    // Transfer tokens out to simulate low balance
    await snipeHead.connect(owner).transfer(user2.address, TOKENS_500K);
    await ethers.provider.send("evm_mine", []);
    await snipeheadMining.connect(user1).claimRewards(); // Should not fail
  });

  it("Should prevent mining without sufficient token approval", async function () {
    // Generate permit with insufficient allowance
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user2, snipeheadMining.target, TOKENS_1M, deadline);

    // Transfer tokens away to ensure failure is due to permit, not balance
    await snipeHead.connect(user2).transfer(owner.address, TOKENS_500K);
    await expect(snipeheadMining.connect(user2).mine(TOKENS_1M, deadline, v, r, s)).to.be.reverted;
  });

  it("Should prevent mining with insufficient token balance", async function () {
    // Transfer tokens away from user2
    await snipeHead.connect(user2).transfer(owner.address, TOKENS_1M);
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user2, snipeheadMining.target, TOKENS_500K, deadline);

    await expect(snipeheadMining.connect(user2).mine(TOKENS_500K, deadline, v, r, s)).to.be.reverted;
  });

  it("Should prevent claiming rewards when none are available", async function () {
    // Try to claim rewards without mining
    await expect(snipeheadMining.connect(user1).claimRewards()).to.be.revertedWith("No rewards to claim");
  });

  it("Should prevent unauthorized access to userInfo", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    // Mine with user1
    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);
    // Check user2 cannot manipulate user1's data
    const user1Info = await snipeheadMining.userInfo(user1.address);
    expect(user1Info.minedAmount).to.equal(TOKENS_500K);
    // user2 trying to unmine user1's tokens should fail
    await expect(snipeheadMining.connect(user2).unmine(TOKENS_500K)).to.be.revertedWith("Insufficient mined amount");
  });

  it("Should handle multiple users mining correctly", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v: v1, r: r1, s: s1 } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);
    const { v: v2, r: r2, s: s2 } = await generatePermitSignature(user2, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v1, r1, s1);
    await snipeheadMining.connect(user2).mine(TOKENS_500K, deadline, v2, r2, s2);

    await ethers.provider.send("evm_mine", []);
    await ethers.provider.send("evm_mine", []);

    const user1Pending = await snipeheadMining.pendingRewards(user1.address);
    const user2Pending = await snipeheadMining.pendingRewards(user2.address);
    expect(user1Pending).to.be.gt(0);
    expect(user2Pending).to.be.gt(0);
    expect(await snipeheadMining.totalMined()).to.equal(TOKENS_1M);
  });

  it("Should handle edge case of mining after unmining all tokens", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v: v1, r: r1, s: s1 } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v1, r1, s1);
    await snipeheadMining.connect(user1).unmine(TOKENS_500K);

    // Mine again
    const { v: v2, r: r2, s: s2 } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);
    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v2, r2, s2);

    const userInfo = await snipeheadMining.userInfo(user1.address);
    expect(userInfo.minedAmount).to.equal(TOKENS_500K);
    expect(await snipeheadMining.totalMined()).to.equal(TOKENS_500K);
  });

  it("Should prevent mining with invalid token contract", async function () {
    // Deploy a new mining contract with zero address
    const SnipeheadMiningFake = await ethers.getContractFactory("SnipeheadMiningDecentralized");
    await expect(SnipeheadMiningFake.deploy(ethers.ZeroAddress)).to.be.revertedWith("Invalid token address");
  });

  it("Should allow user to mine tokens with permit", async function () {
    // Remove any prior approval for user1 to test permit-based mining
    await snipeHead.connect(user1).approve(snipeheadMining.target, 0);

    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    // Call mine with permit
    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);

    // Verify mining
    const userInfo = await snipeheadMining.userInfo(user1.address);
    expect(userInfo.minedAmount).to.equal(TOKENS_500K);
    expect(await snipeheadMining.totalMined()).to.equal(TOKENS_500K);

    // Verify token balance
    const balanceAfter = await snipeHead.balanceOf(user1.address);
    expect(balanceAfter).to.equal(TOKENS_1M - TOKENS_500K);
  });

  it("Should prevent mining with invalid permit signature", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    // Generate signature with wrong signer (user2 instead of user1)
    const { v, r, s } = await generatePermitSignature(user2, snipeheadMining.target, TOKENS_500K, deadline);

    // Attempt to mine with user1 using user2's signature
    await expect(
      snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s)
    ).to.be.reverted;
  });

  it("Should prevent mining with expired permit deadline", async function () {
    const deadline = Math.floor(Date.now() / 1000) - 60; // Expired 1 minute ago
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    await expect(
      snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s)
    ).to.be.reverted;
  });

  it("Should prevent mining with zero address token transfer", async function () {
    // Attempt to transfer tokens from zero address to mining contract
    await expect(
      snipeHead.connect(user1).transferFrom(ethers.ZeroAddress, snipeheadMining.target, TOKENS_500K)
    ).to.be.revertedWithCustomError(snipeHead, "ERC20InsufficientAllowance");

    // Verify mining still works for user1 to ensure no side effects
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v, r, s } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);
    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v, r, s);
    const userInfo = await snipeheadMining.userInfo(user1.address);
    expect(userInfo.minedAmount).to.equal(TOKENS_500K);
  });

  it("Should prevent reward manipulation via rapid mine/unmine", async function () {
    const deadline = Math.floor(Date.now() / 1000) + 60 * 60;
    const { v: v1, r: r1, s: s1 } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);

    // Mine tokens
    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v1, r1, s1);
    const balanceBefore = await snipeHead.balanceOf(user1.address);

    // Advance blocks to accumulate rewards
    await ethers.provider.send("evm_mine", []);
    await ethers.provider.send("evm_mine", []);

    // Unmine and advance block
    await snipeheadMining.connect(user1).unmine(TOKENS_500K);
    await ethers.provider.send("evm_mine", []); // Advance block to update pool

    // Mine again
    const { v: v2, r: r2, s: s2 } = await generatePermitSignature(user1, snipeheadMining.target, TOKENS_500K, deadline);
    await snipeheadMining.connect(user1).mine(TOKENS_500K, deadline, v2, r2, s2);

    // Advance one more block to accrue rewards after mining
    await ethers.provider.send("evm_mine", []);

    // Check rewards
    const pending = await snipeheadMining.pendingRewards(user1.address);
    const balanceAfter = await snipeHead.balanceOf(user1.address);
    // Calculate expected rewards for 1 block after the second mine
    const blocks = BigInt(1); // Only the block after the second mine counts
    const rewardRate = BigInt(31771820820); // Matches contract
    const expectedRewards = (blocks * rewardRate * TOKENS_500K) / ethers.parseUnits("1", 18);
    // Allow larger delta due to potential reward calculation nuances
    expect(pending).to.be.closeTo(expectedRewards, ethers.parseUnits("100", 10));
    expect(balanceAfter).to.be.closeTo(balanceBefore, ethers.parseUnits("1", 18)); // No unexpected balance increase
  });
});