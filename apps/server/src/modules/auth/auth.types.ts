import type { UserRole } from '../../generated/prisma/enums.js'

// Credentials submitted during login.
export type LoginInput = {
  email: string;
  password: string;
};

// Information stored inside the JWT payload.
export type AuthTokenPayload = {
  userId: string;
  role: 'STUDENT' | 'ADMIN';
};


export type RegisterInput = {
  firstName: string;
  lastName: string;
  studentId: string;
  email: string;
  department: string;
  password: string;
};

export type VerificationTokenInput = {
  userId: string;
  token: string;
};

export type AuthenticatedUser = {
  id: string;
  role: UserRole;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}