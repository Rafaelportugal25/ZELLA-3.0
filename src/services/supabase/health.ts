import type { HealthDay } from '@/types/models';
import type { HealthService } from '@/services/types';

import { ServiceError } from '../errors';

const DEVICES = ['apple_health', 'health_connect', 'garmin', 'whoop', 'oura'] as const;
const notYet = () => Promise.reject(new ServiceError('not_allowed'));

/** Without a device there is no number to show, and none is made up. */
export const healthHistory = async (_days: number): Promise<HealthDay[]> => [];

// PENDENTE(backend): Saúde: ler sono, HRV e FC de Apple Saúde, Health Connect, Garmin, Whoop e Oura.
export const health: HealthService = {
  devices: async () =>
    DEVICES.map((id) => ({ id, status: 'disconnected' as const, lastSync: null })),
  connect: notYet,
  disconnect: notYet,
  workouts: async () => null,
  history: healthHistory,
  simulateRecovery: notYet,
};
