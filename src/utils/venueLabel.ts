/** Подпись площадки для заголовков списков гостей: «Город • Название» (или адрес, если названия нет). */
export function venueLabel(
  venue?: { city?: string | null; venueName?: string | null; address?: string | null } | null,
): string {
  if (!venue) return "";
  return [venue.city, venue.venueName || venue.address].filter(Boolean).join(" • ");
}
