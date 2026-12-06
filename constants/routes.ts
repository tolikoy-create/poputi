export type RouteId =
  | 'churapcha-yakutsk'
  | 'yakutsk-churapcha'
  | 'churapcha-bestyakh'
  | 'bestyakh-churapcha'
  | 'neighbors';

export type RouteInfo = {
  id: RouteId;
  /** Максимальная цена в рублях. null — лимит не задан. */
  cap: number | null;
};

export const ROUTES: RouteInfo[] = [
  { id: 'churapcha-yakutsk', cap: 1500 },
  { id: 'yakutsk-churapcha', cap: 1500 },
  { id: 'churapcha-bestyakh', cap: 1200 },
  { id: 'bestyakh-churapcha', cap: 1200 },
  { id: 'neighbors', cap: null },
];

export function routeById(id: RouteId): RouteInfo {
  const route = ROUTES.find((item) => item.id === id);
  if (!route) {
    throw new Error(`Unknown route: ${id}`);
  }
  return route;
}
