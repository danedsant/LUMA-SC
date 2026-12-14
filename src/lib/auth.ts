export const DEFAULT_AUTH_EMAIL_TEMPLATE =
  "admn.churuatatorre4+{usuario}@gmail.com";

export function normalizeUsuario(value: string): string {
  const compact = value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

  if (!compact) return "";
  if (compact === "admin") return "admin";
  if (compact.startsWith("apto")) return compact;
  return `apto${compact}`;
}

export function usuarioFromAptoCodigo(codigo: string): string {
  return normalizeUsuario(`apto${codigo}`);
}

export function isValidUsuario(usuario: string): boolean {
  return /^(admin|apto[a-z0-9]+)$/.test(usuario) && usuario.length <= 64;
}

export function usuarioToEmail(value: string): string {
  const usuario = normalizeUsuario(value);
  if (!isValidUsuario(usuario)) {
    throw new Error("Usuario inválido");
  }

  const template =
    process.env.AUTH_EMAIL_TEMPLATE?.trim() || DEFAULT_AUTH_EMAIL_TEMPLATE;

  if (!template.includes("{usuario}")) {
    throw new Error("AUTH_EMAIL_TEMPLATE debe incluir {usuario}");
  }

  return template.replaceAll("{usuario}", usuario);
}

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Junta / Administración",
  VECINO: "Propietario",
  CONTADOR: "Contador (solo lectura)",
};
