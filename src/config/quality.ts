/** Adaptive quality tiers (DESIGN §12). Tier 0 is the best; the governor steps between them. */
export interface QualityTier {
  name: string;
  /** Multiplies the backing-store resolution. */
  resolutionScale: number;
  /** Multiplies particle emission and the number of drifting motes. */
  particles: number;
  /** Number of light rays drawn. */
  rays: number;
  /** Ambient plankton in dark water (stage 5). */
  plankton: number;
}

export const QUALITY_TIERS: readonly QualityTier[] = [
  { name: 'high', resolutionScale: 1, particles: 1, rays: 9, plankton: 1 },
  { name: 'medium', resolutionScale: 0.85, particles: 0.7, rays: 6, plankton: 0.6 },
  { name: 'low', resolutionScale: 0.7, particles: 0.45, rays: 4, plankton: 0.35 },
];
