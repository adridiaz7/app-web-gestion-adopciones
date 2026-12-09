import type { Db } from "../db/transaction.js";
import type { Household } from "./adopters.js";
import type { VisitStatus } from "./visits.js";

/** CU-22, RN-27: what a shelter sees of an adopter who has sent it a request. */
export interface AdopterForShelter {
  id: number;
  name: string;
  provinceName: string;
  household: Household;
}

/** RN-29: only if the adopter has sent this shelter some request (every adoption needs a visit). */
export async function selectAdopterForShelter(db: Db, shelterId: number, adopterId: number): Promise<AdopterForShelter | null> {
  const { rows } = await db.query<AdopterForShelter>(
    `SELECT a.user_id AS id, a.first_name || ' ' || a.last_name AS name, pv.name AS "provinceName",
            json_build_object('housingType', a.housing_type, 'hasOutdoorSpace', a.has_outdoor_space,
                              'housingTenure', a.housing_tenure, 'householdMembers', a.household_members,
                              'hasChildren', a.has_children, 'hasOtherPets', a.has_other_pets,
                              'otherPetsDescription', a.other_pets_description, 'hasPetExperience', a.has_pet_experience,
                              'hoursAlonePerDay', a.hours_alone_per_day) AS household
       FROM "Adopter" a
       JOIN "Province" pv ON pv.id = a.province_id
      WHERE a.user_id = $2
        AND EXISTS (SELECT 1 FROM "Visit" v WHERE v.adopter_id = a.user_id AND v.shelter_id = $1)`,
    [shelterId, adopterId],
  );
  return rows[0] ?? null;
}

/** A visit of the adopter's history with one shelter. */
export interface AdopterHistoryVisit {
  id: number;
  petName: string;
  status: VisitStatus;
  startsAt: Date;
  endsAt: Date;
}

/** RN-29: the adopter's visits with this shelter only, most recent first. */
export async function selectAdopterHistory(db: Db, shelterId: number, adopterId: number): Promise<AdopterHistoryVisit[]> {
  const { rows } = await db.query<AdopterHistoryVisit>(
    `SELECT v.id, p.name AS "petName", v.status, vs.starts_at AS "startsAt", vs.ends_at AS "endsAt"
       FROM "Visit" v
       JOIN "Pet"        p  ON p.id = v.pet_id
       JOIN "Visit_slot" vs ON vs.id = v.slot_id
      WHERE v.shelter_id = $1 AND v.adopter_id = $2
      ORDER BY vs.starts_at DESC, v.id DESC`,
    [shelterId, adopterId],
  );
  return rows;
}

export interface PendingAdoptionFromAdopter {
  petId: number;
  petName: string;
  requestedAt: Date;
}

/** CU-28, RN-29: the adopter's adoption requests still to decide, only for this shelter's pets, oldest first. */
export async function selectPendingAdoptionsFromAdopter(db: Db, shelterId: number, adopterId: number): Promise<PendingAdoptionFromAdopter[]> {
  const { rows } = await db.query<{
    petId: string;
    petName: string;
    requestedAt: Date;
  }>(
    `SELECT p.id AS "petId", p.name AS "petName", a.created_at AS "requestedAt"
       FROM "Adoption" a
       JOIN "Pet" p ON p.id = a.pet_id
      WHERE a.adopter_id = $1 AND p.shelter_id = $2 AND a.status = 'PENDING'
      ORDER BY a.created_at, a.id`,
    [adopterId, shelterId],
  );
  return rows.map((row) => ({ ...row, petId: Number(row.petId) }));
}

/** CU-33, RN-134: the conversation between this shelter and the adopter, if one has been opened. */
export async function selectConversationWithAdopter(db: Db, shelterId: number, adopterId: number): Promise<number | null> {
  const { rows } = await db.query<{ id: string }>(`SELECT id FROM "Conversation" WHERE shelter_id = $1 AND adopter_id = $2`, [shelterId, adopterId]);
  return rows[0] ? Number(rows[0].id) : null;
}
