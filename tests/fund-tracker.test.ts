import { describe, it, expect, beforeEach } from "vitest";

const ERR_INVALID_DONATION_ID = 101;
const ERR_INVALID_PROJECT_ID = 102;
const ERR_INVALID_AMOUNT = 103;
const ERR_INVALID_SPENT_AMOUNT = 104;
const ERR_DONATION_NOT_FOUND = 105;
const ERR_PROJECT_NOT_FOUND = 106;
const ERR_OVER_ALLOCATION = 107;
const ERR_ALREADY_ALLOCATED = 109;
const ERR_NOT_ALLOCATED = 110;
const ERR_AUTHORITY_NOT_VERIFIED = 112;
const ERR_MAX_PROJETS_EXCEEDED = 115;

interface DonationFlow {
  amount: number;
  projectId: number | null;
  spent: number;
  timestamp: number;
  status: boolean;
}

interface ProjectBalance {
  totalAllocated: number;
  totalSpent: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class FundTrackerMock {
  state: {
    nextDonationId: number;
    nextProjectId: number;
    maxProjects: number;
    minTrackAmount: number;
    authorityContract: string | null;
    totalTrackedFunds: number;
    totalSpentFunds: number;
    donationFlows: Map<string, DonationFlow>;
    projectBalances: Map<number, ProjectBalance>;
    donorsById: Map<number, string>;
    projectsByName: Map<string, number>;
  } = {
    nextDonationId: 0,
    nextProjectId: 0,
    maxProjects: 1000,
    minTrackAmount: 100,
    authorityContract: null,
    totalTrackedFunds: 0,
    totalSpentFunds: 0,
    donationFlows: new Map(),
    projectBalances: new Map(),
    donorsById: new Map(),
    projectsByName: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";

  reset() {
    this.state = {
      nextDonationId: 0,
      nextProjectId: 0,
      maxProjects: 1000,
      minTrackAmount: 100,
      authorityContract: null,
      totalTrackedFunds: 0,
      totalSpentFunds: 0,
      donationFlows: new Map(),
      projectBalances: new Map(),
      donorsById: new Map(),
      projectsByName: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (this.state.authorityContract !== null) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMinTrackAmount(newMin: number): Result<boolean> {
    if (newMin <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.minTrackAmount = newMin;
    return { ok: true, value: true };
  }

  trackDonation(donor: string, amount: number): Result<number> {
    if (amount <= 0 || amount < this.state.minTrackAmount) return { ok: false, value: ERR_INVALID_AMOUNT };
    const id = this.state.nextDonationId;
    const key = `${donor}-${id}`;
    this.state.donationFlows.set(key, {
      amount,
      projectId: null,
      spent: 0,
      timestamp: this.blockHeight,
      status: true,
    });
    this.state.donorsById.set(id, donor);
    this.state.totalTrackedFunds += amount;
    this.state.nextDonationId++;
    return { ok: true, value: id };
  }

  createProject(name: string): Result<number> {
    if (this.state.nextProjectId >= this.state.maxProjects) return { ok: false, value: ERR_MAX_PROJETS_EXCEEDED };
    if (this.state.projectsByName.has(name)) return { ok: false, value: ERR_ALREADY_ALLOCATED };
    const id = this.state.nextProjectId;
    this.state.projectBalances.set(id, { totalAllocated: 0, totalSpent: 0 });
    this.state.projectsByName.set(name, id);
    this.state.nextProjectId++;
    return { ok: true, value: id };
  }

  allocateToProject(donationId: number, projectId: number, allocAmount: number): Result<boolean> {
    if (donationId < 0) return { ok: false, value: ERR_INVALID_DONATION_ID };
    if (projectId <= 0) return { ok: false, value: ERR_INVALID_PROJECT_ID };
    const donor = this.state.donorsById.get(donationId);
    if (!donor) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    const key = `${donor}-${donationId}`;
    const flow = this.state.donationFlows.get(key);
    if (!flow) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    const proj = this.state.projectBalances.get(projectId);
    if (!proj) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    if (allocAmount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (flow.projectId !== null) return { ok: false, value: ERR_ALREADY_ALLOCATED };
    if (allocAmount > flow.amount - flow.spent) return { ok: false, value: ERR_OVER_ALLOCATION };
    this.state.donationFlows.set(key, { ...flow, projectId });
    this.state.projectBalances.set(projectId, { ...proj, totalAllocated: proj.totalAllocated + allocAmount });
    return { ok: true, value: true };
  }

  markSpent(donationId: number, spentAmount: number): Result<boolean> {
    if (donationId < 0) return { ok: false, value: ERR_INVALID_DONATION_ID };
    const donor = this.state.donorsById.get(donationId);
    if (!donor) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    const key = `${donor}-${donationId}`;
    const flow = this.state.donationFlows.get(key);
    if (!flow) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    if (flow.projectId === null) return { ok: false, value: ERR_NOT_ALLOCATED };
    const proj = this.state.projectBalances.get(flow.projectId);
    if (!proj) return { ok: false, value: ERR_PROJECT_NOT_FOUND };
    if (spentAmount > flow.amount - flow.spent) return { ok: false, value: ERR_INVALID_SPENT_AMOUNT };
    this.state.donationFlows.set(key, { ...flow, spent: flow.spent + spentAmount });
    this.state.projectBalances.set(flow.projectId, { ...proj, totalSpent: proj.totalSpent + spentAmount });
    this.state.totalSpentFunds += spentAmount;
    return { ok: true, value: true };
  }

  updateDonationStatus(donationId: number, newStatus: boolean): Result<boolean> {
    if (donationId < 0) return { ok: false, value: ERR_INVALID_DONATION_ID };
    const donor = this.state.donorsById.get(donationId);
    if (!donor) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    const key = `${donor}-${donationId}`;
    const flow = this.state.donationFlows.get(key);
    if (!flow) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    this.state.donationFlows.set(key, { ...flow, status: newStatus });
    return { ok: true, value: true };
  }

  getDonationFlow(donor: string, donationId: number): DonationFlow | null {
    return this.state.donationFlows.get(`${donor}-${donationId}`) || null;
  }

  getProjectBalance(projectId: number): ProjectBalance | null {
    return this.state.projectBalances.get(projectId) || null;
  }

  getTotalTrackedFunds(): number {
    return this.state.totalTrackedFunds;
  }

  getTotalSpentFunds(): number {
    return this.state.totalSpentFunds;
  }

  getDonor(donationId: number): string | null {
    return this.state.donorsById.get(donationId) || null;
  }

  getProjectIdByName(name: string): number | null {
    return this.state.projectsByName.get(name) || null;
  }
}

describe("FundTracker", () => {
  let contract: FundTrackerMock;

  beforeEach(() => {
    contract = new FundTrackerMock();
    contract.reset();
  });

  it("tracks a donation successfully", () => {
    const result = contract.trackDonation("ST1TEST", 200);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const flow = contract.getDonationFlow("ST1TEST", 0);
    expect(flow?.amount).toBe(200);
    expect(flow?.projectId).toBe(null);
    expect(flow?.spent).toBe(0);
    expect(flow?.status).toBe(true);
    expect(contract.getTotalTrackedFunds()).toBe(200);
  });

  it("rejects invalid amount for donation", () => {
    const result = contract.trackDonation("ST1TEST", 0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_AMOUNT);
  });

  it("rejects amount below min track amount", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setMinTrackAmount(300);
    const result = contract.trackDonation("ST1TEST", 200);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_AMOUNT);
  });

  it("rejects duplicate project name", () => {
    contract.createProject("ProjectA");
    const result = contract.createProject("ProjectA");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_ALLOCATED);
  });

  it("rejects max projects exceeded", () => {
    contract.state.maxProjects = 1;
    contract.createProject("ProjectA");
    const result = contract.createProject("ProjectB");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_PROJETS_EXCEEDED);
  });

  it("rejects mark spent without allocation", () => {
    contract.trackDonation("ST1TEST", 200);
    const result = contract.markSpent(0, 100);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_ALLOCATED);
  });

  it("updates donation status successfully", () => {
    contract.trackDonation("ST1TEST", 200);
    const result = contract.updateDonationStatus(0, false);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const flow = contract.getDonationFlow("ST1TEST", 0);
    expect(flow?.status).toBe(false);
  });
});