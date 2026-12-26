export function formatUserFullName(user, fallback = null) {
  if (!user) return fallback;
  const combined = [user.firstName, user.lastName]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(' ');
  return combined || fallback;
}
