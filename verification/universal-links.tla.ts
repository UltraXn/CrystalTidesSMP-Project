// Bounded model of minecraftController.ts (verifyLinkCode, syncDatabaseLink,
// planMinecraftLink and withLinkTransaction). One issued code, two concurrent
// authenticated requests. IDs 1 and 2 are distinct; 0 means no linked account.
// A row without a web owner is omitted. Balances and tiers are out of scope.
type User = 'alice' | 'bob';
let source: 'discord' | 'minecraft';
let sourceId: 1 | 2;
let bobHasRow: boolean;
let minecraft = { alice: 1, bob: 0 };
let discord = { alice: 1, bob: 0 };
let issued = false;
let present = false;
let expired = false;
let holder = '';
let checked = false;
let attempts = { alice: 0, bob: 0 };
let rejected = { alice: false, bob: false };
let committed = { alice: false, bob: false };
let expiredAtCheck = false;
let rejectedExpired = false;
let metadataDone = false;

export const issue = () => {
  if (issued) return;
  if (bobHasRow) {
    minecraft.bob = 2;
    discord.bob = 2;
  }
  present = true;
  issued = true;
};

export const expire = () => {
  if (present) expired = true;
};

// SELECT ... FOR UPDATE. A blocked caller can proceed only after the lock
// is released. The uncommitted DELETE is invisible to the other caller.
export const lock = (user: User) => {
  if (!present || holder !== '' || attempts[user] >= 3 || rejected[user]) return;
  holder = user;
  attempts[user] += 1;
};

export const checkExpiry = (user: User) => {
  if (holder !== user || checked) return;
  expiredAtCheck = expired;
  if (expired) {
    // Returning 400 (instead of throwing) commits deletion of the expired code.
    present = false;
    rejectedExpired = true;
    holder = '';
    return;
  }
  checked = true;
};

export const deadlock = (user: User) => {
  if (holder !== user) return;
  // Rollback discards both provisional writes. Retry takes a fresh lock.
  holder = '';
  checked = false;
};

// Only the final effect of the SQL statements is visible at commit. The
// target comes from authentication, regardless of any userId in the payload.
export const commit = (user: User) => {
  if (holder !== user || !checked) return;
  const other = user === 'alice' ? 'bob' : 'alice';
  if (source === 'discord') {
    // CLEAR_DISCORD_BY_DISCORD_ID followed by UPDATE_DISCORD_BY_WEB_ID.
    // DiscordLinkConflict: if UPDATE matches no row, rollback also undoes
    // the DELETE and the previous owner's release. This isn't a deadlock.
    const hasRow = minecraft[user] !== 0 || discord[user] !== 0;
    if (!hasRow) {
      rejected[user] = true;
      holder = '';
      checked = false;
      return;
    }
    if (discord[other] === sourceId) discord[other] = 0;
    discord[user] = sourceId;
  } else {
    if (minecraft[other] === sourceId) {
      minecraft[other] = 0;
      discord[other] = 0;
    }
    minecraft[user] = sourceId;
  }
  // Expiry is evaluated at checkExpiry, not a second time at commit.
  committed[user] = true;
  present = false;
  holder = '';
  checked = false;
};

// Supabase metadata runs after MySQL commits. It cannot undo consumption.
export const syncMetadata = (user: User) => {
  if (committed[user]) metadataDone = true;
};

export const singleUse = () => !(committed.alice && committed.bob);
export const validAtCheck = () => !expiredAtCheck || !(committed.alice || committed.bob);
export const consumptionIsAtomic = () =>
  (issued && !present) === (rejectedExpired || committed.alice || committed.bob);
export const metadataFollowsCommit = () => !metadataDone || committed.alice || committed.bob;
export const boundedRetries = () => attempts.alice <= 3 && attempts.bob <= 3;
export const rejectionPreservesOwner = () =>
  !rejected.bob || committed.alice || discord.alice === 1;
export const exclusiveMinecraft = () => minecraft.alice === 0 || minecraft.alice !== minecraft.bob;
export const exclusiveDiscord = () => discord.alice === 0 || discord.alice !== discord.bob;
export const commitPersistsForCaller = () =>
  (!committed.alice || (source === 'discord' ? discord.alice : minecraft.alice) === sourceId) &&
  (!committed.bob || (source === 'discord' ? discord.bob : minecraft.bob) === sourceId);
