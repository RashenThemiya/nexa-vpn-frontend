const customerDestinations = new Set([
  '/',
  '/packages',
  '/orders',
  '/account',
  '/help',
  '/wallet',
  '/referrals',
  '/notifications',
  '/support',
]);

export function homeForUser(user) {
  return user?.role === 'ADMIN' ? '/admin' : '/';
}

export function destinationAfterLogin(user, requestedPath) {
  if (user?.role === 'ADMIN') return '/admin';
  if (
    typeof requestedPath !== 'string' ||
    !requestedPath.startsWith('/') ||
    requestedPath.startsWith('//') ||
    requestedPath.includes('\\')
  )
    return '/';
  try {
    const url = new URL(requestedPath, 'https://portal.invalid');
    return url.origin === 'https://portal.invalid' && customerDestinations.has(url.pathname)
      ? url.pathname + url.search + url.hash
      : '/';
  } catch {
    return '/';
  }
}
