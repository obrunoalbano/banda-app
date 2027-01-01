/**
 * Contratantes de exemplo no banco LOCAL (roda no fim do local-seed.mjs ou sozinho, sem mexer na Banda Demo
 * além da cidade): bandas fictícias na busca, uma conta sem casas e uma com três.
 * Logins em /contratante/entrar: contratante@local.test e casas@local.test / senha-contratante-123
 */
import bcrypt from "bcryptjs";
import pg from "pg";
import { LOCAL_DB_URL } from "./local-db-env.mjs";

if (!["127.0.0.1", "localhost"].includes(new URL(LOCAL_DB_URL).hostname)) {
  console.error("Seed só roda contra banco local.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: LOCAL_DB_URL });
await client.connect();

const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// [id, nome, slug, UF, cidade, tipos, release do EPK (ou null), dias dos shows públicos]
const bands = [
  ["vila", "Vila Norte", "PR", "Curitiba", ["COVER", "AUTORAL"], "A Vila Norte toca em Curitiba e região com um show de duas horas, que mistura músicas próprias e clássicos do rock brasileiro.\nA formação é de quatro pessoas: voz e violão, guitarra, baixo e bateria.", [15, 28, 50]],
  ["lanterna", "Lanterna Azul", "PR", "Curitiba", ["AUTORAL"], "Canções autorais com guitarra, teclado e duas vozes.", []],
  ["pinhao", "Trio Pinhão", "PR", "Curitiba", ["INSTRUMENTAL"], null, [20, 41]],
  ["araucaria", "Quarteto Araucária", "PR", "Curitiba", ["INSTRUMENTAL", "AUTORAL"], null, []],
  ["sobrado", "Sobrado 12", "PR", "Londrina", ["COVER"], null, [33]],
  ["mare", "Maré Alta", "SC", "Florianópolis", ["INSTRUMENTAL", "AUTORAL"], null, [10, 60]],
  ["jatoba", "Trio Jatobá", "SP", "São Paulo", ["INSTRUMENTAL"], "Música instrumental brasileira para bares, teatros e eventos.", [12]],
  ["garoa", "Quinteto Garoa", "SP", "São Paulo", ["INSTRUMENTAL"], null, []],
];
await client.query(`DELETE FROM "Contractor" WHERE id LIKE 'demo-c%'`);
await client.query(`DELETE FROM "Band" WHERE id LIKE 'demo-busca-%'`);
for (const [key, name, state, city, types, release, showDays] of bands) {
  const id = `demo-busca-${key}`;
  await client.query(
    `INSERT INTO "Band" (id, name, responsible, phone, slug, types, state, city, "contractorSearch", "publicAgendaEnabled", "updatedAt")
     VALUES ($1, $2, 'Responsável Demo', '(41) 90000-0000', $3, $4::"BandType"[], $5, $6, true, true, now())`,
    [id, name, `demo-${key}`, types, state, city],
  );
  if (release) {
    await client.query(
      `INSERT INTO "BandEpk" ("bandId", enabled, tagline, release, "updatedAt") VALUES ($1, true, $2, $3, now())`,
      [id, "Banda de exemplo", release],
    );
  }
  await client.query(
    `INSERT INTO "Venue" (id, "bandId", name, responsible, phone, email, city, state, "updatedAt") VALUES ($1, $2, 'Bar do Lago', 'Demo', '', '', $3, $4, now())`,
    [`${id}-v`, id, city, state],
  );
  for (const days of showDays) {
    await client.query(
      `INSERT INTO "Show" (id, "bandId", "venueId", date, time, "cacheCents", "isPublic", "updatedAt")
       VALUES ($1, $2, $3, $4, '21:00', 100000, true, now())`,
      [`${id}-s${days}`, id, `${id}-v`, inDays(days)],
    );
  }
}
// A Banda Demo entra na busca; a Segunda Banda fica sem cidade (como as bandas antigas).
await client.query(
  `UPDATE "Band" SET state = 'SP', city = 'São Paulo', "contractorSearch" = true,
     types = CASE WHEN cardinality(types) = 0 THEN '{COVER}'::"BandType"[] ELSE types END
   WHERE id = 'demo-band' AND city IS NULL`,
);

const password = bcrypt.hashSync("senha-contratante-123", 10);
await client.query(
  `INSERT INTO "Contractor" (id, name, email, phone, state, city, "passwordHash", "emailVerifiedAt", "termsAcceptedAt", "updatedAt") VALUES
     ('demo-c1', 'Paula Contratante', 'contratante@local.test', '(11) 90000-0000', 'SP', 'São Paulo', $1, now(), now(), now()),
     ('demo-c2', 'Marina Casas', 'casas@local.test', '(41) 90000-0000', 'PR', 'Curitiba', $1, now(), now(), now())`,
  [password],
);
await client.query(
  `INSERT INTO "ContractorVenue" (id, "contractorId", name, state, city, capacity, "createdAt", "updatedAt") VALUES
     ('demo-cv1', 'demo-c2', 'Casa do Porto', 'PR', 'Curitiba', 200, now() - interval '3 day', now()),
     ('demo-cv2', 'demo-c2', 'Porto Bar', 'PR', 'Londrina', 90, now() - interval '2 day', now()),
     ('demo-cv3', 'demo-c2', 'Galpão do Porto', 'SC', 'Florianópolis', 400, now() - interval '1 day', now())`,
);
// [id, banda, casa, dias, mensagem, contratado]
const requests = [
  ["1", "lanterna", "demo-cv1", 36, "Abertura da programação do ano.", true],
  ["2", "vila", "demo-cv1", 71, "Aniversário da casa, para umas 150 pessoas. Temos som e luz.", false],
  ["3", "pinhao", "demo-cv1", 71, "Aniversário da casa, para umas 150 pessoas. Temos som e luz.", false],
  ["4", "araucaria", "demo-cv1", 71, "Aniversário da casa, para umas 150 pessoas. Temos som e luz.", false],
  ["5", "mare", "demo-cv3", 78, "Noite de bandas autorais, com som da casa.", true],
  ["6", "vila", "demo-cv3", 78, "Noite de bandas autorais, com som da casa.", false],
];
const nameOf = Object.fromEntries(bands.map(([key, name]) => [key, name]));
const venueOf = { "demo-cv1": ["Casa do Porto", "PR", "Curitiba"], "demo-cv3": ["Galpão do Porto", "SC", "Florianópolis"] };
for (const [id, band, venueId, days, message, hired] of requests) {
  const [venueName, state, city] = venueOf[venueId];
  await client.query(
    `INSERT INTO "ContactRequest" (id, "contractorId", "bandId", "bandName", "venueId", "venueName", "eventDate", "eventType",
       state, city, message, "createdAt", "hiredAt", "hiredDate", "startTime", "endTime", place, "valueCents")
     VALUES ($1, 'demo-c2', $2, $3, $4, $5, $6, 'Casa de show', $7, $8, $9, now() - ($10 || ' hour')::interval,
       CASE WHEN $11 THEN now() END, CASE WHEN $11 THEN $6::timestamp END, CASE WHEN $11 THEN '21:00' END,
       CASE WHEN $11 THEN '22:30' END, CASE WHEN $11 THEN $12 END, CASE WHEN $11 THEN 180000 END)`,
    [`demo-cr${id}`, `demo-busca-${band}`, nameOf[band], venueId, venueName, inDays(days), state, city, message, id * 7, hired, `${venueName}, ${city}/${state}`],
  );
}
await client.end();
console.log("Contratantes: contratante@local.test e casas@local.test / senha-contratante-123 (/contratante/entrar)");
