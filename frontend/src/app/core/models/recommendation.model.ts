export type RecommendationCategory = 'SERVER_ERROR' | 'DEPENDENCY' | 'PERFORMANCE' | 'NETWORK';

export type RecommendationCause =
  | 'HTTP_500'
  | 'HTTP_503'
  | 'TIMEOUT'
  | 'HIGH_LATENCY'
  | 'CONNECTION_ERROR'
  | 'HIGH_ERROR_RATE';

export interface Recommendation {
  id: string;
  code: string;
  cause: RecommendationCause;
  category: RecommendationCategory;
  title: string;
  body: string;
  enabled: boolean;
}

export interface UpdateRecommendationRequest {
  title: string;
  body: string;
  enabled: boolean;
}
