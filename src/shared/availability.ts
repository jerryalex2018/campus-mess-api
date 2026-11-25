export const AVAILABILITY_LEVELS = [100, 70, 50, 30, 20, 10, 0] as const;
export type AvailabilityLevel = (typeof AVAILABILITY_LEVELS)[number];
export const isAvailable = (level: AvailabilityLevel) => level > 0;
