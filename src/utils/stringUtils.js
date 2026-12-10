export function getInitials(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return 'U';
  }

  return value
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
