import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AICard,
  AIConversation,
  Booking,
  CartItem,
  CommunityPost,
  MaintenanceRequest,
  MembershipTier,
  NotificationItem,
  Order,
  PortalMode,
  Property,
  PropertyInspection,
  RentPayment,
  TenantMessage,
  User,
  UserRole,
} from "../types";
import {
  DEMO_USERS,
  INITIAL_AI_CONVERSATIONS,
  INITIAL_BOOKINGS,
  INITIAL_INSPECTIONS,
  INITIAL_MAINTENANCE,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_POSTS,
  INITIAL_RENT_HISTORY,
  INITIAL_TENANT_MESSAGES,
  PRODUCTS,
  TENANT_PROPERTIES,
} from "../data/mockData";

export type DeviceMode = "iphone" | "samsung" | "full";

interface PersistedState {
  isAuthenticated: boolean;
  hasSeenSplash: boolean;
  currentUser: User;
  activePortal: PortalMode;
  properties: Property[];
  selectedPropertyId: string;
  rentHistory: RentPayment[];
  maintenance: MaintenanceRequest[];
  inspections: PropertyInspection[];
  tenantMessages: TenantMessage[];
  cart: CartItem[];
  orders: Order[];
  completedLessons: Record<string, string[]>;
  quizScores: Record<string, number>;
  bookings: Booking[];
  enrolledCoachingIds: string[];
  registeredEventIds: string[];
  posts: CommunityPost[];
  notifications: NotificationItem[];
  conversations: AIConversation[];
  billingCycle: "monthly" | "annual";
  notifSettings: { rent: boolean; academy: boolean; events: boolean; community: boolean };
}

const STORAGE_KEY = "dr_joe_mobile_exec_v3";

function createInitialState(): PersistedState {
  return {
    isAuthenticated: false,
    hasSeenSplash: false,
    currentUser: DEMO_USERS[0], // Alex Morgan — Main Access Only
    activePortal: "main",
    properties: TENANT_PROPERTIES,
    selectedPropertyId: TENANT_PROPERTIES[0].id,
    rentHistory: INITIAL_RENT_HISTORY,
    maintenance: INITIAL_MAINTENANCE,
    inspections: INITIAL_INSPECTIONS,
    tenantMessages: INITIAL_TENANT_MESSAGES,
    cart: [{ productId: "prod-builders-kit", quantity: 1 }],
    orders: INITIAL_ORDERS,
    completedLessons: { "c-instant": ["l-1", "l-2"] },
    quizScores: {},
    bookings: INITIAL_BOOKINGS,
    enrolledCoachingIds: ["coach-2"],
    registeredEventIds: ["ev-ww"],
    posts: INITIAL_POSTS,
    notifications: INITIAL_NOTIFICATIONS,
    conversations: INITIAL_AI_CONVERSATIONS,
    billingCycle: "annual",
    notifSettings: { rent: true, academy: true, events: true, community: true },
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return { ...createInitialState(), ...parsed };
  } catch {
    return createInitialState();
  }
}

interface AppContextValue extends PersistedState {
  deviceMode: DeviceMode;
  setDeviceMode: (mode: DeviceMode) => void;
  setActivePortal: (portal: PortalMode) => void;
  setSelectedPropertyId: (id: string) => void;
  finishSplash: () => void;
  loginAsRole: (role: UserRole) => void;
  registerDemoUser: (fullName: string, email: string) => void;
  logout: () => void;
  updateProfile: (patch: Partial<User>) => void;
  addMaintenanceRequest: (
    req: Omit<MaintenanceRequest, "id" | "refNumber" | "status" | "createdAt">
  ) => void;
  rateMaintenanceRequest: (id: string, rating: number) => void;
  payRentAmount: (propertyId: string, amount: number, method: string) => RentPayment;
  signPropertyDocument: (propertyId: string, docId: string) => void;
  confirmInspection: (inspectionId: string) => void;
  updateRenewalStatus: (propertyId: string, status: Property["renewalStatus"]) => void;
  sendTenantMessage: (propertyId: string, body: string) => void;
  addToCart: (productId: string) => void;
  updateCartQty: (productId: string, delta: number) => void;
  removeFromCart: (productId: string) => void;
  checkoutCart: () => Order | null;
  toggleLessonComplete: (courseId: string, lessonId: string) => void;
  saveQuizScore: (courseId: string, scorePct: number) => void;
  upgradeMembership: (tier: MembershipTier) => void;
  setBillingCycle: (cycle: "monthly" | "annual") => void;
  addBooking: (booking: Omit<Booking, "id" | "status">) => Booking;
  rescheduleBooking: (id: string, newDate: string, newSlot: string) => void;
  cancelBooking: (id: string) => void;
  enrollCoaching: (id: string) => void;
  registerEvent: (id: string) => void;
  togglePostLike: (postId: string) => void;
  addPostComment: (postId: string, text: string) => void;
  createCommunityPost: (category: CommunityPost["category"], title: string, body: string) => void;
  reportPost: (postId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addAIMessage: (conversationId: string, userText: string, aiText: string, cards?: AICard[]) => void;
  createAIConversation: () => string;
  toggleSaveConversation: (id: string) => void;
  clearConversation: (id: string) => void;
  toggleNotifSetting: (key: keyof PersistedState["notifSettings"]) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadState);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("iphone");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const finishSplash = () => setState((s) => ({ ...s, hasSeenSplash: true }));

  const setActivePortal = (portal: PortalMode) =>
    setState((s) => {
      if (portal === "tenant" && s.currentUser.accessMode === "main") return s;
      if (portal === "main" && s.currentUser.accessMode === "tenant") return s;
      return { ...s, activePortal: portal };
    });

  const setSelectedPropertyId = (selectedPropertyId: string) =>
    setState((s) => ({ ...s, selectedPropertyId }));

  const loginAsRole = (role: UserRole) => {
    const found = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];
    const nextPortal: PortalMode = found.accessMode === "tenant" ? "tenant" : "main";
    setState((s) => ({
      ...s,
      isAuthenticated: true,
      hasSeenSplash: true,
      currentUser: found,
      activePortal: nextPortal,
    }));
  };

  const registerDemoUser = (fullName: string, email: string) => {
    const initials =
      fullName
        .trim()
        .split(/\s+/)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("")
        .slice(0, 2) || "DJ";
    const newUser: User = {
      id: `u-${Date.now()}`,
      fullName: fullName.trim() || "Alex Morgan",
      email: email.trim() || "member@example.com",
      phone: "+1 (713) 555-0199",
      location: "Houston, TX",
      role: "general",
      accessMode: "main",
      roleLabel: "Normal User",
      accessBadge: "Main Access Only",
      membership: "Explorer",
      avatarInitials: initials,
      bio: "Member of the Dr. Joe community.",
      joinedDate: "Nov 2026",
      currency: "USD",
    };
    setState((s) => ({
      ...s,
      isAuthenticated: true,
      hasSeenSplash: true,
      currentUser: newUser,
      activePortal: "main",
    }));
  };

  const logout = () => setState((s) => ({ ...s, isAuthenticated: false }));

  const updateProfile = (patch: Partial<User>) =>
    setState((s) => ({ ...s, currentUser: { ...s.currentUser, ...patch } }));

  const addMaintenanceRequest: AppContextValue["addMaintenanceRequest"] = (req) => {
    const refNumber = `REQ-${Math.floor(5000 + Math.random() * 4999)}`;
    const created: MaintenanceRequest = {
      ...req,
      id: `mr-${Date.now().toString().slice(-4)}`,
      refNumber,
      status: "Submitted",
      createdAt: "Just now",
    };
    setState((s) => ({
      ...s,
      maintenance: [created, ...s.maintenance],
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: "Maintenance",
          title: `Repair ${refNumber} Submitted`,
          body: `${req.category}: "${req.title}" has been sent to management.`,
          time: "Just now",
          read: false,
        },
        ...s.notifications,
      ],
    }));
  };

  const rateMaintenanceRequest = (id: string, rating: number) =>
    setState((s) => ({
      ...s,
      maintenance: s.maintenance.map((m) => (m.id === id ? { ...m, rating, status: "Closed" } : m)),
    }));

  const payRentAmount = (propertyId: string, amount: number, method: string): RentPayment => {
    const receipt: RentPayment = {
      id: `rp-${Date.now()}`,
      propertyId,
      month: "Dec 2026",
      amount,
      status: "Paid",
      paidDate: "Paid Today (Demo)",
      method,
      reference: `RCPT-${Math.floor(91000 + Math.random() * 8999)}`,
    };
    setState((s) => ({
      ...s,
      properties: s.properties.map((p) =>
        p.id === propertyId
          ? { ...p, outstandingBalance: Math.max(0, p.outstandingBalance - amount) }
          : p
      ),
      rentHistory: [receipt, ...s.rentHistory.filter((r) => !(r.propertyId === propertyId && r.status === "Upcoming"))],
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: "Rent",
          title: `Rent Payment Confirmed (${receipt.reference})`,
          body: `$${amount.toLocaleString()} paid via ${method}. Receipt available in Documents.`,
          time: "Just now",
          read: false,
        },
        ...s.notifications,
      ],
    }));
    return receipt;
  };

  const signPropertyDocument = (propertyId: string, docId: string) =>
    setState((s) => ({
      ...s,
      properties: s.properties.map((p) =>
        p.id === propertyId
          ? {
              ...p,
              documents: p.documents.map((d) => (d.id === docId ? { ...d, signed: true } : d)),
            }
          : p
      ),
    }));

  const confirmInspection = (inspectionId: string) =>
    setState((s) => ({
      ...s,
      inspections: s.inspections.map((i) =>
        i.id === inspectionId ? { ...i, status: "Confirmed" } : i
      ),
    }));

  const updateRenewalStatus = (propertyId: string, renewalStatus: Property["renewalStatus"]) =>
    setState((s) => ({
      ...s,
      properties: s.properties.map((p) =>
        p.id === propertyId ? { ...p, renewalStatus } : p
      ),
    }));

  const sendTenantMessage = (propertyId: string, body: string) =>
    setState((s) => ({
      ...s,
      tenantMessages: [
        ...s.tenantMessages,
        {
          id: `tm-${Date.now()}`,
          propertyId,
          senderName: s.currentUser.fullName,
          senderRole: "Resident",
          fromTenant: true,
          body,
          time: "Just now",
        },
      ],
    }));

  const addToCart = (productId: string) =>
    setState((s) => {
      const existing = s.cart.find((c) => c.productId === productId);
      if (existing) {
        return {
          ...s,
          cart: s.cart.map((c) => (c.productId === productId ? { ...c, quantity: c.quantity + 1 } : c)),
        };
      }
      return { ...s, cart: [...s.cart, { productId, quantity: 1 }] };
    });

  const updateCartQty = (productId: string, delta: number) =>
    setState((s) => ({
      ...s,
      cart: s.cart
        .map((c) => (c.productId === productId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    }));

  const removeFromCart = (productId: string) =>
    setState((s) => ({ ...s, cart: s.cart.filter((c) => c.productId !== productId) }));

  const checkoutCart = () => {
    if (state.cart.length === 0) return null;
    const items = state.cart
      .map((ci) => {
        const p = PRODUCTS.find((x) => x.id === ci.productId);
        return p ? { name: p.name, quantity: ci.quantity, price: p.price } : null;
      })
      .filter(Boolean) as Array<{ name: string; quantity: number; price: number }>;
    const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const order: Order = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      date: "Nov 30, 2026",
      items,
      total,
      status: "Confirmed (Demo)",
    };
    setState((s) => ({
      ...s,
      cart: [],
      orders: [order, ...s.orders],
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: "Store",
          title: `Order ${order.id} Confirmed`,
          body: `Your Dr. Joe Store order ($${total}) is confirmed.`,
          time: "Just now",
          read: false,
        },
        ...s.notifications,
      ],
    }));
    return order;
  };

  const toggleLessonComplete = (courseId: string, lessonId: string) =>
    setState((s) => {
      const current = s.completedLessons[courseId] || [];
      const next = current.includes(lessonId)
        ? current.filter((id) => id !== lessonId)
        : [...current, lessonId];
      return { ...s, completedLessons: { ...s.completedLessons, [courseId]: next } };
    });

  const saveQuizScore = (courseId: string, scorePct: number) =>
    setState((s) => ({ ...s, quizScores: { ...s.quizScores, [courseId]: scorePct } }));

  const upgradeMembership = (tier: MembershipTier) =>
    setState((s) => ({ ...s, currentUser: { ...s.currentUser, membership: tier } }));

  const setBillingCycle = (billingCycle: "monthly" | "annual") =>
    setState((s) => ({ ...s, billingCycle }));

  const addBooking: AppContextValue["addBooking"] = (booking) => {
    const created: Booking = {
      ...booking,
      id: `bk-${Date.now().toString().slice(-4)}`,
      status: "Confirmed",
    };
    setState((s) => ({ ...s, bookings: [created, ...s.bookings] }));
    return created;
  };

  const rescheduleBooking = (id: string, newDate: string, newSlot: string) =>
    setState((s) => ({
      ...s,
      bookings: s.bookings.map((b) =>
        b.id === id ? { ...b, date: newDate, timeSlot: newSlot, status: "Rescheduled" } : b
      ),
    }));

  const cancelBooking = (id: string) =>
    setState((s) => ({
      ...s,
      bookings: s.bookings.map((b) => (b.id === id ? { ...b, status: "Cancelled" } : b)),
    }));

  const enrollCoaching = (id: string) =>
    setState((s) => ({
      ...s,
      enrolledCoachingIds: s.enrolledCoachingIds.includes(id)
        ? s.enrolledCoachingIds
        : [...s.enrolledCoachingIds, id],
    }));

  const registerEvent = (id: string) =>
    setState((s) => ({
      ...s,
      registeredEventIds: s.registeredEventIds.includes(id)
        ? s.registeredEventIds
        : [...s.registeredEventIds, id],
    }));

  const togglePostLike = (postId: string) =>
    setState((s) => ({
      ...s,
      posts: s.posts.map((p) =>
        p.id === postId
          ? { ...p, likedByMe: !p.likedByMe, likes: p.likedByMe ? p.likes - 1 : p.likes + 1 }
          : p
      ),
    }));

  const addPostComment = (postId: string, text: string) =>
    setState((s) => ({
      ...s,
      posts: s.posts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `cm-${Date.now()}`,
                  author: s.currentUser.fullName,
                  role: `${s.currentUser.membership} Member`,
                  text,
                  createdAt: "Just now",
                },
              ],
            }
          : p
      ),
    }));

  const createCommunityPost = (
    category: CommunityPost["category"],
    title: string,
    body: string
  ) =>
    setState((s) => ({
      ...s,
      posts: [
        {
          id: `post-${Date.now()}`,
          author: s.currentUser.fullName,
          authorRole: `${s.currentUser.membership} Member`,
          avatarInitials: s.currentUser.avatarInitials,
          category,
          title,
          body,
          createdAt: "Just now",
          likes: 1,
          likedByMe: true,
          comments: [],
        },
        ...s.posts,
      ],
    }));

  const reportPost = (postId: string) =>
    setState((s) => ({
      ...s,
      posts: s.posts.map((p) => (p.id === postId ? { ...p, reported: true } : p)),
    }));

  const markNotificationRead = (id: string) =>
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));

  const markAllNotificationsRead = () =>
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    }));

  const addAIMessage = (conversationId: string, userText: string, aiText: string, cards?: AICard[]) => {
    const time = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    setState((s) => ({
      ...s,
      conversations: s.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        const nextTitle =
          c.messages.length <= 1 ? userText.slice(0, 40) + (userText.length > 40 ? "…" : "") : c.title;
        return {
          ...c,
          title: nextTitle,
          updatedAt: `Today, ${time}`,
          messages: [
            ...c.messages,
            { id: `u-${Date.now()}`, role: "user", content: userText, timestamp: time },
            { id: `a-${Date.now() + 1}`, role: "assistant", content: aiText, timestamp: time, cards },
          ],
        };
      }),
    }));
  };

  const createAIConversation = () => {
    const id = `ai-conv-${Date.now()}`;
    const time = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const conv: AIConversation = {
      id,
      title: "New Strategy Chat",
      updatedAt: `Today, ${time}`,
      saved: false,
      messages: [
        {
          id: `init-${Date.now()}`,
          role: "assistant",
          content: "Hello! How can Dr. Joe AI assist with your real estate or wealth goals today?",
          timestamp: time,
        },
      ],
    };
    setState((s) => ({ ...s, conversations: [conv, ...s.conversations] }));
    return id;
  };

  const toggleSaveConversation = (id: string) =>
    setState((s) => ({
      ...s,
      conversations: s.conversations.map((c) => (c.id === id ? { ...c, saved: !c.saved } : c)),
    }));

  const clearConversation = (id: string) =>
    setState((s) => ({
      ...s,
      conversations: s.conversations.map((c) =>
        c.id === id
          ? {
              ...c,
              messages: [
                {
                  id: `clr-${Date.now()}`,
                  role: "assistant",
                  content: "Conversation cleared. Ask me anything about real estate investing.",
                  timestamp: "Now",
                },
              ],
            }
          : c
      ),
    }));

  const toggleNotifSetting = (key: keyof PersistedState["notifSettings"]) =>
    setState((s) => ({
      ...s,
      notifSettings: { ...s.notifSettings, [key]: !s.notifSettings[key] },
    }));

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({ ...createInitialState(), hasSeenSplash: true, isAuthenticated: true });
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        deviceMode,
        setDeviceMode,
        setActivePortal,
        setSelectedPropertyId,
        finishSplash,
        loginAsRole,
        registerDemoUser,
        logout,
        updateProfile,
        addMaintenanceRequest,
        rateMaintenanceRequest,
        payRentAmount,
        signPropertyDocument,
        confirmInspection,
        updateRenewalStatus,
        sendTenantMessage,
        addToCart,
        updateCartQty,
        removeFromCart,
        checkoutCart,
        toggleLessonComplete,
        saveQuizScore,
        upgradeMembership,
        setBillingCycle,
        addBooking,
        rescheduleBooking,
        cancelBooking,
        enrollCoaching,
        registerEvent,
        togglePostLike,
        addPostComment,
        createCommunityPost,
        reportPost,
        markNotificationRead,
        markAllNotificationsRead,
        addAIMessage,
        createAIConversation,
        toggleSaveConversation,
        clearConversation,
        toggleNotifSetting,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
