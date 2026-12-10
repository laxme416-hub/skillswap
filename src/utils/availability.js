export const DEFAULT_TIME_SUGGESTIONS = ['09:00', '12:00', '16:00', '19:00'];

export function normalizeTime(value) {
  if (typeof value !== 'string') return null;
  const time = value.trim();
  const twentyFourHour = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (twentyFourHour) return time;

  const twelveHour = /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i.exec(time);
  if (!twelveHour) return null;

  let hour = Number(twelveHour[1]) % 12;
  if (twelveHour[3].toUpperCase() === 'PM') hour += 12;
  return `${String(hour).padStart(2, '0')}:${twelveHour[2]}`;
}

export function formatTime(value) {
  const time = normalizeTime(value);
  if (!time) return '';
  const [hour, minute] = time.split(':').map(Number);
  const period = hour >= 12 ? 'PM' : 'AM';
  return `${String(hour % 12 || 12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

export function normalizeAvailability(value) {
  if (!Array.isArray(value)) return [];
  const dates = new Map();

  value.forEach((entry) => {
    if (!entry || typeof entry.date !== 'string' || !isValidDate(entry.date)) return;
    const slots = Array.isArray(entry.slots)
      ? entry.slots
      : entry.time !== undefined
        ? [entry.time]
        : [];
    const normalized = slots.map(normalizeTime).filter(Boolean);
    const existing = dates.get(entry.date) || new Set();
    normalized.forEach((slot) => existing.add(slot));
    dates.set(entry.date, existing);
  });

  return [...dates.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, slots]) => ({ date, slots: [...slots].sort() }));
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isActiveBookingStatus(status) {
  return ['PENDING', 'APPROVED', 'CONFIRMED'].includes(status);
}

export function isSlotBooked(bookings, date, time) {
  const normalizedTime = normalizeTime(time);
  return bookings.some((booking) => (
    isActiveBookingStatus(booking.status)
    && booking.date === date
    && normalizeTime(booking.time) === normalizedTime
  ));
}

export function slotReservationId(date, time) {
  return `${date}_${time.replace(':', '-')}`;
}
