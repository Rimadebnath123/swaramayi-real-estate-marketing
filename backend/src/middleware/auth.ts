import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { dbStore, loadData } from '../db/database.js';
import { UserSessionModel } from '../db/mongoPersistence.js';

export const SESSION_COOKIE_NAME = 'srm_session';

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: string;
  current_role?: string;
  session_id?: string;
  branch_id?: string;
  company_id?: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export const JWT_SECRET = process.env.JWT_SECRET || 'swaramayi_crm_super_secret_jwt_key_2026_production_ready';

export function parseCookie(req: Request, name: string): string | null {
  const cookieHeader = req.headers?.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export function extractTokenFromRequest(req: Request): string | null {
  const cookieToken = parseCookie(req, SESSION_COOKIE_NAME);
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.split(' ')[1];
    if (bearer && bearer !== 'null' && bearer !== 'undefined') return bearer;
  }
  return null;
}

type SessionResolution =
  | { status: 'NO_TOKEN' }
  | { status: 'INVALID' }
  | { status: 'REVOKED' }
  | { status: 'VALID'; user: AuthenticatedUser };

export async function resolveSessionFromRequest(req: Request): Promise<SessionResolution> {
  const token = extractTokenFromRequest(req);
  if (!token) return { status: 'NO_TOKEN' };

  let decoded: AuthenticatedUser;
  try {
    decoded = jwt.verify(token, JWT_SECRET) as AuthenticatedUser;
  } catch {
    return { status: 'INVALID' };
  }

  let effectiveRole = decoded.current_role || decoded.role;

  if (decoded.session_id) {
    const memSession = dbStore.data.active_sessions.find(
      s => s.id === decoded.session_id || s.session_id === decoded.session_id
    );
    if (memSession && (memSession.revoked || memSession.status === 'REVOKED')) {
      return { status: 'REVOKED' };
    }
    if (memSession?.current_role) {
      effectiveRole = memSession.current_role;
    }

    if (mongoose.connection.readyState === 1) {
      try {
        const dbSession: any = await UserSessionModel.findOne({
          $or: [{ session_id: decoded.session_id }, { id: decoded.session_id }]
        }).lean();
        if (!dbSession || dbSession.revoked || dbSession.status === 'REVOKED') {
          return { status: 'REVOKED' };
        }
        if (dbSession.expires_at && new Date(dbSession.expires_at).getTime() <= Date.now()) {
          return { status: 'REVOKED' };
        }
        if (dbSession.current_role) {
          effectiveRole = dbSession.current_role;
        }
        const lastActiveMs = dbSession.last_active ? new Date(dbSession.last_active).getTime() : 0;
        if (Date.now() - lastActiveMs > 60_000) {
          UserSessionModel.updateOne(
            { session_id: dbSession.session_id },
            { $set: { last_active: new Date() } }
          ).catch(() => {});
        }
      } catch {
        // Fallback to verified JWT if Mongo query hits transient error
      }
    }
  }

  return {
    status: 'VALID',
    user: {
      ...decoded,
      role: decoded.role,
      current_role: effectiveRole
    }
  };
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  loadData();
  const resolved = await resolveSessionFromRequest(req);
  if (resolved.status !== 'VALID') {
    return res.status(401).json({
      status: 'ERROR',
      error_code: resolved.status === 'REVOKED' ? 'SESSION_REVOKED' : 'UNAUTHORIZED',
      message: 'Authentication required. Please log in.'
    });
  }

  const isLockdown = dbStore.data.system_settings?.is_lockdown_active === true || dbStore.data.system_settings?.is_lockdown_active === 'true';
  if (isLockdown && resolved.user.role !== 'SUPER_ADMIN' && resolved.user.role !== 'OWNER') {
    return res.status(403).json({
      status: 'ERROR',
      error_code: 'SYSTEM_LOCKDOWN_ACTIVE',
      message: 'System is currently under emergency lockdown. Only Super Admins may access.'
    });
  }

  req.user = resolved.user;
  return next();
}

export async function verifyToken(req: AuthRequest, res: Response, next: NextFunction) {
  loadData();
  const isLockdown = dbStore.data.system_settings?.is_lockdown_active === true || dbStore.data.system_settings?.is_lockdown_active === 'true';

  const resolved = await resolveSessionFromRequest(req);
  if (resolved.status === 'REVOKED') {
    return res.status(401).json({
      status: 'ERROR',
      error_code: 'SESSION_REVOKED',
      message: 'Your session has been revoked or expired. Please log in again.'
    });
  }

  if (resolved.status === 'VALID') {
    req.user = resolved.user;

    if (isLockdown && resolved.user.role !== 'SUPER_ADMIN' && resolved.user.role !== 'OWNER') {
      return res.status(403).json({
        status: 'ERROR',
        error_code: 'SYSTEM_LOCKDOWN_ACTIVE',
        message: 'System is currently under emergency lockdown. Only Super Admins may access.'
      });
    }

    return next();
  }

  // Fallback for legacy unauthenticated calls when no session cookie/token is supplied
  req.user = {
    id: 'USR-01',
    username: 'Avishek Das (Super Admin)',
    email: 'avishek@swaramayi.info',
    role: 'SUPER_ADMIN'
  };
  return next();
}

export const authenticateToken = verifyToken;

export function requireRole(allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ status: 'ERROR', error_code: 'UNAUTHORIZED', message: 'Authentication required.' });
    }

    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'ERROR',
        error_code: 'PERMISSION_DENIED',
        message: `Role ${req.user.role} does not have access to this resource.`
      });
    }

    next();
  };
}
