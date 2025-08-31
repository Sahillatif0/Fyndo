import { create } from 'zustand';
import { User } from 'firebase/auth';

export interface RegisteredSticker {
  id: string;
  qrCode: string;
  qrId: string; // User-friendly QR ID
  itemName: string;
  itemDescription: string;
  category: string;
  ownerName: string;
  ownerNotes?: string;
  isLost: boolean;
  lostDate?: Date;
  // lostLocation removed
  images: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface FoundReport {
  id: string;
  qrCode: string;
  finderMessage: string;
  foundLocation: string;
  foundDate: Date;
  finderContact?: string;
  status: 'pending' | 'contacted' | 'resolved';
  createdAt: Date;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  phoneNumber?: string;
  preferredContact: 'email' | 'phone' | 'both';
  photoURL?: string;
  createdAt: Date;
}

interface AuthState {
  user: User | null;
  userProfile: UserProfile | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setUserProfile: (profile: UserProfile | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

interface StickersState {
  stickers: RegisteredSticker[];
  isLoading: boolean;
  setStickers: (stickers: RegisteredSticker[]) => void;
  addSticker: (sticker: RegisteredSticker) => void;
  updateSticker: (id: string, updates: Partial<RegisteredSticker>) => void;
  markAsLost: (id: string, lostDate: Date) => void;
  markAsFound: (id: string) => void;
  deleteSticker: (id: string) => void;
  setLoading: (loading: boolean) => void;
}

interface FoundReportsState {
  reports: FoundReport[];
  isLoading: boolean;
  setReports: (reports: FoundReport[]) => void;
  addReport: (report: FoundReport) => void;
  updateReport: (id: string, updates: Partial<FoundReport>) => void;
  setLoading: (loading: boolean) => void;
}

interface ScanState {
  scannedQR: string | null;
  ownerInfo: UserProfile | null;
  itemInfo: RegisteredSticker | null;
  isScanning: boolean;
  setScannedQR: (qr: string | null) => void;
  setOwnerInfo: (owner: UserProfile | null) => void;
  setItemInfo: (item: RegisteredSticker | null) => void;
  setIsScanning: (scanning: boolean) => void;
  clearScanData: () => void;
}

interface ChatUIState {
  activeChatRoomId: string | null;
  setActiveChatRoomId: (id: string | null) => void;
  totalUnread: number;
  setTotalUnread: (n: number) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  userProfile: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  setUserProfile: (userProfile) => set({ userProfile }),
  setLoading: (isLoading) => set({ isLoading }),
  logout: () => set({ user: null, userProfile: null }),
}));

export const useStickersStore = create<StickersState>((set, get) => ({
  stickers: [],
  isLoading: false,
  setStickers: (stickers) => set({ stickers }),
  addSticker: (sticker) => set((state) => ({ stickers: [...state.stickers, sticker] })),
  updateSticker: (id, updates) =>
    set((state) => ({
      stickers: state.stickers.map((sticker) =>
        sticker.id === id ? { ...sticker, ...updates, updatedAt: new Date() } : sticker
      ),
    })),
  markAsLost: (id, lostDate) =>
    set((state) => ({
      stickers: state.stickers.map((sticker) =>
        sticker.id === id 
          ? { ...sticker, isLost: true, lostDate, updatedAt: new Date() }
          : sticker
      ),
    })),
  markAsFound: (id) =>
    set((state) => ({
      stickers: state.stickers.map((sticker) =>
        sticker.id === id 
          ? { ...sticker, isLost: false, lostDate: undefined, updatedAt: new Date() }
          : sticker
      ),
    })),
  deleteSticker: (id) =>
    set((state) => ({
      stickers: state.stickers.filter((sticker) => sticker.id !== id),
    })),
  setLoading: (isLoading) => set({ isLoading }),
}));

export const useFoundReportsStore = create<FoundReportsState>((set) => ({
  reports: [],
  isLoading: false,
  setReports: (reports) => set({ reports }),
  addReport: (report) => set((state) => ({ reports: [...state.reports, report] })),
  updateReport: (id, updates) =>
    set((state) => ({
      reports: state.reports.map((report) =>
        report.id === id ? { ...report, ...updates } : report
      ),
    })),
  setLoading: (isLoading) => set({ isLoading }),
}));

export const useScanStore = create<ScanState>((set) => ({
  scannedQR: null,
  ownerInfo: null,
  itemInfo: null,
  isScanning: false,
  setScannedQR: (scannedQR) => set({ scannedQR }),
  setOwnerInfo: (ownerInfo) => set({ ownerInfo }),
  setItemInfo: (itemInfo) => set({ itemInfo }),
  setIsScanning: (isScanning) => set({ isScanning }),
  clearScanData: () => set({ scannedQR: null, ownerInfo: null, itemInfo: null }),
}));

export const useChatUIStore = create<ChatUIState>((set) => ({
  activeChatRoomId: null,
  setActiveChatRoomId: (activeChatRoomId) => set({ activeChatRoomId }),
  totalUnread: 0,
  setTotalUnread: (totalUnread) => set({ totalUnread }),
}));
