/** Credits that expire on one day (`YYYY-MM-DD`, Buenos Aires), closest first. */
export type CreditExpiry = { expiresOn: string; credits: number };

/** "2027-01-15" → "15/1" (no Date involved, so no timezone can shift the day). */
export function dayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split('-').map(Number);
  return `${day}/${month}`;
}

/** "Vencen: 3 el 15/1 · 2 el 30/1 · +1 más": the first `max` dates and how many are left out. */
export function expiriesText(expiries: CreditExpiry[], max = 2): string {
  if (expiries.length === 0) return 'Sin créditos vigentes';
  const shown = expiries.slice(0, max).map((e) => `${e.credits} el ${dayMonth(e.expiresOn)}`);
  const hidden = expiries.length - max;
  return `Vencen: ${[...shown, ...(hidden > 0 ? [`+${hidden} más`] : [])].join(' · ')}`;
}

/** Which dates a removal takes from: same order as adjust_credits (closest expiry first). */
export function removalBreakdown(expiries: CreditExpiry[], amount: number): CreditExpiry[] {
  const taken: CreditExpiry[] = [];
  let left = amount;
  for (const expiry of expiries) {
    if (left <= 0) break;
    const credits = Math.min(expiry.credits, left);
    taken.push({ expiresOn: expiry.expiresOn, credits });
    left -= credits;
  }
  return taken;
}

/** "Se quitan de los que vencen el 15/1" or, across dates, "Se quitan 3 del 15/1 y 1 del 30/1". */
export function removalText(expiries: CreditExpiry[], amount: number): string {
  const taken = removalBreakdown(expiries, amount);
  const [first] = taken;
  if (!first) return '';
  if (taken.length === 1) return `Se quitan de los que vencen el ${dayMonth(first.expiresOn)}`;
  const parts = taken.map((t) => `${t.credits} del ${dayMonth(t.expiresOn)}`);
  const last = parts.pop();
  return `Se quitan ${parts.join(', ')} y ${last}`;
}

/** "Los 3 nuevos vencen el 26/1" from `newExpiryText`'s "Vencen el 26/1"; empty if there is no date. */
export function addedExpiryText(amount: number, expiryText: string): string {
  const prefix = 'Vencen el ';
  if (!expiryText.startsWith(prefix)) return '';
  return `Los ${amount} nuevos vencen el ${expiryText.slice(prefix.length)}`;
}
