import { beforeEach, describe, expect, it, vi } from "vitest";

const { webpush, prisma } = vi.hoisted(() => ({
  webpush: { setVapidDetails: vi.fn(), sendNotification: vi.fn() },
  prisma: {
    pushSubscription: { findMany: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() },
  },
}));
vi.mock("web-push", () => ({ default: webpush }));
vi.mock("./prisma", () => ({ prisma }));

const subs = [
  { id: "s1", userId: "u1", endpoint: "https://push.example/1", p256dh: "k", auth: "a" },
  { id: "s2", userId: "u1", endpoint: "https://push.example/2", p256dh: "k", auth: "a" },
  { id: "s3", userId: "u2", endpoint: "https://push.example/3", p256dh: "k", auth: "a" },
];

async function loadPush(keys: boolean) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", keys ? "pub" : "");
  vi.stubEnv("VAPID_PRIVATE_KEY", keys ? "priv" : "");
  vi.stubEnv("VAPID_SUBJECT", "mailto:dev@local.test");
  return import("./push");
}

describe("sendPush", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.pushSubscription.findMany.mockResolvedValue(subs);
  });

  it("sem chaves VAPID o push fica desligado (não consulta nem envia)", async () => {
    const { sendPush } = await loadPush(false);
    expect(await sendPush([{ userId: "u1", message: { title: "Oi", url: "/" } }])).toBe(0);
    expect(prisma.pushSubscription.findMany).not.toHaveBeenCalled();
  });

  it("envia para todos os aparelhos da pessoa e apaga inscrições expiradas (404/410)", async () => {
    webpush.sendNotification.mockImplementation(async (sub: { endpoint: string }) => {
      if (sub.endpoint.endsWith("/2")) throw Object.assign(new Error("gone"), { statusCode: 410 });
      return { statusCode: 201 };
    });
    const { sendPush } = await loadPush(true);
    const sent = await sendPush([{ userId: "u1", message: { title: "Oi", url: "/notificacoes/n1/abrir", tag: "n1" } }]);

    expect(sent).toBe(1);
    expect(webpush.sendNotification).toHaveBeenCalledTimes(2); // só os aparelhos de u1
    expect(JSON.parse(webpush.sendNotification.mock.calls[0][1])).toEqual({
      title: "Oi",
      url: "/notificacoes/n1/abrir",
      tag: "n1",
    });
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["s2"] } } });
    expect(prisma.pushSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["s1"] } } }),
    );
  });

  it("outros erros não apagam a inscrição nem derrubam o envio", async () => {
    webpush.sendNotification.mockRejectedValue(Object.assign(new Error("boom"), { statusCode: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { sendPush } = await loadPush(true);
    expect(await sendPush([{ userId: "u2", message: { title: "Oi", url: "/" } }])).toBe(0);
    expect(prisma.pushSubscription.deleteMany).not.toHaveBeenCalled();
  });
});
