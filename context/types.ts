import type { Role } from '@/constants/i18n';
import type { RouteId } from '@/constants/routes';

export type Trip = {
  id: string;
  role: Role;
  routeId: RouteId;
  date: string;
  time: string;
  price: number;
  seats: number;
  parcels: boolean;
  phone: string;
  comment: string;
  author: string;
};
