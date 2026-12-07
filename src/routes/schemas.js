import { z } from 'zod';

const email = z.string().trim().email().transform((value) => value.toLowerCase());
const password = z.string().min(8, 'Use at least 8 characters.').max(72);
const symbol = z.string().trim().min(1).max(32);
const optionalPrice = z.number().positive().nullable().optional();

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(60),
    email,
    password,
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const loginSchema = z.object({
  body: z.object({ email, password: z.string().min(1).max(72) }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const emailCodeRequestSchema = z.object({
  body: z.object({ email }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const emailCodeVerifySchema = z.object({
  body: z.object({ email, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.') }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const emailPreferencesSchema = z.object({
  body: z.object({
    priceAlerts: z.boolean(),
    marketDigest: z.boolean(),
    fundUpdates: z.boolean(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const refreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(10) }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const logoutSchema = z.object({
  body: z.object({ refreshToken: z.string().optional() }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const updateMeSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(60).optional(),
      investingExperience: z.enum(['beginner', 'intermediate', 'advanced']).nullable().optional(),
    })
    .refine((value) => value.name !== undefined || value.investingExperience !== undefined, {
      message: 'Provide at least one profile field to update.',
    }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

const securePushEndpoint = z
  .string()
  .url()
  .max(2048)
  .refine((value) => {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'fcm.googleapis.com' ||
      host.endsWith('.fcm.googleapis.com') ||
      host === 'updates.push.services.mozilla.com' ||
      host.endsWith('.push.services.mozilla.com') ||
      host.endsWith('.push.apple.com') ||
      host.endsWith('.notify.windows.com')
    );
  }, 'Push endpoint must use HTTPS and a supported browser push service.');

export const pushSubscriptionSchema = z.object({
  body: z.object({
    endpoint: securePushEndpoint,
    keys: z.object({
      p256dh: z.string().min(20).max(200),
      auth: z.string().min(10).max(100),
    }),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const pushEndpointSchema = z.object({
  body: z.object({ endpoint: securePushEndpoint }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const passwordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1).max(72),
    newPassword: password,
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const workspaceSchema = z.object({
  body: z.object({
    baseUpdatedAt: z.string().datetime().nullable().optional(),
    pins: z.array(symbol).max(20),
    watchlist: z
      .array(z.object({ symbol, type: z.enum(['index', 'stock']) }))
      .max(100),
    fundPins: z.array(z.number().int().positive()).max(50),
    customFunds: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(160),
          category: z.enum(['Equity', 'Hybrid']),
          style: z.string().trim().min(1).max(40),
          schemeCode: z.number().int().positive(),
        })
      )
      .max(50),
    preferences: z.object({
      theme: z.enum(['light', 'dark']),
      compactMode: z.boolean(),
      reducedMotion: z.boolean(),
      autoRefresh: z.boolean(),
    }),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const createJournalSchema = z.object({
  body: z.object({
    symbol,
    name: z.string().trim().max(120).optional().default(''),
    side: z.enum(['buy', 'sell']),
    quantity: z.number().positive(),
    price: z.number().positive(),
    thesis: z.string().trim().max(1000).optional().default(''),
    target: optionalPrice,
    stop: optionalPrice,
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const updateJournalSchema = z.object({
  body: z.object({
    status: z.enum(['open', 'closed']).optional(),
    closedPrice: optionalPrice,
    outcomeNote: z.string().trim().max(500).optional(),
    thesis: z.string().trim().max(1000).optional(),
    target: optionalPrice,
    stop: optionalPrice,
  }),
  query: z.object({}).passthrough(),
  params: z.object({ id: z.string().min(1) }),
});

export const idParamsSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({}).passthrough(),
  params: z.object({ id: z.string().min(1) }),
});

export const createAlertSchema = z.object({
  body: z.object({
    symbol,
    condition: z.enum(['above', 'below']),
    targetPrice: z.number().positive(),
    note: z.string().trim().max(240).optional().default(''),
    notifyByEmail: z.boolean().optional().default(true),
    notifyByPush: z.boolean().optional().default(true),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const checkAlertsSchema = z.object({
  body: z.object({
    quotes: z
      .array(z.object({ symbol, price: z.number().positive() }))
      .max(200),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const analyzeSchema = z.object({
  body: z.object({
    symbol,
    name: z.string().trim().max(120).optional().default(''),
    side: z.enum(['buy', 'sell', 'review']),
    thesis: z.string().trim().max(1000).optional().default(''),
    snapshot: z
      .object({
        price: z.number().positive().nullable().optional(),
        change: z.number().nullable().optional(),
        changePercent: z.number().nullable().optional(),
        volume: z.number().nonnegative().nullable().optional(),
        prevClose: z.number().positive().nullable().optional(),
        dayHigh: z.number().positive().nullable().optional(),
        dayLow: z.number().positive().nullable().optional(),
        sector: z.string().max(80).nullable().optional(),
      })
      .optional()
      .default({}),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const listAnalysisSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({ symbol: z.string().trim().max(32).optional() }),
  params: z.object({}).passthrough(),
});
