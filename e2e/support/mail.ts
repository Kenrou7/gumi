import { expect } from '@playwright/test';

const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:54324';

/** The 6-digit code of the newest mail Mailpit holds for `email`. */
export async function latestCode(email: string): Promise<string> {
  let code: string | undefined;
  await expect
    .poll(async () => {
      const list = await fetch(
        `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const { messages } = (await list.json()) as { messages: { ID: string }[] };
      if (messages.length === 0) return false;
      const mail = await fetch(`${MAILPIT}/api/v1/message/${messages[0]?.ID}`);
      const { Text } = (await mail.json()) as { Text: string };
      code = /\b(\d{6})\b/.exec(Text)?.[1];
      return code !== undefined;
    })
    .toBe(true);
  return code as string;
}

/** Waits until Mailpit holds a mail to `email` whose subject contains `subject`; returns its text. */
export async function mailWithSubject(email: string, subject: string): Promise<string> {
  let text: string | undefined;
  await expect
    .poll(async () => {
      const list = await fetch(
        `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email} subject:"${subject}"`)}`,
      );
      const { messages } = (await list.json()) as { messages: { ID: string }[] };
      if (messages.length === 0) return false;
      const mail = await fetch(`${MAILPIT}/api/v1/message/${messages[0]?.ID}`);
      text = ((await mail.json()) as { Text: string }).Text;
      return true;
    })
    .toBe(true);
  return text as string;
}
