import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/access";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      mustChangePassword: boolean;
      /** Marca da senha com que a sessão entrou (`null` = sessão de antes da marca ou senha nunca trocada). */
      sessionStamp: string | null;
    } & DefaultSession["user"];
  }
  interface User {
    role?: Role;
    mustChangePassword?: boolean;
    sessionStamp?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    sub: string;
    role?: Role;
    mustChangePassword?: boolean;
    sessionStamp?: string | null;
  }
}
