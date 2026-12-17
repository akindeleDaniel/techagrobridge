export type Role = 'field' | 'supervisor' | 'collection' | 'manager';

export type StaffAccount = {
  id: string;
  name: string;
  role: Role;
  assignment: string;
};

export const accounts: StaffAccount[] = [
  {
    id: 'staff-daniel',
    name: 'Daniel Adewale',
    role: 'field',
    assignment: 'Adebayo Musa · Joseph Nwosu',
  },
  {
    id: 'staff-esther',
    name: 'Esther Okafor',
    role: 'field',
    assignment: 'Mary Adeyemi',
  },
  {
    id: 'staff-ibrahim',
    name: 'Ibrahim Bello',
    role: 'supervisor',
    assignment: 'Programme reviews',
  },
  {
    id: 'staff-samuel',
    name: 'Samuel Balogun',
    role: 'collection',
    assignment: 'Greenfield Collection Centre',
  },
  {
    id: 'staff-grace',
    name: 'Grace Eze',
    role: 'manager',
    assignment: 'Programme oversight',
  },
];

export const roleNames: Record<Role, string> = {
  field: 'Field Officer',
  supervisor: 'Supervisor',
  collection: 'Collection Receiver',
  manager: 'Programme Manager',
};

export const primaryAccounts: Record<Role, string> = {
  field: 'staff-daniel',
  supervisor: 'staff-ibrahim',
  collection: 'staff-samuel',
  manager: 'staff-grace',
};

export const destinations: Record<Role, readonly string[]> = {
  field: ['Home', 'Farmers', 'Field Work', 'Outputs'],
  supervisor: ['Reviews', 'Registry', 'Exceptions'],
  collection: ['Home', 'Collections', 'Batches'],
  manager: ['Overview', 'Registry', 'Batches', 'Reports'],
};

export function pathFor(role: Role, section = destinations[role][0]) {
  return `/${role}/${section.toLowerCase().replaceAll(' ', '-')}` as const;
}

export function accountById(id: string | null) {
  return accounts.find((account) => account.id === id) ?? null;
}
