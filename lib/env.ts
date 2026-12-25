function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "8h",
  isProduction: process.env.NODE_ENV === "production",
  get jwtSecret(): string {
    const secret = required("JWT_SECRET");
    if (secret.length < 32) {
      throw new Error("JWT_SECRET must be at least 32 characters long.");
    }
    return secret;
  },
  get databaseUrl(): string {
    return required("DATABASE_URL");
  },
};