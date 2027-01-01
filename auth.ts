import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { toRole } from "@/lib/access";
import { hashPasswordResetToken } from "@/lib/password-reset";
import { clientIp } from "@/lib/request";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";

/** Vira `?error=CredentialsSignin&code=rate_limited` na URL do login. */
class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

/** Conta desativada por um superadmin (`?code=disabled`). */
class DisabledSignin extends CredentialsSignin {
  code = "disabled";
}

/** Contratante que ainda não abriu o link do email (`?code=unverified`). */
class UnverifiedSignin extends CredentialsSignin {
  code = "unverified";
}

const credentialsFields = {
  email: { label: "Email", type: "email" },
  password: { label: "Senha", type: "password" },
};

function readCredentials(credentials: Partial<Record<string, unknown>> | undefined) {
  if (!credentials?.email || !credentials?.password) return null;
  return { email: String(credentials.email).trim().toLowerCase(), password: String(credentials.password) };
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  providers: [
    // Login do USUÁRIO do app (acessa N bandas). id padrão "credentials" — usado por components/LoginForm.tsx.
    Credentials({
      credentials: credentialsFields,
      authorize: async (credentials, request) => {
        const input = readCredentials(credentials);
        if (!input) return null;

        const limited = rateLimit(`login:${input.email}:${clientIp(request)}`, RATE_LIMITS.login);
        if (!limited.ok) throw new RateLimitedSignin();

        const user = await prisma.user.findUnique({ where: { email: input.email } });
        if (!user) return null;
        const ok = await compare(input.password, user.passwordHash);
        if (!ok) return null;
        // Só revela "desativada" depois da senha correta (não confirma emails para terceiros).
        if (user.disabledAt) throw new DisabledSignin();
        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: "user",
          mustChangePassword: user.mustChangePassword,
          sessionStamp: user.sessionStamp,
        };
      },
    }),
    // Login do SUPERADMIN (painel /admin). Tabela separada: AdminUser.
    Credentials({
      id: "admin",
      name: "Painel administrativo",
      credentials: credentialsFields,
      authorize: async (credentials, request) => {
        const input = readCredentials(credentials);
        if (!input) return null;

        const limited = rateLimit(`admin-login:${input.email}:${clientIp(request)}`, RATE_LIMITS.login);
        if (!limited.ok) throw new RateLimitedSignin();

        const admin = await prisma.adminUser.findUnique({ where: { email: input.email } });
        if (!admin) return null;
        const ok = await compare(input.password, admin.passwordHash);
        if (!ok) return null;
        if (admin.disabledAt) throw new DisabledSignin();
        await prisma.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
        return {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: "superadmin",
          mustChangePassword: admin.mustChangePassword,
          sessionStamp: admin.sessionStamp,
        };
      },
    }),
    // Login do CONTRATANTE (/contratante). Tabela separada: Contractor. Com `verifyToken` (link do email
    // de confirmação, uso único) confirma o email e já entra; sem ele, email e senha.
    Credentials({
      id: "contractor",
      name: "Contratante",
      credentials: { ...credentialsFields, verifyToken: {} },
      authorize: async (credentials, request) => {
        const toUser = (c: { id: string; name: string; email: string; sessionStamp: string | null }) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          role: "contractor" as const,
          mustChangePassword: false,
          sessionStamp: c.sessionStamp,
        });

        if (credentials?.verifyToken) {
          const limited = rateLimit(`contractor-verify:${clientIp(request)}`, RATE_LIMITS.resetPassword);
          if (!limited.ok) throw new RateLimitedSignin();
          const verifyTokenHash = hashPasswordResetToken(String(credentials.verifyToken));
          const contractor = await prisma.contractor.findUnique({ where: { verifyTokenHash } });
          if (!contractor || contractor.disabledAt) return null;
          const now = new Date();
          // Confere e consome o token na mesma query: dois cliques não entram duas vezes.
          const { count } = await prisma.contractor.updateMany({
            where: { verifyTokenHash, verifyExpiresAt: { gt: now } },
            data: { emailVerifiedAt: now, lastLoginAt: now, verifyTokenHash: null, verifyExpiresAt: null },
          });
          return count ? toUser(contractor) : null;
        }

        const input = readCredentials(credentials);
        if (!input) return null;
        const limited = rateLimit(`contractor-login:${input.email}:${clientIp(request)}`, RATE_LIMITS.login);
        if (!limited.ok) throw new RateLimitedSignin();

        const contractor = await prisma.contractor.findUnique({ where: { email: input.email } });
        if (!contractor || !(await compare(input.password, contractor.passwordHash))) return null;
        if (contractor.disabledAt) throw new DisabledSignin();
        if (!contractor.emailVerifiedAt) throw new UnverifiedSignin();
        await prisma.contractor.update({ where: { id: contractor.id }, data: { lastLoginAt: new Date() } });
        return toUser(contractor);
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.sub = user.id!;
        token.name = user.name;
        token.email = user.email;
        token.role = user.role ?? "user";
        token.mustChangePassword = user.mustChangePassword ?? false;
        token.sessionStamp = user.sessionStamp ?? null;
      }
      // `unstable_update({ user: {...} })`: dados da conta editados e troca de senha.
      if (trigger === "update" && session?.user) {
        if (typeof session.user.name === "string") token.name = session.user.name;
        if (typeof session.user.email === "string") token.email = session.user.email;
        // O navegador também consegue pedir um "update". Por isso a marca só entra pelo valor enviado
        // (só o servidor conhece a nova; errada = sem acesso) e a senha provisória é lida do banco.
        if (typeof session.user.sessionStamp === "string") token.sessionStamp = session.user.sessionStamp;
        const where = { id: token.sub };
        const select = { mustChangePassword: true };
        const role = toRole(token.role);
        // Contratante não tem senha provisória.
        if (role !== "contractor") {
          const account =
            role === "superadmin"
              ? await prisma.adminUser.findUnique({ where, select })
              : await prisma.user.findUnique({ where, select });
          if (account) token.mustChangePassword = account.mustChangePassword;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.name = (token.name as string | undefined) ?? null;
        session.user.email = token.email as string;
        session.user.role = toRole(token.role);
        session.user.mustChangePassword = token.mustChangePassword ?? false;
        session.user.sessionStamp = token.sessionStamp ?? null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});
