"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  BusinessSettings,
  CartItem,
  DeliveryArea,
  Language,
} from "@/lib/data/types";
import { DICTIONARIES, type UiDictionary } from "@/lib/i18n/dictionaries";

const CART_STORAGE_KEY = "atta_stage1_cart_v1";
const LANG_STORAGE_KEY = "atta_stage1_lang_v1";
const AREA_STORAGE_KEY = "atta_stage1_area_v1";

interface StoreContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  dict: UiDictionary;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotalPaise: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  selectedArea: DeliveryArea | null;
  setSelectedArea: (area: DeliveryArea | null) => void;
  settings: BusinessSettings;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  children,
  initialSettings,
  initialLanguage,
}: {
  children: React.ReactNode;
  initialSettings: BusinessSettings;
  initialLanguage: Language;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedArea, setSelectedAreaState] = useState<DeliveryArea | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
      if (savedLang && ["mr", "en", "hi"].includes(savedLang)) {
        setLanguageState(savedLang);
        document.documentElement.lang = savedLang;
      } else {
        document.documentElement.lang = initialLanguage;
      }

      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as { version?: number; items?: CartItem[] };
        if (parsed && parsed.version === 1 && Array.isArray(parsed.items)) {
          setCart(parsed.items);
        }
      }

      const rawArea = localStorage.getItem(AREA_STORAGE_KEY);
      if (rawArea) {
        setSelectedAreaState(JSON.parse(rawArea) as DeliveryArea);
      }
    } catch {
      // Ignore storage access failures in private browsing
    } finally {
      setCartHydrated(true);
    }
  }, [initialLanguage]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: cart }));
    } catch {
      // Ignore quota errors
    }
  }, [cart, cartHydrated]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      document.cookie = `preferred_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = lang;
    } catch {
      // Ignore
    }
  }, []);

  const setSelectedArea = useCallback((area: DeliveryArea | null) => {
    setSelectedAreaState(area);
    try {
      if (area) {
        localStorage.setItem(AREA_STORAGE_KEY, JSON.stringify(area));
      } else {
        localStorage.removeItem(AREA_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  const addToCart = useCallback(
    (incoming: CartItem) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.variantId === incoming.variantId);
        if (idx >= 0) {
          const copy = [...prev];
          const maxQty = Math.max(1, incoming.available_stock);
          const nextQty = Math.min(maxQty, copy[idx].quantity + incoming.quantity);
          copy[idx] = { ...incoming, quantity: nextQty };
          return copy;
        }
        return [
          ...prev,
          {
            ...incoming,
            quantity: Math.min(Math.max(1, incoming.quantity), Math.max(1, incoming.available_stock)),
          },
        ];
      });
      showToast(DICTIONARIES[language].product.addedToCart);
    },
    [language, showToast]
  );

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => item.variantId !== variantId);
      }
      return prev.map((item) =>
        item.variantId === variantId
          ? {
              ...item,
              quantity: Math.min(quantity, Math.max(1, item.available_stock)),
            }
          : item
      );
    });
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotalPaise = useMemo(
    () => cart.reduce((sum, item) => sum + item.selling_price_paise * item.quantity, 0),
    [cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      language,
      setLanguage,
      dict: DICTIONARIES[language],
      cart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      cartCount,
      cartSubtotalPaise,
      cartOpen,
      setCartOpen,
      selectedArea,
      setSelectedArea,
      settings: initialSettings,
      toastMessage,
      showToast,
    }),
    [
      language,
      setLanguage,
      cart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      cartCount,
      cartSubtotalPaise,
      cartOpen,
      selectedArea,
      setSelectedArea,
      initialSettings,
      toastMessage,
      showToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
