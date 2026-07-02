export function isAdminUser(user) {
  return user?.user_type === 'admin'
}

export function isAdminPath(path = '') {
  if (!path || typeof path !== 'string') return false
  return path === '/admin' || path.startsWith('/admin/')
}

export function resolvePostLoginPath(path, user) {
  const target = path || '/'

  if (isAdminPath(target) && !isAdminUser(user)) {
    return '/'
  }

  return target
}
