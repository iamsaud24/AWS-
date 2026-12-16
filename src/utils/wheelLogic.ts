import {
  EstimateSubmission,
  QuoteFormData,
  ReviewEntry,
  ServiceItem,
  WheelChoreographyState,
  WheelFinishId,
  WheelFinishPreset,
  WorkCategory,
  WorkEntry,
} from '../types';

export const SHOP_WHATSAPP_NUMBER = '917738786052';
export const SHOP_DISPLAY_PHONE = '+91 77387 86052';
export const SHOP_ADDRESS =
  'Kismat Nagar, B-26, CST Road, Kapadia Nagar, Kurla West, Kurla, Mumbai, Maharashtra 400070, India';
export const SHOP_MAPS_LINK = 'https://maps.app.goo.gl/BjnzKDASTYedSVZk7';
export const SHOP_MAPS_EMBED_URL =
  'https://www.google.com/maps?q=19.075955,72.876317+(Alloy+Wheel+Repair+Service+-+Sangam+Aluminum+Works)&z=17&output=embed';
export const SHOP_WORKING_HOURS = {
  openDays: 'Saturday – Thursday: 11:00 AM – 08:30 PM',
  closedDay: 'Friday: Closed',
};
export const OWNER_DEFAULT_PIN = '1234';

export const WHEEL_FINISHES: WheelFinishPreset[] = [
  {
    id: 'champagne-gold',
    name: 'Champagne Gold Mesh + Chrome Lip',
    shortLabel: 'Champagne Gold',
    description: 'Satin Champagne Gold cross-lace lattice with stepped mirror-polished chrome barrel and 24K gold hardware.',
    swatchHex: '#C8A24A',
    secondarySwatchHex: '#F4F6F8',
    meshColor: '#C8A24A',
    meshMetalness: 0.85,
    meshRoughness: 0.24,
    meshClearcoat: 0.35,
    pocketColor: '#8E6F28',
    lipColor: '#F5F7FA',
    lipMetalness: 1.0,
    lipRoughness: 0.06,
    rivetColor: '#D4AF37',
  },
  {
    id: 'cnc-diamond-cut',
    name: 'CNC Diamond Cut (Machined Silver + Gloss Black)',
    shortLabel: 'CNC Diamond Cut',
    description: 'Laser-probed CNC lathe machined silver face with high-contrast Gloss Black inner spoke pockets and acrylic clear-coat.',
    swatchHex: '#E8ECEF',
    secondarySwatchHex: '#0A0A0C',
    meshColor: '#E8ECEF',
    meshMetalness: 0.96,
    meshRoughness: 0.1,
    meshClearcoat: 1.0,
    pocketColor: '#0B0B0D',
    lipColor: '#F5F7FA',
    lipMetalness: 1.0,
    lipRoughness: 0.05,
    rivetColor: '#D4AF37',
  },
  {
    id: 'gloss-piano-black',
    name: 'Gloss Piano Black',
    shortLabel: 'Piano Black',
    description: 'Deep wet-look Piano Black powder coat across the mesh face contrasted against a mirror-polished chrome lip.',
    swatchHex: '#121316',
    secondarySwatchHex: '#F4F6F8',
    meshColor: '#141518',
    meshMetalness: 0.72,
    meshRoughness: 0.08,
    meshClearcoat: 1.0,
    pocketColor: '#070708',
    lipColor: '#F5F7FA',
    lipMetalness: 1.0,
    lipRoughness: 0.06,
    rivetColor: '#D4AF37',
  },
  {
    id: 'gunmetal-grey',
    name: 'Gunmetal Grey',
    shortLabel: 'Gunmetal Grey',
    description: 'OEM+ metallic anthracite gunmetal finish with fine metallic flake and polished deep-dish outer barrel.',
    swatchHex: '#4E535A',
    secondarySwatchHex: '#F4F6F8',
    meshColor: '#4E535A',
    meshMetalness: 0.88,
    meshRoughness: 0.22,
    meshClearcoat: 0.65,
    pocketColor: '#25282C',
    lipColor: '#F5F7FA',
    lipMetalness: 1.0,
    lipRoughness: 0.06,
    rivetColor: '#D4AF37',
  },
  {
    id: 'hyper-silver',
    name: 'Hyper Silver',
    shortLabel: 'Hyper Silver',
    description: 'Liquid-metallic multi-stage Hyper Silver coating engineered for maximum light reflection across every spoke bevel.',
    swatchHex: '#D8DEE6',
    secondarySwatchHex: '#F4F6F8',
    meshColor: '#D8DEE6',
    meshMetalness: 0.94,
    meshRoughness: 0.14,
    meshClearcoat: 0.85,
    pocketColor: '#7A828C',
    lipColor: '#F5F7FA',
    lipMetalness: 1.0,
    lipRoughness: 0.06,
    rivetColor: '#D4AF37',
  },
  {
    id: 'satin-bronze',
    name: 'Satin Bronze',
    shortLabel: 'Satin Bronze',
    description: 'Motorsport-grade anodized Satin Bronze mesh face paired with a mirror-polished stepped lip and gold assembly bolts.',
    swatchHex: '#8C6239',
    secondarySwatchHex: '#F4F6F8',
    meshColor: '#8C6239',
    meshMetalness: 0.84,
    meshRoughness: 0.26,
    meshClearcoat: 0.3,
    pocketColor: '#4F351C',
    lipColor: '#F5F7FA',
    lipMetalness: 1.0,
    lipRoughness: 0.06,
    rivetColor: '#D4AF37',
  },
];

export const CORE_SERVICES: ServiceItem[] = [
  {
    id: 'cnc-diamond-cut',
    number: '01',
    title: 'CNC Diamond Cut',
    subtitle: 'Precision lathe machining & clear-coat sealing',
    description:
      'Laser-profiled CNC lathe resurfacing removes oxidation and face damage with sub-millimeter accuracy, creating factory-spec iridescent machining lines sealed under high-solid UV clear coat.',
    specs: ['Laser Profile Scanning', '0.01mm Diamond Tip Lathe', 'OEM High-Bake Acrylic Clear Coat'],
    turnaround: '24–48 Hours',
    precisionMetric: '0.01 mm Tolerance',
  },
  {
    id: 'dent-bend-repair',
    number: '02',
    title: 'Dent & Bend Repair',
    subtitle: 'Hydraulic straightening & structural truing',
    description:
      'Electro-hydraulic straightening presses and controlled heat induction restore bent inner barrels and flat-spotted lips back to true concentricity, eliminating high-speed steering vibration.',
    specs: ['Dial-Gauge Runout Check', 'Controlled Thermal Relief', 'Dynamic Road-Force Balancing'],
    turnaround: 'Same-Day Available',
    precisionMetric: '< 0.25 mm Runout',
  },
  {
    id: 'scratch-curb-rash',
    number: '03',
    title: 'Scratch & Curb Rash Removal',
    subtitle: 'TIG welding, resurfacing & custom paint/powder coat',
    description:
      'Deep curb gouges are filled with matching aluminum-alloy TIG weld filler—never brittle body putty—then contoured, media-blasted, and finished in OEM or bespoke powder coat.',
    specs: ['6061 Aluminum TIG Welding', 'Multi-Stage Media Blasting', 'Electrostatic Powder Coating'],
    turnaround: '24–36 Hours',
    precisionMetric: '100% Metal Fill',
  },
  {
    id: 'buy-sell-alloys',
    number: '04',
    title: 'Buy & Sell Old Alloys',
    subtitle: 'Certified used & refurbished OEM/aftermarket alloy sets',
    description:
      'Trade in your old alloy wheels or upgrade to structural-tested, freshly refurbished OEM and multi-piece aftermarket sets inspected for zero cracks, true balance, and showroom finish.',
    specs: ['Crack & X-Ray Dye Inspection', 'Direct Trade-In Valuation', 'Fitment & Offset Consultation'],
    turnaround: 'Instant Valuation',
    precisionMetric: '4-Point Certified',
  },
];

export function getFinishPreset(id: WheelFinishId): WheelFinishPreset {
  return WHEEL_FINISHES.find((f) => f.id === id) || WHEEL_FINISHES[0];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Pure 5-stage scroll choreography calculation for the 3D alloy wheel:
 * 1. Hero (0.00): Right side, large and angled to show deep-dish lip and mesh depth.
 * 2. Services (0.25): Glides to left side and zooms slightly toward rim edge/spokes while rotating.
 * 3. Our Work (0.50): Scales down and shifts to a subtle, crisp corner/side position so Before & After photos have full focus.
 * 4. Customer Reviews (0.75): Returns to the right side with a slow, sleek spin.
 * 5. Contact Us (1.00): Frames cleanly on the bottom-left with dramatic rim lighting.
 */
export function computeScrollChoreography(
  rawProgress: number,
  isMobile = false
): WheelChoreographyState {
  const progress = Math.max(0, Math.min(1, Number.isFinite(rawProgress) ? rawProgress : 0));

  const keyframes: Array<{
    at: number;
    stage: WheelChoreographyState['stage'];
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    scale: number;
    rimLight: number;
  }> = isMobile
    ? [
        {
          at: 0.0,
          stage: 'hero',
          x: 0.0,
          y: 0.55,
          z: 0.0,
          rx: 0.1,
          ry: -0.32,
          rz: 0.0,
          scale: 0.78,
          rimLight: 2.2,
        },
        {
          at: 0.25,
          stage: 'services',
          x: -0.45,
          y: 0.15,
          z: 0.35,
          rx: 0.16,
          ry: 0.42,
          rz: Math.PI * 0.65,
          scale: 0.86,
          rimLight: 2.6,
        },
        {
          at: 0.5,
          stage: 'work',
          x: 0.72,
          y: 0.92,
          z: -0.6,
          rx: 0.08,
          ry: -0.45,
          rz: Math.PI * 1.25,
          scale: 0.52,
          rimLight: 1.8,
        },
        {
          at: 0.75,
          stage: 'reviews',
          x: 0.48,
          y: 0.05,
          z: 0.0,
          rx: 0.12,
          ry: -0.35,
          rz: Math.PI * 1.9,
          scale: 0.74,
          rimLight: 2.4,
        },
        {
          at: 1.0,
          stage: 'contact',
          x: -0.52,
          y: -0.42,
          z: 0.15,
          rx: -0.14,
          ry: 0.48,
          rz: Math.PI * 2.5,
          scale: 0.78,
          rimLight: 3.8,
        },
      ]
    : [
        {
          at: 0.0,
          stage: 'hero',
          x: 1.92,
          y: 0.05,
          z: 0.0,
          rx: 0.08,
          ry: -0.34,
          rz: 0.0,
          scale: 1.02,
          rimLight: 2.4,
        },
        {
          at: 0.25,
          stage: 'services',
          x: -2.05,
          y: 0.02,
          z: 0.35,
          rx: 0.15,
          ry: 0.46,
          rz: Math.PI * 0.75,
          scale: 1.12,
          rimLight: 2.8,
        },
        {
          at: 0.5,
          stage: 'work',
          x: 2.45,
          y: 0.82,
          z: -0.5,
          rx: 0.12,
          ry: -0.5,
          rz: Math.PI * 1.4,
          scale: 0.66,
          rimLight: 1.9,
        },
        {
          at: 0.75,
          stage: 'reviews',
          x: 1.98,
          y: -0.04,
          z: 0.05,
          rx: 0.1,
          ry: -0.36,
          rz: Math.PI * 2.05,
          scale: 0.98,
          rimLight: 2.6,
        },
        {
          at: 1.0,
          stage: 'contact',
          x: -2.02,
          y: -0.34,
          z: 0.15,
          rx: -0.14,
          ry: 0.48,
          rz: Math.PI * 2.65,
          scale: 1.0,
          rimLight: 4.0,
        },
      ];

  let idx = 0;
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (progress >= keyframes[i].at && progress <= keyframes[i + 1].at) {
      idx = i;
      break;
    }
  }

  const start = keyframes[idx];
  const end = keyframes[idx + 1] || start;
  const span = end.at - start.at || 1;
  const localT = smoothstep((progress - start.at) / span);

  const stage: WheelChoreographyState['stage'] =
    progress < 0.15
      ? 'hero'
      : progress < 0.38
        ? 'services'
        : progress < 0.63
          ? 'work'
          : progress < 0.86
            ? 'reviews'
            : 'contact';

  return {
    stage,
    positionX: lerp(start.x, end.x, localT),
    positionY: lerp(start.y, end.y, localT),
    positionZ: lerp(start.z, end.z, localT),
    rotationX: lerp(start.rx, end.rx, localT),
    rotationY: lerp(start.ry, end.ry, localT),
    rotationZ: lerp(start.rz, end.rz, localT),
    scale: lerp(start.scale, end.scale, localT),
    rimLightIntensity: lerp(start.rimLight, end.rimLight, localT),
  };
}

export function filterWorkEntries(
  entries: WorkEntry[],
  category: 'All' | WorkCategory
): WorkEntry[] {
  if (category === 'All') {
    return entries;
  }
  return entries.filter((entry) => entry.category === category);
}

export interface ReviewStats {
  totalCount: number;
  averageRating: number;
  formattedAverage: string;
}

export function calculateReviewStats(reviews: ReviewEntry[]): ReviewStats {
  if (!reviews || reviews.length === 0) {
    return {
      totalCount: 0,
      averageRating: 0,
      formattedAverage: '0.0',
    };
  }

  const validRatings = reviews.map((r) => Math.max(1, Math.min(5, Number(r.rating) || 5)));
  const sum = validRatings.reduce((acc, val) => acc + val, 0);
  const avg = sum / validRatings.length;
  return {
    totalCount: reviews.length,
    averageRating: Number(avg.toFixed(1)),
    formattedAverage: avg.toFixed(1),
  };
}

export function validateQuoteForm(form: QuoteFormData): {
  valid: boolean;
  errors: Partial<Record<keyof QuoteFormData, string>>;
} {
  const errors: Partial<Record<keyof QuoteFormData, string>> = {};
  if (!form.name || form.name.trim().length < 2) {
    errors.name = 'Please enter your name.';
  }
  const cleanPhone = (form.phone || '').replace(/[^\d+]/g, '');
  if (cleanPhone.length < 7) {
    errors.phone = 'Please enter a valid phone number.';
  }
  if (!form.carModelWheelSize || form.carModelWheelSize.trim().length < 2) {
    errors.carModelWheelSize = 'Please enter your car model or wheel size.';
  }
  if (!form.serviceNeeded) {
    errors.serviceNeeded = 'Please select a service.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatWhatsAppInquiry(
  form: QuoteFormData,
  shopPhone: string = SHOP_WHATSAPP_NUMBER
): { message: string; whatsappUrl: string } {
  const lines = [
    '*ALLOY WHEEL WORKS — Repair & Restoration Estimate*',
    `• *Customer Name:* ${form.name.trim()}`,
    `• *Phone:* ${form.phone.trim()}`,
    `• *Car Model / Wheel Size:* ${form.carModelWheelSize.trim()}`,
    `• *Service Needed:* ${form.serviceNeeded}`,
  ];
  if (form.notes && form.notes.trim()) {
    lines.push(`• *Additional Notes:* ${form.notes.trim()}`);
  }
  const message = lines.join('\n');
  const encoded = encodeURIComponent(message);
  const cleanShop = shopPhone.replace(/[^\d]/g, '');
  return {
    message,
    whatsappUrl: `https://wa.me/${cleanShop}?text=${encoded}`,
  };
}

export function verifyOwnerPin(inputPin: string, expectedPin: string = OWNER_DEFAULT_PIN): boolean {
  return inputPin.trim() === expectedPin;
}

export function toggleReviewVerified(
  reviews: ReviewEntry[],
  reviewId: string,
  forceState?: boolean
): ReviewEntry[] {
  return reviews.map((rev) => {
    if (rev.id !== reviewId) return rev;
    const nextVerified = typeof forceState === 'boolean' ? forceState : !rev.verified;
    return { ...rev, verified: nextVerified };
  });
}

export function createEstimateSubmission(
  form: QuoteFormData,
  createdAt: string = new Date().toISOString().replace('T', ' ').slice(0, 16)
): EstimateSubmission {
  return {
    id: `est_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: form.name.trim(),
    phone: form.phone.trim(),
    carModelWheelSize: form.carModelWheelSize.trim(),
    serviceNeeded: form.serviceNeeded,
    notes: form.notes?.trim() || '',
    createdAt,
    status: 'new',
  };
}

export function toggleEstimateStatus(
  submissions: EstimateSubmission[],
  estimateId: string
): EstimateSubmission[] {
  return submissions.map((item) => {
    if (item.id !== estimateId) return item;
    return {
      ...item,
      status: item.status === 'reviewed' ? 'new' : 'reviewed',
    };
  });
}

