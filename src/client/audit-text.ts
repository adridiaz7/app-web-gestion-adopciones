/**
 * CU-43, RN-208 · T-47, flow 8: the audit log in words. Pure functions (no DOM), so they can be
 * tested on their own.
 */

/** Each action the services write (src/server/services), as words; an unknown one shows its code. */
const ACTIONS: Record<string, string> = {
  ACCOUNT_DELETED: "eliminó la cuenta",
  ACCOUNT_REACTIVATED: "reactivó la cuenta",
  ACCOUNT_SUSPENDED: "suspendió la cuenta",
  ADOPTER_BLOCKED: "bloqueó al adoptante",
  ADOPTER_UNBLOCKED: "levantó el bloqueo",
  ADOPTION_APPROVED: "aprobó la adopción",
  ADOPTION_CANCELLED: "canceló la adopción",
  ADOPTION_COMPLETED: "registró la entrega",
  ADOPTION_NOT_SELECTED: "marcó como no seleccionada la solicitud",
  ADOPTION_REJECTED: "rechazó la solicitud de adopción",
  ADOPTION_REQUESTED: "solicitó la adopción",
  ADOPTION_RETURNED: "registró la devolución",
  ADOPTION_VOIDED: "anuló la adopción",
  BREED_CREATED: "creó la raza",
  BREED_UPDATED: "renombró la raza",
  EMAIL_CHANGED: "cambió su email",
  INCIDENT_STATUS_CHANGED: "cambió el estado de la incidencia",
  LOGIN_FAILED: "intentó entrar sin éxito",
  PASSWORD_CHANGED: "cambió su contraseña",
  PASSWORD_RESET: "restableció su contraseña",
  PET_PHOTOS_UPDATED: "cambió las fotos de la mascota",
  PET_STATUS_CHANGED: "cambió el estado de la mascota",
  PET_UPDATED: "editó la ficha de la mascota",
  PREFERENCES_UPDATED: "cambió sus preferencias",
  PROFILE_UPDATED: "editó su perfil",
  SPECIES_CREATED: "creó la especie",
  SPECIES_UPDATED: "renombró la especie",
  VISIT_ATTENDANCE_CORRECTED: "corrigió la asistencia a la visita",
  VISIT_CANCELLED: "canceló la visita",
  VISIT_CONFIRMED: "confirmó la visita",
  VISIT_REJECTED: "rechazó la visita",
  VISIT_NO_SHOW: "registró la ausencia en la visita",
  VISIT_REQUESTED: "pidió la visita",
  VISIT_VOIDED: "anuló la visita",
  VISIT_EXPIRED: "dio por caducada la visita",
  VISIT_COMPLETED: "dio por realizada la visita",
  SHELTER_VALIDATED: "validó la protectora",
  SHELTER_REJECTED: "rechazó la protectora",
  SHELTER_VALIDATION_REVOKED: "revocó la validación de la protectora",
};

/** The states and codes in Spanish, as in the badges. */
const VALUES: Record<string, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  REJECTED: "Rechazada",
  CANCELLED: "Cancelada",
  EXPIRED: "Caducada",
  VOIDED: "Anulada",
  COMPLETED: "Completada",
  NO_SHOW: "No asistida",
  APPROVED: "Aprobada",
  NOT_SELECTED: "No seleccionada",
  RETURNED: "Devuelta",
  AVAILABLE: "Disponible",
  RESERVED: "Reservada",
  ADOPTED: "Adoptada",
  UNLISTED: "De baja",
  VALIDATED: "Validada",
  OPEN: "Abierta",
  IN_REVIEW: "En revisión",
  RESOLVED: "Resuelta",
  DISMISSED: "Descartada",
  ADOPTER: "adoptante",
  SHELTER: "protectora",
  ADMIN: "administración",
  SYSTEM: "sistema",
  UNKNOWN_EMAIL: "email desconocido",
  WRONG_PASSWORD: "contraseña incorrecta",
  SUSPENDED: "cuenta suspendida",
};

/** The fields the services put in the details, in Spanish. */
const FIELDS: Record<string, string> = {
  status: "Estado",
  validationStatus: "Validación",
  reason: "Motivo",
  detail: "Detalle",
  resolution: "Resolución",
  cancelledBy: "Cancelada por",
  attendanceMarkedBy: "Asistencia marcada por",
  voidReason: "Motivo de anulación",
  unlistReason: "Motivo de la baja",
  rescheduled: "Cambio de turno",
  visitId: "Visita",
  replacesVisitId: "Sustituye a la visita",
  adopterId: "Adoptante",
  userId: "Cuenta",
  role: "Tipo de cuenta",
  endsAt: "Hasta",
  endedAt: "Fin",
  liftedAt: "Levantado",
  liftedBy: "Levantado por",
  photos: "Fotos",
  // Adopter profile (CU-06) and household (RN-117).
  firstName: "Nombre",
  lastName: "Apellidos",
  phone: "Teléfono",
  birthDate: "Fecha de nacimiento",
  provinceId: "Provincia",
  locality: "Localidad",
  housingType: "Tipo de vivienda",
  hasOutdoorSpace: "Espacio exterior",
  housingTenure: "Régimen de la vivienda",
  householdMembers: "Personas en casa",
  hasChildren: "Niños en casa",
  hasOtherPets: "Otros animales",
  otherPetsDescription: "Descripción de otros animales",
  hasPetExperience: "Experiencia con animales",
  hoursAlonePerDay: "Horas solo al día",
  // Shelter profile (CU-06).
  description: "Descripción",
  address: "Dirección",
  contactEmail: "Email de contacto",
  website: "Web",
  openingHours: "Horario",
  logoUrl: "Logo",
  // Pet (CU-16) and catalogues (CU-46).
  name: "Nombre",
  speciesId: "Especie",
  breedId: "Raza",
  sex: "Sexo",
  size: "Tamaño",
  activityLevel: "Nivel de actividad",
  goodWithChildren: "Buena con niños",
  getsAlongWith: "Se lleva bien con",
  vaccinated: "Vacunada",
  dewormed: "Desparasitada",
  sterilized: "Esterilizada",
  microchipped: "Con microchip",
  specialNeeds: "Necesidades especiales",
  // Preferences (CU-08).
  speciesIds: "Especies",
  breedIds: "Razas",
  sizes: "Tamaños",
  sexes: "Sexos",
  activityLevels: "Niveles de actividad",
  minAgeMonths: "Edad mínima (meses)",
  maxAgeMonths: "Edad máxima (meses)",
  needsGoodWithChildren: "Buena con niños",
  mustGetAlongWithSpeciesIds: "Se lleve bien con",
};

const field = (key: string): string => FIELDS[key] ?? key;

const show = (value: unknown): string => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return VALUES[value] ?? value;
  if (typeof value === "boolean") return value ? "sí" : "no";
  if (typeof value === "object") return "(cambiado)";
  return String(value as number);
};

const isChange = (value: unknown): value is { from: unknown; to: unknown } =>
  typeof value === "object" && value !== null && "from" in value && "to" in value;

/** An action as words, or its code if it is unknown. */
export const actionText = (code: string): string => ACTIONS[code] ?? code;

/** Only what changed ("Estado: Pendiente → Confirmada"), not the raw JSON. */
export function detailsText(details: unknown): string {
  if (details === null || details === undefined) return "";
  if (typeof details !== "object") return show(details);
  const record = details as Record<string, unknown>;
  const before = (record["before"] ?? null) as Record<string, unknown> | null;
  const after = (record["after"] ?? null) as Record<string, unknown> | null;
  if (before || after) {
    const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].filter(
      (key) => JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key]),
    );
    return keys
      .map((key) => (before && key in before ? `${field(key)}: ${show(before[key])} → ${show(after?.[key])}` : `${field(key)}: ${show(after?.[key])}`))
      .join(" · ");
  }
  return Object.entries(record)
    .map(([key, value]) => (isChange(value) ? `${field(key)}: ${show(value.from)} → ${show(value.to)}` : `${field(key)}: ${show(value)}`))
    .join(" · ");
}
