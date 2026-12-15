import { accountStatus, effectiveRole, hasAnyRole, STAFF_ROLES, UserProfile } from './user-profile';

describe('user-profile', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  function profile(overrides: Partial<UserProfile> = {}): UserProfile {
    return {
      uid: 'u1',
      email: 'alumno@test.com',
      name: 'Alumno',
      gymId: 'gym1',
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

  it('una cuenta aprobada sin gimnasio queda pendiente', () => {
    expect(accountStatus(profile({ gymId: null }), now)).toBe('pending');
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

  it('dueño, instructor y temporal vigente son staff; el alumno no', () => {
    expect(hasAnyRole(profile({ role: 'owner' }), STAFF_ROLES, now)).toBeTrue();
    expect(hasAnyRole(profile({ role: 'instructor' }), STAFF_ROLES, now)).toBeTrue();
    expect(hasAnyRole(profile({ role: 'temporary', expiresAt: new Date('2026-12-20T00:00:00Z') }), STAFF_ROLES, now)).toBeTrue();
    expect(hasAnyRole(profile({ role: 'temporary', expiresAt: new Date('2026-12-01T00:00:00Z') }), STAFF_ROLES, now)).toBeFalse();
    expect(hasAnyRole(profile({ role: 'student' }), STAFF_ROLES, now)).toBeFalse();
    expect(hasAnyRole(null, STAFF_ROLES, now)).toBeFalse();
  });
});
