export type CategoryCode =
  | 'travel/car/private'
  | 'travel/car/public/fuel'
  | 'travel/car/public/toll'
  | 'travel/train'
  | 'travel/flight'
  | 'local_transport/taxi'
  | 'accommodation'
  | 'dining'
  | 'other';

export type CategoryNodeCode = CategoryCode | 'travel' | 'travel/car';

export interface CategoryNode {
  code: CategoryNodeCode;
  label: string;
  children?: CategoryNode[];
}

export const CATEGORY_TREE: CategoryNode[] = [
  {
    code: 'travel',
    label: '出行方式',
    children: [
      {
        code: 'travel/car',
        label: '汽车',
        children: [
          { code: 'travel/car/private', label: '私车公用' },
          { code: 'travel/car/public/fuel', label: '公车 · 加油费' },
          { code: 'travel/car/public/toll', label: '公车 · 过路费' },
        ],
      },
      { code: 'travel/train', label: '火车' },
      { code: 'travel/flight', label: '飞机' },
    ],
  },
  { code: 'local_transport/taxi', label: '市内交通 · 打车' },
  { code: 'accommodation', label: '住宿' },
  { code: 'dining', label: '餐饮' },
  { code: 'other', label: '其他' },
];

export const CATEGORY_LABELS: Record<CategoryCode, string> = {
  'travel/car/private': '出行 · 汽车 · 私车公用',
  'travel/car/public/fuel': '出行 · 公车 · 加油费',
  'travel/car/public/toll': '出行 · 公车 · 过路费',
  'travel/train': '出行 · 火车',
  'travel/flight': '出行 · 飞机',
  'local_transport/taxi': '市内交通 · 打车',
  accommodation: '住宿',
  dining: '餐饮',
  other: '其他',
};

export const VALID_CATEGORY_CODES: readonly CategoryCode[] = [
  'travel/car/private',
  'travel/car/public/fuel',
  'travel/car/public/toll',
  'travel/train',
  'travel/flight',
  'local_transport/taxi',
  'accommodation',
  'dining',
  'other',
];

export function isValidCategoryCode(code: string): code is CategoryCode {
  return (VALID_CATEGORY_CODES as readonly string[]).includes(code);
}

export function getCategoryLabel(code: CategoryCode): string {
  return CATEGORY_LABELS[code] ?? code;
}

export type InvoiceStatus = 'pending' | 'issued' | 'not_required';

export const VALID_INVOICE_STATUSES: readonly InvoiceStatus[] = [
  'pending',
  'issued',
  'not_required',
];

export function isValidInvoiceStatus(status: string): status is InvoiceStatus {
  return (VALID_INVOICE_STATUSES as readonly string[]).includes(status);
}

export interface DailyRecord {
  record_date: string;
  is_trip_day: 0 | 1;
  trip_location: string;
  text_note: string;
  updated_at: string;
}

export interface HandwritingNote {
  record_date: string;
  strokes_json: string;
  stroke_count: number;
  canvas_height: number;
  updated_at: string;
}

export type HandwritingTool = 'pen' | 'eraser';

export type InkColor = '#433D36' | '#3B5B9E' | '#C8503B';

export type StrokePoint = [number, number, number];

export interface HandwritingStroke {
  tool: HandwritingTool;
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface HandwritingNoteFlag {
  record_date: string;
  stroke_count: number;
}

export interface Expense {
  id: string;
  expense_date: string;
  amount_cents: number;
  category_code: CategoryCode;
  description: string;
  invoice_status: InvoiceStatus;
  created_at: string;
  updated_at: string;
}

export interface ExpenseAttachment {
  id: string;
  expense_id: string;
  file_name: string;
  relative_path: string;
  file_type: 'image' | 'pdf';
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
}
