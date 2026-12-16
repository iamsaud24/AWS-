export type WheelFinishId =
  | 'champagne-gold'
  | 'cnc-diamond-cut'
  | 'gloss-piano-black'
  | 'gunmetal-grey'
  | 'hyper-silver'
  | 'satin-bronze';

export interface WheelFinishPreset {
  id: WheelFinishId;
  name: string;
  shortLabel: string;
  description: string;
  swatchHex: string;
  secondarySwatchHex: string;
  meshColor: string;
  meshMetalness: number;
  meshRoughness: number;
  meshClearcoat: number;
  pocketColor: string;
  lipColor: string;
  lipMetalness: number;
  lipRoughness: number;
  rivetColor: string;
}

export type ServiceName =
  | 'CNC Diamond Cut'
  | 'Dent & Bend Repair'
  | 'Scratch & Curb Rash Removal'
  | 'Buy & Sell Old Alloys';

export interface ServiceItem {
  id: string;
  number: string;
  title: ServiceName;
  subtitle: string;
  description: string;
  specs: string[];
  turnaround: string;
  precisionMetric: string;
}

export type WorkCategory = 'CNC Diamond Cut' | 'Dent & Bend' | 'Color Refinish';

export interface WorkEntry {
  id: string;
  customerName: string;
  carModelAndWheelSize: string;
  category: WorkCategory;
  beforePhotoDataUrl: string;
  afterPhotoDataUrl: string;
  createdAt: string;
}

export interface ReviewEntry {
  id: string;
  customerName: string;
  carOrAlloyModel: string;
  rating: number; // 1 to 5
  reviewText: string;
  wheelPhotoDataUrl?: string;
  createdAt: string;
  verified?: boolean;
}

export interface QuoteFormData {
  name: string;
  phone: string;
  carModelWheelSize: string;
  serviceNeeded: ServiceName;
  notes?: string;
}

export interface EstimateSubmission extends QuoteFormData {
  id: string;
  createdAt: string;
  status?: 'new' | 'reviewed';
}

export type ScrollStageName = 'hero' | 'services' | 'work' | 'reviews' | 'contact';

export interface WheelChoreographyState {
  stage: ScrollStageName;
  positionX: number;
  positionY: number;
  positionZ: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  scale: number;
  rimLightIntensity: number;
}
