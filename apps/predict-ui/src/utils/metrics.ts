import { ARE_POLYSTRAT_METRICS_AVAILABLE } from '../constants/featureFlags';
import { MetricValue } from '../types';
import { isPolystratAgent } from './agentMap';

export const isPolystratMetricsUnavailable = isPolystratAgent && !ARE_POLYSTRAT_METRICS_AVAILABLE;

export const isKnown = (value: MetricValue): value is number => typeof value === 'number';
