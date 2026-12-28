export const CONDITIONS = ["dobry", "zadowalający", "średni", "zły"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const KINDS = ["roczny", "półroczny", "pięcioletni"] as const;
export type InspectionKind = (typeof KINDS)[number];
export const KIND_LABELS: Record<InspectionKind, string> = {
  roczny: "roczna",
  półroczny: "półroczna",
  pięcioletni: "roczna i pięcioletnia",
};
export const CONSTRUCTION_TYPES = ["żelbetowa", "murowana", "drewniana", "stalowa", "inna"] as const;
export interface AestheticItem {
  id: string;
  element: string;
  condition: Condition;
  remarks: string;
}

export interface Photo {
  id: string;
  /** JPEG data URL */
  data: string;
  w: number;
  h: number;
  label?: string;
}

export interface Inspector {
  full_name: string;
  license_no: string;
  membership_no: string;
  phone: string;
  email: string;
}

export interface Tech {
  built_area: string;
  usable_area: string;
  volume: string;
  height: string;
  floors_above: string;
  floors_below: string;
}

export interface Item {
  id: string;
  position: number;
  element: string;
  condition: Condition;
  remarks: string;
  photos: Photo[];
  category?: string;
}

export interface Building {
  id: string;
  kind: string;
  address: string;
  photo: Photo | null;
}

export interface Inspection {
  id: string;
  building_id: string;
  number: string;
  kind: InspectionKind;
  inspection_date: string;
  next_inspection_date: string | null;
  inspector: Inspector;
  owner_name: string;
  owner_address: string;
  owner_phone: string;
  previous_inspection_date: string | null;
  previous_defects: string;
  repairs_done: string;
  reported_defects: string;
  unresolved: string;
  recommendations_html: string;
  tech: Tech;
  conclusions: string;
  signature: Photo | null;
  attachments: Photo[];
  construction_types: string[];
  hidden_tech: string[];
  aesthetics: AestheticItem[];
}

export interface ProtocolData {
  building: Building;
  inspection: Inspection;
  items: Item[];
}

export const EMPTY_INSPECTOR: Inspector = {
  full_name: "",
  license_no: "",
  membership_no: "",
  phone: "",
  email: "",
};

export const EMPTY_TECH: Tech = {
  built_area: "",
  usable_area: "",
  volume: "",
  height: "",
  floors_above: "",
  floors_below: "",
};
