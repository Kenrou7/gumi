// Reparte un lote de avisos entre dispositivos. Sin Deno ni red: el envío real entra por `send`.
import { buildMessage, type PushMessage, type PushRow } from './pushMessage.ts';

/** Lo que devuelve el envío de un dispositivo; el código HTTP del servicio de push, si lo hubo. */
export type SendResult = { ok: true } | { ok: false; statusCode?: number };

export type Sender = (row: PushRow, message: PushMessage) => Promise<SendResult>;

export type DeliveryReport = { sent: number; failed: number; expired: string[] };

/** 404 y 410: el dispositivo se desinstaló o el permiso se quitó; no vuelve. */
export function isExpired(statusCode: number | undefined): boolean {
  return statusCode === 404 || statusCode === 410;
}

export async function deliver(rows: PushRow[], send: Sender): Promise<DeliveryReport> {
  const report: DeliveryReport = { sent: 0, failed: 0, expired: [] };
  await Promise.all(
    rows.map(async (row) => {
      const result = await send(row, buildMessage(row)).catch((): SendResult => ({
        ok: false,
        statusCode: undefined,
      }));
      if (result.ok) {
        report.sent += 1;
      } else if (isExpired(result.statusCode)) {
        report.expired.push(row.endpoint);
      } else {
        // Un fallo suelto (red, servicio caído) no borra el dispositivo: el aviso se pierde y listo.
        console.error('push failed', row.kind, result.statusCode ?? 'no response');
        report.failed += 1;
      }
    }),
  );
  return report;
}
