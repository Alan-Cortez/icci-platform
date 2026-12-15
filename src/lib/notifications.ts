export function buildWhatsAppUrl(
  phone: string | null | undefined,
  message: string
): string {
  const encoded = encodeURIComponent(message);
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length === 10) {
    return `https://wa.me/52${digits}?text=${encoded}`;
  }
  if (digits.length > 10) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildMailtoUrl(
  email: string | null | undefined,
  subject: string,
  body: string
): string {
  const to = email?.trim() || "";
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function formatBirthdayGreeting(name: string): string {
  return `Dios te bendiga, ${name}. Toda la familia de Iglesias Comunidad de Cristo Internacional (ICCI) te desea un muy feliz cumpleaños. Oramos que este nuevo año de vida esté lleno de la gracia, paz y propósito de Dios.`;
}

export function formatPreachingReminder(params: {
  preacherName: string;
  serviceName: string;
  dateStr: string;
  timeStr?: string | null;
  campusName: string;
  topic?: string | null;
}): string {
  const lines = [
    `Dios te bendiga, ${params.preacherName}.`,
    `Te recordamos tu turno de predicación en ICCI:`,
    `- Servicio: ${params.serviceName}`,
    `- Campus: ${params.campusName}`,
    `- Fecha: ${params.dateStr}${params.timeStr ? ` (${params.timeStr})` : ""}`,
  ];
  if (params.topic) {
    lines.push(`- Tema: ${params.topic}`);
  }
  lines.push(`Quedamos al pendiente. Bendiciones.`);
  return lines.join("\n");
}

export function formatPlanningEventReminder(params: {
  title: string;
  ministryName: string;
  dateStr: string;
  timeStr?: string | null;
  responsible?: string | null;
}): string {
  const lines = [
    `Recordatorio de actividad ICCI:`,
    `- Evento: ${params.title}`,
    `- Ministerio: ${params.ministryName}`,
    `- Fecha: ${params.dateStr}${params.timeStr ? ` a las ${params.timeStr}` : ""}`,
  ];
  if (params.responsible) {
    lines.push(`- Responsable: ${params.responsible}`);
  }
  return lines.join("\n");
}
