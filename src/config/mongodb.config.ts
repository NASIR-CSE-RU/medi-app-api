import { registerAs } from '@nestjs/config';

const toBoolean = (value?: string): boolean | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) {
    return true;
  }

  if (['false', '0', 'no', 'off'].includes(normalized)) {
    return false;
  }

  return undefined;
};

export default registerAs('mongodb', () => {
  const options: Record<string, unknown> = {};

  const serverSelectionTimeout = Number(
    process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
  );
  if (!Number.isNaN(serverSelectionTimeout) && serverSelectionTimeout > 0) {
    options.serverSelectionTimeoutMS = serverSelectionTimeout;
  }

  const allowInvalidCerts = toBoolean(
    process.env.MONGO_TLS_ALLOW_INVALID_CERTS,
  );
  if (allowInvalidCerts === true) {
    options.tlsAllowInvalidCertificates = true;
  }

  const allowInvalidHostnames = toBoolean(
    process.env.MONGO_TLS_ALLOW_INVALID_HOSTNAMES,
  );
  if (allowInvalidHostnames === true) {
    options.tlsAllowInvalidHostnames = true;
  }

  return {
    uri: process.env.MONGO_URI,
    dbName: process.env.MONGO_DB ?? 'healthapp',
    options,
  };
});
