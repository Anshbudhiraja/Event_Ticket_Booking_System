export type UserRole = 'USER' | 'ADMIN';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date;
}

export interface RefreshSessionRecord {
  id: number;
  session_id: string;
  user_id: number;
  token_hash: string;
  expires_at: Date;
  created_at: Date;
}

export interface AccessTokenPayload {
  sub: number;
  email: string;
  role: UserRole;
  sid: string;
}

export interface RefreshTokenPayload {
  sub: number;
  jti: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}