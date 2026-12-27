"use client";

import { useState, useMemo } from "react";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  Ticket,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { registerForEvent } from "@/actions/events";
import { cn } from "@/lib/utils";

const DEFAULT_CATEGORIES = ["Jóvenes", "Niños", "Femenil", "Varones", "Danza", "General"];
const MONTHS_ES = [
  "Todos los meses",
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const CALENDAR_MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const WEEKDAYS_ES = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];

function formatDate(ts: number | Date | null): string {
  if (!ts) return "";
  return new Date(ts).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatShortDate(ts: number | Date | null): string {
  if (!ts) return "";
  return new Date(ts).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function getDateParts(ts: number | Date | null) {
  if (!ts) return { month: "", day: "--", year: "" };
  const d = new Date(ts);
  const month = d
    .toLocaleDateString("es-MX", { month: "short", timeZone: "UTC" })
    .replace(".", "")
    .toUpperCase();
  const day = String(d.getUTCDate());
  const year = String(d.getUTCFullYear());
  return { month, day, year };
}

function getMonthLabel(ts: number | Date | null): string {
  if (!ts) return "";
  return new Date(ts).toLocaleDateString("es-MX", { month: "long", timeZone: "UTC" });
}

function getUtcDateKey(ts: number | Date | null): string {
  if (!ts) return "";
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export interface EventData {
  id: string;
  title: string;
  category: string;
  description: string;
  startDate: number | Date | null;
  endDate?: number | Date | null;
  timeStr: string;
  location: string;
  campusId?: string | null;
  capacity?: number | null;
  featured?: boolean;
  requiresRegistration?: boolean;
  image?: string | null;
  price?: string | null;
}

interface CampusItem {
  id: string;
  name: string;
}

export function EventosClient({
  initialEvents,
  campuses = [],
}: {
  initialEvents: EventData[];
  campuses?: CampusItem[];
}) {
  const [activeCategory, setActiveCategory] = useState("Todo");
  const [activeMonth, setActiveMonth] = useState("Todos los meses");
  const [activeCampus, setActiveCampus] = useState("all");
  const [showAllEvents, setShowAllEvents] = useState(false);

  // Featured Carousel State
  const [heroIndex, setHeroIndex] = useState(0);

  // Modal & Registration State
  const [selectedEvent, setSelectedEvent] = useState<EventData | null>(null);
  const [showRegForm, setShowRegForm] = useState(false);
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regBusy, setRegBusy] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);

  // Calendar State
  const today = new Date();
  const [calMonth, setCalMonth] = useState(today.getUTCMonth());
  const [calYear, setCalYear] = useState(today.getUTCFullYear());
  const [selectedCalDayKey, setSelectedCalDayKey] = useState<string | null>(null);

  const campusMap = useMemo(
    () => new Map(campuses.map((c) => [c.id, c.name])),
    [campuses]
  );

  const getCampusLabel = (campusId?: string | null) => {
    if (!campusId) return "General";
    return campusMap.get(campusId) || campusId;
  };

  // Hero carousel items: prioritize featured events, fallback to upcoming/all
  const heroEvents = useMemo(() => {
    const featured = initialEvents.filter((e) => e.featured);
    if (featured.length > 0) return featured;
    return initialEvents.slice(0, 5);
  }, [initialEvents]);

  const safeHeroIndex = heroEvents.length > 0 ? heroIndex % heroEvents.length : 0;
  const activeHeroEvent = heroEvents[safeHeroIndex] || null;

  const heroDateRangeLabel = useMemo(() => {
    if (heroEvents.length === 0) return "Cartelera de Eventos";
    const first = heroEvents[0]?.startDate;
    const last = heroEvents[heroEvents.length - 1]?.startDate;
    if (!first) return "Próximos Eventos";
    if (heroEvents.length === 1 || !last || getUtcDateKey(first) === getUtcDateKey(last)) {
      return formatDate(first);
    }
    return `${formatShortDate(first)} — ${formatShortDate(last)}`;
  }, [heroEvents]);

  const eventCategories = useMemo(
    () => Array.from(new Set(initialEvents.map((e) => e.category).filter(Boolean))),
    [initialEvents]
  );
  const categories = [
    "Todo",
    ...(eventCategories.length > 0 ? eventCategories : DEFAULT_CATEGORIES),
  ];

  // Filtered events for list
  const filteredEvents = useMemo(() => {
    return initialEvents.filter((evt) => {
      const matchCategory = activeCategory === "Todo" || evt.category === activeCategory;
      const eventMonth = getMonthLabel(evt.startDate);
      const matchMonth =
        activeMonth === "Todos los meses" ||
        eventMonth.toLowerCase() === activeMonth.toLowerCase();
      const matchCampus = activeCampus === "all" || evt.campusId === activeCampus;
      return matchCategory && matchMonth && matchCampus;
    });
  }, [initialEvents, activeCategory, activeMonth, activeCampus]);

  const visibleEvents =
    showAllEvents || activeCategory !== "Todo" || activeMonth !== "Todos los meses" || activeCampus !== "all"
      ? filteredEvents
      : filteredEvents.slice(0, 6);

  // Calendar grid computation
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(Date.UTC(calYear, calMonth, 1));
    const startWeekday = firstDayOfMonth.getUTCDay();
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();

    const cells: Array<{ day: number | null; key: string; events: EventData[] }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, key: `empty-${i}`, events: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayEvents = initialEvents.filter((ev) => getUtcDateKey(ev.startDate) === key);
      cells.push({ day: d, key, events: dayEvents });
    }
    return cells;
  }, [calYear, calMonth, initialEvents]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedCalDayKey) return [];
    return initialEvents.filter((ev) => getUtcDateKey(ev.startDate) === selectedCalDayKey);
  }, [selectedCalDayKey, initialEvents]);

  function openEventModal(evt: EventData, openRegistration = false) {
    setSelectedEvent(evt);
    setShowRegForm(openRegistration);
    setRegSuccess(false);
    setRegName("");
    setRegEmail("");
    setRegPhone("");
  }

  async function handleRegistrationSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEvent) return;
    setRegBusy(true);
    try {
      const res = await registerForEvent({
        eventId: selectedEvent.id,
        name: regName,
        email: regEmail,
        phone: regPhone,
      });
      if (res.success) {
        setRegSuccess(true);
        setShowRegForm(false);
      } else {
        alert(res.error || "No se pudo completar el registro.");
      }
    } finally {
      setRegBusy(false);
    }
  }

  function prevCalMonth() {
    setSelectedCalDayKey(null);
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  }

  function nextCalMonth() {
    setSelectedCalDayKey(null);
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  }

  return (
    <div className="bg-white min-h-screen relative">
      {/* ── 1. Dark Atmospheric Hero + Featured Ticket Carousel ── */}
      <section className="relative bg-navy text-white pt-14 pb-16 sm:pt-20 sm:pb-24 overflow-hidden">
        {/* Ambient background photo from active hero event */}
        {activeHeroEvent?.image && (
          <img
            src={activeHeroEvent.image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20 blur-md scale-105 pointer-events-none transition-all duration-700"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-navy/85 via-navy/80 to-navy pointer-events-none" />
        <div className="absolute -top-24 right-1/4 w-96 h-96 rounded-full bg-gold/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-10">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.28em] text-gold mb-2">
              • Eventos ICCI •
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              {heroDateRangeLabel}
            </h1>
          </div>

          {activeHeroEvent ? (
            <div className="relative max-w-4xl mx-auto">
              {/* Desktop Prev Button */}
              {heroEvents.length > 1 && (
                <button
                  onClick={() =>
                    setHeroIndex((i) => (i - 1 + heroEvents.length) % heroEvents.length)
                  }
                  aria-label="Evento anterior"
                  className="hidden md:flex absolute -left-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white text-navy shadow-xl items-center justify-center hover:bg-gold transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {/* Ticket Card */}
              <div className="relative bg-white text-navy rounded-2xl shadow-2xl overflow-hidden grid md:grid-cols-12 border border-white/20">
                {/* Left & Right Ticket Notches (Desktop) */}
                <div className="hidden md:block absolute -left-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-navy z-20" />
                <div className="hidden md:block absolute -right-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-navy z-20" />

                {/* Image Side (Top on Mobile, Right on Desktop) */}
                <div className="md:col-span-5 md:order-2 relative min-h-[210px] sm:min-h-[250px] md:min-h-[290px] bg-navy flex items-center justify-center overflow-hidden md:border-l-2 md:border-dashed md:border-gray-200">
                  {activeHeroEvent.image ? (
                    <>
                      <img
                        src={activeHeroEvent.image}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover blur-md opacity-40 scale-110 pointer-events-none"
                      />
                      <img
                        src={activeHeroEvent.image}
                        alt={activeHeroEvent.title}
                        className="relative z-10 w-full h-full max-h-[290px] object-contain p-3"
                      />
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-gold/50 py-12">
                      <Ticket className="w-12 h-12 mb-2" />
                      <span className="text-[11px] font-bold uppercase tracking-widest">
                        ICCI Eventos
                      </span>
                    </div>
                  )}
                </div>

                {/* Info Side */}
                <div className="md:col-span-7 md:order-1 p-6 sm:p-8 md:p-10 flex flex-col justify-between space-y-5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-dark mb-2">
                      {activeHeroEvent.category} • {getCampusLabel(activeHeroEvent.campusId)}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-black text-navy leading-tight mb-2">
                      {activeHeroEvent.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 line-clamp-2 leading-relaxed">
                      {activeHeroEvent.description}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-gray-600">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-gold-dark" />
                        {formatShortDate(activeHeroEvent.startDate)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-gold-dark" />
                        {activeHeroEvent.timeStr || "Por confirmar"}
                      </span>
                      {activeHeroEvent.location && (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-gold-dark" />
                          <span className="truncate max-w-[200px]">{activeHeroEvent.location}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <button
                        onClick={() =>
                          openEventModal(
                            activeHeroEvent,
                            Boolean(activeHeroEvent.requiresRegistration)
                          )
                        }
                        className="px-5 py-2.5 rounded-lg bg-gold hover:bg-gold-dark text-navy font-bold text-xs sm:text-sm transition-colors shadow-xs cursor-pointer"
                      >
                        {activeHeroEvent.requiresRegistration
                          ? "Confirmar Asistencia"
                          : "Ver Evento"}
                      </button>
                      <button
                        onClick={() => openEventModal(activeHeroEvent, false)}
                        className="text-xs font-bold text-navy/70 hover:text-navy underline underline-offset-4 cursor-pointer"
                      >
                        Ver Detalles
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Desktop Next Button */}
              {heroEvents.length > 1 && (
                <button
                  onClick={() => setHeroIndex((i) => (i + 1) % heroEvents.length)}
                  aria-label="Siguiente evento"
                  className="hidden md:flex absolute -right-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white text-navy shadow-xl items-center justify-center hover:bg-gold transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              {/* Mobile Carousel Controls */}
              {heroEvents.length > 1 && (
                <div className="flex md:hidden items-center justify-between mt-5 px-2 text-xs font-bold text-white/80">
                  <button
                    onClick={() =>
                      setHeroIndex((i) => (i - 1 + heroEvents.length) % heroEvents.length)
                    }
                    className="flex items-center gap-1 hover:text-gold cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Anterior
                  </button>
                  <span className="text-gold">
                    {safeHeroIndex + 1} / {heroEvents.length}
                  </span>
                  <button
                    onClick={() => setHeroIndex((i) => (i + 1) % heroEvents.length)}
                    className="flex items-center gap-1 hover:text-gold cursor-pointer"
                  >
                    Siguiente <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-xl mx-auto bg-white/10 rounded-2xl p-8 text-center border border-white/10">
              <Calendar className="w-10 h-10 text-gold mx-auto mb-2" />
              <p className="text-sm text-white/80">
                Pronto publicaremos nuestros próximos congresos y eventos especiales.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ── 2. Cartelera / Featured Upcoming Events (Horizontal Ticket Rows) ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-black text-navy tracking-tight mb-2">
            Próximos Eventos
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
            Mantente informado de las actividades, congresos y reuniones especiales en todos nuestros campus y ministerios.
          </p>
        </div>

        {/* Filters */}
        <div className="bg-off-white p-3 sm:p-4 rounded-2xl border border-gray-200/80 mb-10 space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer",
                  activeCategory === cat
                    ? "bg-navy text-white shadow-xs"
                    : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/70"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-gray-200/60">
            <select
              value={activeMonth}
              onChange={(e) => setActiveMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-navy outline-none cursor-pointer"
            >
              {MONTHS_ES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {campuses.length > 0 && (
              <select
                value={activeCampus}
                onChange={(e) => setActiveCampus(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-navy outline-none cursor-pointer"
              >
                <option value="all">Todos los Campus</option>
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Campus {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Event Rows */}
        {visibleEvents.length === 0 ? (
          <div className="text-center py-16 bg-off-white rounded-3xl border border-gray-100">
            <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-navy mb-1">No se encontraron eventos</h3>
            <p className="text-xs text-gray-500 mb-4">
              Intenta cambiar los filtros de categoría, mes o campus.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setActiveCategory("Todo");
                setActiveMonth("Todos los meses");
                setActiveCampus("all");
              }}
            >
              Ver todos los eventos
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-gray-200/80 border-t border-b border-gray-200/80">
            {visibleEvents.map((evt) => {
              const { month, day, year } = getDateParts(evt.startDate);
              return (
                <div
                  key={evt.id}
                  onClick={() => openEventModal(evt, false)}
                  className="py-6 sm:py-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7 group cursor-pointer hover:bg-off-white/60 px-2 sm:px-4 rounded-2xl transition-colors"
                >
                  {/* Date Column */}
                  <div className="flex sm:flex-col items-center sm:w-20 shrink-0 gap-3 sm:gap-0.5 text-center">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-400">
                        {month}
                      </span>
                      <span className="block text-3xl sm:text-4xl font-black text-navy leading-none my-0.5">
                        {day}
                      </span>
                      <span className="block text-[10px] font-semibold text-gray-400">
                        {year}
                      </span>
                    </div>
                    {evt.timeStr && (
                      <span className="sm:mt-2 px-2.5 py-1 rounded bg-navy text-white text-[10px] font-bold whitespace-nowrap">
                        {evt.timeStr}
                      </span>
                    )}
                  </div>

                  {/* Info Column */}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-dark">
                        {evt.category} • {getCampusLabel(evt.campusId)}
                      </span>
                      {evt.featured && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold/15 text-navy">
                          <Sparkles className="w-2.5 h-2.5 text-gold-dark" /> Destacado
                        </span>
                      )}
                      {evt.price && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                          {evt.price}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black text-navy group-hover:text-gold-dark transition-colors leading-snug">
                      {evt.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-gray-500 line-clamp-2 leading-relaxed">
                      {evt.location ? `${evt.location} — ` : ""}
                      {evt.description}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEventModal(evt, Boolean(evt.requiresRegistration));
                        }}
                        className="px-4 py-2 rounded-lg bg-gold hover:bg-gold-dark text-navy text-xs font-bold transition-colors cursor-pointer"
                      >
                        {evt.requiresRegistration ? "Registrarme" : "Ver Evento"}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEventModal(evt, false);
                        }}
                        className="text-xs font-bold text-gray-500 hover:text-navy underline underline-offset-4 cursor-pointer"
                      >
                        Ver Detalles
                      </button>
                    </div>
                  </div>

                  {/* Ticket-Stub Image Column */}
                  <div className="relative w-full sm:w-52 md:w-60 h-40 sm:h-32 shrink-0 rounded-xl overflow-hidden bg-navy flex items-center justify-center shadow-sm">
                    {/* Ticket-stub circular cutout on the right edge */}
                    <div className="hidden sm:block absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white z-20" />
                    {evt.image ? (
                      <>
                        <img
                          src={evt.image}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover blur-md opacity-40 scale-110 pointer-events-none"
                        />
                        <img
                          src={evt.image}
                          alt={evt.title}
                          className="relative z-10 w-full h-full object-contain p-1.5 group-hover:scale-105 transition-transform duration-300"
                        />
                      </>
                    ) : (
                      <Calendar className="w-10 h-10 text-gold/40" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* View All Button */}
        {filteredEvents.length > 6 &&
          activeCategory === "Todo" &&
          activeMonth === "Todos los meses" &&
          activeCampus === "all" && (
            <div className="mt-8 text-center">
              <button
                onClick={() => setShowAllEvents((v) => !v)}
                className="px-6 py-2.5 rounded-lg border border-gray-300 text-xs font-bold text-navy hover:bg-navy hover:text-white transition-colors cursor-pointer"
              >
                {showAllEvents
                  ? "Mostrar menos"
                  : `Ver Todos los Eventos (${filteredEvents.length})`}
              </button>
            </div>
          )}
      </section>

      {/* ── 3. Calendario de Eventos ── */}
      <section className="bg-off-white border-t border-gray-200/70 py-14 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-navy tracking-tight">
                Calendario de Eventos
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Consulta las fechas programadas por mes y selecciona un día para ver los detalles.
              </p>
            </div>
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-2xs self-start sm:self-auto">
              <button
                onClick={prevCalMonth}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-navy cursor-pointer"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs sm:text-sm font-black text-navy min-w-[130px] text-center">
                {CALENDAR_MONTHS[calMonth]} {calYear}
              </span>
              <button
                onClick={nextCalMonth}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-navy cursor-pointer"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
            <div className="grid grid-cols-7 bg-navy text-white text-[10px] sm:text-xs font-bold text-center py-2.5">
              {WEEKDAYS_ES.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
              {calendarCells.map((cell) => {
                const hasEvents = cell.events.length > 0;
                const isSelected = selectedCalDayKey === cell.key;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={!cell.day || !hasEvents}
                    onClick={() => cell.day && hasEvents && setSelectedCalDayKey(cell.key)}
                    className={cn(
                      "min-h-[60px] sm:min-h-[88px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors",
                      !cell.day && "bg-gray-50/60",
                      hasEvents && "hover:bg-amber-50/70 cursor-pointer",
                      isSelected && "bg-gold/15 ring-2 ring-inset ring-gold"
                    )}
                  >
                    {cell.day && (
                      <>
                        <span
                          className={cn(
                            "text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center",
                            hasEvents ? "bg-navy text-white" : "text-gray-500"
                          )}
                        >
                          {cell.day}
                        </span>
                        {hasEvents && (
                          <div className="space-y-0.5 mt-1">
                            <p className="hidden sm:block text-[10px] font-bold text-navy truncate bg-gold/20 px-1.5 py-0.5 rounded">
                              {cell.events[0].title}
                            </p>
                            {cell.events.length > 1 && (
                              <span className="text-[9px] font-bold text-gold-dark block px-1">
                                +{cell.events.length - 1} más
                              </span>
                            )}
                            <span className="sm:hidden block w-1.5 h-1.5 rounded-full bg-gold mx-auto" />
                          </div>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Calendar Day Events */}
          {selectedCalDayKey && selectedDayEvents.length > 0 && (
            <div className="mt-4 bg-white p-4 sm:p-5 rounded-2xl border border-gold/40 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-navy">
                  Eventos del {formatDate(selectedDayEvents[0].startDate)}
                </h3>
                <button
                  onClick={() => setSelectedCalDayKey(null)}
                  className="text-xs font-bold text-gray-400 hover:text-navy cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {selectedDayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => openEventModal(ev, false)}
                    className="p-3.5 rounded-xl border border-gray-200 hover:border-gold cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase text-gold-dark">
                        {ev.category} • {getCampusLabel(ev.campusId)}
                      </p>
                      <p className="font-bold text-navy text-sm truncate">{ev.title}</p>
                      <p className="text-xs text-gray-500">
                        {ev.timeStr || "Por confirmar"} {ev.location ? `• ${ev.location}` : ""}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── 4. Modal de Detalles y Registro ── */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-navy/85 backdrop-blur-md overflow-y-auto"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-5xl overflow-hidden relative shadow-2xl flex flex-col md:flex-row my-auto max-h-[92vh] border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedEvent(null)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 w-10 h-10 bg-white/90 hover:bg-white text-navy rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-105 cursor-pointer"
              aria-label="Cerrar modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-full md:w-1/2 lg:w-5/12 relative bg-navy flex items-center justify-center overflow-hidden shrink-0 min-h-[240px] max-h-[42vh] md:max-h-[92vh] p-4 sm:p-6">
              {selectedEvent.image ? (
                <>
                  <img
                    src={selectedEvent.image}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-125 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-navy/35" />
                  <img
                    src={selectedEvent.image}
                    alt={selectedEvent.title}
                    className="relative z-10 max-w-full max-h-[38vh] md:max-h-[82vh] w-auto h-auto object-contain rounded-xl shadow-2xl"
                  />
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-white/50 py-16">
                  <Calendar className="w-16 h-16 text-gold/60 mb-2" />
                  <span className="text-xs font-bold uppercase tracking-widest text-gold/70">
                    ICCI Eventos
                  </span>
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8 md:p-10 w-full md:w-1/2 lg:w-7/12 overflow-y-auto flex flex-col justify-between max-h-[92vh]">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Badge variant="gold" className="text-xs font-bold uppercase tracking-wider">
                    {selectedEvent.category}
                  </Badge>
                  <Badge variant="navy" className="text-xs font-semibold">
                    {getCampusLabel(selectedEvent.campusId)}
                  </Badge>
                  {selectedEvent.featured && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-gold-dark bg-gold/15 px-2.5 py-0.5 rounded-full">
                      Destacado
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-navy leading-tight tracking-tight mb-5">
                  {selectedEvent.title}
                </h2>

                <div className="bg-off-white rounded-2xl p-4 sm:p-5 border border-gray-100 mb-6 space-y-3">
                  <h4 className="font-bold text-xs uppercase tracking-wider flex items-center gap-2 text-gold-dark">
                    <Clock className="w-4 h-4" /> Detalles del evento
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-sm text-gray-700">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-navy/5 flex items-center justify-center text-gold shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="block text-[11px] text-gray-400 uppercase font-medium">
                          Fecha
                        </span>
                        <span className="font-semibold text-navy">
                          {formatDate(selectedEvent.startDate)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-navy/5 flex items-center justify-center text-gold shrink-0">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="block text-[11px] text-gray-400 uppercase font-medium">
                          Horario
                        </span>
                        <span className="font-semibold text-navy">
                          {selectedEvent.timeStr || "Por confirmar"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 sm:col-span-2">
                      <div className="w-8 h-8 rounded-lg bg-navy/5 flex items-center justify-center text-gold shrink-0 mt-0.5">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="block text-[11px] text-gray-400 uppercase font-medium">
                          Ubicación
                        </span>
                        <span className="font-semibold text-navy">
                          {selectedEvent.location || "Campus Allende"}
                        </span>
                      </div>
                    </div>

                    {selectedEvent.capacity && (
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-navy/5 flex items-center justify-center text-gold shrink-0">
                          <Users className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block text-[11px] text-gray-400 uppercase font-medium">
                            Cupo
                          </span>
                          <span className="font-semibold text-navy">
                            {selectedEvent.capacity} personas
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mb-6">
                  <h4 className="font-bold text-xs uppercase tracking-wider mb-2 text-gray-500">
                    Acerca del evento
                  </h4>
                  <div className="text-gray-700 text-sm sm:text-base leading-relaxed whitespace-pre-line bg-gray-50/70 p-4 rounded-xl border border-gray-100">
                    {selectedEvent.description}
                  </div>
                </div>

                {/* Registro inline */}
                {regSuccess && (
                  <div className="mb-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-sm font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    Registro confirmado. Te esperamos en el evento.
                  </div>
                )}

                {showRegForm && !regSuccess && (
                  <form
                    onSubmit={handleRegistrationSubmit}
                    className="mb-6 p-4 rounded-2xl bg-amber-50/60 border border-amber-200/70 space-y-3"
                  >
                    <p className="text-xs font-black uppercase tracking-wider text-navy">
                      Confirmar Asistencia
                    </p>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Tu nombre completo *"
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm"
                    />
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="Correo electrónico *"
                        className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm"
                      />
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="Teléfono / WhatsApp"
                        className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowRegForm(false)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={regBusy}
                        className="bg-navy text-white font-bold"
                      >
                        {regBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          "Enviar Registro"
                        )}
                      </Button>
                    </div>
                  </form>
                )}
              </div>

              <div className="pt-4 border-t border-gray-100 mt-auto flex flex-wrap gap-3">
                {selectedEvent.requiresRegistration && !showRegForm && !regSuccess && (
                  <Button
                    className="flex-1 bg-gold hover:bg-gold-dark text-navy font-bold py-3 rounded-full cursor-pointer"
                    onClick={() => setShowRegForm(true)}
                  >
                    Registrarme al Evento
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="flex-1 text-navy font-bold py-3 rounded-full hover:bg-gray-100 cursor-pointer"
                  onClick={() => setSelectedEvent(null)}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
