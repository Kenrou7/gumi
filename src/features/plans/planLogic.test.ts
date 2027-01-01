import type { PlanStatus } from './planApi';
import {
  clientLimitLabel,
  clientsLeft,
  consequences,
  formatPlanPrice,
  isSnoozed,
  nearLimitMessage,
  packLimitLabel,
  planChipLabel,
  planNotice,
  trialDaysLeft,
  trialErrorMessage,
} from './planLogic';

const NOW = new Date('2027-01-10T12:00:00Z');

function status(overrides: Partial<PlanStatus> = {}): PlanStatus {
  return {
    enabled: true,
    planCode: 'free',
    planName: 'Gratis',
    priceArs: 0,
    maxActiveMembers: 30,
    maxPacks: 1,
    featured: false,
    activeClients: 10,
    activePacks: 0,
    state: 'ok',
    exhibited: true,
    acceptingClients: true,
    trialEndsAt: null,
    trialAvailable: true,
    warningDays: 3,
    devTools: false,
    ...overrides,
  };
}

describe('labels', () => {
  it('words prices and limits', () => {
    expect(formatPlanPrice(0)).toBe('Gratis');
    expect(formatPlanPrice(34900)).toMatch(/34\.900.*\/mes/);
    expect(clientLimitLabel(30)).toBe('Hasta 30 clientes activos');
    expect(clientLimitLabel(null)).toBe('Clientes activos ilimitados');
    expect(packLimitLabel(1)).toBe('Clase suelta y 1 pack');
    expect(packLimitLabel(5)).toBe('Clase suelta y hasta 5 packs');
    expect(packLimitLabel(null)).toBe('Packs ilimitados');
  });
});

describe('clientsLeft', () => {
  it('counts down to the limit and never goes below zero', () => {
    expect(clientsLeft(status({ activeClients: 27 }))).toBe(3);
    expect(clientsLeft(status({ activeClients: 40 }))).toBe(0);
    expect(clientsLeft(status({ maxActiveMembers: null }))).toBeNull();
  });
});

describe('planNotice', () => {
  it('shows nothing while the switch is off or inside the limit', () => {
    expect(planNotice(status({ enabled: false, state: 'over', exhibited: false }))).toBe('none');
    expect(planNotice(status())).toBe('none');
  });

  it('warns near the limit', () => {
    expect(planNotice(status({ state: 'near', activeClients: 26 }))).toBe('near');
  });

  it('is fixed when the shop left Explorar and soft when it keeps its exposure', () => {
    expect(planNotice(status({ state: 'over', exhibited: false }))).toBe('over-hidden');
    expect(planNotice(status({ state: 'over', exhibited: true, planCode: 'intermediate' }))).toBe(
      'over-soft',
    );
  });
});

describe('messages', () => {
  it('says how many clients are left', () => {
    expect(nearLimitMessage(status({ state: 'near', activeClients: 25 }))).toContain(
      'Solo podés tener 5 clientes más',
    );
    expect(nearLimitMessage(status({ state: 'near', activeClients: 29 }))).toContain(
      'Solo podés tener 1 cliente más',
    );
  });

  it('invites the Intermedio plan to the Alto one', () => {
    const message = nearLimitMessage(
      status({ planCode: 'intermediate', maxActiveMembers: 500, activeClients: 497 }),
    );
    expect(message).toContain('al plan Alto');
  });

  it('keeps the exposure in the consequences of Intermedio only', () => {
    expect(consequences(status()).join(' ')).toContain('sale de Explorar');
    expect(consequences(status({ planCode: 'intermediate' })).join(' ')).toContain(
      'sigue en Explorar',
    );
  });

  it('explains a failed trial', () => {
    expect(trialErrorMessage(new Error('trial_already_used'))).toMatch(/ya usó/);
    expect(trialErrorMessage(new Error('boom'))).toMatch(/No pudimos/);
  });
});

describe('trial', () => {
  it('counts whole days left, rounding up, and ends at zero', () => {
    expect(trialDaysLeft('2027-01-20T12:00:00Z', NOW)).toBe(10);
    expect(trialDaysLeft('2027-01-10T18:00:00Z', NOW)).toBe(1);
    expect(trialDaysLeft('2027-01-10T11:00:00Z', NOW)).toBeNull();
    expect(trialDaysLeft(null, NOW)).toBeNull();
  });

  it('labels the header tag', () => {
    expect(planChipLabel(status(), NOW)).toBe('Gratis · Probá premium');
    expect(planChipLabel(status({ trialAvailable: false }), NOW)).toBe('Gratis');
    expect(planChipLabel(status({ trialEndsAt: '2027-01-13T12:00:00Z' }), NOW)).toBe(
      'Prueba premium · 3 días',
    );
    expect(planChipLabel(status({ planCode: 'high' }), NOW)).toBeNull();
    expect(planChipLabel(status({ enabled: false }), NOW)).toBeNull();
  });
});

describe('isSnoozed', () => {
  const closedAt = String(NOW.getTime() - 2 * 86_400_000);

  it('hides the notice for the configured days and brings it back after', () => {
    expect(isSnoozed(closedAt, 3, NOW)).toBe(true);
    expect(isSnoozed(closedAt, 2, NOW)).toBe(false);
  });

  it('is not snoozed when never closed or unreadable', () => {
    expect(isSnoozed(null, 3, NOW)).toBe(false);
    expect(isSnoozed('nope', 3, NOW)).toBe(false);
  });
});
