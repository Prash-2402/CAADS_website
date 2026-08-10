"use client";

import { useState } from "react";
import { FileSpreadsheet, Download, X, Users, Award, Database } from "lucide-react";

interface ExportExcelModalProps {
  eventId: string;
}

export function ExportExcelModal({ eventId }: ExportExcelModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gold text-bg font-bold text-sm hover:bg-gold-bright transition-all shadow-md active:scale-95"
      >
        <FileSpreadsheet size={18} />
        <span>Export to Excel</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 md:p-8 max-w-lg w-full space-y-6 relative shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border-gold/30 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-gold/10 text-gold border border-gold/30">
                  <FileSpreadsheet size={22} />
                </div>
                <div>
                  <h3 className="font-display font-bold text-xl text-ivory">Export Attendance Report</h3>
                  <p className="font-body text-xs text-muted">Select the dataset scope to export as an .xlsx file.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-muted hover:text-ivory transition-colors p-1 rounded-lg hover:bg-gold/10"
              >
                <X size={20} />
              </button>
            </div>

            {/* Export Options Grid */}
            <div className="space-y-3">
              {/* Full Export */}
              <a
                href={`/api/export?event_id=${eventId}&scope=full`}
                onClick={() => setIsOpen(false)}
                className="flex items-start gap-4 p-4 rounded-xl border border-border-gold/40 bg-bg hover:border-gold hover:bg-gold/5 transition-all group"
              >
                <div className="p-3 rounded-xl bg-gold/15 text-gold group-hover:bg-gold group-hover:text-bg transition-colors shrink-0">
                  <Database size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-display font-bold text-ivory text-base group-hover:text-gold transition-colors flex items-center justify-between">
                    <span>Full Attendance Export</span>
                    <Download size={16} className="text-gold" />
                  </h4>
                  <p className="font-body text-xs text-muted mt-1 leading-relaxed">
                    Includes 3 separate worksheets: All Students, Yellow Forms, and Assigned Volunteer Duty logs.
                  </p>
                </div>
              </a>

              {/* Students Only Export */}
              <a
                href={`/api/export?event_id=${eventId}&scope=students`}
                onClick={() => setIsOpen(false)}
                className="flex items-start gap-4 p-4 rounded-xl border border-border-gold/40 bg-bg hover:border-gold hover:bg-gold/5 transition-all group"
              >
                <div className="p-3 rounded-xl bg-blue-500/15 text-blue-400 group-hover:bg-blue-500 group-hover:text-white transition-colors shrink-0">
                  <Users size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-display font-bold text-ivory text-base group-hover:text-gold transition-colors flex items-center justify-between">
                    <span>Students Only Export</span>
                    <Download size={16} className="text-blue-400" />
                  </h4>
                  <p className="font-body text-xs text-muted mt-1 leading-relaxed">
                    Filters out event volunteers. Contains student registrations, self-QR check-ins, periods, and student yellow forms.
                  </p>
                </div>
              </a>

              {/* Volunteers Only Export */}
              <a
                href={`/api/export?event_id=${eventId}&scope=volunteers`}
                onClick={() => setIsOpen(false)}
                className="flex items-start gap-4 p-4 rounded-xl border border-border-gold/40 bg-bg hover:border-gold hover:bg-gold/5 transition-all group"
              >
                <div className="p-3 rounded-xl bg-purple-500/15 text-purple-400 group-hover:bg-purple-500 group-hover:text-white transition-colors shrink-0">
                  <Award size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-display font-bold text-ivory text-base group-hover:text-gold transition-colors flex items-center justify-between">
                    <span>Volunteers Only Export</span>
                    <Download size={16} className="text-purple-400" />
                  </h4>
                  <p className="font-body text-xs text-muted mt-1 leading-relaxed">
                    Contains assigned event volunteers, assigned duty roles, expected duration, and duty attendance status.
                  </p>
                </div>
              </a>
            </div>

            {/* Footer */}
            <div className="pt-2 border-t border-border-gold/20 flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-4 py-2 rounded-xl bg-bg border border-border-gold/30 text-ivory text-xs font-semibold hover:bg-gold/10 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
