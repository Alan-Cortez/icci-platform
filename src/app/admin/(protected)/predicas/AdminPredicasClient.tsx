"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, Button } from "@/components/ui";
import {
  Video,
  Plus,
  Edit3,
  Trash2,
  X,
  Loader2,
  ExternalLink,
  Star,
  Calendar,
  User,
  Layers,
  Search,
} from "lucide-react";
import {
  createSermonEntry,
  updateSermonEntry,
  deleteSermonEntry,
} from "@/actions/sermons";
import { getYouTubeThumbnail } from "@/lib/youtube-helpers";
import type { Sermon } from "@/db/schema";
import { cn } from "@/lib/utils";

interface CampusItem {
  id: string;
  name: string;
}

export function AdminPredicasClient({
  initialSermons,
  campusesList,
  canManage,
  defaultCampusId,
}: {
  initialSermons: Sermon[];
  campusesList: CampusItem[];
  canManage: boolean;
  defaultCampusId?: string;
}) {
  const [sermonsList, setSermonsList] = useState<Sermon[]>(initialSermons);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Sermon | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    speaker: "",
    series: "",
    campusId: defaultCampusId || "",
    youtubeUrl: "",
    description: "",
    date: new Date().toISOString().split("T")[0],
    featured: false,
    isPublished: true,
  });

  const campusMap = new Map(campusesList.map((c) => [c.id, c.name]));

  const filtered = sermonsList.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.speaker.toLowerCase().includes(q) ||
      (s.series || "").toLowerCase().includes(q)
    );
  });

  function openCreate() {
    setEditing(null);
    setFormData({
      title: "",
      speaker: "",
      series: "",
      campusId: defaultCampusId || "",
      youtubeUrl: "",
      description: "",
      date: new Date().toISOString().split("T")[0],
      featured: false,
      isPublished: true,
    });
    setIsModalOpen(true);
  }

  function openEdit(s: Sermon) {
    setEditing(s);
    setFormData({
      title: s.title,
      speaker: s.speaker,
      series: s.series || "",
      campusId: s.campusId || "",
      youtubeUrl: s.youtubeUrl || "",
      description: s.description || "",
      date: new Date(s.date).toISOString().split("T")[0],
      featured: s.featured,
      isPublished: s.isPublished,
    });
    setIsModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.title.trim() || !formData.speaker.trim()) {
      alert("El título y predicador son obligatorios.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editing) {
        const res = await updateSermonEntry(editing.id, {
          title: formData.title,
          speaker: formData.speaker,
          series: formData.series || null,
          campusId: formData.campusId || null,
          youtubeUrl: formData.youtubeUrl || null,
          description: formData.description || null,
          date: formData.date,
          featured: formData.featured,
          isPublished: formData.isPublished,
        });
        if (res.success) {
          setSermonsList((prev) =>
            prev.map((item) =>
              item.id === editing.id
                ? {
                    ...item,
                    title: formData.title.trim(),
                    speaker: formData.speaker.trim(),
                    series: formData.series.trim() || null,
                    campusId: formData.campusId || null,
                    youtubeUrl: formData.youtubeUrl.trim() || null,
                    description: formData.description.trim() || null,
                    date: new Date(formData.date),
                    featured: formData.featured,
                    isPublished: formData.isPublished,
                  }
                : item
            )
          );
          setIsModalOpen(false);
        } else {
          alert(res.error || "Error al actualizar.");
        }
      } else {
        const res = await createSermonEntry({
          title: formData.title,
          speaker: formData.speaker,
          series: formData.series || null,
          campusId: formData.campusId || null,
          youtubeUrl: formData.youtubeUrl || null,
          description: formData.description || null,
          date: formData.date,
          featured: formData.featured,
          isPublished: formData.isPublished,
        });
        if (res.success && res.sermon) {
          setSermonsList((prev) => [res.sermon!, ...prev]);
          setIsModalOpen(false);
        } else {
          alert(res.error || "Error al publicar.");
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta prédica de la biblioteca?")) return;
    const res = await deleteSermonEntry(id);
    if (res.success) {
      setSermonsList((prev) => prev.filter((s) => s.id !== id));
    } else {
      alert(res.error || "No se pudo eliminar.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-navy mb-1 flex items-center gap-2.5">
            <Video className="w-7 h-7 text-gold" /> Biblioteca de Prédicas (YouTube)
          </h1>
          <p className="text-gray-500 text-sm">
            Publica predicaciones y series bíblicas con enlace de YouTube para la página pública.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/predicas"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-navy hover:bg-gray-50"
          >
            <ExternalLink className="w-3.5 h-3.5 text-gold-dark" /> Ver en Sitio Público
          </Link>
          {canManage && (
            <Button
              onClick={openCreate}
              className="bg-gold hover:bg-gold-dark text-navy font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Nueva Prédica
            </Button>
          )}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, serie o predicador..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center border border-gray-200/80 bg-white">
          <Video className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="font-bold text-navy text-sm">Aún no hay prédicas publicadas</p>
          <p className="text-xs text-gray-400 mt-1">
            Agrega un enlace de YouTube para que aparezca en la biblioteca pública.
          </p>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => {
            const thumb = getYouTubeThumbnail(s.youtubeUrl);
            return (
              <Card
                key={s.id}
                className="overflow-hidden border border-gray-200/80 bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-video bg-navy flex items-center justify-center">
                    {thumb ? (
                      <img src={thumb} alt={s.title} className="w-full h-full object-cover" />
                    ) : (
                      <Video className="w-10 h-10 text-gold/40" />
                    )}
                    {s.featured && (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-gold text-navy text-[10px] font-black flex items-center gap-1">
                        <Star className="w-3 h-3 fill-navy" /> Destacada
                      </span>
                    )}
                    {!s.isPublished && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-gray-900/80 text-white text-[10px] font-bold">
                        Oculta
                      </span>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    {s.series && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-gold-dark flex items-center gap-1">
                        <Layers className="w-3 h-3" /> {s.series}
                      </p>
                    )}
                    <h3 className="font-bold text-navy text-base line-clamp-2">{s.title}</h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span className="flex items-center gap-1 font-semibold text-navy">
                        <User className="w-3.5 h-3.5 text-gold" /> {s.speaker}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        {new Date(s.date).toLocaleDateString("es-MX")}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400">
                      Campus: {s.campusId ? campusMap.get(s.campusId) || "General" : "General"}
                    </p>
                  </div>
                </div>

                {canManage && (
                  <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-end gap-2">
                    <button
                      onClick={() => openEdit(s)}
                      className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-navy text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button
                      onClick={() => handleDelete(s.id)}
                      className="p-1.5 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-gray-100 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-black text-navy flex items-center gap-2">
                <Video className="w-5 h-5 text-gold" />
                {editing ? "Editar Prédica" : "Publicar Nueva Prédica"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-navy hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Título del Mensaje *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ej. Caminando en Fe"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Predicador *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.speaker}
                    onChange={(e) => setFormData((p) => ({ ...p, speaker: e.target.value }))}
                    placeholder="Ej. Pastor Principal"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Serie (Opcional)
                  </label>
                  <input
                    type="text"
                    value={formData.series}
                    onChange={(e) => setFormData((p) => ({ ...p, series: e.target.value }))}
                    placeholder="Ej. Fundamentos de Fe"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Campus
                  </label>
                  <select
                    value={formData.campusId}
                    onChange={(e) => setFormData((p) => ({ ...p, campusId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="">General / Todos</option>
                    {campusesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        Campus {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Enlace de YouTube
                </label>
                <input
                  type="url"
                  value={formData.youtubeUrl}
                  onChange={(e) => setFormData((p) => ({ ...p, youtubeUrl: e.target.value }))}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Descripción / Resumen
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Breve resumen del mensaje..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.featured}
                    onChange={(e) => setFormData((p) => ({ ...p, featured: e.target.checked }))}
                    className="w-4 h-4 rounded text-gold"
                  />
                  Destacar en la parte superior
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isPublished}
                    onChange={(e) => setFormData((p) => ({ ...p, isPublished: e.target.checked }))}
                    className="w-4 h-4 rounded text-gold"
                  />
                  Publicada en el sitio
                </label>
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-navy hover:bg-navy/90 text-white font-bold"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-gold" /> Guardando...
                    </span>
                  ) : editing ? (
                    "Guardar Cambios"
                  ) : (
                    "Publicar Prédica"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
