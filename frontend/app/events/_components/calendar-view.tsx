"use client";

import { useState } from "react";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  isSameMonth,
  isSameDay,
  addDays,
  parseISO,
} from "date-fns";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, MapPin, Clock, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import { PosterImage } from "@/components/ui/poster-image";
import { cn } from "@/lib/utils";
import type { EventPublic } from "@/types/database";

type CalendarViewProps = {
  events: EventPublic[];
};

export function CalendarView({ events }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const onDateClick = (day: Date) => {
    setSelectedDate(isSameDay(day, selectedDate || 0) ? null : day);
  };

  // Generate calendar days
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const dateFormat = "d";
  const rows = [];
  let days = [];
  let day = startDate;
  let formattedDate = "";

  while (day <= endDate) {
    for (let i = 0; i < 7; i++) {
      formattedDate = format(day, dateFormat);
      const cloneDay = day;
      
      // Find events for this day
      const dayEvents = events.filter((e) => 
        isSameDay(parseISO(e.date), cloneDay)
      );

      days.push(
        <div
          key={day.toISOString()}
          className={cn(
            "relative min-h-[110px] border border-border-gold/30 p-2 transition-all cursor-pointer group overflow-hidden",
            !isSameMonth(day, monthStart)
              ? "bg-bg-secondary text-muted/30"
              : isSameDay(day, selectedDate || 0)
              ? "ring-2 ring-gold"
              : "hover:bg-bg-secondary/80"
          )}
          onClick={() => onDateClick(cloneDay)}
        >
          {/* Prominent Poster Photo background */}
          {dayEvents.length > 0 && dayEvents[0]?.poster_url ? (
            <div className="absolute inset-0 z-0 overflow-hidden group-hover:scale-105 transition-transform duration-300">
              <PosterImage
                src={dayEvents[0].poster_url}
                alt={dayEvents[0].title}
                fill
                className="object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                sizes="(max-width: 768px) 120px, 200px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30" />
            </div>
          ) : dayEvents.length > 0 ? (
            /* Simple gold indicator dot for events without a photo */
            <div className="absolute bottom-2 right-2 z-10">
              <span className="block w-2.5 h-2.5 rounded-full bg-gold shadow-sm" />
            </div>
          ) : null}

          {/* Date Number Badge */}
          <span
            className={cn(
              "relative z-10 font-mono text-xs font-semibold inline-flex items-center justify-center w-7 h-7 rounded-full transition-colors shadow-sm",
              isSameDay(day, selectedDate || 0)
                ? "bg-gold text-bg font-bold"
                : isSameMonth(day, monthStart)
                ? dayEvents.length > 0 && dayEvents[0]?.poster_url
                  ? "bg-black/60 text-ivory backdrop-blur-xs border border-white/20"
                  : "text-ivory"
                : "text-transparent"
            )}
          >
            {formattedDate}
          </span>
        </div>
      );
      day = addDays(day, 1);
    }
    
    // Add row + inline expansion if a date in this row is selected
    const rowDays = [...days]; // copy array
    const hasSelectedInRow = selectedDate && rowDays.some(d => d.key === selectedDate.toISOString());
    
    rows.push(
      <div key={`row-${day.toISOString()}`} className="flex flex-col">
        <div className="grid grid-cols-7">
          {rowDays}
        </div>
        
        {/* Inline Expansion Panel */}
        {hasSelectedInRow && (
          <div className="col-span-7 bg-bg border-y border-gold/30 p-6 shadow-inner animate-fade-in-up">
            <h3 className="font-display text-xl font-bold text-ivory mb-6 flex items-center gap-2">
              <CalendarIcon className="text-gold" size={20} />
              Events on {format(selectedDate, "MMMM d, yyyy")}
            </h3>
            
            {(() => {
              const selectedEvents = events.filter((e) => 
                isSameDay(parseISO(e.date), selectedDate)
              );
              
              if (selectedEvents.length === 0) {
                return <p className="text-muted font-body">No events scheduled for this day.</p>;
              }
              
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {selectedEvents.map((evt) => (
                    <div key={evt.id} className="bg-bg-secondary border border-border-gold rounded-xl overflow-hidden hover:border-gold transition-colors flex flex-col sm:flex-row">
                      {evt.poster_url && (
                        <div className="relative w-full sm:w-44 h-48 sm:h-auto shrink-0 bg-gold/10 border-b sm:border-b-0 sm:border-r border-border-gold/30">
                          <PosterImage
                            src={evt.poster_url}
                            alt={evt.title}
                            fill
                            className="object-cover"
                            sizes="(max-width: 640px) 100vw, 176px"
                          />
                        </div>
                      )}
                      
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="font-display font-semibold text-lg text-ivory mb-2 line-clamp-1">{evt.title}</h4>
                          
                          <div className="space-y-1.5 mb-3">
                            <div className="flex items-center gap-2 text-sm text-muted">
                              <Clock size={14} className="text-gold shrink-0" />
                              <span>{evt.time ? evt.time.substring(0, 5) : "TBD"}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted">
                              <MapPin size={14} className="text-gold shrink-0" />
                              <span className="truncate">{evt.venue || "TBD"}</span>
                            </div>
                          </div>
                          
                          <p className="font-body text-xs text-muted line-clamp-2 mb-4">
                            {evt.description || "No description provided."}
                          </p>
                        </div>
                        
                        <Link 
                          href={`/events/${evt.id}`}
                          className="inline-flex items-center justify-center w-full px-4 py-2 bg-gold/10 text-gold text-xs font-semibold rounded-lg hover:bg-gold hover:text-bg transition-colors"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    );
    days = [];
  }

  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] // weeks start on Monday (weekStartsOn: 1);

  return (
    <div className="w-full">
      {/* Calendar Header */}
      <div className="flex items-center justify-between p-6 bg-bg border-b border-border-gold/50">
        <h2 className="font-display text-2xl font-bold text-ivory">
          {format(currentMonth, "MMMM yyyy")}
        </h2>
        <div className="flex gap-2">
          <button 
            onClick={prevMonth}
            aria-label="Previous month"
            className="p-2 rounded-lg bg-bg-secondary border border-border-gold text-ivory hover:text-gold hover:border-gold transition-colors"
          >
            <ChevronLeft size={20} />
          </button>
          <button 
            onClick={nextMonth}
            aria-label="Next month"
            className="p-2 rounded-lg bg-bg-secondary border border-border-gold text-ivory hover:text-gold hover:border-gold transition-colors"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      
      {/* Days of week */}
      <div className="grid grid-cols-7 bg-bg-secondary border-b border-border-gold/30">
        {daysOfWeek.map((day) => (
          <div key={day} className="py-3 text-center font-mono text-xs font-semibold text-muted uppercase tracking-wider">
            {day}
          </div>
        ))}
      </div>
      
      {/* Calendar Grid */}
      <div className="flex flex-col">
        {rows}
      </div>
    </div>
  );
}
