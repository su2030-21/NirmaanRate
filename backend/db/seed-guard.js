const { parseIntoClientConfig } = require("pg-connection-string");

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const POSTGRES_SCHEME = /^postgres(?:ql)?:\/\//i;

function isLoopbackHost(host) {
  return typeof host === "string" && LOOPBACK_HOSTS.has(host.toLowerCase());
}

function parseDatabaseUrl(url) {
  if (typeof url !== "string" || !POSTGRES_SCHEME.test(url)) return null;
  try {
    // Reject non-numeric `?port=` values that parseInt would truncate (e.g. `5433abc`) or out-of-range ports.
    const rawUrl = new URL(
      / |%[^a-f0-9]|%[a-f0-9][^a-f0-9]/i.test(url)
        ? encodeURI(url).replace(/%25(\d\d)/g, "%$1")
        : url.replace("@/", "@___DUMMY___/"),
    );
    const queryPort = rawUrl.searchParams.get("port");
    if (queryPort !== null && queryPort !== "" && !/^\d+$/.test(queryPort)) return null;

    // pg-connection-string honors `?host=` over the URL authority; use the same parser as pg.
    const config = parseIntoClientConfig(url);
    if (typeof config.host !== "string" || config.host !== config.host.trim()) return null;
    const host = config.host.replace(/^\[(.+)\]$/, "$1");
    if (!host) return null;
    if (config.port !== undefined && (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535)) {
      return null;
    }
    config.host = host;
    return config;
  } catch {
    // Do not include the URL or parser error: either may expose credentials in CLI output.
    return null;
  }
}

function isValidDatabaseUrl(url) {
  return parseDatabaseUrl(url) !== null;
}

function isLoopbackDatabaseUrl(url) {
  const config = parseDatabaseUrl(url);
  return config !== null && isLoopbackHost(config.host);
}

function assertLoopbackDatabaseUrl(url) {
  if (!isLoopbackDatabaseUrl(url)) {
    throw new Error("Database reset requires a valid loopback DATABASE_URL.");
  }
}

module.exports = {
  parseDatabaseUrl,
  isLoopbackHost,
  isLoopbackDatabaseUrl,
  isValidDatabaseUrl,
  assertLoopbackDatabaseUrl,
};
