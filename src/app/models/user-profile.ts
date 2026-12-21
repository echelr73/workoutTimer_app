/** Roles de usuario de la app. */
export type Role = 'owner' | 'instructor' | 'temporary' | 'student';

/**
 * Roles que usan los temporizadores y hacen el seguimiento de los alumnos.
 * El temporal es un instructor suplente con acceso hasta una fecha.
 */
export const STAFF_ROLES: Role[] = ['owner', 'instructor', 'temporary'];

/** Roles que tienen que cargar dirección y fecha de nacimiento al crear la cuenta. */
export const ROLES_WITH_FULL_DATA: Role[] = ['instructor', 'temporary'];

/**
 * Alta precargada por email (documento members/{email}).
 * La crea Martin para los dueños, y los dueños o instructores para el resto.
 * Define el gimnasio, el rol y si la cuenta está activa.
 */
export interface Member {
  email: string;
  gymId: string;
  role: Role;
  /** false = dado de baja. Nunca se borra, para poder reactivarlo. */
  active: boolean;
  /** Solo para el rol temporal: hasta cuándo tiene acceso. */
  expiresAt: Date | null;
}

/** Datos personales (documento users/{uid}). Se cargan una vez y solo los edita el dueño. */
export interface PersonalData {
  email: string;
  gymId: string;
  firstName: string;
  lastName: string;
  dni: string;
  address: string | null;
  birthdate: string | null;
  /** Fecha de ingreso al gimnasio: cuando se creó la cuenta. No cambia al reactivar. */
  joinedAt: Date | null;
}

/**
 * Estado de la sesión, en el orden en que se resuelve:
 * - signedOut: sin sesión.
 * - noMember: el email no fue dado de alta por ningún gimnasio.
 * - unverified: falta verificar el email.
 * - inactive: dado de baja.
 * - expired: temporal con la fecha vencida.
 * - needsData: falta completar los datos personales (primer ingreso).
 * - ready: puede usar la app según su rol.
 */
export type AccountStatus = 'signedOut' | 'noMember' | 'unverified' | 'inactive' | 'expired' | 'needsData' | 'ready';

export interface AccountState {
  status: AccountStatus;
  /** Id de Firebase Auth del usuario logueado (null sin sesión). */
  uid: string | null;
  email: string | null;
  member: Member | null;
  data: PersonalData | null;
}

export interface SessionInput {
  signedIn: boolean;
  emailVerified: boolean;
  member: Member | null;
  data: PersonalData | null;
}

/** Calcula el estado de la cuenta a partir de la sesión, el alta y los datos personales. */
export function accountStatus(input: SessionInput, now: Date = new Date()): AccountStatus {
  if (!input.signedIn) {
    return 'signedOut';
  }
  if (!input.member) {
    return 'noMember';
  }
  if (!input.emailVerified) {
    return 'unverified';
  }
  if (!input.member.active) {
    return 'inactive';
  }
  if (input.member.role === 'temporary' && isExpired(input.member, now)) {
    return 'expired';
  }
  if (!input.data) {
    return 'needsData';
  }
  return 'ready';
}

/** Un temporal sin fecha o con la fecha pasada está vencido. */
export function isExpired(member: Member, now: Date = new Date()): boolean {
  return !member.expiresAt || member.expiresAt.getTime() <= now.getTime();
}

/** Días que le quedan a un temporal (0 si ya venció). Un día empezado cuenta como completo. */
export function daysRemaining(member: Member, now: Date = new Date()): number {
  if (!member.expiresAt) {
    return 0;
  }
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((member.expiresAt.getTime() - now.getTime()) / msPerDay));
}

/** Indica si la cuenta está lista y tiene alguno de los roles pedidos. */
export function hasAnyRole(state: AccountState | null, roles: Role[]): boolean {
  return !!state && state.status === 'ready' && !!state.member && roles.includes(state.member.role);
}

/** Normaliza un email para usarlo como id de members/{email}. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
