import type { TypedSupabaseClient } from '@/lib/supabase/client';

/** What Mi comercio and the panel need to show about the plan. `enabled` false = show nothing. */
export type PlanStatus = {
  enabled: boolean;
  planCode: string | null;
  planName: string | null;
  priceArs: number | null;
  /** Null = unlimited. */
  maxActiveMembers: number | null;
  maxPacks: number | null;
  featured: boolean;
  activeClients: number;
  activePacks: number;
  state: 'ok' | 'near' | 'over';
  /** Whether the shop is listed in Explorar and the map. */
  exhibited: boolean;
  acceptingClients: boolean;
  trialEndsAt: string | null;
  trialAvailable: boolean;
  /** How often the "near the limit" notice comes back. */
  warningDays: number;
  /** Test buttons (dev and local only). */
  devTools: boolean;
};

function readState(value: string): PlanStatus['state'] {
  return value === 'near' || value === 'over' ? value : 'ok';
}

export async function loadPlanStatus(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<PlanStatus> {
  const { data, error } = await client.rpc('get_plan_status', { p_business_id: businessId });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) throw new Error('get_plan_status no devolvió datos');
  return {
    enabled: row.enabled,
    planCode: row.plan_code,
    planName: row.plan_name,
    priceArs: row.price_ars,
    maxActiveMembers: row.max_active_members,
    maxPacks: row.max_packs,
    featured: row.featured,
    activeClients: row.active_clients,
    activePacks: row.active_packs,
    state: readState(row.state),
    exhibited: row.exhibited,
    acceptingClients: row.accepting_clients,
    trialEndsAt: row.trial_ends_at,
    trialAvailable: row.trial_available,
    warningDays: row.warning_days,
    devTools: row.dev_tools,
  };
}

/** Starts the 14-day trial. The owner must have accepted: the database checks it too. */
export async function startPremiumTrial(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<string> {
  const { data, error } = await client.rpc('start_premium_trial', {
    p_business_id: businessId,
    p_consent: true,
  });
  if (error) throw new Error(error.message);
  return data;
}

/** Dev and local only: ends the running trial now, to see what happens afterwards. */
export async function expirePremiumTrial(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<void> {
  const { error } = await client.rpc('dev_expire_premium_trial', { p_business_id: businessId });
  if (error) throw new Error(error.message);
}

/** Slugs (out of the given ones) of the shops with the Alto plan: they get the "Destacado" seal. */
export async function loadFeaturedSlugs(
  client: TypedSupabaseClient,
  slugs: string[],
): Promise<Set<string>> {
  if (slugs.length === 0) return new Set();
  const { data, error } = await client.rpc('get_featured_slugs', { p_slugs: slugs });
  if (error) throw new Error(error.message);
  return new Set(data ?? []);
}
