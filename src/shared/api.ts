// Types shared by the server and the client. Types only: the browser cannot load npm packages.

export interface HealthResponse {
  status: "ok";
}

/** Answer of an action that only reports what happened, with a message for the user. */
export interface MessageResponse {
  message: string;
}

/** CU-01 · POST /api/auth/register/adopter */
export interface AdopterRegistrationRequest {
  email: string;
  /** RN-175: 12 to 256 characters. */
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** YYYY-MM-DD. RN-25: must be an adult. */
  birthDate: string;
  provinceId: number;
  locality: string;
  /** RN-186: must be true. */
  acceptTerms: boolean;
}

/** CU-02 · POST /api/auth/register/shelter */
export interface ShelterRegistrationRequest {
  email: string;
  /** RN-175: 12 to 256 characters. */
  password: string;
  name: string;
  /** RN-17: unique. Spaces and hyphens are ignored. */
  cif: string;
  address: string;
  provinceId: number;
  locality: string;
  phone: string;
  /** RN-186: must be true. */
  acceptTerms: boolean;
}

/** CU-03 · POST /api/auth/verify-email */
export interface VerifyEmailRequest {
  token: string;
}

/** CU-03 · POST /api/auth/resend-verification */
export interface ResendVerificationRequest {
  email: string;
}

/** CU-04 · POST /api/auth/login */
export interface LoginRequest {
  email: string;
  password: string;
}

export type Role = "ADOPTER" | "SHELTER" | "ADMIN";

/** The logged-in user: answer of POST /api/auth/login and GET /api/auth/me. */
export interface SessionResponse {
  user: {
    id: number;
    email: string;
    role: Role;
    /** RN-22: only for a shelter, and only in GET /api/auth/me. */
    shelterValidationStatus?: "PENDING" | "VALIDATED" | "REJECTED";
  };
}

/** CU-05 · POST /api/auth/forgot-password */
export interface ForgotPasswordRequest {
  email: string;
}

/** CU-05 · POST /api/auth/reset-password */
export interface ResetPasswordRequest {
  token: string;
  /** RN-175: 12 to 256 characters. */
  password: string;
}

/** GET /api/rules (T-61): only the configured deadlines the interface shows the user. */
export interface RulesResponse {
  /** RN-177 */
  emailVerificationValidityHours: number;
  /** RN-178 */
  passwordResetValidityMinutes: number;
  /** RN-180 */
  verificationResendWaitMinutes: number;
  /** RN-87 */
  visitMinNoticeHours: number;
  /** RN-94 */
  visitResponseDeadlineHours: number;
}

/** GET /api/provinces */
export interface ProvincesResponse {
  provinces: { id: number; name: string }[];
}

export type ValidationStatus = "PENDING" | "VALIDATED" | "REJECTED";

/** A shelter as the administrator sees it to manage its validation (CU-39). */
export interface AdminShelter {
  id: number;
  name: string;
  cif: string;
  email: string;
  phone: string;
  address: string;
  locality: string;
  provinceName: string;
  validationStatus: ValidationStatus;
  validationReason: string | null;
  /** ISO dates. */
  registeredAt: string;
  validatedAt: string | null;
  /** T-59, RN-23: its available pets, which validating it makes visible to adopters. */
  availablePets: number;
  /** T-59, RN-23: it has an active suspension, so its pets stay hidden even once validated. */
  suspended: boolean;
}

/** CU-39 · GET /api/admin/shelters */
export interface AdminSheltersResponse {
  shelters: AdminShelter[];
}

/** CU-39 · POST /api/admin/shelters/:id/validate, /reject and /revoke */
export interface AdminShelterResponse {
  shelter: AdminShelter;
}

/** CU-39 · body of POST /api/admin/shelters/:id/reject and /revoke */
export interface ReasonRequest {
  reason: string;
}

/** GET /api/breeds (RN-39, RN-40) */
export interface BreedsResponse {
  species: { id: number; name: string; breeds: { id: number; name: string }[] }[];
}

export type PetStatus = "AVAILABLE" | "RESERVED" | "ADOPTED" | "UNLISTED";

/** Body of POST /api/shelter/pets and PUT /api/shelter/pets/:id (CU-15, CU-16). */
export interface PetDataRequest {
  breedId: number;
  name: string;
  description: string;
  /** YYYY-MM-DD, approximate (RN-43). */
  birthDate: string;
  sex: "MALE" | "FEMALE";
  size: "SMALL" | "MEDIUM" | "LARGE";
  activityLevel: "LOW" | "MEDIUM" | "HIGH";
  goodWithChildren: "YES" | "NO" | "UNKNOWN";
  /** RN-46: one entry per species; a species without an entry is unknown. */
  getsAlongWith: { speciesId: number; getsAlong: boolean }[];
  vaccinated: boolean;
  dewormed: boolean;
  sterilized: boolean;
  microchipped: boolean;
  specialNeeds: string | null;
}

/** A pet as its shelter sees it. */
export interface ShelterPet extends PetDataRequest {
  id: number;
  speciesId: number;
  speciesName: string;
  breedName: string;
  status: PetStatus;
  /** RN-62: only for an UNLISTED pet. */
  unlistReason: UnlistReason | null;
  /** ISO instant, only for an UNLISTED pet. */
  unlistedAt: string | null;
  /** ISO date (RN-49). */
  createdAt: string;
}

/** RN-62: why a pet is unlisted. REMOVED_BY_ADMIN is only for the administrator. */
export type UnlistReason = "DECEASED" | "TRANSFERRED" | "TREATMENT" | "FOSTER" | "ERROR" | "OTHER" | "REMOVED_BY_ADMIN";

/** CU-17 · body of POST /api/shelter/pets/:id/unlist */
export interface UnlistPetRequest {
  reason: Exclude<UnlistReason, "REMOVED_BY_ADMIN">;
}

/** CU-14, CU-28 · a pet in the shelter's list. */
export interface ShelterPetListItem extends ShelterPet {
  /** Main photo, if any. */
  photoUrl: string | null;
  /** How many PENDING adoption requests the pet has. */
  pendingAdoptions: number;
}

/** CU-14 · GET /api/shelter/pets */
export interface ShelterPetsResponse {
  pets: ShelterPetListItem[];
}

/** CU-15, CU-16 · POST /api/shelter/pets, GET and PUT /api/shelter/pets/:id */
export interface ShelterPetResponse {
  pet: ShelterPet;
}

/** A pet's photo (RN-51, RN-52). */
export interface PetPhoto {
  id: number;
  /** Public path of the image, under /uploads. */
  url: string;
  /** 1 is the main photo. */
  position: number;
}

/** CU-15, CU-16 · GET, POST /api/shelter/pets/:id/photos, DELETE …/photos/:photoId, PUT …/photos/order */
export interface PetPhotosResponse {
  photos: PetPhoto[];
  /** RN-50: the configured maximum of photos per pet. */
  maxPhotos: number;
}

/** CU-16 · PUT /api/shelter/pets/:id/photos/order */
export interface PhotoOrderRequest {
  photoIds: number[];
}

/** A gallery card (CU-09, RN-187). */
export interface GalleryPet {
  id: number;
  name: string;
  speciesName: string;
  breedName: string;
  /** YYYY-MM-DD; the age is shown from it (RN-205). */
  birthDate: string;
  sex: "MALE" | "FEMALE";
  size: "SMALL" | "MEDIUM" | "LARGE";
  /** The main photo (RN-51), or null without photos. */
  photoUrl: string | null;
  shelterName: string;
  /** T-62: the shelter's logo, or null. */
  shelterLogoUrl: string | null;
  provinceName: string;
}

/** CU-09 · GET /api/pets, newest first. */
export interface GalleryResponse {
  pets: GalleryPet[];
}

/** CU-09 · query of GET /api/pets (RN-189, RN-205). All optional; ages in months. */
export interface GalleryQuery {
  speciesId?: number;
  breedId?: number;
  size?: "SMALL" | "MEDIUM" | "LARGE";
  sex?: "MALE" | "FEMALE";
  provinceId?: number;
  minAgeMonths?: number;
  maxAgeMonths?: number;
}

/** CU-11 · GET /api/pets/:id: the whole profile of a visible pet. */
export interface PetProfile {
  id: number;
  name: string;
  description: string;
  speciesName: string;
  breedName: string;
  /** YYYY-MM-DD; the age is shown from it (RN-205). */
  birthDate: string;
  sex: "MALE" | "FEMALE";
  size: "SMALL" | "MEDIUM" | "LARGE";
  activityLevel: "LOW" | "MEDIUM" | "HIGH";
  goodWithChildren: "YES" | "NO" | "UNKNOWN";
  /** RN-46: only the species with a record; any other is unknown. */
  getsAlongWith: { speciesName: string; getsAlong: boolean }[];
  vaccinated: boolean;
  dewormed: boolean;
  sterilized: boolean;
  microchipped: boolean;
  specialNeeds: string | null;
  /** In order; the first is the main one (RN-51). */
  photos: PetPhoto[];
  shelter: { id: number; name: string; logoUrl: string | null; locality: string; provinceName: string };
}

export interface PetProfileResponse {
  pet: PetProfile;
}

/** A shelter card in the search (CU-13). */
export interface ShelterCard {
  id: number;
  name: string;
  description: string | null;
  logoUrl: string | null;
  locality: string;
  provinceName: string;
  /** Pets this adopter can see (0 when the shelter blocked them, RN-77). */
  availablePets: number;
}

/** CU-13 · GET /api/shelters?name=&provinceId= */
export interface SheltersResponse {
  shelters: ShelterCard[];
}

/** CU-13 · GET /api/shelters/:id */
export interface ShelterPageResponse {
  shelter: {
    id: number;
    name: string;
    description: string | null;
    logoUrl: string | null;
    address: string;
    locality: string;
    provinceName: string;
    phone: string;
    contactEmail: string | null;
    website: string | null;
    openingHours: string | null;
  };
  /** RN-149: the shelter has restricted this adopter's access; endsAt null = permanent. */
  block: { endsAt: string | null } | null;
  /** Available pets; empty while there is a block (RN-77). */
  pets: GalleryPet[];
}

/**
 * CU-08 · the preferences questionnaire (RN-32). Empty lists and nulls mean "me da igual"
 * (RN-34, RN-35). Ages in months (RN-205).
 */
export interface Preferences {
  speciesIds: number[];
  breedIds: number[];
  sizes: ("SMALL" | "MEDIUM" | "LARGE")[];
  sexes: ("MALE" | "FEMALE")[];
  activityLevels: ("LOW" | "MEDIUM" | "HIGH")[];
  minAgeMonths: number | null;
  maxAgeMonths: number | null;
  /** RN-36. */
  needsGoodWithChildren: boolean;
  /** RN-37: the pet must get along with all of them. */
  mustGetAlongWithSpeciesIds: number[];
}

/** CU-08 · GET and PUT /api/adopter/preferences (the PUT body is a Preferences). null = never filled in. */
export interface PreferencesResponse {
  preferences: Preferences | null;
}

/**
 * CU-10 · GET /api/adopter/discover, and the answer of POST …/pets/:id/favorite,
 * …/pets/:id/discard and …/undo ({ petId }): the next pet to rate.
 */
export interface DiscoverResponse {
  /** null = no compatible pets left (CU-10). */
  pet: GalleryPet | null;
  /** Compatible pets left to rate, this one included. */
  remaining: number;
  /** RN-190: false = no questionnaire yet. */
  hasPreferences: boolean;
}

/** CU-10 · body of POST /api/adopter/discover/undo (RN-191). */
export interface UndoDiscardRequest {
  petId: number;
}

/** CU-12 · a favourite keeps its pet's status (reserved, adopted…). */
export interface FavoritePet extends GalleryPet {
  status: PetStatus;
}

/** CU-12 · GET /api/adopter/favorites, most recent first. PUT and DELETE …/favorites/:petId add and remove. */
export interface FavoritesResponse {
  favorites: FavoritePet[];
}

/** CU-12 · GET /api/adopter/discards: discards still in force. DELETE …/discards/:petId recovers one. */
export interface DiscardsResponse {
  discards: GalleryPet[];
}

/** CU-18 · a slot of the shelter's calendar. Dates are ISO instants. */
export interface ShelterSlot {
  id: number;
  startsAt: string;
  endsAt: string;
  capacity: number;
  /** RN-82: places taken by PENDING and CONFIRMED visits. */
  occupied: number;
  visits: { id: number; petName: string; adopterName: string; status: string }[];
}

/** CU-18 · GET /api/shelter/slots */
export interface SlotsResponse {
  slots: ShelterSlot[];
}

/** CU-19 · body of POST /api/shelter/slots (ISO instants). */
export interface SlotRequest {
  startsAt: string;
  endsAt: string;
  capacity: number;
}

export interface SlotResponse {
  slot: ShelterSlot;
}

/** CU-50 · body of POST /api/shelter/slots/recurring (Madrid dates and times). */
export interface RecurringSlotsRequest {
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  /** ISO weekdays: 1 = Monday … 7 = Sunday. */
  weekdays: number[];
  /** HH:MM */
  startTime: string;
  endTime: string;
  capacity: number;
}

export interface RecurringSlotsResponse {
  /** The slots created. */
  slots: ShelterSlot[];
  /** RN-192: dates not generated because they overlap an existing slot (ISO instants). */
  skipped: { startsAt: string; endsAt: string }[];
}

/** RN-194 · a slot the adopter can choose for a pet (ISO instants). */
export interface AvailableSlot {
  id: number;
  startsAt: string;
  endsAt: string;
  freePlaces: number;
}

/** RN-194 · GET /api/adopter/pets/:id/slots */
export interface AvailableSlotsResponse {
  slots: AvailableSlot[];
}

/** CU-23 · body of POST /api/adopter/visits */
export interface VisitRequest {
  petId: number;
  slotId: number;
}

/** CU-23 · the visit just requested. RN-193: it takes place at the shelter's address. */
export interface RequestedVisit {
  id: number;
  status: string;
  petId: number;
  petName: string;
  slotId: number;
  startsAt: string;
  endsAt: string;
  shelterName: string;
  /** T-62: the shelter's logo, or null. */
  shelterLogoUrl: string | null;
  shelterAddress: string;
}

export interface VisitRequestResponse {
  visit: RequestedVisit;
  /** RN-133, RN-134: only on a new request (CU-23): the pair's conversation, to open that shelter's chat straight away. */
  conversationId?: number;
}

/** CU-51 · body of POST /api/adopter/visits/:id/reschedule */
export interface RescheduleVisitRequest {
  slotId: number;
}

/** CU-24, CU-25 · body of POST /api/shelter/visits/:id/reject (RN-96: optional reason). */
export interface RejectVisitRequest {
  reason?: string;
}

/** CU-24, CU-25 · the visit after confirming, rejecting or cancelling it. */
export interface VisitStatusResponse {
  visit: { id: number; status: string };
}

export type VisitStatus = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED" | "EXPIRED" | "VOIDED" | "COMPLETED" | "NO_SHOW";

/** CU-21 · a visit in the adopter's list (ISO instants). */
export interface AdopterVisit {
  id: number;
  status: VisitStatus;
  petId: number;
  petName: string;
  photoUrl: string | null;
  shelterId: number;
  shelterName: string;
  /** T-62: the shelter's logo, or null. */
  shelterLogoUrl: string | null;
  startsAt: string;
  endsAt: string;
  /** RN-96 */
  rejectionReason: string | null;
  /** RN-101 */
  cancelledBy: "ADOPTER" | "SHELTER" | null;
  /** RN-109 */
  voidReason: string | null;
  /** RN-97, RN-98: pending or confirmed, with enough notice left to cancel. */
  canCancel: boolean;
  /** RN-116: until when a completed visit allows requesting the adoption (may be past); null otherwise. */
  adoptionDeadline: string | null;
  /** RN-94: deadline for the shelter to answer a pending request (may be past); null otherwise. */
  respondBy: string | null;
}

/** CU-21, RN-89 to RN-93 · the adopter's quota at a shelter. */
export interface ShelterQuota {
  shelterId: number;
  shelterName: string;
  /** T-62: the shelter's logo, or null. */
  shelterLogoUrl: string | null;
  used: number;
  limit: number;
  /** RN-90: months of the moving window. */
  windowMonths: number;
  /** When the soonest place frees up (ISO), or null if no visit counts. */
  nextPlaceAt: string | null;
  /** RN-89: a no-show there; no more visits at that shelter. */
  noShow: boolean;
}

/** CU-21 · GET /api/adopter/visits */
export interface AdopterVisitsResponse {
  visits: AdopterVisit[];
  quotas: ShelterQuota[];
}

/** CU-22 · a visit in the shelter's inbox (ISO instants). */
export interface InboxVisit {
  id: number;
  status: VisitStatus;
  petId: number;
  petName: string;
  adopterId: number;
  adopterName: string;
  startsAt: string;
  endsAt: string;
  /** RN-94: deadline to answer a pending request; null for confirmed visits. */
  respondBy: string | null;
}

/** CU-22 · GET /api/shelter/inbox */
export interface ShelterInboxResponse {
  pending: InboxVisit[];
  upcoming: InboxVisit[];
}

/** CU-22, RN-105 · a confirmed visit already over whose no-show can still be marked. */
export interface AttendanceVisit extends Omit<InboxVisit, "respondBy"> {
  /** ISO instant after which the visit counts as completed (RN-106). */
  markBy: string;
}

/** CU-22, RN-105 · GET /api/shelter/visits/attendance */
export interface AttendanceToMarkResponse {
  visits: AttendanceVisit[];
}

export interface ErrorResponse {
  /** Message for the user, in Spanish. */
  error: string;
  /** Invalid input fields and their messages, when the input format is wrong. */
  fields?: Record<string, string>;
}

/** RN-142: what a notification opens, if anything. */
export type NotificationLink = { visitId: number } | { adoptionId: number } | { petId: number } | { incidentId: number };

/** CU-34 · a notification (ISO instant). */
export interface UserNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  link: NotificationLink | null;
  read: boolean;
  createdAt: string;
}

/** CU-34 · GET /api/notifications */
export interface NotificationsResponse {
  notifications: UserNotification[];
  unread: number;
}

/** CU-34 · GET /api/notifications/unread-count and the mark-as-read endpoints */
export interface UnreadCountResponse {
  unread: number;
}

/** CU-33 · a conversation in the list (ISO instant). */
export interface ConversationSummary {
  id: number;
  /** RN-13: "Usuario eliminado" if the other party deleted their account. */
  otherName: string;
  /** T-62: the logo of the conversation's shelter, or null (for both parties). */
  shelterLogoUrl: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unread: number;
  /** RN-136, RN-13 */
  canWrite: boolean;
}

/** CU-33 · GET /api/conversations */
export interface ConversationsResponse {
  conversations: ConversationSummary[];
}

/** CU-33 · a chat message (ISO instant). */
export interface ChatMessage {
  id: number;
  mine: boolean;
  senderName: string;
  body: string | null;
  photoUrl: string | null;
  /** RN-138 */
  read: boolean;
  createdAt: string;
}

/** CU-33 · GET /api/conversations/:id/context: what the chat is about, for both parties. */
export interface ConversationContextResponse {
  /** The latest visit the adopter requested to this shelter (ISO instants): the welcome of an empty chat. */
  latestVisit: { petName: string; startsAt: string; endsAt: string } | null;
  /** 09/12/2026: that visit's pet, for the context strip under the chat's header. */
  /** `visible`: whether this reader can open the pet's page (RN-58, RN-77); the strip shows «Ver ficha» only then. */
  latestPet: { id: number; photoUrl: string | null; visible: boolean } | null;
}

/** CU-33 · GET /api/conversations/:id/messages */
export interface ConversationMessagesResponse {
  conversation: {
    id: number;
    otherName: string;
    /** T-62: the logo of the conversation's shelter, or null (for both parties). */
    shelterLogoUrl: string | null;
    canWrite: boolean;
    /** RN-198, RN-13: fixed notice, or null. */
    notice: string | null;
    /** CU-22, RN-29: only for the shelter, to link to the adopter's profile; absent once deleted (RN-13). */
    adopterId?: number;
  };
  messages: ChatMessage[];
}

/** CU-33 · POST /api/conversations/:id/messages and /photos */
export interface ChatMessageResponse {
  message: ChatMessage;
}

/** CU-33 · body of POST /api/conversations/:id/messages */
export interface SendMessageRequest {
  body: string;
}

/** RN-27 · the household data of the adopter's profile (null until filled in). */
export interface Household {
  housingType: "APARTMENT" | "HOUSE" | "OTHER" | null;
  hasOutdoorSpace: boolean | null;
  housingTenure: "OWNED" | "RENTED" | "RENT_TO_OWN" | null;
  householdMembers: number | null;
  hasChildren: boolean | null;
  hasOtherPets: boolean | null;
  otherPetsDescription: string | null;
  hasPetExperience: boolean | null;
  hoursAlonePerDay: number | null;
}

/** RN-207 · GET /api/adopter/household */
export interface HouseholdResponse {
  household: Household;
}

/** CU-27 · body of POST /api/adopter/adoptions (RN-117: complete household; RN-207: optional answers). */
export interface AdoptionRequest {
  petId: number;
  household: { [K in keyof Household]: K extends "otherPetsDescription" ? string | null : NonNullable<Household[K]> };
  answers: { reason?: string; canAffordCosts?: boolean };
}

/** CU-27 · the adoption just requested. */
/** T-52 · GET /api/adopter/pets/:id/adoption-eligibility: whether the adopter can request the adoption now and, if not, why. */
export type AdoptionIneligibilityReason = "BLOCKED" | "NO_SHOW" | "NOT_AVAILABLE" | "OPEN_REQUEST" | "NO_VISIT" | "VISIT_EXPIRED";

export interface AdoptionEligibilityResponse {
  eligibility: { canRequest: boolean; reason: AdoptionIneligibilityReason | null; message: string | null };
}

export interface AdoptionRequestResponse {
  adoption: { id: number; status: "PENDING"; petId: number; petName: string };
}

/** CU-28 · a candidate for a pet (ISO instants). */
export interface Candidate {
  adoptionId: number;
  adopterId: number;
  name: string;
  email: string;
  phone: string;
  provinceName: string;
  locality: string;
  household: Household;
  /** RN-207 */
  answers: { reason?: string; canAffordCosts?: boolean };
  visitedAt: string;
  requestedAt: string;
}

/** CU-28 · GET /api/shelter/pets/:id/candidates */
export interface CandidatesResponse {
  pet: { id: number; name: string; status: string };
  candidates: Candidate[];
}

/** CU-29 · body of POST /api/shelter/adoptions/:id/reject (RN-123: required reason). */
export interface RejectAdoptionRequest {
  reason: string;
}

/** CU-29 · the adoption after approving or rejecting it. */
export interface AdoptionStatusResponse {
  adoption: { id: number; status: string };
}

/** CU-22, RN-27, RN-29 · GET /api/shelter/adopters/:id */
export interface ShelterAdopterResponse {
  /** CU-28 (08/12/2026): the adopter's adoption requests to this shelter still to decide, oldest first (ISO). */
  pendingAdoptions: { petId: number; petName: string; requestedAt: string }[];
  /** 08/12/2026: the pair's conversation (RN-134), or null if none has been opened yet. */
  conversationId: number | null;
  adopter: {
    id: number;
    name: string;
    provinceName: string;
    household: Household;
    /** Visits with this shelter the adopter did not come to. */
    noShows: number;
    /** Only the visits with this shelter, most recent first. */
    visits: { id: number; petName: string; status: VisitStatus; startsAt: string; endsAt: string }[];
  };
}

/** CU-21 · GET /api/adopter/adoptions */
export interface AdopterAdoptionsResponse {
  adoptions: { id: number; status: string; petId: number; petName: string; shelterName: string; shelterLogoUrl: string | null; requestedAt: string }[];
}

/** CU-22, CU-28 · a pet with PENDING adoptions waiting for the shelter's decision. */
export interface PendingAdoptionsOfPet {
  petId: number;
  petName: string;
  /** Main photo, if any. */
  photoUrl: string | null;
  /** How many PENDING adoptions the pet has. */
  candidates: number;
  /** ISO instant of the oldest PENDING request. */
  oldestRequestAt: string;
}

/** CU-22 · GET /api/shelter/adoptions: approved pending delivery and completed; and the PENDING ones grouped by pet. */
export interface ShelterAdoptionsResponse {
  adoptions: { id: number; status: string; petId: number; petName: string; adopterId: number; adopterName: string; deliveredAt: string | null }[];
  pendingByPet: PendingAdoptionsOfPet[];
}

/** T-64 · one row of the shelter's adoption history (COMPLETED or RETURNED). */
export interface ShelterAdoptionHistoryItem {
  id: number;
  status: "COMPLETED" | "RETURNED";
  petId: number;
  petName: string;
  photoUrl: string | null;
  adopterId: number;
  adopterName: string;
  deliveredAt: string;
  returnedAt: string | null;
  returnReason: string | null;
}

/** T-64 · GET /api/shelter/adoptions/history: the latest delivery first. */
export interface ShelterAdoptionHistoryResponse {
  adoptions: ShelterAdoptionHistoryItem[];
}

/** CU-06 · the adopter's own profile (birthDate as YYYY-MM-DD). The email changes only through CU-49. */
export interface AdopterProfile {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  birthDate: string;
  provinceId: number;
  locality: string;
  household: Household;
}

/** CU-06 · body of PUT /api/adopter/profile (RN-27: the household data may be left empty). */
export type AdopterProfileUpdate = Omit<AdopterProfile, "email">;

/** CU-06 · GET and PUT /api/adopter/profile */
export interface AdopterProfileResponse {
  profile: AdopterProfile;
}

/** CU-06 · the shelter's own profile. Name and CIF are shown but not edited here. */
export interface ShelterProfile {
  email: string;
  name: string;
  cif: string;
  description: string | null;
  logoUrl: string | null;
  address: string;
  provinceId: number;
  locality: string;
  phone: string;
  contactEmail: string | null;
  website: string | null;
  openingHours: string | null;
}

/** CU-06 · body of PUT /api/shelter/profile: the public data (the logo has its own endpoint). */
export type ShelterProfileUpdate = Omit<ShelterProfile, "email" | "name" | "cif" | "logoUrl">;

/** CU-06 · GET and PUT /api/shelter/profile, POST and DELETE /api/shelter/profile/logo */
export interface ShelterProfileResponse {
  profile: ShelterProfile;
}

/** RN-147: the internal reasons of a block. */
export type BlockReason = "INAPPROPRIATE_BEHAVIOUR" | "FALSE_INFORMATION" | "BREACHES" | "OTHER";

/** CU-35 · a shelter's active block of an adopter (ISO instants; endsAt null = permanent, RN-201). */
export interface AdopterBlock {
  id: number;
  reason: BlockReason;
  detail: string | null;
  createdAt: string;
  endsAt: string | null;
}

/** CU-35 · body of POST /api/shelter/adopters/:id/block */
export interface AdopterBlockRequest {
  reason: BlockReason;
  detail?: string | null;
}

/** CU-35 · GET, POST /block and POST /unblock of /api/shelter/adopters/:id */
export interface AdopterBlockResponse {
  block: AdopterBlock | null;
}

/** CU-52, RN-204 · a shelter's internal note about an adopter (ISO instants). */
export interface AdopterNote {
  id: number;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** CU-52 · GET /api/shelter/adopters/:id/notes (newest first) */
export interface AdopterNotesResponse {
  notes: AdopterNote[];
}

/** CU-52 · POST and PUT of /api/shelter/adopters/:id/notes */
export interface AdopterNoteResponse {
  note: AdopterNote;
}

/** RN-167: the reasons of an incident. */
export type IncidentReason = "WRONG_ATTENDANCE" | "INAPPROPRIATE_BEHAVIOUR" | "FALSE_INFORMATION" | "INAPPROPRIATE_CONTENT" | "UNFAIR_BLOCK" | "OTHER";

/** CU-36 · body of POST /api/incidents (RN-166: at most one of visitId and adoptionId). */
export interface OpenIncidentRequest {
  reportedId: number;
  reason: IncidentReason;
  description: string;
  visitId?: number | null;
  adoptionId?: number | null;
}

/** CU-36 · the incident just opened (RN-168). */
export interface OpenIncidentResponse {
  incident: { id: number; status: "OPEN" };
}

/** CU-37 · an incident as the administrator sees it (ISO instants). */
export interface AdminIncident {
  id: number;
  reporterId: number;
  reporterEmail: string;
  reportedId: number;
  reportedEmail: string;
  /** T-59, RN-165: who each party is. */
  reporterName: string;
  reporterRole: "ADOPTER" | "SHELTER" | "ADMIN";
  reportedName: string;
  reportedRole: "ADOPTER" | "SHELTER" | "ADMIN";
  reason: IncidentReason;
  description: string;
  visitId: number | null;
  adoptionId: number | null;
  /** T-59, RN-166: the linked visit (date of the slot) or adoption (date of the request), or null. */
  context: { kind: "VISIT" | "ADOPTION"; petName: string; date: string; status: string } | null;
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

/** CU-37 · GET /api/admin/incidents */
export interface AdminIncidentsResponse {
  incidents: AdminIncident[];
}

/** CU-07 · body of POST /api/auth/delete-account: the current password confirms it. */
export interface DeleteAccountRequest {
  password: string;
}

/** CU-49 · POST /api/auth/change-password */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** CU-49 · POST /api/auth/change-email */
export interface ChangeEmailRequest {
  currentPassword: string;
  newEmail: string;
}

/** CU-49 · POST /api/auth/confirm-email-change */
export interface ConfirmEmailChangeRequest {
  token: string;
}

/** RN-155: the reasons of a suspension. */
export type SuspensionReason = "INAPPROPRIATE_BEHAVIOUR" | "FALSE_INFORMATION" | "INAPPROPRIATE_CONTENT" | "FRAUD" | "REPEATED_INCIDENTS" | "OTHER";

/** CU-40 · an account in GET /api/admin/users, with its active suspension (ISO instant). */
export interface AdminUser {
  id: number;
  role: "ADOPTER" | "SHELTER";
  email: string;
  name: string;
  suspension: { reason: SuspensionReason; detail: string | null; startedAt: string } | null;
  /** T-59: what suspending the account would void (RN-158); null for a shelter, which keeps it (RN-157). */
  voidedOnSuspension: { visits: number; adoptions: number } | null;
  /** T-59, RN-156: every suspension of the account, newest first (ISO instants; endedAt null while active). */
  suspensionHistory: { reason: SuspensionReason; detail: string | null; startedAt: string; endedAt: string | null }[];
}

export interface AdminUsersResponse {
  users: AdminUser[];
}

/** CU-40 · body of POST /api/admin/users/:id/suspend. */
export interface SuspendUserRequest {
  reason: SuspensionReason;
  detail?: string | null;
}

export interface SuspensionResponse {
  suspension: { id: number; userId: number; reason: SuspensionReason; detail: string | null; startedAt: string };
}

/** CU-42 · a species or a breed created or renamed by the administrator. */
export interface SpeciesResponse {
  species: { id: number; name: string };
}

export interface BreedResponse {
  breed: { id: number; speciesId: number; name: string };
}

/** T-59, RN-159 · GET /api/admin/catalogue-usage: pet records that use each species and breed. */
export interface CatalogueUsageResponse {
  species: { id: number; pets: number }[];
  breeds: { id: number; pets: number }[];
}

/** CU-43 · an entry of the audit log (RN-208), with its actor (null: the system). */
export interface AuditLogEntry {
  id: number;
  action: string;
  entityType: string | null;
  entityId: number | null;
  details: unknown;
  createdAt: string;
  actor: { id: number; email: string; role: string } | null;
  /** T-59: the actor's name (shelter, adopter, "Administración"), or "Sistema" for automatic actions. */
  actorName: string;
  /** T-59: a readable name of the element (the pet of a visit or adoption…); null if unknown. */
  entityLabel: string | null;
}

export interface AuditLogResponse {
  entries: AuditLogEntry[];
}

/** CU-44 · global indicators (RN-160); averages in days, null without data. */
export interface StatsResponse {
  stats: {
    adoptions: { pending: number; approved: number; completed: number; returned: number; rejected: number; cancelled: number };
    averageDaysToDecide: number | null;
    averageDaysToDeliver: number | null;
    visits: { completed: number; noShow: number };
    blocks: { active: number; total: number };
    incidents: { open: number; total: number };
  };
}
