/**
 * Learnaxia — Ortak Rozet Sistemi (Single Source of Truth — Rule 12)
 * Tier'dan bağımsız, başarıya dayalı rozet tanımları ve hesaplama fonksiyonları.
 */

export type BadgeKey =
  | 'egitmen'
  | 'viral_icerik'
  | 'uretici'
  | 'hassas'
  | 'duzenli'
  | 'sm2_ustasi'
  | 'derin_ogrenme'
  | 'topluluk_yildizi';

export interface Badge {
  key: BadgeKey;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
  emoji: string;
  color: string;
}

export const BADGE_DEFINITIONS: Record<BadgeKey, Badge> = {
  egitmen: {
    key: 'egitmen',
    label: 'Eğitmen',
    labelEn: 'Mentor',
    description: '20+ farklı kullanıcı modülünü aktif olarak çalıştı',
    descriptionEn: '20+ unique users actively studied your modules',
    emoji: '🏫',
    color: '#3B82F6',
  },
  viral_icerik: {
    key: 'viral_icerik',
    label: 'Viral İçerik',
    labelEn: 'Viral Creator',
    description: 'Bir modülün 50+ kez kütüphaneye eklendi',
    descriptionEn: 'A module was saved to libraries 50+ times',
    emoji: '🚀',
    color: '#F59E0B',
  },
  uretici: {
    key: 'uretici',
    label: 'Üretici',
    labelEn: 'Builder',
    description: '5+ public modül oluşturdu',
    descriptionEn: 'Created 5+ public modules',
    emoji: '⚒️',
    color: '#8B5CF6',
  },
  hassas: {
    key: 'hassas',
    label: 'Hassas',
    labelEn: 'Sharpshooter',
    description: '30 günlük ortalama doğruluk ≥ %90',
    descriptionEn: '30-day average accuracy ≥ 90%',
    emoji: '🎯',
    color: '#10B981',
  },
  duzenli: {
    key: 'duzenli',
    label: 'Düzenli',
    labelEn: 'Consistent',
    description: 'Bir ayda 20+ farklı gün aktif çalıştı',
    descriptionEn: 'Studied on 20+ different days in a month',
    emoji: '📅',
    color: '#06B6D4',
  },
  sm2_ustasi: {
    key: 'sm2_ustasi',
    label: 'SM-2 Ustası',
    labelEn: 'SM-2 Master',
    description: 'Aylık 200+ SM-2 zamanında kart tekrarı',
    descriptionEn: '200+ on-time SM-2 card reviews in a month',
    emoji: '🧠',
    color: '#7C3AED',
  },
  derin_ogrenme: {
    key: 'derin_ogrenme',
    label: 'Derin Öğrenen',
    labelEn: 'Deep Learner',
    description: 'Zor kartlarda (güç < %40) ≥ %75 başarı',
    descriptionEn: '≥ 75% accuracy on hard cards (strength < 40%)',
    emoji: '🌊',
    color: '#1D4ED8',
  },
  topluluk_yildizi: {
    key: 'topluluk_yildizi',
    label: 'Topluluk Yıldızı',
    labelEn: 'Community Star',
    description: 'İçerikleri toplam 100+ kez aktif çalışıldı',
    descriptionEn: 'Content actively studied 100+ times in total',
    emoji: '⭐',
    color: '#F59E0B',
  },
};

export interface BadgeInput {
  contentAdoptionCount: number;    // toplam unique çalışan
  maxModuleSaveCount: number;      // en çok kaydedilen modülün save sayısı
  publicModulesCreated: number;    // public modül sayısı
  last30DayAccuracy: number;       // 0.0 – 1.0
  activeDaysThisMonth: number;     // bu ay aktif gün
  sm2OnTimeCardsThisMonth: number; // bu ay zamanında SM-2 kart
  hardCardAccuracy: number;        // 0.0 – 1.0, strengthScore < 0.4 olanlar
  totalContentStudies: number;     // toplam aktif içerik çalışma
}

/**
 * Verilen metriklere göre kazanılan rozetlerin key listesini döner.
 */
export function computeEarnedBadges(input: BadgeInput): BadgeKey[] {
  const earned: BadgeKey[] = [];

  if (input.contentAdoptionCount >= 20)     earned.push('egitmen');
  if (input.maxModuleSaveCount >= 50)        earned.push('viral_icerik');
  if (input.publicModulesCreated >= 5)       earned.push('uretici');
  if (input.last30DayAccuracy >= 0.90)       earned.push('hassas');
  if (input.activeDaysThisMonth >= 20)      earned.push('duzenli');
  if (input.sm2OnTimeCardsThisMonth >= 200) earned.push('sm2_ustasi');
  if (input.hardCardAccuracy >= 0.75)       earned.push('derin_ogrenme');
  if (input.totalContentStudies >= 100)     earned.push('topluluk_yildizi');

  return earned;
}

/**
 * Badge key listesini tam Badge objelerine çevirir
 */
export function getBadgeDetails(keys: BadgeKey[]): Badge[] {
  return keys.map((k) => BADGE_DEFINITIONS[k]).filter(Boolean);
}
