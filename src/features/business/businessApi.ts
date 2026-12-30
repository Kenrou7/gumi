import { track } from '@/lib/analytics/analytics';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { readBookingMode, type BookingMode } from '@/features/bookingMode/bookingModeLogic';

import { readLocation } from './locationLogic';
import type { BusinessProfileInput } from './validation';

export type BusinessSettings = BusinessProfileInput & { cancellationEnabled: boolean };
/** What the owner edits in Mi comercio (new shops are listed in Explorar by default). */
export type EditableBusiness = BusinessSettings & {
  listedInExplore: boolean;
  /** Every booking waits for the teacher to confirm it (shops with a secretary). */
  requiresValidation: boolean;
};
export type Business = EditableBusiness & {
  id: string;
  slug: string;
  cancellationHours: number;
  logoPath: string | null;
  /** When the owner paused the business (no new bookings, hidden from Explorar), or null. */
  pausedAt: string | null;
  /** How clients book: fixed slots or free hours. Changed only through set_booking_mode. */
  bookingMode: BookingMode;
};
export type NewBusiness = BusinessSettings & { slug: string; bookingMode: BookingMode };

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function isSlugAvailable(client: TypedSupabaseClient, slug: string): Promise<boolean> {
  const { data, error } = await client.rpc('is_slug_available', { p_slug: slug });
  throwIfError(error);
  return data === true;
}

/** Creates business + teacher (the owner) + Free plan subscription in one transaction. */
export async function createBusiness(
  client: TypedSupabaseClient,
  input: NewBusiness,
): Promise<string> {
  const { data, error } = await client.rpc('create_business', {
    p_name: input.name,
    p_slug: input.slug,
    p_address: input.address,
    p_contact_phone: input.contactPhone,
    p_description: input.description,
    p_cancellation_enabled: input.cancellationEnabled,
    p_latitude: input.location?.latitude,
    p_longitude: input.location?.longitude,
    p_booking_mode: input.bookingMode,
  });
  throwIfError(error);
  if (!data) throw new Error('create_business returned no id');
  track({ name: 'business_created' });
  return data;
}

/** The signed-in owner's business (v1: one per owner), or null if there is none yet. */
export async function loadMyBusiness(
  client: TypedSupabaseClient,
  userId: string,
): Promise<Business | null> {
  const { data, error } = await client
    .from('business')
    .select(
      'id, name, slug, address, contact_phone, description, cancellation_enabled, cancellation_hours, listed_in_explore, requires_validation, logo_path, paused_at, latitude, longitude, booking_mode',
    )
    .eq('owner_id', userId)
    .maybeSingle();
  throwIfError(error);
  if (!data) return null;
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    address: data.address ?? '',
    contactPhone: data.contact_phone ?? '',
    description: data.description ?? '',
    cancellationEnabled: data.cancellation_enabled,
    cancellationHours: data.cancellation_hours,
    logoPath: data.logo_path,
    listedInExplore: data.listed_in_explore,
    requiresValidation: data.requires_validation,
    pausedAt: data.paused_at,
    bookingMode: readBookingMode(data.booking_mode),
    location: readLocation(data.latitude, data.longitude),
  };
}

export async function updateBusiness(
  client: TypedSupabaseClient,
  id: string,
  input: EditableBusiness,
): Promise<void> {
  const { error } = await client
    .from('business')
    .update({
      name: input.name.trim(),
      address: input.address.trim() || null,
      contact_phone: input.contactPhone.trim() || null,
      description: input.description.trim() || null,
      cancellation_enabled: input.cancellationEnabled,
      listed_in_explore: input.listedInExplore,
      requires_validation: input.requiresValidation,
      latitude: input.location?.latitude ?? null,
      longitude: input.location?.longitude ?? null,
    })
    .eq('id', id);
  throwIfError(error);
}

/** Pauses or reactivates the business. Returns how many future bookings the pause cancelled. */
export async function setBusinessPaused(
  client: TypedSupabaseClient,
  id: string,
  paused: boolean,
): Promise<number> {
  const { data, error } = await client.rpc('set_business_paused', {
    p_business_id: id,
    p_paused: paused,
  });
  throwIfError(error);
  return data ?? 0;
}
