import { accountStatus, daysRemaining, hasAnyRole, Member, PersonalData, SessionInput, STAFF_ROLES } from './user-profile';

describe('user-profile', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  const member = (overrides: Partial<Member> = {}): Member => ({
    email: 'instructor@test.com',
    gymId: 'gym1',
    role: 'instructor',
    active: true,
    expiresAt: null,
    ...overrides,
  });

  const data: PersonalData = {
    email: 'instructor@test.com',
    gymId: 'gym1',
    firstName: 'Ana',
    lastName: 'Pérez',
    dni: '30111222',
    address: 'Calle 123',
    birthdate: '1990-05-10',
    joinedAt: now,
  };

  const session = (overrides: Partial<SessionInput> = {}): SessionInput => ({
    signedIn: true,
    emailVerified: true,
    member: member(),
    data,
    ...overrides,
  });

  it('resuelve los estados en orden', () => {
    expect(accountStatus(session({ signedIn: false }), now)).toBe('signedOut');
    expect(accountStatus(session({ member: null }), now)).toBe('noMember');
    expect(accountStatus(session({ emailVerified: false }), now)).toBe('unverified');
    expect(accountStatus(session({ member: member({ active: false }) }), now)).toBe('inactive');
    expect(accountStatus(session({ data: null }), now)).toBe('needsData');
    expect(accountStatus(session(), now)).toBe('ready');
  });

  it('un temporal vencido o sin fecha queda vencido', () => {
    const past = member({ role: 'temporary', expiresAt: new Date('2026-12-01T00:00:00Z') });
    expect(accountStatus(session({ member: past }), now)).toBe('expired');
    expect(accountStatus(session({ member: member({ role: 'temporary' }) }), now)).toBe('expired');
  });

  it('calcula los días que le quedan a un temporal', () => {
    expect(daysRemaining(member({ role: 'temporary', expiresAt: new Date('2026-12-20T12:00:00Z') }), now)).toBe(5);
    expect(daysRemaining(member({ role: 'temporary', expiresAt: new Date('2026-12-01T00:00:00Z') }), now)).toBe(0);
  });

  it('dueño, instructor y temporal vigente son staff; el alumno no', () => {
    const state = (m: Member) => ({ status: accountStatus(session({ member: m }), now), email: m.email, member: m, data });
    expect(hasAnyRole(state(member({ role: 'owner' })), STAFF_ROLES)).toBeTrue();
    expect(hasAnyRole(state(member({ role: 'instructor' })), STAFF_ROLES)).toBeTrue();
    expect(hasAnyRole(state(member({ role: 'temporary', expiresAt: new Date('2026-12-20T00:00:00Z') })), STAFF_ROLES)).toBeTrue();
    expect(hasAnyRole(state(member({ role: 'temporary', expiresAt: new Date('2026-12-01T00:00:00Z') })), STAFF_ROLES)).toBeFalse();
    expect(hasAnyRole(state(member({ role: 'student' })), STAFF_ROLES)).toBeFalse();
    expect(hasAnyRole(null, STAFF_ROLES)).toBeFalse();
  });
});
