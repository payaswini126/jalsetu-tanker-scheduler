export type Role = 'RESIDENT' | 'MANAGER' | 'VENDOR';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  flatNo: string | null;
  societyId: number | null;
  societyName: string | null;
  vendorId: number | null;
  vendorName: string | null;
}

export type Urgency = 'CRITICAL' | 'BOOK_NOW' | 'PLAN_AHEAD' | 'OK';
export type Flag = 'FAIR' | 'HIGH' | 'GOUGING';

export interface Dashboard {
  society: { id: number; name: string; locality: string; zone: string; flats: number; sumpCapacityL: number; distanceToCauveryPointKm: number; joinCode?: string };
  forecast: {
    currentLevelL: number;
    capacityL: number;
    fillPct: number;
    avgDailyConsumptionL: number;
    daysOfWaterLeft: number | null;
    urgency: Urgency;
    incomingL: number;
    recommendation: string;
    suggestedTankers: { capacityL: number; count: number }[];
  };
  lastReadingAt: string | null;
  readings: { id: number; levelL: number; recordedAt: string }[];
  spend: { deliveries: number; litres: number; spend: number; benchmarkSpend: number; avoidableOverspend: number; perFlat: number; bwssbShareOfLitresPct: number };
  openComplaints: number;
  upcomingDeliveries: { id: number; capacityL: number; slotDate: string; slotWindow: string; status: string; vendorName: string }[];
}

export interface Quote {
  vendorId: number;
  vendorName: string;
  type: 'BWSSB_SANCHARI_CAUVERY' | 'PRIVATE';
  phone: string;
  waterSource: string;
  bisCertified: boolean;
  servesLocality: boolean;
  capacityL: number;
  distanceKm: number;
  quotedPrice: number;
  benchmarkPrice: number;
  overchargePct: number;
  pricePerKl: number;
  flag: Flag;
}

export type BookingStatus = 'REQUESTED' | 'ACCEPTED' | 'DISPATCHED' | 'DELIVERED' | 'REJECTED' | 'CANCELLED';

export interface Booking {
  id: number;
  societyName: string;
  locality: string;
  vendorName: string;
  vendorType: string;
  capacityL: number;
  distanceKm: number;
  slotDate: string;
  slotWindow: string;
  status: BookingStatus;
  driverName: string | null;
  vehicleNo: string | null;
  notes: string | null;
  createdAt: string;
  deliveredAt: string | null;
  quotedPrice: number;
  benchmarkPrice: number;
  overchargePct: number;
  flag: Flag;
  deliveryOtp?: string;
}

export interface Complaint {
  id: number;
  category: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  managerNote: string | null;
  raisedBy: string;
  flatNo: string;
  createdAt: string;
  resolvedAt: string | null;
}
