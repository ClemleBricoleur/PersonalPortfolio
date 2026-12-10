// Dates shown to visitors. Content dates are months (content.config.ts turns
// "2023-09" into a Date on the 1st at 00:00 UTC), so they are always formatted
// in UTC: in a time zone behind UTC, such as Montreal, the same Date is still
// the last day of the previous month and would show the wrong month.
import { useTranslations, type Lang } from '../i18n/ui';

/**
 * A period, written the way each language writes it:
 *   fr: "sept.–déc. 2023", "sept. 2022 – déc. 2026", "depuis sept. 2025"
 *   en: "Sep – Dec 2023", "Sep 2022 – Dec 2026", "since Sep 2025"
 * No end date means the thing is still going on.
 */
export function formatPeriod(start: Date, end: Date | undefined, lang: Lang): string {
  const format = new Intl.DateTimeFormat(lang, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  if (end === undefined) {
    return `${useTranslations(lang)('period.since')} ${format.format(start)}`;
  }

  // formatRange() writes the shared part once ("sept.–déc. 2023", not
  // "sept. 2023 – déc. 2023") and picks each language's dash and spacing.
  // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatRange
  return format.formatRange(start, end);
}
