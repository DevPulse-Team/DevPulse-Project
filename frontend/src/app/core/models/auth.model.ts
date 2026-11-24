import { User } from './user.model';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: User;
}

export interface AcceptInvitationRequest {
  token: string;
  displayName: string;
  password: string;
}

export interface InvitationInfo {
  email: string;
  role: string;
  expiresAt: string;
}
