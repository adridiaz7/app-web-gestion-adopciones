import type {
  AdopterVisitsResponse,
  AttendanceToMarkResponse,
  AvailableSlotsResponse,
  RejectVisitRequest,
  RescheduleVisitRequest,
  ShelterAdopterResponse,
  ShelterInboxResponse,
  VisitRequest,
  VisitRequestResponse,
  VisitStatusResponse,
} from "../../shared/api.js";
import { apiRequest } from "./client.js";

/** RN-194: the slots the adopter can choose for a pet. */
export const getAvailableSlots = (petId: number) => apiRequest<AvailableSlotsResponse>("GET", `/adopter/pets/${String(petId)}/slots`);

/** CU-23 */
export const requestVisit = (body: VisitRequest) => apiRequest<VisitRequestResponse>("POST", "/adopter/visits", body);

/** CU-24 */
export const confirmVisit = (id: number) => apiRequest<VisitStatusResponse>("POST", `/shelter/visits/${String(id)}/confirm`);

/** CU-24, RN-96: the reason is optional. */
export const rejectVisit = (id: number, body: RejectVisitRequest) => apiRequest<VisitStatusResponse>("POST", `/shelter/visits/${String(id)}/reject`, body);

/** CU-25, RN-100: the shelter cancels a confirmed visit. */
export const cancelVisitAsShelter = (id: number) => apiRequest<VisitStatusResponse>("POST", `/shelter/visits/${String(id)}/cancel`);

/** CU-25, RN-97: the adopter cancels with 24 h or more left. */
export const cancelVisit = (id: number) => apiRequest<VisitStatusResponse>("POST", `/adopter/visits/${String(id)}/cancel`);

/** CU-21: the adopter's visits and quotas. */
export const listMyVisits = () => apiRequest<AdopterVisitsResponse>("GET", "/adopter/visits");

/** CU-22: the shelter's inbox. */
export const getInbox = () => apiRequest<ShelterInboxResponse>("GET", "/shelter/inbox");

/** CU-26: the adopter did not come to a confirmed visit. */
export const registerNoShow = (id: number) => apiRequest<VisitStatusResponse>("POST", `/shelter/visits/${String(id)}/no-show`);

/** CU-51, RN-195, RN-196: the adopter moves a visit to another slot; returns the new request. */
export const rescheduleVisit = (id: number, body: RescheduleVisitRequest) =>
  apiRequest<VisitRequestResponse>("POST", `/adopter/visits/${String(id)}/reschedule`, body);

/** RN-111: the free slots to replace a visit voided by a slot change (also less than 48 h ahead). */
export const getReplacementSlots = (id: number) => apiRequest<AvailableSlotsResponse>("GET", `/adopter/visits/${String(id)}/replacement-slots`);

/** CU-23, RN-111: the adopter replaces that voided visit; the new one is confirmed at once. */
export const replaceVisit = (id: number, body: RescheduleVisitRequest) =>
  apiRequest<VisitRequestResponse>("POST", `/adopter/visits/${String(id)}/replace`, body);

/** CU-22, RN-29: the profile of an adopter who has sent the shelter some request. */
export const getShelterAdopter = (id: number) => apiRequest<ShelterAdopterResponse>("GET", `/shelter/adopters/${String(id)}`);

/** CU-22, RN-105: confirmed visits already over whose no-show can still be marked. */
export const getAttendanceToMark = () => apiRequest<AttendanceToMarkResponse>("GET", "/shelter/visits/attendance");
