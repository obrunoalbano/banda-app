import { describe, expect, it } from "vitest";
import {
  addMonths,
  groupRequests,
  hoursLabel,
  monthDays,
  openRequestsLabel,
  type RequestInput,
} from "./contractor-requests";
import { formatSentAt } from "./format";
import { contactRequestSchema, contractorRegisterSchema, hireSchema } from "./validations";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const request = (patch: Partial<RequestInput>): RequestInput => ({
  id: "r1",
  bandName: "Vila Norte",
  bandSlug: "vila-norte",
  eventDate: d("2027-03-13"),
  eventType: "Aniversário",
  state: "PR",
  city: "Curitiba",
  venueId: null,
  venueName: null,
  message: "Oi",
  createdAt: d("2027-01-01"),
  hiredAt: null,
  hiredDate: null,
  startTime: null,
  endTime: null,
  place: null,
  valueCents: null,
  ...patch,
});
const group = (list: RequestInput[]) => groupRequests(list, { today: d("2027-01-02"), sentLabel: () => "hoje" });

describe("groupRequests", () => {
  it("mesma data, evento e lugar ficam juntos, com a mensagem uma vez", () => {
    const [g, ...rest] = group([request({}), request({ id: "r2", bandName: "Lanterna Azul" })]);
    expect(rest).toEqual([]);
    expect(g).toMatchObject({
      dateLabel: "Sáb, 13/03/2027",
      eventLabel: "Aniversário, Curitiba/PR",
      message: "Oi",
      openCount: 2,
      closedWith: null,
      defaults: { date: "2027-03-13", place: "Curitiba/PR" },
    });
    expect(g.items.map((i) => i.message)).toEqual([null, null]);
  });
  it("separa por evento, cidade e casa na mesma data", () => {
    expect(
      group([
        request({}),
        request({ id: "r2", eventType: "Casamento" }),
        request({ id: "r3", city: "Londrina" }),
        request({ id: "r4", venueId: "v1", venueName: "Casa do Porto" }),
      ]),
    ).toHaveLength(4);
  });
  it("mensagens diferentes aparecem em cada pedido", () => {
    const [g] = group([request({}), request({ id: "r2", message: "Outra" })]);
    expect(g.message).toBeNull();
    expect(g.items.map((i) => i.message).sort()).toEqual(["Oi", "Outra"]);
  });
  it("contratado vem primeiro e fecha a data", () => {
    const hired = { id: "r2", bandName: "Maré Alta", hiredAt: d("2027-01-01"), hiredDate: d("2027-03-14") };
    const [g] = group([request({}), request({ ...hired, createdAt: d("2026-12-01") })]);
    expect(g).toMatchObject({ closedWith: "Maré Alta", openCount: 1 });
    expect(g.items[0]).toMatchObject({ id: "r2", hired: true, hiredDate: "2027-03-14" });
  });
  it("próximas datas primeiro; as que passaram vão para o fim", () => {
    const dates = ["2026-11-01", "2027-05-01", "2026-12-01", "2027-02-01"];
    expect(group(dates.map((s, i) => request({ id: String(i), eventDate: d(s) }))).map((g) => g.defaults.date)).toEqual([
      "2027-02-01",
      "2027-05-01",
      "2026-12-01",
      "2026-11-01",
    ]);
  });
});

describe("textos e calendário", () => {
  it("horas e contagem", () => {
    expect(hoursLabel("21:00", "22:30")).toBe("21h às 22h30");
    expect(hoursLabel("09:05", null)).toBe("9h05");
    expect([0, 1, 3].map(openRequestsLabel)).toEqual([
      "Nenhum pedido em aberto",
      "1 pedido em aberto",
      "3 pedidos em aberto",
    ]);
  });
  it("mês começa no domingo", () => {
    const days = monthDays("2027-03");
    expect(days[0]).toBeNull();
    expect(days[1]).toBe("2027-03-01");
    expect(days.at(-1)).toBe("2027-03-31");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });
  it("quando foi enviado, no fuso de São Paulo", () => {
    const now = new Date("2027-01-02T01:30:00Z"); // 22h30 do dia 1º em São Paulo
    expect(formatSentAt(new Date("2027-01-01T13:42:00Z"), now)).toBe("hoje, às 10h42");
    expect(formatSentAt(new Date("2026-12-31T22:05:00Z"), now)).toBe("ontem, às 19h05");
    expect(formatSentAt(new Date("2026-12-15T12:00:00Z"), now)).toBe("em 15/12/2026");
  });
});

describe("schemas", () => {
  const register = {
    name: "Paula",
    email: " Paula@X.com ",
    phone: "(41) 90000-0000",
    state: "pr",
    city: "Curitiba",
    password: "12345678",
    acceptTerms: true,
  };
  it("cadastro exige telefone com DDD e aceite dos termos", () => {
    expect(contractorRegisterSchema.parse(register)).toMatchObject({ email: "paula@x.com", state: "PR" });
    expect(contractorRegisterSchema.safeParse({ ...register, acceptTerms: false }).success).toBe(false);
    expect(contractorRegisterSchema.safeParse({ ...register, phone: "99999" }).success).toBe(false);
  });
  it("pedido: casa de show exige os dados da casa; outro tipo os ignora", () => {
    const base = {
      band: "vila-norte",
      eventDate: "2027-03-13",
      state: "PR",
      city: "Curitiba",
      eventType: "Casamento",
      message: " ",
    };
    const venue = { name: " Casa do Porto ", address: "", capacity: null, instagram: "https://instagram.com/porto" };
    expect(contactRequestSchema.parse({ ...base, venue })).toMatchObject({ message: null, venue: undefined });
    expect(contactRequestSchema.safeParse({ ...base, city: "" }).success).toBe(false);
    expect(contactRequestSchema.safeParse({ ...base, eventType: "Rave" }).success).toBe(false);
    const show = { ...base, eventType: "Casa de show" };
    expect(contactRequestSchema.safeParse(show).success).toBe(false);
    expect(contactRequestSchema.safeParse({ ...show, venue: { ...venue, name: " " } }).success).toBe(false);
    expect(contactRequestSchema.parse({ ...show, venue }).venue).toEqual({
      name: "Casa do Porto",
      address: null,
      capacity: null,
      instagram: "@porto",
    });
  });
  it("combinado: fim e valor opcionais; passar da meia-noite vale", () => {
    const base = { date: "2027-03-13", startTime: "22:00", endTime: "", place: "Salão Ipê", valueCents: null };
    expect(hireSchema.parse(base).endTime).toBeNull();
    expect(hireSchema.safeParse({ ...base, endTime: "01:00" }).success).toBe(true);
    expect(hireSchema.safeParse({ ...base, endTime: "22:00" }).success).toBe(false);
  });
});
