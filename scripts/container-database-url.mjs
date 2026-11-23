const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error("DATABASE_URL must be set for the container.");
  process.exit(1);
}

let databaseUrl;
try {
  databaseUrl = new URL(rawUrl);
} catch {
  console.error("DATABASE_URL must be a valid PostgreSQL URL.");
  process.exit(1);
}

if (!["postgres:", "postgresql:"].includes(databaseUrl.protocol)) {
  console.error("DATABASE_URL must use the PostgreSQL protocol.");
  process.exit(1);
}

if (["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname)) {
  databaseUrl.hostname = "host.docker.internal";
  console.error("Mapped the container-local database host to host.docker.internal.");
}

process.stdout.write(databaseUrl.toString());
