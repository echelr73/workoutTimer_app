/** Roles de usuario de la app. */
export type Role = 'owner' | 'instructor' | 'student' | 'temporary';

export const ROLES: Role[] = ['owner', 'instructor', 'student', 'temporary'];

/**
 * Roles que usan los temporizadores y gestionan a los alumnos del gimnasio.
 * El temporal es un instructor suplente con acceso hasta una fecha.
 */
export const STAFF_ROLES: Role[] = ['owner', 'instructor', 'temporary'];

/** Perfil guardado en Firestore en users/{uid}. */
export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  /** Gimnasio al que pertenece (documento gyms/{gymId}). */
  gymId: string | null;
  role: Role;
  /** Lo aprueba un dueño del gimnasio; mientras sea false la cuenta no tiene permisos. */
  approved: boolean;
  /** Solo para el rol temporal: fecha en que vence el acceso. */
  expiresAt: Date | null;
}

export type AccountStatus = 'active' | 'pending' | 'expired';

/** Estado de la cuenta según aprobación y vencimiento. */
export function accountStatus(profile: UserProfile, now: Date = new Date()): AccountStatus {
  if (!profile.approved || !profile.gymId) {
    return 'pending';
  }
  if (profile.role === 'temporary' && (!profile.expiresAt || profile.expiresAt.getTime() <= now.getTime())) {
    return 'expired';
  }
  return 'active';
}

/** Rol con el que el usuario puede operar ahora, o null si no tiene permisos. */
export function effectiveRole(profile: UserProfile | null, now: Date = new Date()): Role | null {
  if (!profile || accountStatus(profile, now) !== 'active') {
    return null;
  }
  return profile.role;
}

/** Indica si el perfil tiene alguno de los roles pedidos. */
export function hasAnyRole(profile: UserProfile | null, roles: Role[], now: Date = new Date()): boolean {
  const role = effectiveRole(profile, now);
  return role !== null && roles.includes(role);
}
