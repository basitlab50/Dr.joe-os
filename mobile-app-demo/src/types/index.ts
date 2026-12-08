export type UserRole = "general" | "tenant" | "both" | "elite";
export type AccessMode = "main" | "tenant" | "both";
export type PortalMode = "main" | "tenant";
export type MembershipTier = "Explorer" | "Essential" | "Pro" | "Elite";

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  role: UserRole;
  accessMode: AccessMode;
  roleLabel: string;
  accessBadge: string;
  membership: MembershipTier;
  avatarInitials: string;
  bio: string;
  joinedDate: string;
  currency: "USD" | "GBP" | "EUR";
}

export interface RentPayment {
  id: string;
  propertyId: string;
  month: string;
  amount: number;
  status: "Paid" | "Partial" | "Upcoming";
  paidDate: string;
  method: string;
  reference: string;
}

export type MaintenanceCategory =
  | "Plumbing"
  | "Electrical"
  | "Heating & Cooling"
  | "Roofing"
  | "Doors & Windows"
  | "Appliances"
  | "Pest Control"
  | "General Repairs"
  | "Other";

export type MaintenanceStatus =
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Assigned"
  | "In Progress"
  | "Completed"
  | "Closed";

export interface MaintenanceRequest {
  id: string;
  refNumber: string;
  propertyId: string;
  category: MaintenanceCategory;
  title: string;
  description: string;
  status: MaintenanceStatus;
  priority: "Standard" | "Urgent" | "Emergency";
  preferredAccessTime: string;
  createdAt: string;
  photoLabel?: string;
  technician?: string;
  rating?: number;
}

export interface PropertyInspection {
  id: string;
  propertyId: string;
  title: string;
  date: string;
  time: string;
  inspector: string;
  instructions: string;
  status: "Scheduled" | "Confirmed" | "Completed";
  reportSummary?: string;
}

export interface Property {
  id: string;
  name: string;
  address: string;
  unitNumber: string;
  imageUrl: string;
  interiorImageUrl: string;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  monthlyRent: number;
  outstandingBalance: number;
  nextRentDueDate: string;
  leaseStart: string;
  leaseEnd: string;
  renewalStatus: "Offer Ready" | "Renewal Requested" | "Notice Submitted";
  renewalOfferRent: number;
  parkingInfo: string;
  utilitiesInfo: string;
  amenities: string[];
  rules: string[];
  managerName: string;
  managerPhone: string;
  managerEmail: string;
  emergencyPhone: string;
  announcements: Array<{ id: string; title: string; date: string; body: string; tag: string }>;
  documents: Array<{ id: string; title: string; type: string; updatedAt: string; signed?: boolean }>;
}

export interface TenantMessage {
  id: string;
  propertyId: string;
  senderName: string;
  senderRole: string;
  fromTenant: boolean;
  body: string;
  time: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  summary: string;
  keyPoints: string[];
}

export interface CourseQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface Course {
  id: string;
  title: string;
  category: "Investing" | "Portfolio" | "Management" | "Finance";
  instructor: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  price: number;
  rating: number;
  studentsCount: number;
  imageUrl: string;
  description: string;
  materials: string[];
  lessons: CourseLesson[];
  quiz: CourseQuizQuestion[];
}

export interface Product {
  id: string;
  name: string;
  category: "Books" | "E-Books" | "Templates" | "Merchandise";
  price: number;
  originalPrice?: number;
  format: string;
  imageUrl: string;
  rating: number;
  badge?: string;
  description: string;
  highlights: string[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Order {
  id: string;
  date: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  total: number;
  status: "Confirmed (Demo)" | "Delivered";
}

export interface SubscriptionPlan {
  id: MembershipTier;
  name: MembershipTier;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  highlighted?: boolean;
  features: string[];
}

export interface ConsultationType {
  id: string;
  title: string;
  category: "Investment" | "Strategy" | "Mentorship" | "Portfolio";
  duration: string;
  price: number;
  description: string;
  deliverables: string[];
}

export interface Booking {
  id: string;
  consultationId: string;
  title: string;
  advisor: string;
  date: string;
  timeSlot: string;
  duration: string;
  price: number;
  status: "Confirmed" | "Rescheduled" | "Cancelled" | "Completed";
  notes?: string;
}

export interface CoachingProgram {
  id: string;
  title: string;
  format: "1-on-1 Mentorship" | "Group Coaching";
  duration: string;
  price: string;
  nextCohort: string;
  description: string;
  sessionsCount: number;
  highlights: string[];
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  mode: "Online Live" | "In-Person";
  price: number;
  imageUrl: string;
  description: string;
  spotsLeft: number;
}

export interface CommunityComment {
  id: string;
  author: string;
  role: string;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  author: string;
  authorRole: string;
  avatarInitials: string;
  category: "Real Estate" | "Section 8" | "Wealth Building" | "Announcements";
  title: string;
  body: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  reported?: boolean;
  comments: CommunityComment[];
}

export interface NotificationItem {
  id: string;
  category: "Rent" | "Maintenance" | "Academy" | "Consultation" | "Store" | "Community";
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export interface AICard {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  route: string;
  ctaLabel: string;
}

export interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  cards?: AICard[];
}

export interface AIConversation {
  id: string;
  title: string;
  updatedAt: string;
  saved: boolean;
  messages: AIMessage[];
}
