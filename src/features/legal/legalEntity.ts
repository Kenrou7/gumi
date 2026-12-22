/** Who provides Gumi, as the legal texts name them. Never hardcoded: the repo is public. */
export type LegalEntity = {
  ownerName: string;
  taxId: string;
  address: string;
  email: string;
};

/** Sample values for local runs, tests and CI builds. They are not a real person. */
export const EXAMPLE_LEGAL_ENTITY: LegalEntity = {
  ownerName: 'Persona de Ejemplo',
  taxId: '20-00000000-0',
  address: 'Calle de Ejemplo 123, Ciudad Autónoma de Buenos Aires',
  email: 'contacto@example.com',
};

type Source = Readonly<Record<string, string | undefined>>;

const VARIABLES = {
  ownerName: 'EXPO_PUBLIC_LEGAL_OWNER_NAME',
  taxId: 'EXPO_PUBLIC_LEGAL_TAX_ID',
  address: 'EXPO_PUBLIC_LEGAL_ADDRESS',
  email: 'EXPO_PUBLIC_LEGAL_EMAIL',
} as const satisfies Record<keyof LegalEntity, string>;

/**
 * Reads the entity from the build variables. A deployed build (`EXPO_PUBLIC_ENV` set by the
 * Deploy) must have all of them: publishing the texts with a hole is worse than failing the
 * build. Without that flag (local, tests, CI) the example values stand in.
 */
export function loadLegalEntity(source: Source): LegalEntity {
  const deployed = (source.EXPO_PUBLIC_ENV ?? '') !== '';
  const missing: string[] = [];
  const entity = { ...EXAMPLE_LEGAL_ENTITY };
  for (const key of Object.keys(VARIABLES) as (keyof LegalEntity)[]) {
    const value = source[VARIABLES[key]]?.trim();
    if (value) entity[key] = value;
    else if (deployed) missing.push(VARIABLES[key]);
  }
  if (missing.length > 0) {
    throw new Error(`Faltan las variables de los textos legales: ${missing.join(', ')}`);
  }
  return entity;
}

/** Literal `process.env.X` reads: Expo only inlines those into the bundle. */
export function legalEntityFromEnv(): LegalEntity {
  return loadLegalEntity({
    EXPO_PUBLIC_ENV: process.env.EXPO_PUBLIC_ENV,
    EXPO_PUBLIC_LEGAL_OWNER_NAME: process.env.EXPO_PUBLIC_LEGAL_OWNER_NAME,
    EXPO_PUBLIC_LEGAL_TAX_ID: process.env.EXPO_PUBLIC_LEGAL_TAX_ID,
    EXPO_PUBLIC_LEGAL_ADDRESS: process.env.EXPO_PUBLIC_LEGAL_ADDRESS,
    EXPO_PUBLIC_LEGAL_EMAIL: process.env.EXPO_PUBLIC_LEGAL_EMAIL,
  });
}
