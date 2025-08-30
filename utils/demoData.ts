import { useStickersStore, RegisteredSticker } from '../store';

export const addDemoData = () => {
  const { addSticker } = useStickersStore.getState();
  
  const demoStickers: RegisteredSticker[] = [
    {
      id: '1',
      qrCode: 'FYNDO-001',
      qrId: 'FY001',
      itemName: 'Black Leather Wallet',
      itemDescription: 'Black leather bifold wallet with silver clasp. Contains important cards.',
      category: 'Personal Items',
      ownerName: 'John Smith',
      ownerNotes: 'Please contact me if found - has sentimental value!',
      isLost: false,
      images: [],
      createdAt: new Date(Date.now() - 86400000 * 7), // 7 days ago
      updatedAt: new Date(Date.now() - 86400000 * 7),
    },
    {
      id: '2',
      qrCode: 'FYNDO-002',
      qrId: 'FY002',
      itemName: 'MacBook Pro 13"',
      itemDescription: 'Silver MacBook Pro 13-inch with black protective case.',
      category: 'Electronics',
      ownerName: 'Sarah Johnson',
      ownerNotes: 'Work laptop - very important! Reward offered.',
      isLost: true,
      lostDate: new Date(Date.now() - 86400000 * 2), // 2 days ago
      lostLocation: 'Downtown Coffee Shop, 5th Street',
      images: [],
      createdAt: new Date(Date.now() - 86400000 * 10), // 10 days ago
      updatedAt: new Date(Date.now() - 86400000 * 2),
    },
    {
      id: '3',
      qrCode: 'FYNDO-003',
      qrId: 'FY003',
      itemName: 'Blue Backpack',
      itemDescription: 'Navy blue Jansport backpack with school supplies and books.',
      category: 'Bags',
      ownerName: 'Emma Davis',
      ownerNotes: 'Student backpack - contains textbooks and notes',
      isLost: false,
      images: [],
      createdAt: new Date(Date.now() - 86400000 * 5), // 5 days ago
      updatedAt: new Date(Date.now() - 86400000 * 5),
    },
    {
      id: '4',
      qrCode: 'FYNDO-004',
      qrId: 'FY004',
      itemName: 'House Keys',
      itemDescription: 'Set of 3 keys on a red keychain with small flashlight.',
      category: 'Keys',
      ownerName: 'Michael Brown',
      ownerNotes: 'Apartment keys - please contact ASAP if found!',
      isLost: true,
      lostDate: new Date(Date.now() - 86400000 * 1), // 1 day ago
      lostLocation: 'Central Park, near the playground',
      images: [],
      createdAt: new Date(Date.now() - 86400000 * 3), // 3 days ago
      updatedAt: new Date(Date.now() - 86400000 * 1),
    },
  ];
  
  demoStickers.forEach(sticker => addSticker(sticker));
};

// Test QR codes for registration
export const testQRCodes = [
  'FYNDO-005',
  'FYNDO-006', 
  'FYNDO-007',
  'FYNDO-008',
  'FYNDO-009',
  'fyndo.app/register/ABC123',
  'https://fyndo.app/qr/DEF456',
  'FYN12345',
  'TESTQR789'
];

export const getRandomTestQR = () => {
  return testQRCodes[Math.floor(Math.random() * testQRCodes.length)];
};
