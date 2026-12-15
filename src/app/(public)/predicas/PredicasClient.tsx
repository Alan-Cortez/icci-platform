"use client";

import { useState, useMemo } from "react";
import { Play, Search, Calendar, User, MapPin, Layers, X, Video } from "lucide-react";
import { getYouTubeThumbnail, getYouTubeEmbedUrl } from "@/lib/youtube-helpers";
import { cn } from "@/lib/utils";

interface SermonItem {
  id: string;
  campusId: string | null;
  campusName: string;
  title: string;
  slug: string;
  series: string | null;
  description: string | null;
  youtubeUrl: string | null;
  speaker: string;
  date: Date | number;
  image: string | null;
  featured: boolean;
}

interface CampusItem {
  id: string;
  name: string;
}

export function PredicasClient({
  sermons,
  campuses,
}: {
  sermons: SermonItem[];
  campuses: CampusItem[];
}) {
  const [search, setSearch] = useState("");
  const [speakerFilter, setSpeakerFilter] = useState("all");
  const [seriesFilter, setSeriesFilter] = useState("all");
  const [campusFilter, setCampusFilter] = useState("all");
  const [activeSermon, setActiveSermon] = useState<SermonItem | null>(null);

  const speakers = useMemo(() => {
    const set = new Set<string>();
    sermons.forEach((s) => {
      if (s.speaker?.trim()) set.add(s.speaker.trim());
    });
    return Array.from(set).sort();
  }, [sermons]);

  const seriesList = useMemo(() => {
    const set = new Set<string>();
    sermons.forEach((s) => {
      if (s.series?.trim()) set.add(s.series.trim());
    });
    return Array.from(set).sort();
  }, [sermons]);

  const filtered = useMemo(() => {
    return sermons.filter((s) => {
      if (speakerFilter !== "all" && s.speaker !== speakerFilter) return false;
      if (seriesFilter !== "all" && (s.series || "") !== seriesFilter) return false;
      if (campusFilter !== "all" && s.campusId !== campusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          s.title.toLowerCase().includes(q) ||
          s.speaker.toLowerCase().includes(q) ||
          (s.series || "").toLowerCase().includes(q) ||
          (s.description || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [sermons, speakerFilter, seriesFilter, campusFilter, search]);

  const featuredSermon = useMemo(
    () => sermons.find((s) => s.featured) || sermons[0] || null,
    [sermons]
  );

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      {/* Hero Banner */}
      <section className="bg-navy text-white py-14 sm:py-20 px-4">
        <div className="max-w-7xl mx-auto text-center space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold">
            Iglesias Comunidad de Cristo Internacional
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Biblioteca de Prédicas y Series
          </h1>
          <p className="text-sm sm:text-base text-white/75 max-w-2xl mx-auto">
            Revive los mensajes de fe, series bíblicas y enseñanzas de nuestros pastores y campus.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Featured Sermon */}
        {featuredSermon && (
          <div className="bg-white rounded-3xl border border-gray-200/80 shadow-sm overflow-hidden grid lg:grid-cols-2">
            <div
              onClick={() => featuredSermon.youtubeUrl && setActiveSermon(featuredSermon)}
              className={cn(
                "relative min-h-[240px] sm:min-h-[320px] bg-navy flex items-center justify-center overflow-hidden group",
                featuredSermon.youtubeUrl ? "cursor-pointer" : ""
              )}
            >
              {getYouTubeThumbnail(featuredSermon.youtubeUrl) || featuredSermon.image ? (
                <img
                  src={getYouTubeThumbnail(featuredSermon.youtubeUrl) || featuredSermon.image || ""}
                  alt={featuredSermon.title}
                  className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <Video className="w-16 h-16 text-gold/40" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              {featuredSermon.youtubeUrl && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-gold text-navy flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                    <Play className="w-7 h-7 fill-navy ml-0.5" />
                  </div>
                </div>
              )}
              <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-gold text-navy text-[11px] font-black uppercase tracking-wider">
                Mensaje Destacado
              </span>
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-center space-y-4">
              {featuredSermon.series && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-dark">
                  <Layers className="w-3.5 h-3.5" /> Serie: {featuredSermon.series}
                </span>
              )}
              <h2 className="text-2xl sm:text-3xl font-black text-navy leading-tight">
                {featuredSermon.title}
              </h2>
              {featuredSermon.description && (
                <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
                  {featuredSermon.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 font-medium pt-1">
                <span className="flex items-center gap-1.5">
                  <User className="w-4 h-4 text-gold" /> {featuredSermon.speaker}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-gold" /> {featuredSermon.campusName}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-gold" />
                  {new Date(featuredSermon.date).toLocaleDateString("es-MX", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              </div>
              {featuredSermon.youtubeUrl && (
                <div className="pt-2">
                  <button
                    onClick={() => setActiveSermon(featuredSermon)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy/90 transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 text-gold fill-gold" /> Ver Prédica Ahora
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título, tema o predicador..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
            />
          </div>

          <select
            value={speakerFilter}
            onChange={(e) => setSpeakerFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gold/50"
          >
            <option value="all">Todos los Predicadores</option>
            {speakers.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          <select
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gold/50"
          >
            <option value="all">Todas las Series</option>
            {seriesList.map((sr) => (
              <option key={sr} value={sr}>
                {sr}
              </option>
            ))}
          </select>

          <select
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gold/50"
          >
            <option value="all">Todos los Campus</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                Campus {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-200/80">
            <Video className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="font-bold text-navy">No hay predicaciones disponibles con estos filtros</p>
            <p className="text-xs text-gray-500 mt-1">
              Prueba limpiando los filtros o vuelve pronto para nuevos mensajes.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((s) => {
              const thumb = getYouTubeThumbnail(s.youtubeUrl) || s.image;
              return (
                <div
                  key={s.id}
                  onClick={() => s.youtubeUrl && setActiveSermon(s)}
                  className={cn(
                    "bg-white rounded-3xl border border-gray-200/80 shadow-xs overflow-hidden flex flex-col justify-between group hover:shadow-md transition-all",
                    s.youtubeUrl ? "cursor-pointer" : ""
                  )}
                >
                  <div>
                    <div className="relative aspect-video bg-navy overflow-hidden flex items-center justify-center">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={s.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Video className="w-10 h-10 text-gold/40" />
                      )}
                      {s.youtubeUrl && (
                        <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-gold/95 text-navy flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                            <Play className="w-5 h-5 fill-navy ml-0.5" />
                          </div>
                        </div>
                      )}
                      {s.series && (
                        <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-navy/85 text-gold text-[10px] font-bold uppercase tracking-wider">
                          {s.series}
                        </span>
                      )}
                    </div>

                    <div className="p-5 space-y-2">
                      <h3 className="text-lg font-bold text-navy leading-snug line-clamp-2">
                        {s.title}
                      </h3>
                      {s.description && (
                        <p className="text-xs text-gray-500 line-clamp-2">{s.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-4 pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 font-medium">
                    <span className="flex items-center gap-1 text-navy font-bold">
                      <User className="w-3.5 h-3.5 text-gold" /> {s.speaker}
                    </span>
                    <div className="flex items-center gap-2">
                      <span>{s.campusName}</span>
                      <span>•</span>
                      <span>
                        {new Date(s.date).toLocaleDateString("es-MX", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Video Player Modal */}
      {activeSermon && getYouTubeEmbedUrl(activeSermon.youtubeUrl) && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveSermon(null)}
        >
          <div
            className="bg-navy rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 text-white">
              <div className="min-w-0 pr-4">
                <h3 className="font-bold text-base truncate">{activeSermon.title}</h3>
                <p className="text-xs text-white/65 truncate">
                  {activeSermon.speaker} • {activeSermon.campusName}
                </p>
              </div>
              <button
                onClick={() => setActiveSermon(null)}
                className="p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={getYouTubeEmbedUrl(activeSermon.youtubeUrl)!}
                title={activeSermon.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
