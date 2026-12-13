import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { query } from '../../config/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { RefreshSessionRecord, SafeUser, UserRecord, UserRole } from './auth.types.js';

interface UserRow extends UserRecord, RowDataPacket {}
interface SafeUserRow extends SafeUser, RowDataPacket {}
interface RefreshSessionRow extends RefreshSessionRecord, RowDataPacket {}

function isDuplicateEntryError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as { code?: string; errno?: number };
  return err.code === 'ER_DUP_ENTRY' || err.errno === 1062;
}

export const authRepository = {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const [rows] = await query<UserRow[]>(
      `SELECT id, name, email, password_hash, role, created_at, updated_at
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email],
    );
    return rows[0] ?? null;
  },

  async findSafeUserById(id: number): Promise<SafeUser | null> {
    const [rows] = await query<SafeUserRow[]>(
      `SELECT id, name, email, role, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  },

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<SafeUser> {
    try {
      const [result] = await query<ResultSetHeader>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES (?, ?, ?, ?)`,
        [input.name, input.email, input.passwordHash, input.role],
      );

      const created = await this.findSafeUserById(result.insertId);
      if (!created) {
        throw new Error('Failed to load newly created user.');
      }
      return created;
    } catch (error) {
      if (isDuplicateEntryError(error)) {
        throw new AppError(409, 'An account with this email already exists.');
      }
      throw error;
    }
  },

  async replaceUserRefreshSession(input: {
    sessionId: string;
    userId: number;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await query<ResultSetHeader>(`DELETE FROM refresh_sessions WHERE user_id = ?`, [input.userId]);

    await query<ResultSetHeader>(
      `INSERT INTO refresh_sessions (session_id, user_id, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`,
      [input.sessionId, input.userId, input.tokenHash, input.expiresAt],
    );
  },

  async findActiveRefreshSessionBySessionId(sessionId: string, userId: number): Promise<RefreshSessionRecord | null> {
    const [rows] = await query<RefreshSessionRow[]>(
      `SELECT id, session_id, user_id, token_hash, expires_at, created_at
       FROM refresh_sessions
       WHERE session_id = ? AND user_id = ? AND expires_at > NOW()
       LIMIT 1`,
      [sessionId, userId],
    );
    return rows[0] ?? null;
  },

  async findRefreshSessionByHash(tokenHash: string): Promise<RefreshSessionRecord | null> {
    const [rows] = await query<RefreshSessionRow[]>(
      `SELECT id, user_id, token_hash, expires_at, created_at
       FROM refresh_sessions
       WHERE token_hash = ?
       LIMIT 1`,
      [tokenHash],
    );
    return rows[0] ?? null;
  },

  async deleteRefreshSessionByHash(tokenHash: string): Promise<void> {
    await query<ResultSetHeader>(`DELETE FROM refresh_sessions WHERE token_hash = ?`, [tokenHash]);
  },

  async deleteRefreshSessionsByUserId(userId: number): Promise<void> {
    await query<ResultSetHeader>(`DELETE FROM refresh_sessions WHERE user_id = ?`, [userId]);
  },
};
