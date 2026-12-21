/**
 * The commitment every business owner makes: no health data about their clients. It is stored
 * like a legal acceptance (user, kind, version, date). A new `version` asks owners again.
 */
export const HEALTH_PLEDGE = {
  kind: 'health_data_pledge',
  version: '2026-12-21',
  label: 'No voy a pedir ni cargar datos de salud de mis clientes.',
} as const;

export type PledgeAcceptance = { kind: string; version: string };

export function hasCurrentHealthPledge(acceptances: readonly PledgeAcceptance[]): boolean {
  return acceptances.some(
    (row) => row.kind === HEALTH_PLEDGE.kind && row.version === HEALTH_PLEDGE.version,
  );
}
