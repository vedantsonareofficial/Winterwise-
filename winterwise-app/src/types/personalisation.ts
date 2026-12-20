export type OutdoorActivityType =
  | 'short_walk'
  | 'long_walk'
  | 'cycling'
  | 'two_wheeler'
  | 'public_transport'

export type OutdoorDuration =
  | 'under_15m'
  | '15_to_45m'
  | '45_to_90m'
  | 'over_90m'

export interface PersonalisationPreferences {
  version: 1
  coldExtremities: boolean
  windAndColdSensitive: boolean
  drySkinCare: boolean
  sunsetVisibility: boolean
  icyFootingPrecaution: boolean
  activityType: OutdoorActivityType
  outdoorDuration: OutdoorDuration
}

export type RecommendationSource = 'preference' | 'weather' | 'combined'

export interface PersonalisedEquipmentItem {
  id: string
  title: string
  subtitle: string
  source: RecommendationSource
  sourceBadge: string
  reason: string
  priority: 'high' | 'medium' | 'low'
}

export interface PersonalisedEquipmentPlan {
  items: PersonalisedEquipmentItem[]
  summaryNote: string
  activePreferenceCount: number
}
