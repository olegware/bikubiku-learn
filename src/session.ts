import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

export interface Me {
  id: number;
  username: string;
  display_name: string;
  role: 'student' | 'instructor';
}

export interface SessionCtx {
  me: Me | null;
  setMe: (me: Me | null) => void;
  logout: () => Promise<void>;
}

export const Session = createContext<SessionCtx>({
  me: null,
  setMe: () => {},
  logout: async () => {},
});

export const useSession = () => useContext(Session);
