import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.log("[init-db] DATABASE_URL is not set. Skipping DB initialization.");
    return;
  }

  const sqlPath = path.join(process.cwd(), "init-schema.sql");
  if (!fs.existsSync(sqlPath)) {
    console.log("[init-db] init-schema.sql not found. Skipping DB initialization.");
    return;
  }

  const pool = new Pool({ connectionString: databaseUrl });
  try {
    const check = await pool.query(
      "SELECT to_regclass('public.app_settings')::text AS t"
    );
    const exists = check.rows[0] && check.rows[0].t;
    if (exists) {
      console.log("[init-db] Database schema already exists. Skipping.");
      return;
    }

    const rawSql = fs.readFileSync(sqlPath, "utf8");
    // Strip psql meta-commands (e.g. \restrict/\unrestrict) that pg_dump may emit.
    const sql = rawSql
      .split(/\r?\n/)
      .filter((line) => !line.startsWith("\\"))
      .join("\n")
      .trim();
    if (!sql) {
      console.log("[init-db] init-schema.sql is empty. Skipping.");
      return;
    }

    console.log("[init-db] Applying database schema...");
    await pool.query(sql);
    console.log("[init-db] Database schema created successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[init-db] Failed to initialize database:", err.message || err);
  process.exit(1);
});
