import type { NegocioDetalle } from '@turnos/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const useDetalle = (slug: string) =>
  useQuery({ queryKey: ['negocio', slug], queryFn: () => api<NegocioDetalle>(`/negocios/${slug}`) });
