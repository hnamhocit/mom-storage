export type LibraryRoute =
  | { type: 'home' }
  | { type: 'browse' }
  | { type: 'collection'; collectionId: number | 'uncategorized' }
  | { type: 'manage-collections' }
  | { type: 'favorites' }
  | { type: 'settings' }

export function resolveLibraryRoute(pathname: string): LibraryRoute {
  if (pathname === '/library' || pathname === '/library/') return { type: 'browse' }
  if (pathname === '/favorites' || pathname === '/favorites/') return { type: 'favorites' }
  if (pathname === '/settings' || pathname === '/settings/') return { type: 'settings' }
  if (pathname === '/collections/manage' || pathname === '/collections/manage/') return { type: 'manage-collections' }
  const collectionMatch = pathname.match(/^\/collections\/(uncategorized|\d+)\/?$/)
  if (collectionMatch) {
    return { type: 'collection', collectionId: collectionMatch[1] === 'uncategorized' ? 'uncategorized' : Number(collectionMatch[1]) }
  }
  return { type: 'home' }
}

export function libraryRoutePath(route: LibraryRoute): string {
  switch (route.type) {
    case 'home': return '/'
    case 'browse': return '/library'
    case 'collection': return `/collections/${route.collectionId}`
    case 'manage-collections': return '/collections/manage'
    case 'favorites': return '/favorites'
    case 'settings': return '/settings'
  }
}
