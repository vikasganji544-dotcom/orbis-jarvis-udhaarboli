export interface Customer {
  id: string;
  name: string;
  phone: string;
  balanceDue: number;
  lastActivityAt: number;
  reminderSentAt?: number;
}

export interface LedgerItem {
  id: string;
  name: string;
  qty: string;
  price: number;
}

export interface LedgerEntry {
  id: string;
  customerId: string;
  customerName: string;
  type: 'CREDIT' | 'PAYMENT';
  amount: number;
  items: string[];
  lineItems?: LedgerItem[];
  note?: string;
  dueDateText?: string | null;
  rawTranscript: string;
  createdAt: number;
  voided?: boolean;
  voidedAt?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function createSeedData(now: number = Date.now()): {
  customers: Customer[];
  entries: LedgerEntry[];
} {
  const customers: Customer[] = [
    {
      id: 'cust-ramesh-verma',
      name: 'Ramesh Verma',
      phone: '+919876543210',
      balanceDue: 1200,
      lastActivityAt: now - 2 * DAY_MS,
    },
    {
      id: 'cust-ramesh-yadav',
      name: 'Ramesh Yadav',
      phone: '+919876543211',
      balanceDue: 650,
      lastActivityAt: now - 4 * DAY_MS,
    },
    {
      id: 'cust-sunita-devi',
      name: 'Sunita Devi',
      phone: '+919876543212',
      balanceDue: 480,
      lastActivityAt: now - 1 * DAY_MS,
    },
    {
      id: 'cust-suresh-patel',
      name: 'Suresh Patel',
      phone: '+919876543213',
      balanceDue: 680,
      lastActivityAt: now - 2 * 60 * 60 * 1000,
    },
    {
      id: 'cust-imran-khan',
      name: 'Imran Khan',
      phone: '+919876543214',
      balanceDue: 950,
      lastActivityAt: now - 6 * DAY_MS,
    },
    {
      id: 'cust-lakshmi-akka',
      name: 'Lakshmi Akka',
      phone: '+919876543215',
      balanceDue: 310,
      lastActivityAt: now - 5 * DAY_MS,
    },
  ];

  const entries: LedgerEntry[] = [
    {
      id: 'seed-1',
      customerId: 'cust-suresh-patel',
      customerName: 'Suresh Patel',
      type: 'CREDIT',
      amount: 680,
      items: ['Atta 5kg', 'Toor Dal 2kg'],
      lineItems: [
        { id: 's1-1', name: 'Atta', qty: '5 kg', price: 240 },
        { id: 's1-2', name: 'Toor Dal', qty: '2 kg', price: 440 },
      ],
      rawTranscript: 'Suresh Patel 680 atta dal',
      createdAt: now - 2 * 60 * 60 * 1000,
    },
    {
      id: 'seed-2',
      customerId: 'cust-sunita-devi',
      customerName: 'Sunita Devi',
      type: 'CREDIT',
      amount: 480,
      items: ['Chai patti', 'Milk', 'Biscuit'],
      lineItems: [
        { id: 's2-1', name: 'Chai Patti', qty: '500 g', price: 220 },
        { id: 's2-2', name: 'Full Cream Milk', qty: '2 L', price: 140 },
        { id: 's2-3', name: 'Marie Biscuit', qty: '4 pcs', price: 120 },
      ],
      rawTranscript: 'Sunita Devi 480 chai doodh',
      createdAt: now - 1 * DAY_MS,
    },
    {
      id: 'seed-3',
      customerId: 'cust-ramesh-verma',
      customerName: 'Ramesh Verma',
      type: 'CREDIT',
      amount: 1200,
      items: ['Basmati Rice 5kg', 'Mustard Oil 2L', 'Sugar 4kg'],
      lineItems: [
        { id: 's3-1', name: 'Basmati Rice', qty: '5 kg', price: 650 },
        { id: 's3-2', name: 'Mustard Oil', qty: '2 L', price: 360 },
        { id: 's3-3', name: 'Sugar', qty: '4 kg', price: 190 },
      ],
      note: 'Monthly ration',
      rawTranscript: 'Ramesh Verma 1200 ration',
      createdAt: now - 2 * DAY_MS,
    },
    {
      id: 'seed-4',
      customerId: 'cust-ramesh-yadav',
      customerName: 'Ramesh Yadav',
      type: 'CREDIT',
      amount: 650,
      items: ['Refined Oil 2L', 'Chini 3kg', 'Besan 2kg'],
      lineItems: [
        { id: 's4-1', name: 'Refined Oil', qty: '2 L', price: 320 },
        { id: 's4-2', name: 'Chini', qty: '3 kg', price: 150 },
        { id: 's4-3', name: 'Besan', qty: '2 kg', price: 180 },
      ],
      rawTranscript: 'Ramesh Yadav 650 tel chini',
      createdAt: now - 4 * DAY_MS,
    },
    {
      id: 'seed-5',
      customerId: 'cust-lakshmi-akka',
      customerName: 'Lakshmi Akka',
      type: 'CREDIT',
      amount: 310,
      items: ['Sona Masoori Rice 5kg'],
      lineItems: [{ id: 's5-1', name: 'Sona Masoori Rice', qty: '5 kg', price: 310 }],
      rawTranscript: 'Lakshmi Akka 310 rice',
      createdAt: now - 5 * DAY_MS,
    },
    {
      id: 'seed-6',
      customerId: 'cust-imran-khan',
      customerName: 'Imran Khan',
      type: 'CREDIT',
      amount: 950,
      items: ['Garam Masala', 'Dry Fruits'],
      lineItems: [
        { id: 's6-1', name: 'Garam Masala', qty: '500 g', price: 350 },
        { id: 's6-2', name: 'Kaju Badam Mix', qty: '500 g', price: 600 },
      ],
      rawTranscript: 'Imran Khan 950 masala',
      createdAt: now - 6 * DAY_MS,
    },
  ];

  return { customers, entries };
}
