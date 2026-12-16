export type SocialPlatform =
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'snapchat'
  | 'telegram'
  | 'whatsapp'
  | 'x'
  | 'website';

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  label?: string;
  url: string;
}

export interface AgencySettings {
  id: string;
  name: string;
  logoUrl?: string | null;
  phonePrimary: string;
  phoneSecondary?: string | null;
  whatsapp: string;
  address: string;
  email?: string | null;
  aboutTitle?: string | null;
  aboutContent?: string | null;
  socialLinks?: SocialLink[];
}

export interface PendingChangeItem {
  before: unknown;
  after: unknown;
}

export interface PendingChangesPayload {
  editedAt: string;
  editedById: string;
  wasApproved: boolean;
  changes: Record<string, PendingChangeItem>;
}

export interface Property {
  id: string;
  code: string;
  title: string;
  description?: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  propertyType: string;
  transactionType: string;
  areaSqm: number;
  dimensions?: string | null;
  frontageMeters?: number | null;
  streetWidth?: number | null;
  streetWidth2?: number | null;
  isCorner?: boolean;
  nearestLandmark?: string | null;
  nearestLandmarkAr?: string | null;
  nearestLandmarkEn?: string | null;
  price: number;
  currency: string;
  floors?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  facing?: string | null;
  latitude?: number;
  longitude?: number;
  neighborhood: string;
  images: string[];
  thumbnailUrl?: string | null;
  imageCount?: number;
  videoLink?: string | null;
  status: string;
  submitterId?: string | null;
  isOwner?: boolean;
  bumpedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  pendingChanges?: PendingChangesPayload | null;
  analytics?: Analytics;
  owner?: CrmEntry | null;
  ownerContact?: OwnerContact | null;
}

export interface OwnerContact {
  id?: string;
  customerName: string;
  phone: string;
  notes?: string | null;
}

export interface Analytics {
  viewsCount: number;
  phoneClicks: number;
  whatsappClicks: number;
  saleContractsCount: number;
  rentContractsCount: number;
  property?: { code: string; title: string; status: string };
}

export interface Staff {
  id: string;
  profileId?: string | null;
  name: string;
  photoUrl?: string | null;
  position: string;
  phoneNumber: string;
  bio?: string | null;
  active?: boolean;
  showOnProperties?: boolean;
  username?: string;
  email?: string | null;
  role?: 'ADMIN' | 'STAFF' | 'CLIENT' | null;
  hasAccount?: boolean;
}

export interface CrmEntry {
  id: string;
  customerName: string;
  phone: string;
  email?: string | null;
  propertyInterests: string[];
  notes?: string | null;
  budget?: number | null;
  budgetCurrency?: string | null;
  status: string;
}

export interface Contract {
  id: string;
  propertyId: string;
  clientName: string;
  amount: number;
  date: string;
  contractType: string;
  documentUrl?: string | null;
  property?: Property;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  needsProfileCompletion?: boolean;
  role: 'ADMIN' | 'STAFF' | 'CLIENT';
  username?: string;
  photoUrl?: string | null;
  phoneNumber?: string | null;
  position?: string | null;
}

export interface PropertyFilters {
  code?: string;
  minArea?: string;
  maxArea?: string;
  minPrice?: string;
  maxPrice?: string;
  neighborhood?: string;
  floor?: string;
  facing?: string;
  streetWidth?: string;
  minStreetWidth?: string;
  maxStreetWidth?: string;
  propertyType?: string;
  transactionType?: string;
}

export interface Neighborhood {
  id: string;
  name: string;
  /** City/district id — e.g. sulaymaniyah, kalar */
  city?: string | null;
  nameEn?: string | null;
  nameKu?: string | null;
  nameAr?: string | null;
  latitude: number;
  longitude: number;
  aliases: string[];
  createdAt: string;
  propertyCount?: number;
}
