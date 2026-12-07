import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { Role } from '../db/schema.js';
import { HttpError } from './errors.js';

export interface AuthUser {
  id: number;
  role: Role;
  name: string;
  societyId: number | null;
  vendorId: number | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, config.jwtSecret, { expiresIn: config.jwtExpiresIn } as jwt.SignOptions);
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Missing bearer token'));
  try {
    const payload = jwt.verify(token, config.jwtSecret) as AuthUser & { iat: number; exp: number };
    req.user = {
      id: payload.id,
      role: payload.role,
      name: payload.name,
      societyId: payload.societyId,
      vendorId: payload.vendorId,
    };
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'Not authenticated'));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, `Requires role: ${roles.join(' or ')}`));
    next();
  };

/** Residents and managers may only see their own society. */
export function assertSocietyAccess(user: AuthUser, societyId: number) {
  if (user.role === 'VENDOR') throw new HttpError(403, 'Vendors cannot view society dashboards');
  if (user.societyId !== societyId) throw new HttpError(403, 'You do not belong to this society');
}
