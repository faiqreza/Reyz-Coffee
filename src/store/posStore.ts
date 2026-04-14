import { create } from 'zustand';

interface User {
  id: number;
  username: string;
  role: 'admin' | 'cashier';
  fullname: string;
}

interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
}));

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image_url?: string;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
  points: number;
}

interface POSTab {
  id: string;
  name: string;
  items: CartItem[];
  customer: Customer | null;
  pointsToRedeem: number;
}

interface POSState {
  tabs: POSTab[];
  activeTabId: string;
  addTab: () => void;
  removeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  setCustomer: (customer: Customer | null) => void;
  setPointsToRedeem: (points: number) => void;
  addToCart: (product: any) => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
}

export const usePOSStore = create<POSState>((set) => ({
  tabs: [{ id: '1', name: 'Tab 1', items: [], customer: null, pointsToRedeem: 0 }],
  activeTabId: '1',
  addTab: () => set((state) => {
    const newId = (state.tabs.length + 1).toString();
    return {
      tabs: [...state.tabs, { id: newId, name: `Tab ${newId}`, items: [], customer: null, pointsToRedeem: 0 }],
      activeTabId: newId
    };
  }),
  removeTab: (id) => set((state) => {
    if (state.tabs.length === 1) return state;
    const newTabs = state.tabs.filter(t => t.id !== id);
    return {
      tabs: newTabs,
      activeTabId: newTabs[0].id
    };
  }),
  setActiveTab: (id) => set({ activeTabId: id }),
  setCustomer: (customer) => set((state) => ({
    tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, customer, pointsToRedeem: 0 } : t)
  })),
  setPointsToRedeem: (points) => set((state) => ({
    tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, pointsToRedeem: points } : t)
  })),
  addToCart: (product) => set((state) => {
    const activeTab = state.tabs.find(t => t.id === state.activeTabId);
    if (!activeTab) return state;

    const existingItem = activeTab.items.find(item => item.id === product.id);
    let newItems;
    if (existingItem) {
      newItems = activeTab.items.map(item =>
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      );
    } else {
      newItems = [...activeTab.items, { ...product, quantity: 1 }];
    }

    return {
      tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, items: newItems } : t)
    };
  }),
  removeFromCart: (productId) => set((state) => {
    const activeTab = state.tabs.find(t => t.id === state.activeTabId);
    if (!activeTab) return state;
    const newItems = activeTab.items.filter(item => item.id !== productId);
    return {
      tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, items: newItems } : t)
    };
  }),
  updateQuantity: (productId, quantity) => set((state) => {
    const activeTab = state.tabs.find(t => t.id === state.activeTabId);
    if (!activeTab) return state;
    const newItems = activeTab.items.map(item =>
      item.id === productId ? { ...item, quantity: Math.max(1, quantity) } : item
    );
    return {
      tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, items: newItems } : t)
    };
  }),
  clearCart: () => set((state) => ({
    tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, items: [], customer: null, pointsToRedeem: 0 } : t)
  })),
}));
