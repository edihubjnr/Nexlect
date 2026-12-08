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