export type UserRole = 'ADMIN' | 'USER';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  enabled: boolean;
  createdAt: string;
  lastLoginAt?: string;
}
