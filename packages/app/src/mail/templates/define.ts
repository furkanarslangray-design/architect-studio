/**
 * Shape of one transactional message.
 *
 * A template is one file with both languages, so a translation cannot be added
 * without the other one and the placeholder set is visible side by side.
 */

export type MailLocale = "en" | "tr";

export interface TemplateBody {
  subject: string;
  text: string;
}

export const MAIL_LOCALES: readonly MailLocale[] = ["en", "tr"];

export function defineTemplate<T extends { id: string; en: TemplateBody; tr: TemplateBody }>(template: T): T {
  return template;
}

/** `{{name}}` placeholders in a subject or a body, in order. */
export function placeholdersOf(body: TemplateBody): string[] {
  const found = new Set<string>();
  for (const text of [body.subject, body.text]) {
    for (const match of text.matchAll(/\{\{(\w+)\}\}/g)) found.add(match[1]);
  }
  return [...found];
}
