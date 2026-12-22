import { z } from 'zod';

// ============================================================================
// Zero-Cost Contract Testing Schemas with Strict Data-Exposure Protection
// ============================================================================

/** `requestId` comes with every enveloped answer; the rest, only with paginated lists. */
export const apiMetaSchema = z.object({
  requestId: z.string().optional(),
  page: z.number().optional(),
  limit: z.number().optional(),
  total: z.number().optional(),
  totalPages: z.number().optional(),
});
export type ApiMeta = z.infer<typeof apiMetaSchema>;

/**
 * 1. Server Status / Minecraft Ping Contract
 */
export const serverStatusResponseSchema = z
  .object({
    online: z.boolean(),
    motd: z.string(),
    version: z.string().optional(),
    players: z
      .object({
        online: z.number(),
        max: z.number(),
        sample: z.array(z.any()).optional(),
      })
      .strict(),
    icon: z.string().optional(),
    latency: z.number().optional(),
    error: z.string().optional(),
  })
  .strict();
export type ServerStatusResponse = z.infer<typeof serverStatusResponseSchema>;

/**
 * 2. Server Resources & Telemetry Contract
 */
export const serverResourcesResponseSchema = z
  .object({
    cpu: z.number().optional(),
    memory: z
      .object({
        used: z.number().optional(),
        total: z.number().optional(),
        current: z.number().optional(),
        limit: z.number().optional(),
      })
      .strict()
      .optional(),
    disk: z
      .union([z.number(), z.object({ used: z.number(), total: z.number() }).strict()])
      .optional(),
    playersOnline: z.number().optional(),
    uptime: z.number().optional(),
    status: z.string().optional(),
    total_players: z.number().optional(),
    new_players: z.number().optional(),
    total_playtime_hours: z.number().optional(),
    message: z.string().optional(),
  })
  .strict();
export type ServerResourcesResponse = z.infer<typeof serverResourcesResponseSchema>;

/**
 * 3. Staff Member & Staff List Contract
 */
export const staffMemberSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    role: z.string(),
    avatar: z.string().optional(),
  })
  .strict();

export const staffListResponseSchema = z.union([
  z.array(staffMemberSchema),
  z
    .object({
      data: z.array(staffMemberSchema),
    })
    .strict(),
]);
export type StaffMember = z.infer<typeof staffMemberSchema>;
export type StaffListResponse = z.infer<typeof staffListResponseSchema>;

/**
 * 4. Admin Tasks Contract
 */
export const taskItemContractSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
    title: z.string(),
    status: z.string(),
    priority: z.string().optional(),
    columnId: z.string().optional(),
    assignee: z.string().optional(),
    created_at: z.string().optional(),
  })
  .strict();

export const taskListResponseSchema = z.union([
  z.array(taskItemContractSchema),
  z
    .object({
      data: z.array(taskItemContractSchema),
    })
    .strict(),
]);
export type TaskItemContract = z.infer<typeof taskItemContractSchema>;
export type TaskListResponse = z.infer<typeof taskListResponseSchema>;

/**
 * 5. News & Announcements Contract
 */
export const newsItemContractSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
    title: z.string(),
    slug: z.string().optional(),
    excerpt: z.string().optional(),
    content: z.string().optional(),
    category: z.string().optional(),
    status: z.string().optional(),
    created_at: z.string().optional(),
    author: z.string().optional(),
    author_id: z.string().optional(),
    image: z.string().optional(),
    image_url: z.string().optional(),
    replies: z.number().optional(),
  })
  .strict();

export const newsListResponseSchema = z.union([
  z.array(newsItemContractSchema),
  z
    .object({
      success: z.boolean().optional(),
      data: z.array(newsItemContractSchema),
      meta: apiMetaSchema.strict().optional(),
    })
    .strict(),
]);
export type NewsItemContract = z.infer<typeof newsItemContractSchema>;
export type NewsListResponse = z.infer<typeof newsListResponseSchema>;

/**
 * 6. World Locations Contract
 */
export const locationItemContractSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
    title: z.string(),
    description: z.string().optional(),
    long_description: z.string().optional(),
    coords: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    z: z.number().optional(),
    dimension: z.string().optional(),
    image_url: z.string().nullable().optional(),
    is_coming_soon: z.boolean().optional(),
    sort_order: z.number().optional(),
    tags: z.array(z.string()).optional(),
    authors: z.array(z.string()).optional(),
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
  })
  .strict();

export const locationListResponseSchema = z.union([
  z.array(locationItemContractSchema),
  z
    .object({
      success: z.boolean().optional(),
      data: z.array(locationItemContractSchema),
      meta: apiMetaSchema.strict().optional(),
    })
    .strict(),
]);
export type LocationItemContract = z.infer<typeof locationItemContractSchema>;
export type LocationListResponse = z.infer<typeof locationListResponseSchema>;

/**
 * 7. Launcher Versions Contract
 */
export const launcherVersionContractSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    loader: z.string(),
    loaderVersion: z.string(),
    mcVersion: z.string(),
    recommended: z.boolean(),
  })
  .strict();

export const launcherVersionsResponseSchema = z.union([
  z.array(launcherVersionContractSchema),
  z
    .object({
      data: z.array(launcherVersionContractSchema),
    })
    .strict(),
]);
export type LauncherVersionContract = z.infer<typeof launcherVersionContractSchema>;
export type LauncherVersionsResponse = z.infer<typeof launcherVersionsResponseSchema>;

/**
 * 8. Authentication & Profile Response Contract
 */
export const authUserContractSchema = z
  .object({
    id: z.string(),
    email: z.string().email(),
    username: z.string().optional(),
    role: z.string().optional(),
    minecraft_nick: z.string().optional().nullable(),
  })
  .strict();

export const authResponseSchema = z
  .object({
    user: authUserContractSchema.optional(),
    session: z
      .object({
        access_token: z.string(),
        refresh_token: z.string().optional(),
        expires_in: z.number().optional(),
      })
      .strict()
      .optional(),
    token: z.string().optional(),
    message: z.string().optional(),
    success: z.boolean().optional(),
  })
  .strict();
export type AuthUserContract = z.infer<typeof authUserContractSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;

/**
 * 9. Gacha & In-Game Economy Contract (100% In-Game / Community Tokens)
 */
export const gachaTierContractSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    cost: z.number(),
    color: z.string().optional(),
    icon: z.string().optional(),
    description: z.string().optional(),
    rewards: z.array(z.any()).optional(),
  })
  .strict();

export const gachaRewardItemContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string(),
    tier: z.string().optional(),
    tierId: z.string().optional(),
    rarity: z.string(),
    amount: z.number().optional(),
    description: z.string().optional(),
    icon: z.string().optional(),
  })
  .strict();

export const gachaPityContractSchema = z
  .object({
    currentPity: z.number(),
    pityThreshold: z.number(),
    isGuaranteed: z.boolean(),
    remainingUntilGuaranteed: z.number(),
  })
  .strict();

export const gachaRollResponseSchema = z
  .object({
    success: z.boolean(),
    message: z.string().optional(),
    meta: apiMetaSchema.strict().optional(),
    data: z.union([
      z
        .object({
          reward: gachaRewardItemContractSchema.optional(),
          item: gachaRewardItemContractSchema.optional(),
          rolls: z.array(gachaRewardItemContractSchema).optional(),
          newBalance: z.number().optional(),
          remainingBalance: z.number().optional(),
          pity: gachaPityContractSchema.optional(),
        })
        .strict(),
      gachaRewardItemContractSchema,
      z.array(gachaRewardItemContractSchema),
      z.record(z.string(), z.any()),
    ]),
  })
  .strict();

export const gachaStatusResponseSchema = z
  .object({
    success: z.boolean(),
    message: z.string().optional(),
    meta: apiMetaSchema.strict().optional(),
    data: z
      .object({
        balance: z.number(),
        rollsCount: z.number().optional(),
        pity: gachaPityContractSchema.optional(),
      })
      .strict(),
  })
  .strict();
export type GachaRewardItemContract = z.infer<typeof gachaRewardItemContractSchema>;
export type GachaRollResponse = z.infer<typeof gachaRollResponseSchema>;
export type GachaStatusResponse = z.infer<typeof gachaStatusResponseSchema>;

/**
 * 10. Envelope, error shapes and first operations published in OpenAPI
 *
 * These objects are not `.strict()`: the web client parses responses with them, and a
 * field added by a newer server must not break a client that is already open. The
 * server suite compares each parsed body with the original, so a field missing from
 * the contract still fails there.
 */
export const successResponseSchema = <T extends z.ZodType>(data: T) =>
  z.object({
    success: z.literal(true),
    message: z.string().optional(),
    data,
    meta: apiMetaSchema.optional(),
  });

/** Shape of `sendError`. */
export const apiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
  meta: apiMetaSchema.optional(),
});
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

/** Older shape: the role check, the cross-site guard and the settings controller. */
export const textErrorResponseSchema = z.object({ error: z.string() });

/** Older shape: request validation. */
export const validationErrorResponseSchema = z.object({
  error: z.string(),
  details: z.array(z.object({ field: z.string(), message: z.string() })),
});

/** Older shape: mod uploads. */
export const messageErrorResponseSchema = z.object({ message: z.string() });

export const verify2FAResponseSchema = successResponseSchema(z.object({ adminToken: z.string() }));
export type Verify2FAResponse = z.infer<typeof verify2FAResponseSchema>;

const linkedIdentitySchema = z.object({ id: z.string(), username: z.string() });

export const adminUserSchema = z.object({
  id: z.string(),
  email: z.string().optional(),
  username: z.string(),
  role: z.string(),
  medals: z.array(z.unknown()),
  avatar_url: z.string().optional(),
  discord: linkedIdentitySchema.nullable(),
  twitch: linkedIdentitySchema.nullable(),
  created_at: z.string(),
  last_sign_in: z.string().optional(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminUserListResponseSchema = successResponseSchema(z.array(adminUserSchema));
export type AdminUserListResponse = z.infer<typeof adminUserListResponseSchema>;

/** `data` is the account as Supabase Auth returns it; only its id is ours to promise. */
export const updateUserRoleResponseSchema = successResponseSchema(
  z.looseObject({ id: z.string() }).nullable(),
);
export type UpdateUserRoleResponse = z.infer<typeof updateUserRoleResponseSchema>;

export const roadmapDaySchema = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  day: z.number().int(),
  title: z.string(),
  reward_type: z.enum(['killucoins', 'gacha_spin', 'achievement']),
  reward_value: z.number(),
  multiplier: z.number().nullable().optional(),
  is_jackpot: z.boolean().nullable().optional(),
});

export const roadmapConfigResponseSchema = successResponseSchema(z.array(roadmapDaySchema));
export type RoadmapConfigResponse = z.infer<typeof roadmapConfigResponseSchema>;

export const roadmapStreakResponseSchema = successResponseSchema(
  z.object({
    currentStreak: z.number().int(),
    canClaim: z.boolean(),
    pendingClaim: z.boolean(),
    lastClaimAt: z.string().nullable(),
    totalClaims: z.number().int(),
    prestigeLevel: z.number().int(),
    streakShields: z.number().int(),
    hasLegendaryAchievement: z.boolean(),
  }),
);
export type RoadmapStreakResponse = z.infer<typeof roadmapStreakResponseSchema>;

export const roadmapClaimResponseSchema = successResponseSchema(
  z.object({
    claimedDay: z.number().int(),
    rewardAmount: z.number(),
    rewardTier: z.string().nullable(),
    prestigeLevel: z.number().int(),
    achievementTitle: z.string(),
    streakShields: z.number().int(),
    usedShield: z.boolean(),
    rewardType: z.string(),
    newBalance: z.number().nullable(),
    unlockedAchievement: z.boolean(),
    unlockedAchievements: z.array(z.string()),
    recovered: z.boolean(),
    message: z.string(),
  }),
);
export type RoadmapClaimResponse = z.infer<typeof roadmapClaimResponseSchema>;

export const updateRoadmapConfigResponseSchema = successResponseSchema(
  z.object({ message: z.string() }),
);

/** Settings answer with the stored row, without the envelope. Each key stores its own shape. */
export const updateSettingResponseSchema = z
  .object({
    key: z.string(),
    value: z.unknown(),
    updated_at: z.string().nullable().optional(),
    updated_by: z.string().nullable().optional(),
  })
  .nullable();
export type UpdateSettingResponse = z.infer<typeof updateSettingResponseSchema>;

export const uploadModResponseSchema = z.object({
  message: z.string(),
  url: z.string(),
  fileName: z.string(),
});
export type UploadModResponse = z.infer<typeof uploadModResponseSchema>;
