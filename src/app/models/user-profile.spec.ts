import { accountStatus, effectiveRole, hasAnyRole, STAFF_ROLES, UserProfile } from './user-profile';

describe('user-profile', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  function profile(overrides: Partial<UserProfile> = {}): UserProfile {
    return {
      uid: 'u1',
      email: 'alumno@test.com',
      name: 'Alumno',
      role: 'student',
      approved: true,
      expiresAt: null,
      ...overrides,
    };
  }

  it('una cuenta sin aprobar queda pendiente y sin rol', () => {
    const p = profile({ approved: false, role: 'instructor' });
    expect(accountStatus(p, now)).toBe('pending');
    expect(effectiveRole(p, now)).toBeNull();
  });

  it('un temporal vigente tiene rol temporal', () => {
    const p = profile({ role: 'temporary', expiresAt: new Date('2026-12-20T00:00:00Z') });
    expect(accountStatus(p, now)).toBe('active');
    expect(effectiveRole(p, now)).toBe('temporary');
  });

  it('un temporal vencido o sin fecha queda sin rol', () => {
    expect(effectiveRole(profile({ role: 'temporary', expiresAt: new Date('2026-12-01T00:00:00Z') }), now)).toBeNull();
    expect(effectiveRole(profile({ role: 'temporary', expiresAt: null }), now)).toBeNull();
  });

  it('solo dueño e instructor son staff', () => {
    expect(hasAnyRole(profile({ role: 'owner' }), STAFF_ROLES, now)).toBeTrue();
    expect(hasAnyRole(profile({ role: 'instructor' }), STAFF_ROLES, now)).toBeTrue();
    expect(hasAnyRole(profile({ role: 'student' }), STAFF_ROLES, now)).toBeFalse();
    expect(hasAnyRole(null, STAFF_ROLES, now)).toBeFalse();
  });
});
