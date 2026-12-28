import { ARE_POLYSTRAT_METRICS_AVAILABLE } from '../constants/featureFlags';
import { MetricValue } from '../types';
import { isPolystratAgent } from './agentMap';

/** The page then depends on `/agent/details` alone. */
export const isPolystratMetricsUnavailable = isPolystratAgent && !ARE_POLYSTRAT_METRICS_AVAILABLE;

export const isKnown = (value: MetricValue): value is number => typeof value === 'number';
