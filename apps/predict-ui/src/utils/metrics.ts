import { MetricValue } from '../types';

export const isKnown = (value: MetricValue): value is number => typeof value === 'number';
