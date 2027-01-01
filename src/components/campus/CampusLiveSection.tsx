"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Play,
  ExternalLink,
  Heart,
} from "lucide-react";
import type { YoutubeLiveStatus, YoutubeStreamItem } from "@/lib/youtube";

interface CampusLiveSectionProps {
  initialStatus: YoutubeLiveStatus;
}

export function CampusLiveSection({ initialStatus }: CampusLiveSectionProps) {
  const [status, setStatus] = useState<YoutubeLiveStatus>(initialStatus);

  // Active latest video (defaults to latest broadcast from @icctv-101/streams)
  const defaultVideo: YoutubeStreamItem = status.latestVideo ||
    status.recentStreams?.[0] || {
      videoId: "FGd6mF5Qm-A",
      title: "Cielos abiertos",
      subtitle: "Última reunión transmitida",
      url: "https://www.youtube.com/watch?v=FGd6mF5Qm-A",
    };

  // Poll API route every 60 seconds to detect when a broadcast starts
  useEffect(() => {
    let mounted = true;

    async function checkLive() {
      try {
        const res = await fetch("/api/youtube-live", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as YoutubeLiveStatus;
          if (mounted) {
            setStatus(data);
          }
        }
      } catch {
        // Silently keep current status on fetch error
      }
    }

    const intervalId = setInterval(checkLive, 60000);
    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, []);

  const isLive = status.isLive;
  const liveVideoId = status.videoId;
  const primaryVideoUrl = isLive && liveVideoId
    ? `https://www.youtube.com/watch?v=${liveVideoId}`
    : defaultVideo.url;

  const streams =
    status.recentStreams && status.recentStreams.length > 0
      ? status.recentStreams
      : [defaultVideo];

  return (
    <section id="transmision" className="mt-20 scroll-mt-24 relative">
      {/* Anchor invisible para compatibilidad con enlaces anteriores */}
      <span id="campus-online" className="absolute -top-24 pointer-events-none" />

      <div className="relative rounded-3xl overflow-hidden bg-navy text-white shadow-2xl border-2 border-red-500/40">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(239,68,68,0.15),transparent_50%)] pointer-events-none" />

        <div className="p-6 sm:p-10 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            {isLive ? (
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-black tracking-widest uppercase bg-red-600 text-white shadow-lg shadow-red-600/30">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
                </span>
                AHORA EN VIVO · ICCTV
              </div>
            ) : (
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-black tracking-widest uppercase bg-red-600 text-white shadow-lg shadow-red-600/30">
                <span className="relative flex h-2.5 w-2.5 rounded-full bg-white" />
                ICCTV · YOUTUBE
              </div>
            )}

            <span className="text-white/60 text-xs font-medium">
              Transmisión oficial de Iglesia Comunidad de Cristo Internacional
            </span>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Imagen oficial estática de transmisión */}
            <div className="lg:col-span-8">
              <div className="aspect-video w-full rounded-2xl bg-black overflow-hidden shadow-2xl border border-white/10 relative">
                <img
                  src="/images/icci-en-vivo-banner.jpg"
                  alt="ICCI Estamos en Vivo - @icctv-101"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Controles e información del servicio */}
            <div className="lg:col-span-4 space-y-6">
              <div>
                <h3 className="font-display text-2xl sm:text-3xl text-white font-bold leading-tight">
                  Transmisión <span className="text-gold">en Vivo</span>
                </h3>
                <p className="text-white/70 text-sm mt-3 leading-relaxed">
                  Acompáñanos en la alabanza, la Palabra y el tiempo de oración comunitaria. ¡Sé parte de lo que Dios está haciendo hoy!
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <a
                  href={primaryVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-6 py-3.5 rounded-full transition-all shadow-md hover:shadow-xl"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {isLive ? "Abrir en YouTube (Chat en vivo)" : "Ver Última Prédica en YouTube"}
                  <ExternalLink className="w-3.5 h-3.5 ml-1 opacity-70" />
                </a>

                <div>
                  <Link
                    href="/oracion"
                    className="w-full inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-4 py-3 rounded-full transition-colors border border-white/10"
                  >
                    <Heart className="w-3.5 h-3.5 text-gold" />
                    Pedir oración
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Predicaciones pasadas debajo del reproductor */}
          {streams.length > 0 && (
            <div className="mt-8 pt-6 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-gold">
                  Predicaciones y reuniones pasadas
                </p>
                <Link
                  href="/predicas"
                  className="text-xs font-bold text-white/80 hover:text-gold transition-colors"
                >
                  Ver biblioteca completa →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {streams.slice(0, 4).map((s) => (
                  <a
                    key={s.videoId}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 overflow-hidden transition-all flex flex-col"
                  >
                    <div className="relative aspect-video bg-black overflow-hidden">
                      <img
                        src={`https://img.youtube.com/vi/${s.videoId}/hqdefault.jpg`}
                        alt={s.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <div className="w-9 h-9 rounded-full bg-gold/90 text-navy flex items-center justify-center shadow">
                          <Play className="w-4 h-4 fill-navy ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-bold text-white line-clamp-2 group-hover:text-gold transition-colors">
                        {s.title}
                      </p>
                      {s.subtitle && (
                        <p className="text-[10px] text-white/50 mt-1 truncate">{s.subtitle}</p>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
