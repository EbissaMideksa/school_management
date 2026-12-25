import { execFileSync } from "node:child_process";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const url = new URL(connectionString);
const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
const adminUrl = new URL(url.toString());
adminUrl.pathname = "/postgres";
adminUrl.search = "";

function psql(args) {
  return execFileSync("psql", [adminUrl.toString(), "-v", "ON_ERROR_STOP=1", ...args], {
    encoding: "utf8",
  });
}

const exists = psql(["-tAc", `SELECT 1 FROM pg_database WHERE datname = '${database.replace(/'/g, "''")}'`]).trim();

if (exists !== "1") {
  psql(["-c", `CREATE DATABASE "${database.replace(/"/g, '""')}"`]);
  console.log(`Created test database: ${database}`);
} else {
  console.log(`Test database ready: ${database}`);
}