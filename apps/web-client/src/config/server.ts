/** Checked by hand: NameMC lists the server under this address. */
const OFFICIAL_ADDRESS = 'mc.crystaltidessmp.net';

/** Where players connect and with which version. A deployment can change them at build time. */
export const SERVER_ADDRESS: string = import.meta.env.VITE_SERVER_ADDRESS || OFFICIAL_ADDRESS;
export const SERVER_VERSION: string = import.meta.env.VITE_SERVER_VERSION || '1.21+';

interface VotePortal {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly rewardKey: string;
  readonly cooldown: string;
}

/**
 * Add a portal only after verifying that it lists the server. The links keep the official
 * address on purpose: a listing for the address of another deployment is not verified.
 */
export const VOTE_PORTALS: readonly VotePortal[] = [
  {
    id: 'namemc',
    name: 'NameMC',
    url: `https://namemc.com/server/${OFFICIAL_ADDRESS}`,
    rewardKey: 'vote.reward_namemc',
    cooldown: '1x',
  },
];
