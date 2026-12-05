export interface Env {
  DB: D1Database;
  SHARED_PASSWORD?: string;
  INSTRUCTOR_USERNAME?: string;
  INSTRUCTOR_PASSWORD?: string;
  LOGIN_MAX_FAILURES?: string;
}

export interface SessionUser {
  id: number;
  username: string;
  display_name: string;
  role: 'student' | 'instructor';
  disabled: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    user: SessionUser;
    tokenHash: string;
  };
};

export const DEFAULT_SHARED_PASSWORD = 'EngToolTest';
