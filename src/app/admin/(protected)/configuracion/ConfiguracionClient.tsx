"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Settings,
  ImagePlus,
  Loader2,
  RotateCcw,
  MapPin,
  CheckCircle2,
  Video,
  Layers,
  User,
  Plus,
  X,
  Edit3,
  Star,
  Eye,
  EyeOff,
  Save,
} from "lucide-react";
import { Card, Button } from "@/components/ui";
import { compressImage } from "@/lib/compress";
import { resetCampusImage, updateCampusImage } from "@/actions/campus";
import { upsertYoutubeSermon, saveSermonCatalog } from "@/actions/sermons";
import { getYouTubeThumbnail } from "@/lib/youtube-helpers";
import { cn } from "@/lib/utils";

interface CampusItem {
  id: string;
  name: string;
  state: string;
  isMain: boolean;
  defaultImage: string;
  customImage: string | null;
}

interface YoutubeSermonItem {
  dbId: string | null;
  videoId: string | null;
  title: string;
  originalYoutubeTitle: string | null;
  speaker: string;
  series: string;
  campusId: string;
  youtubeUrl: string;
  description: string;
  date: string;
  featured: boolean;
  isPublished: boolean;
  source: "youtube" | "custom";
}

interface DbCampusItem {
  id: string;
  name: string;
}

export function ConfiguracionClient({
  campuses,
  initialYoutubeSermons = [],
  dbCampuses = [],
  initialSeriesCatalog = [],
  initialSpeakersCatalog = [],
}: {
  campuses: CampusItem[];
  initialYoutubeSermons?: YoutubeSermonItem[];
  dbCampuses?: DbCampusItem[];
  initialSeriesCatalog?: string[];
  initialSpeakersCatalog?: string[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"predicas" | "campus">("predicas");

  // Campus images state
  const [items, setItems] = useState(campuses);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  // YouTube Sermons & Catalog state
  const [ytSermons, setYtSermons] = useState<YoutubeSermonItem[]>(initialYoutubeSermons);
  const [seriesCatalog, setSeriesCatalog] = useState<string[]>(initialSeriesCatalog);
  const [speakersCatalog, setSpeakersCatalog] = useState<string[]>(initialSpeakersCatalog);
  const [newSeriesInput, setNewSeriesInput] = useState("");
  const [newSpeakerInput, setNewSpeakerInput] = useState("");
  const [savingCatalog, setSavingCatalog] = useState(false);

  // Edit Sermon Modal
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [sermonForm, setSermonForm] = useState<YoutubeSermonItem | null>(null);
  const [savingSermon, setSavingSermon] = useState(false);

  const dbCampusMap = new Map(dbCampuses.map((c) => [c.id, c.name]));

  async function handleFile(campus: CampusItem, file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage({ type: "error", text: "El archivo debe ser una imagen." });
      return;
    }
    setBusyId(campus.id);
    setMessage(null);
    try {
      const compressed = await compressImage(file);
      const fd = new FormData();
      fd.set("image", compressed);
      const res = await updateCampusImage(campus.id, fd);
      if (res.success && res.imageUrl) {
        setItems((prev) =>
          prev.map((c) => (c.id === campus.id ? { ...c, customImage: res.imageUrl! } : c))
        );
        setMessage({ type: "ok", text: `Foto de ${campus.name} actualizada.` });
        router.refresh();
      } else {
        setMessage({ type: "error", text: res.error ?? "No se pudo actualizar la foto." });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: "Ocurrió un error al subir la foto." });
    } finally {
      setBusyId(null);
      const input = inputs.current[campus.id];
      if (input) input.value = "";
    }
  }

  async function handleReset(campus: CampusItem) {
    if (!confirm(`¿Restaurar la foto original del campus ${campus.name}?`)) return;
    setBusyId(campus.id);
    setMessage(null);
    const res = await resetCampusImage(campus.id);
    setBusyId(null);
    if (res.success) {
      setItems((prev) => prev.map((c) => (c.id === campus.id ? { ...c, customImage: null } : c)));
      setMessage({ type: "ok", text: `Foto original de ${campus.name} restaurada.` });
      router.refresh();
    } else {
      setMessage({ type: "error", text: res.error ?? "No se pudo restaurar." });
    }
  }

  async function persistCatalog(nextSeries: string[], nextSpeakers: string[]) {
    setSavingCatalog(true);
    setMessage(null);
    try {
      const res = await saveSermonCatalog({
        seriesList: nextSeries,
        speakersList: nextSpeakers,
      });
      if (res.success) {
        setSeriesCatalog(nextSeries);
        setSpeakersCatalog(nextSpeakers);
        setMessage({ type: "ok", text: "Catálogo de series y predicadores guardado." });
      } else {
        setMessage({ type: "error", text: res.error || "Error al guardar catálogo." });
      }
    } finally {
      setSavingCatalog(false);
    }
  }

  async function handleAddSeries() {
    const val = newSeriesInput.trim();
    if (!val) return;
    if (seriesCatalog.includes(val)) {
      setNewSeriesInput("");
      return;
    }
    const next = [...seriesCatalog, val];
    setNewSeriesInput("");
    await persistCatalog(next, speakersCatalog);
  }

  async function handleRemoveSeries(val: string) {
    const next = seriesCatalog.filter((s) => s !== val);
    await persistCatalog(next, speakersCatalog);
  }

  async function handleAddSpeaker() {
    const val = newSpeakerInput.trim();
    if (!val) return;
    if (speakersCatalog.includes(val)) {
      setNewSpeakerInput("");
      return;
    }
    const next = [...speakersCatalog, val];
    setNewSpeakerInput("");
    await persistCatalog(seriesCatalog, next);
  }

  async function handleRemoveSpeaker(val: string) {
    const next = speakersCatalog.filter((s) => s !== val);
    await persistCatalog(seriesCatalog, next);
  }

  function openEditSermon(idx: number) {
    setEditingIdx(idx);
    setSermonForm({ ...ytSermons[idx] });
  }

  async function handleSaveSermon(e: React.FormEvent) {
    e.preventDefault();
    if (!sermonForm || editingIdx === null) return;
    setSavingSermon(true);
    setMessage(null);
    try {
      const res = await upsertYoutubeSermon({
        dbId: sermonForm.dbId,
        title: sermonForm.title,
        speaker: sermonForm.speaker,
        series: sermonForm.series || null,
        campusId: sermonForm.campusId || null,
        youtubeUrl: sermonForm.youtubeUrl || null,
        description: sermonForm.description || null,
        date: sermonForm.date,
        featured: sermonForm.featured,
        isPublished: sermonForm.isPublished,
      });
      if (res.success) {
        setYtSermons((prev) =>
          prev.map((item, i) =>
            i === editingIdx ? { ...sermonForm, dbId: res.dbId || item.dbId } : item
          )
        );
        if (sermonForm.series && !seriesCatalog.includes(sermonForm.series)) {
          setSeriesCatalog((prev) => [...prev, sermonForm.series]);
        }
        if (sermonForm.speaker && !speakersCatalog.includes(sermonForm.speaker)) {
          setSpeakersCatalog((prev) => [...prev, sermonForm.speaker]);
        }
        setEditingIdx(null);
        setSermonForm(null);
        setMessage({
          type: "ok",
          text: `Prédica "${sermonForm.title}" guardada y reflejada en /predicas.`,
        });
        router.refresh();
      } else {
        alert(res.error || "No se pudo guardar.");
      }
    } finally {
      setSavingSermon(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-navy mb-1 flex items-center gap-2.5">
          <Settings className="w-7 h-7 text-gold" /> Configuración
        </h1>
        <p className="text-gray-500 text-sm">
          Organiza las prédicas de YouTube por series, secciones y predicadores, y administra las fotos de los campus.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200/80 pb-2">
        <button
          onClick={() => setActiveTab("predicas")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer",
            activeTab === "predicas"
              ? "bg-navy text-white shadow-xs"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/60"
          )}
        >
          <Video className="w-4 h-4 text-gold" /> Prédicas de YouTube (Series y Predicadores)
        </button>
        <button
          onClick={() => setActiveTab("campus")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer",
            activeTab === "campus"
              ? "bg-navy text-white shadow-xs"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/60"
          )}
        >
          <MapPin className="w-4 h-4 text-gold" /> Fotos de los Campus
        </button>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium border ${
            message.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {message.type === "ok" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          {message.text}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: PRÉDICAS DE YOUTUBE, SECCIONES / SERIES Y PREDICADORES */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {activeTab === "predicas" && (
        <div className="space-y-6">
          {/* Catalog Managers: Series & Predicadores */}
          <div className="grid md:grid-cols-2 gap-4">
            {/* Series / Secciones */}
            <Card className="p-5 border border-gray-200/80 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-navy text-sm flex items-center gap-2">
                  <Layers className="w-4 h-4 text-gold" /> Secciones y Series
                </h2>
                {savingCatalog && <Loader2 className="w-4 h-4 animate-spin text-gold" />}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSeriesInput}
                  onChange={(e) => setNewSeriesInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddSeries())}
                  placeholder="Ej. Serie de Fe, Domingos..."
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddSeries}
                  disabled={savingCatalog}
                  className="bg-navy text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Agregar
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {seriesCatalog.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200/70 text-xs font-semibold"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => handleRemoveSeries(s)}
                      className="text-amber-700 hover:text-red-600 cursor-pointer"
                      title="Quitar"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </Card>

            {/* Predicadores */}
            <Card className="p-5 border border-gray-200/80 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-navy text-sm flex items-center gap-2">
                  <User className="w-4 h-4 text-gold" /> Predicadores
                </h2>
                {savingCatalog && <Loader2 className="w-4 h-4 animate-spin text-gold" />}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSpeakerInput}
                  onChange={(e) => setNewSpeakerInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddSpeaker())}
                  placeholder="Ej. Pastor Óscar Sosa..."
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddSpeaker}
                  disabled={savingCatalog}
                  className="bg-navy text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Agregar
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {speakersCatalog.map((sp) => (
                  <span
                    key={sp}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-900 border border-indigo-200/70 text-xs font-semibold"
                  >
                    {sp}
                    <button
                      type="button"
                      onClick={() => handleRemoveSpeaker(sp)}
                      className="text-indigo-700 hover:text-red-600 cursor-pointer"
                      title="Quitar"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </Card>
          </div>

          {/* List of YouTube Sermons */}
          <div className="space-y-3">
            <div>
              <h2 className="font-bold text-navy text-lg">
                Transmisiones de YouTube (@icctv-101)
              </h2>
              <p className="text-xs text-gray-500">
                Estas prédicas se obtienen automáticamente de tu canal de YouTube. Haz clic en <strong>Editar</strong> para asignarles su sección/serie, predicador, campus o destacarlas en la página pública.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ytSermons.map((item, idx) => {
                const thumb = getYouTubeThumbnail(item.youtubeUrl);
                return (
                  <Card
                    key={`${item.videoId || item.dbId}-${idx}`}
                    className="overflow-hidden border border-gray-200/80 bg-white flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-video bg-navy flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Video className="w-10 h-10 text-gold/40" />
                        )}
                        {item.featured && (
                          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-gold text-navy text-[10px] font-black flex items-center gap-1">
                            <Star className="w-3 h-3 fill-navy" /> Destacada
                          </span>
                        )}
                        <span
                          className={cn(
                            "absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1",
                            item.isPublished
                              ? "bg-emerald-600/90 text-white"
                              : "bg-gray-900/85 text-white"
                          )}
                        >
                          {item.isPublished ? (
                            <>
                              <Eye className="w-3 h-3" /> Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Oculta
                            </>
                          )}
                        </span>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200/60 text-[10px] font-bold uppercase">
                            {item.series || "Sin serie"}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[10px] font-bold">
                            {item.campusId ? dbCampusMap.get(item.campusId) || "Campus" : "General"}
                          </span>
                        </div>
                        <h3 className="font-bold text-navy text-sm line-clamp-2">{item.title}</h3>
                        <p className="text-xs text-gray-500 flex items-center gap-1 font-medium">
                          <User className="w-3.5 h-3.5 text-gold" /> {item.speaker}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-gray-400 uppercase">
                        {item.dbId ? "Configurada" : "Auto YouTube"}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditSermon(idx)}
                        className="text-xs font-bold flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Editar Sección / Predicador
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: FOTOS DE LOS CAMPUS */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {activeTab === "campus" && (
        <section className="space-y-4">
          <div>
            <h2 className="font-bold text-navy text-lg">Fotos de los campus</h2>
            <p className="text-gray-500 text-sm">
              Cambia la foto que se muestra en la lista de campus y en el encabezado de la página de
              cada campus. Usa fotos horizontales (recomendado 1600 × 900 px).
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((campus) => {
              const busy = busyId === campus.id;
              const image = campus.customImage ?? campus.defaultImage;
              return (
                <Card key={campus.id} className="border border-gray-200/80 flex flex-col">
                  <div className="relative aspect-video bg-navy overflow-hidden">
                    <img
                      src={image}
                      alt={`Foto del campus ${campus.name}`}
                      className="w-full h-full object-cover"
                    />
                    {busy && (
                      <div className="absolute inset-0 bg-navy/60 flex items-center justify-center">
                        <Loader2 className="w-8 h-8 text-gold animate-spin" />
                      </div>
                    )}
                    {campus.customImage && (
                      <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-gold text-navy text-[10px] font-bold uppercase tracking-wider shadow">
                        Personalizada
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-0.5">
                        <MapPin className="w-3.5 h-3.5 text-gold" />
                        <span>{campus.state}</span>
                        {campus.isMain && (
                          <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-navy bg-gold/20 px-2 py-0.5 rounded-full">
                            Sede
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-navy text-base">Campus {campus.name}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={(el) => {
                          inputs.current[campus.id] = el;
                        }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFile(campus, e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => inputs.current[campus.id]?.click()}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-navy text-white text-xs font-bold hover:bg-navy/90 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4 text-gold" />
                        {campus.customImage ? "Cambiar foto" : "Subir foto"}
                      </button>

                      {campus.customImage && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReset(campus)}
                          title="Restaurar foto original"
                          className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-navy hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal: Editar Prédica de YouTube */}
      {sermonForm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-gray-100 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div>
                <h3 className="text-lg font-black text-navy flex items-center gap-2">
                  <Video className="w-5 h-5 text-gold" /> Editar Prédica de YouTube
                </h3>
                {sermonForm.originalYoutubeTitle && (
                  <p className="text-[11px] text-gray-400 truncate max-w-xs">
                    YouTube: {sermonForm.originalYoutubeTitle}
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  setEditingIdx(null);
                  setSermonForm(null);
                }}
                className="p-1.5 rounded-xl text-gray-400 hover:text-navy hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSermon} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Título en el Sitio *
                </label>
                <input
                  type="text"
                  required
                  value={sermonForm.title}
                  onChange={(e) => setSermonForm({ ...sermonForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Sección / Serie
                  </label>
                  <select
                    value={seriesCatalog.includes(sermonForm.series) ? sermonForm.series : "__custom__"}
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setSermonForm({ ...sermonForm, series: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white mb-1.5"
                  >
                    {seriesCatalog.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <option value="__custom__">Otra (escribir abajo)</option>
                  </select>
                  <input
                    type="text"
                    value={sermonForm.series}
                    onChange={(e) => setSermonForm({ ...sermonForm, series: e.target.value })}
                    placeholder="Nombre de serie o sección"
                    className="w-full px-3 py-1.5 rounded-xl border border-gray-200 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Predicador *
                  </label>
                  <select
                    value={
                      speakersCatalog.includes(sermonForm.speaker)
                        ? sermonForm.speaker
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setSermonForm({ ...sermonForm, speaker: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white mb-1.5"
                  >
                    {speakersCatalog.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                    <option value="__custom__">Otro (escribir abajo)</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={sermonForm.speaker}
                    onChange={(e) => setSermonForm({ ...sermonForm, speaker: e.target.value })}
                    placeholder="Nombre del predicador"
                    className="w-full px-3 py-1.5 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Campus
                  </label>
                  <select
                    value={sermonForm.campusId}
                    onChange={(e) => setSermonForm({ ...sermonForm, campusId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="">General / Todos</option>
                    {dbCampuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        Campus {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={sermonForm.date}
                    onChange={(e) => setSermonForm({ ...sermonForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Descripción / Notas
                </label>
                <textarea
                  rows={2}
                  value={sermonForm.description}
                  onChange={(e) => setSermonForm({ ...sermonForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm resize-none"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sermonForm.featured}
                    onChange={(e) =>
                      setSermonForm({ ...sermonForm, featured: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-gold"
                  />
                  Destacar arriba en /predicas
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sermonForm.isPublished}
                    onChange={(e) =>
                      setSermonForm({ ...sermonForm, isPublished: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-gold"
                  />
                  Visible en /predicas
                </label>
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingIdx(null);
                    setSermonForm(null);
                  }}
                  disabled={savingSermon}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={savingSermon}
                  className="bg-navy hover:bg-navy/90 text-white font-bold flex items-center gap-1.5"
                >
                  {savingSermon ? (
                    <Loader2 className="w-4 h-4 animate-spin text-gold" />
                  ) : (
                    <Save className="w-4 h-4 text-gold" />
                  )}
                  Guardar Cambios
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
