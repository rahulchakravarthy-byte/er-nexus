
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Users, BedDouble, Stethoscope, AlertTriangle,
  Clock3, CheckCircle2, RefreshCw, ClipboardList, Building2,
  UserRound, CalendarDays, ChevronLeft, ChevronRight, Download,
  TrendingUp, FileSpreadsheet, CalendarRange, History,
  Search, Filter, X, ShieldAlert, LayoutDashboard,
  UserPlus, CalendarCheck, BarChart3, ArrowUpRight,
} from "lucide-react";

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
  LineChart, Line,
} from "recharts";

/* =========================================================
   CONFIGURATION
========================================================= */

const STORAGE_KEYS = {
  patients: "er-nexus-patients",
  triage: "er-nexus-triage",
  beds: "er-nexus-beds",
  staff: "er-nexus-staff",
  activity: "er-nexus-activity-log",
  snapshots: "er-nexus-daily-snapshots",
};

const COLORS = {
  teal: "#0D9488",
  blue: "#3B82F6",
  red: "#EF4444",
  orange: "#F97316",
  amber: "#F59E0B",
  green: "#10B981",
  purple: "#8B5CF6",
  slate: "#94A3B8",
};

const PRIORITY_COLORS = {
  Critical: COLORS.red,
  High: COLORS.orange,
  Medium: COLORS.amber,
  Low: COLORS.green,
};

const BED_COLORS = {
  Available: COLORS.green,
  Occupied: COLORS.teal,
  Reserved: COLORS.blue,
  Cleaning: COLORS.amber,
  Maintenance: COLORS.red,
};

const EVENT_CATEGORIES = {
  patient: { label: "Patients", color: COLORS.blue },
  triage: { label: "Triage", color: COLORS.orange },
  bed: { label: "Beds", color: COLORS.teal },
  staff: { label: "Staff", color: COLORS.purple },
  other: { label: "Other", color: COLORS.slate },
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white";

/* =========================================================
   DATA HELPERS
========================================================= */

function readStorage(key) {
  try {
    const value = localStorage.getItem(key);
    if (!value) return [];
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readAllData() {
  return {
    patients: readStorage(STORAGE_KEYS.patients),
    triage: readStorage(STORAGE_KEYS.triage),
    beds: readStorage(STORAGE_KEYS.beds),
    staff: readStorage(STORAGE_KEYS.staff),
    activity: readStorage(STORAGE_KEYS.activity),
    snapshots: readStorage(STORAGE_KEYS.snapshots),
  };
}

function getLocalDate(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value, options = {}) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const [year, month, day] = String(value).split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      ...options,
    });
  }

  const date = parseDate(value);
  if (!date) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...options,
  });
}

function formatTime(value) {
  const date = parseDate(value);
  if (!date) return "Time unavailable";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPercentage(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

function getCount(items, callback) {
  return items.filter(callback).length;
}

function getEventDate(event) {
  if (event.timestamp) {
    const date = parseDate(event.timestamp);
    if (date) return getLocalDate(date);
  }

  if (event.date) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(event.date))) {
      return String(event.date);
    }

    const date = parseDate(event.date);
    if (date) return getLocalDate(date);
  }

  return null;
}

function getEventCategory(event) {
  const type = String(event.type || "").toUpperCase();
  const entity = String(event.entityType || "").toLowerCase();

  if (
    entity === "patient" ||
    type.includes("PATIENT") ||
    type.includes("ADMISSION") ||
    type.includes("DISCHARGE")
  ) return "patient";

  if (entity === "triage" || type.includes("TRIAGE")) return "triage";
  if (entity === "bed" || type.includes("BED_")) return "bed";
  if (entity === "staff" || type.includes("STAFF")) return "staff";

  return "other";
}

function getEventLabel(event) {
  if (typeof event.description === "string" && event.description) {
    return event.description;
  }

  return String(event.type || "Activity")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getEventDateFromSnapshot(snapshot) {
  return snapshot?.date || snapshot?.day || snapshot?.createdAt || null;
}

function getSnapshotForDate(snapshots, date) {
  return snapshots.find((snapshot) => {
    const value = getEventDateFromSnapshot(snapshot);
    if (!value) return false;

    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
      return String(value) === date;
    }

    const parsed = parseDate(value);
    return parsed ? getLocalDate(parsed) === date : false;
  });
}

function getSnapshotMetric(snapshot, key, fallbackKeys = []) {
  if (!snapshot) return "—";

  const candidates = [
    snapshot[key],
    snapshot.counts?.[key],
    ...fallbackKeys.map((fallback) => snapshot[fallback]),
  ];

  const value = candidates.find((item) => item !== undefined && item !== null);

  if (value === undefined) return "—";
  if (typeof value === "number" || typeof value === "string") return value;
  if (Array.isArray(value)) return value.length;

  if (typeof value === "object") {
    if (value.total !== undefined) return value.total;
    if (value.count !== undefined) return value.count;
    if (value.totalCount !== undefined) return value.totalCount;
  }

  return "—";
}

function getCalendarCells(year, month) {
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < offset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  return cells;
}

function downloadCSV(filename, rows) {
  if (!rows.length) {
    window.alert("There is no data to export for this selection.");
    return;
  }

  const headers = Object.keys(rows[0]);
  const escapeCSV = (value) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCSV(row[header])).join(",")
    ),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/* =========================================================
   REUSABLE COMPONENTS
========================================================= */

function Panel({ title, description, icon: Icon, children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#142630] ${className}`}>
      {(title || Icon) && (
        <div className="mb-5 flex items-start gap-3">
          {Icon && (
            <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Icon size={17} />
            </div>
          )}
          <div>
            {title && (
              <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}

function SectionHeading({ title, description, icon: Icon }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400">
        <Icon size={19} />
      </div>
      <div>
        <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
    </div>
  );
}

function MetricCard({ title, value, description, icon: Icon, color }) {
  const styles = {
    teal: "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400",
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    red: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
    purple: "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-[#142630] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <h3 className="mt-2 font-heading text-3xl font-extrabold text-slate-900 dark:text-white">
            {value}
          </h3>
        </div>
        <div className={`rounded-xl p-3 ${styles[color] || styles.teal}`}>
          <Icon size={20} />
        </div>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">{description}</p>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="flex min-h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center dark:border-slate-700">
      <Activity size={26} className="text-slate-400" />
      <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
        No data available
      </p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
        {message}
      </p>
    </div>
  );
}

function ProgressRow({ label, value, total, color }) {
  const percentage = getPercentage(value, total);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
          {label}
        </span>
        <span className="shrink-0 text-xs font-bold text-slate-800 dark:text-white">
          {value} <span className="ml-1 text-slate-400">{percentage}%</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${percentage}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function EventRow({ event }) {
  const category = getEventCategory(event);
  const config = EVENT_CATEGORIES[category];

  const icons = {
    patient: UserPlus,
    triage: AlertTriangle,
    bed: BedDouble,
    staff: Stethoscope,
    other: Activity,
  };

  const Icon = icons[category];

  const details =
    event.details &&
    typeof event.details === "object" &&
    !Array.isArray(event.details)
      ? Object.entries(event.details)
          .filter(([, value]) =>
            value !== null &&
            value !== undefined &&
            typeof value !== "object"
          )
          .slice(0, 3)
          .map(([key, value]) => `${key}: ${value}`)
          .join(" · ")
      : "";

  return (
    <div className="flex items-start gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800/50">
      <div
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{
          backgroundColor: `${config.color}18`,
          color: config.color,
        }}
      >
        <Icon size={16} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-white">
            {getEventLabel(event)}
          </p>
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase"
            style={{
              backgroundColor: `${config.color}15`,
              color: config.color,
            }}
          >
            {config.label}
          </span>
        </div>

        <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
          {event.entityName || event.patientName || event.entityId || config.label}
        </p>

        {details && (
          <p className="mt-1 break-words text-[11px] text-slate-400">
            {details}
          </p>
        )}
      </div>

      <span className="shrink-0 pt-1 text-[11px] text-slate-400">
        {formatTime(event.timestamp)}
      </span>
    </div>
  );
}

function CalendarPanel({
  year,
  month,
  selectedDate,
  onSelectDate,
  onPrevious,
  onNext,
  onToday,
  activityByDate,
  snapshotDates,
}) {
  const cells = getCalendarCells(year, month);
  const today = getLocalDate();

  const monthLabel = new Date(year, month, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  return (
    <Panel>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
            Activity calendar
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Select a date to view its history.
          </p>
        </div>
        <button
          type="button"
          onClick={onToday}
          className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
        >
          Today
        </button>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
        <button type="button" onClick={onPrevious} aria-label="Previous month" className="rounded-lg p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-700">
          <ChevronLeft size={19} />
        </button>
        <span className="text-sm font-bold text-slate-800 dark:text-white">
          {monthLabel}
        </span>
        <button type="button" onClick={onNext} aria-label="Next month" className="rounded-lg p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-700">
          <ChevronRight size={19} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} className="py-2 text-center text-[10px] font-bold text-slate-400">
            {day}
          </div>
        ))}

        {cells.map((day, index) => {
          if (!day) {
            return <div key={`empty-${index}`} className="min-h-[45px]" />;
          }

          const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const eventCount = activityByDate[date]?.length || 0;
          const hasSnapshot = snapshotDates.has(date);
          const hasHistory = eventCount > 0 || hasSnapshot;
          const isSelected = selectedDate === date;
          const isToday = today === date;

          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelectDate(date)}
              aria-pressed={isSelected}
              className={`relative flex min-h-[45px] flex-col items-center justify-center rounded-xl border text-sm transition ${
                isSelected
                  ? "border-teal-600 bg-teal-700 text-white shadow-md"
                  : isToday
                    ? "border-teal-300 bg-teal-50 font-bold text-teal-800 dark:border-teal-700 dark:bg-teal-900/30 dark:text-teal-200"
                    : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <span className="font-semibold">{day}</span>
              {hasHistory && (
                <span className={`mt-1 h-1.5 w-1.5 rounded-full ${isSelected ? "bg-white" : "bg-teal-500"}`} />
              )}
              {eventCount > 0 && (
                <span className={`absolute right-1 top-1 hidden text-[9px] sm:block ${isSelected ? "text-teal-100" : "text-slate-400"}`}>
                  {eventCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-teal-500" /> Recorded activity
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full border border-teal-400" /> Today
        </span>
      </div>
    </Panel>
  );
}

/* =========================================================
   MAIN PAGE
========================================================= */

function Analytics() {
  const [data, setData] = useState(readAllData);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const today = getLocalDate();

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());

  const [rangeStart, setRangeStart] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 6);
    return getLocalDate(date);
  });
  const [rangeEnd, setRangeEnd] = useState(today);

  const [eventFilter, setEventFilter] = useState("All");
  const [eventSearch, setEventSearch] = useState("");
  const [showAllEvents, setShowAllEvents] = useState(false);

  const refreshData = useCallback(() => {
    setData(readAllData());
    setLastUpdated(new Date());
  }, []);

  useEffect(() => {
    const refresh = () => refreshData();

    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("er-nexus-data-updated", refresh);
    window.addEventListener("er-nexus-activity-updated", refresh);

    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("er-nexus-data-updated", refresh);
      window.removeEventListener("er-nexus-activity-updated", refresh);
    };
  }, [refreshData]);

  /* -------------------- HISTORICAL DATA -------------------- */

  const activityByDate = useMemo(() => {
    const result = {};

    data.activity.forEach((event) => {
      const date = getEventDate(event);
      if (!date) return;

      if (!result[date]) result[date] = [];
      result[date].push(event);
    });

    Object.values(result).forEach((events) => {
      events.sort(
        (a, b) =>
          new Date(b.timestamp || 0).getTime() -
          new Date(a.timestamp || 0).getTime()
      );
    });

    return result;
  }, [data.activity]);

  const snapshotDates = useMemo(() => {
    const dates = new Set();

    data.snapshots.forEach((snapshot) => {
      const value = getEventDateFromSnapshot(snapshot);
      if (!value) return;

      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
        ? String(value)
        : parseDate(value)
          ? getLocalDate(parseDate(value))
          : null;

      if (date) dates.add(date);
    });

    return dates;
  }, [data.snapshots]);

  const selectedEvents = activityByDate[selectedDate] || [];

  const selectedSnapshot = useMemo(
    () => getSnapshotForDate(data.snapshots, selectedDate),
    [data.snapshots, selectedDate]
  );

  const selectedEventCounts = useMemo(() => {
    const counts = {
      patient: 0,
      triage: 0,
      bed: 0,
      staff: 0,
      other: 0,
    };

    selectedEvents.forEach((event) => {
      counts[getEventCategory(event)]++;
    });

    return counts;
  }, [selectedEvents]);

  const filteredSelectedEvents = useMemo(() => {
    const query = eventSearch.trim().toLowerCase();

    return selectedEvents.filter((event) => {
      const category = getEventCategory(event);
      const matchesCategory = eventFilter === "All" || category === eventFilter;

      const searchable = [
        event.description,
        event.type,
        event.entityName,
        event.entityId,
        event.patientName,
        event.patientId,
      ]
        .filter((value) => typeof value === "string" || typeof value === "number")
        .join(" ")
        .toLowerCase();

      return matchesCategory && (!query || searchable.includes(query));
    });
  }, [selectedEvents, eventFilter, eventSearch]);

  const rangeEvents = useMemo(() => {
    if (!rangeStart || !rangeEnd || rangeStart > rangeEnd) return [];

    return data.activity.filter((event) => {
      const date = getEventDate(event);
      return date && date >= rangeStart && date <= rangeEnd;
    });
  }, [data.activity, rangeStart, rangeEnd]);

  const rangeSummary = useMemo(() => {
    const summary = {
      total: rangeEvents.length,
      patient: 0,
      triage: 0,
      bed: 0,
      staff: 0,
      other: 0,
    };

    rangeEvents.forEach((event) => {
      summary[getEventCategory(event)]++;
    });

    return summary;
  }, [rangeEvents]);

  /* -------------------- CURRENT METRICS -------------------- */

  const analytics = useMemo(() => {
    const { patients, triage, beds, staff } = data;

    const criticalCases = getCount(
      triage,
      (item) =>
        String(item.priority || "").toLowerCase() === "critical" &&
        String(item.status || "").toLowerCase() !== "completed"
    );

    const waitingCases = getCount(
      triage,
      (item) => String(item.status || "").toLowerCase() === "waiting"
    );

    const completedCases = getCount(
      triage,
      (item) => String(item.status || "").toLowerCase() === "completed"
    );

    const inProgressCases = getCount(
      triage,
      (item) => String(item.status || "").toLowerCase() === "in progress"
    );

    const bedStatuses = [
      "Available", "Occupied", "Reserved", "Cleaning", "Maintenance",
    ];

    const bedData = bedStatuses.map((status) => ({
      name: status,
      value: getCount(beds, (bed) => bed.status === status),
      color: BED_COLORS[status],
    }));

    const occupiedBeds = getCount(beds, (bed) => bed.status === "Occupied");
    const availableBeds = getCount(beds, (bed) => bed.status === "Available");
    const reservedBeds = getCount(beds, (bed) => bed.status === "Reserved");
    const cleaningBeds = getCount(beds, (bed) => bed.status === "Cleaning");
    const maintenanceBeds = getCount(beds, (bed) => bed.status === "Maintenance");

    const doctors = staff.filter((member) =>
      ["doctor", "surgeon"].includes(String(member.role || "").toLowerCase())
    );

    const nurses = staff.filter(
      (member) => String(member.role || "").toLowerCase() === "nurse"
    );

    const onDutyStaff = getCount(staff, (member) =>
      ["available", "on duty", "on-duty"].includes(
        String(member.availability || "").toLowerCase()
      )
    );

    const priorityData = ["Critical", "High", "Medium", "Low"].map((priority) => ({
      name: priority,
      value: getCount(
        triage,
        (item) => String(item.priority || "").toLowerCase() === priority.toLowerCase()
      ),
    }));

    const statusData = [
      { name: "Waiting", value: waitingCases, color: COLORS.amber },
      { name: "In Progress", value: inProgressCases, color: COLORS.blue },
      { name: "Completed", value: completedCases, color: COLORS.green },
    ];

    const departmentCounts = {};
    patients.forEach((patient) => {
      const department = patient.department || "Unassigned";
      departmentCounts[department] = (departmentCounts[department] || 0) + 1;
    });

    const departmentData = Object.entries(departmentCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const staffCounts = {};
    staff.forEach((member) => {
      const role = member.role || "Unassigned";
      staffCounts[role] = (staffCounts[role] || 0) + 1;
    });

    const staffData = Object.entries(staffCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const patientStatuses = patients.reduce((result, patient) => {
      const status = patient.status || "Unspecified";
      result[status] = (result[status] || 0) + 1;
      return result;
    }, {});

    const staffAvailability = staff.reduce((result, member) => {
      const status = member.availability || "Unspecified";
      result[status] = (result[status] || 0) + 1;
      return result;
    }, {});

    return {
      criticalCases,
      waitingCases,
      completedCases,
      inProgressCases,
      occupiedBeds,
      availableBeds,
      reservedBeds,
      cleaningBeds,
      maintenanceBeds,
      doctors: doctors.length,
      nurses: nurses.length,
      onDutyStaff,
      bedTotal: beds.length,
      bedOccupancy: getPercentage(occupiedBeds, beds.length),
      priorityData,
      statusData,
      bedData,
      departmentData,
      staffData,
      patientStatuses,
      staffAvailability,
    };
  }, [data]);

  const trendData = useMemo(() => {
    const days = [];

    for (let offset = 6; offset >= 0; offset--) {
      const date = new Date();
      date.setDate(date.getDate() - offset);

      const key = getLocalDate(date);
      const events = activityByDate[key] || [];

      days.push({
        date: key,
        label: date.toLocaleDateString("en-IN", { weekday: "short" }),
        Patients: events.filter((event) => getEventCategory(event) === "patient").length,
        Triage: events.filter((event) => getEventCategory(event) === "triage").length,
        Beds: events.filter((event) => getEventCategory(event) === "bed").length,
      });
    }

    return days;
  }, [activityByDate]);

  const departmentBedData = useMemo(() => {
    const counts = {};

    data.beds.forEach((bed) => {
      const name = bed.department || "Unassigned";
      if (!counts[name]) counts[name] = { name, total: 0, occupied: 0 };
      counts[name].total++;
      if (bed.status === "Occupied") counts[name].occupied++;
    });

    return Object.values(counts).sort((a, b) => b.total - a.total);
  }, [data.beds]);

  const hasData =
    data.patients.length > 0 ||
    data.triage.length > 0 ||
    data.beds.length > 0 ||
    data.staff.length > 0;

  /* -------------------- ACTIONS -------------------- */

  const changeMonth = (amount) => {
    setCalendarMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + amount, 1)
    );
  };

  const selectToday = () => {
    const now = new Date();
    setSelectedDate(getLocalDate(now));
    setCalendarMonth(now);
  };

  const exportSelectedDay = () => {
    const rows = selectedEvents.map((event) => ({
      Date: getEventDate(event),
      Time: formatTime(event.timestamp),
      Category: EVENT_CATEGORIES[getEventCategory(event)].label,
      Type: event.type || "",
      Description: getEventLabel(event),
      Record: event.entityName || event.patientName || "",
      RecordID: event.entityId || event.patientId || "",
    }));

    downloadCSV(`ER-Nexus-Daily-Activity-${selectedDate}.csv`, rows);
  };

  const exportRange = () => {
    const rows = rangeEvents.map((event) => ({
      Date: getEventDate(event),
      Time: formatTime(event.timestamp),
      Category: EVENT_CATEGORIES[getEventCategory(event)].label,
      Type: event.type || "",
      Description: getEventLabel(event),
      Record: event.entityName || event.patientName || "",
      RecordID: event.entityId || event.patientId || "",
    }));

    downloadCSV(`ER-Nexus-Activity-${rangeStart}-to-${rangeEnd}.csv`, rows);
  };

  const exportCurrentSummary = () => {
    const rows = [
      ...data.patients.map((item) => ({
        Category: "Patient",
        ID: item.id || item.identityNumber || "",
        Name: item.name || "",
        Department: item.department || "",
        Status: item.status || "",
      })),
      ...data.triage.map((item) => ({
        Category: "Triage",
        ID: item.id || "",
        Name: item.patientName || item.name || "",
        Department: item.department || "",
        Status: item.status || "",
      })),
      ...data.beds.map((item) => ({
        Category: "Bed",
        ID: item.id || "",
        Name: item.patientId || "",
        Department: item.department || "",
        Status: item.status || "",
      })),
      ...data.staff.map((item) => ({
        Category: "Staff",
        ID: item.identityNumber || item.id || "",
        Name: item.name || "",
        Department: item.department || "",
        Status: item.availability || "",
      })),
    ];

    downloadCSV(`ER-Nexus-Current-Records-${today}.csv`, rows);
  };

  const setQuickRange = (days) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (days - 1));

    setRangeStart(getLocalDate(start));
    setRangeEnd(getLocalDate(end));
  };

  /* =========================================================
     PAGE HEADER AND TABS
  ========================================================= */

  const tabs = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "patients", label: "Patients & Triage", icon: Users },
    { id: "beds", label: "Beds & Staff", icon: BedDouble },
    { id: "history", label: "History & Reports", icon: History },
  ];

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-10">

      {/* HEADER */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#102C38] px-6 py-7 shadow-xl sm:px-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/3 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-teal-300">
                <BarChart3 size={12} />
                Performance insights
              </span>
              <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Local data dashboard
              </span>
            </div>

            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Analytics & Reports
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
              Monitor patient flow, emergency workload, bed utilization
              and workforce activity from one place.
            </p>

            <p className="mt-5 flex items-center gap-2 text-xs text-slate-400">
              <Clock3 size={14} />
              Updated {lastUpdated.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
              <span className="mx-1 text-slate-600">·</span>
              {formatDate(today, { weekday: "long" })}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportCurrentSummary}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/15"
            >
              <Download size={15} />
              Export records
            </button>
            <button
              type="button"
              onClick={refreshData}
              className="flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-3 text-xs font-bold text-white transition hover:bg-teal-400"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {/* TABS */}
      <div className="sticky top-0 z-20 -mx-1 rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-[#142630]/95">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center justify-center gap-2 rounded-xl px-2 py-3 text-xs font-bold transition sm:px-3 ${
                activeTab === id
                  ? "bg-teal-700 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              }`}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {!hasData && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-500/10">
          <AlertTriangle size={19} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
              No saved records found
            </p>
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
              Add patients, triage cases, beds or staff to populate the reports.
            </p>
          </div>
        </div>
      )}

      {/* =====================================================
         TAB 1: OVERVIEW
      ===================================================== */}

      {activeTab === "overview" && (
        <div className="space-y-6">

          <section>
            <SectionHeading
              title="Hospital Overview"
              description="A quick look at the current operational state."
              icon={LayoutDashboard}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Registered patients"
                value={data.patients.length}
                description="Patient registry records"
                icon={Users}
                color="blue"
              />
              <MetricCard
                title="Critical cases"
                value={analytics.criticalCases}
                description="Critical cases not completed"
                icon={AlertTriangle}
                color="red"
              />
              <MetricCard
                title="Bed occupancy"
                value={`${analytics.bedOccupancy}%`}
                description={`${analytics.occupiedBeds} of ${analytics.bedTotal} beds occupied`}
                icon={BedDouble}
                color="teal"
              />
              <MetricCard
                title="Medical staff"
                value={data.staff.length}
                description={`${analytics.doctors} doctors · ${analytics.nurses} nurses`}
                icon={Stethoscope}
                color="purple"
              />
            </div>
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Panel
              title="Seven-day activity"
              description="Recent patient, triage and bed events."
              icon={TrendingUp}
              className="xl:col-span-2"
            >
              {trendData.every((day) => day.Patients + day.Triage + day.Beds === 0) ? (
                <EmptyState message="No timestamped events were recorded in the last seven days." />
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                      <Tooltip
                        labelFormatter={(label, payload) => payload?.[0]?.payload?.date || label}
                        contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="Patients" stroke={COLORS.blue} strokeWidth={3} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="Triage" stroke={COLORS.orange} strokeWidth={3} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="Beds" stroke={COLORS.teal} strokeWidth={3} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel
              title="Triage summary"
              description="Current case workflow."
              icon={ClipboardList}
            >
              <div className="space-y-5">
                {[
                  ["Waiting", analytics.waitingCases, COLORS.amber],
                  ["In progress", analytics.inProgressCases, COLORS.blue],
                  ["Completed", analytics.completedCases, COLORS.green],
                ].map(([label, value, color]) => (
                  <ProgressRow
                    key={label}
                    label={label}
                    value={value}
                    total={data.triage.length}
                    color={color}
                  />
                ))}
              </div>

              <div className="mt-6 rounded-xl bg-red-50 p-4 dark:bg-red-500/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                    Critical cases
                  </span>
                  <AlertTriangle size={16} className="text-red-500" />
                </div>
                <p className="mt-1 font-heading text-3xl font-extrabold text-red-700 dark:text-red-300">
                  {analytics.criticalCases}
                </p>
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Panel title="Bed availability" description="Current bed distribution." icon={BedDouble}>
              {data.beds.length === 0 ? (
                <EmptyState message="No beds have been registered." />
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Occupancy</p>
                      <p className="font-heading text-3xl font-extrabold text-slate-900 dark:text-white">
                        {analytics.bedOccupancy}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-teal-50 p-3 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400">
                      <BedDouble size={23} />
                    </div>
                  </div>
                  <ProgressRow label="Occupied" value={analytics.occupiedBeds} total={analytics.bedTotal} color={COLORS.teal} />
                  <ProgressRow label="Available" value={analytics.availableBeds} total={analytics.bedTotal} color={COLORS.green} />
                  <ProgressRow label="Reserved" value={analytics.reservedBeds} total={analytics.bedTotal} color={COLORS.blue} />
                </div>
              )}
            </Panel>

            <Panel title="Workforce snapshot" description="Current staff composition." icon={Stethoscope}>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Doctors", analytics.doctors, Stethoscope],
                  ["Nurses", analytics.nurses, UserRound],
                  ["Available / On duty", analytics.onDutyStaff, CheckCircle2],
                  ["Total staff", data.staff.length, Users],
                ].map(([label, value, Icon]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                    <Icon size={17} className="text-teal-600 dark:text-teal-400" />
                    <p className="mt-2 font-heading text-2xl font-extrabold text-slate-900 dark:text-white">
                      {value}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-[#192F3A]">
            <div className="flex items-start gap-3">
              <ShieldAlert size={18} className="shrink-0 text-slate-500" />
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Overview metrics represent currently saved records. Historical
                activity is available in the History & Reports tab. This dashboard
                is a demonstration system, not a clinical reporting system.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
         TAB 2: PATIENTS & TRIAGE
      ===================================================== */}

      {activeTab === "patients" && (
        <div className="space-y-6">
          <SectionHeading
            title="Patients & Triage"
            description="Patient distribution, triage priorities and case workflow."
            icon={Users}
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard title="Patients" value={data.patients.length} description="Registered" icon={Users} color="blue" />
            <MetricCard title="Triage cases" value={data.triage.length} description="Total cases" icon={ClipboardList} color="teal" />
            <MetricCard title="Critical" value={analytics.criticalCases} description="Not completed" icon={AlertTriangle} color="red" />
            <MetricCard title="Completed" value={analytics.completedCases} description="Triage cases" icon={CheckCircle2} color="purple" />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel title="Triage priority distribution" description="All saved triage cases by priority." icon={AlertTriangle}>
              {data.triage.length === 0 ? (
                <EmptyState message="Triage records will appear here when available." />
              ) : (
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.priorityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                      <Bar dataKey="value" name="Cases" radius={[7, 7, 0, 0]}>
                        {analytics.priorityData.map((entry) => (
                          <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Triage case status" description="Current workflow distribution." icon={Activity}>
              {data.triage.length === 0 ? (
                <EmptyState message="No triage workflow data is available." />
              ) : (
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={analytics.statusData} dataKey="value" nameKey="name" cx="50%" cy="48%" innerRadius={65} outerRadius={100} paddingAngle={4}>
                        {analytics.statusData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                      <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>
          </div>

          <Panel title="Patient department distribution" description="Registered patients grouped by department." icon={Building2}>
            {analytics.departmentData.length === 0 ? (
              <EmptyState message="Patient department information will appear here." />
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.departmentData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={125} axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 10 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Bar dataKey="value" name="Patients" fill={COLORS.teal} radius={[0, 7, 7, 0]} barSize={19} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          <Panel title="Patient status summary" description="Current patient registry status." icon={UserRound}>
            {Object.keys(analytics.patientStatuses).length === 0 ? (
              <EmptyState message="No patient status records are available." />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(analytics.patientStatuses).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{status}</span>
                    <span className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* =====================================================
         TAB 3: BEDS & STAFF
      ===================================================== */}

      {activeTab === "beds" && (
        <div className="space-y-6">
          <SectionHeading
            title="Beds & Workforce"
            description="Bed availability, department utilization and medical staff composition."
            icon={BedDouble}
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard title="Total beds" value={analytics.bedTotal} description="Registered beds" icon={BedDouble} color="blue" />
            <MetricCard title="Occupied" value={analytics.occupiedBeds} description="Currently occupied" icon={Users} color="teal" />
            <MetricCard title="Available" value={analytics.availableBeds} description="Ready for use" icon={CheckCircle2} color="purple" />
            <MetricCard title="Staff" value={data.staff.length} description="Registered staff" icon={Stethoscope} color="blue" />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel title="Bed status distribution" description="Number of beds in each operational state." icon={BedDouble}>
              {data.beds.length === 0 ? (
                <EmptyState message="Add beds in Bed Management to see their distribution." />
              ) : (
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.bedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 10 }} interval={0} />
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                      <Bar dataKey="value" name="Beds" radius={[7, 7, 0, 0]}>
                        {analytics.bedData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Bed utilization" description="Current distribution across all beds." icon={Activity}>
              <div className="mb-6 rounded-2xl bg-gradient-to-br from-teal-700 to-teal-500 p-5 text-white">
                <p className="text-[10px] font-bold uppercase tracking-wider text-teal-100">
                  Overall occupancy
                </p>
                <p className="mt-2 font-heading text-4xl font-extrabold">
                  {analytics.bedOccupancy}%
                </p>
                <p className="mt-1 text-xs text-teal-100">
                  {analytics.occupiedBeds} of {analytics.bedTotal} beds occupied
                </p>
              </div>

              <div className="space-y-5">
                <ProgressRow label="Occupied" value={analytics.occupiedBeds} total={analytics.bedTotal} color={COLORS.teal} />
                <ProgressRow label="Available" value={analytics.availableBeds} total={analytics.bedTotal} color={COLORS.green} />
                <ProgressRow label="Reserved" value={analytics.reservedBeds} total={analytics.bedTotal} color={COLORS.blue} />
                <ProgressRow label="Cleaning" value={analytics.cleaningBeds} total={analytics.bedTotal} color={COLORS.amber} />
                <ProgressRow label="Maintenance" value={analytics.maintenanceBeds} total={analytics.bedTotal} color={COLORS.red} />
              </div>
            </Panel>
          </div>

          <Panel title="Department bed utilization" description="Occupied beds compared with total beds in each department." icon={Building2}>
            {departmentBedData.length === 0 ? (
              <EmptyState message="No bed department data is available." />
            ) : (
              <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
                {departmentBedData.map((department) => (
                  <ProgressRow
                    key={department.name}
                    label={`${department.name} · ${department.occupied}/${department.total}`}
                    value={department.occupied}
                    total={department.total}
                    color={COLORS.teal}
                  />
                ))}
              </div>
            )}
          </Panel>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel title="Staff by role" description="Distribution of registered medical staff." icon={Stethoscope}>
              {data.staff.length === 0 ? (
                <EmptyState message="Add staff members to view role distribution." />
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.staffData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 10 }} interval={0} />
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                      <Bar dataKey="value" name="Staff" fill={COLORS.purple} radius={[7, 7, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Workforce summary" description="Staff registration and availability." icon={Users}>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Doctors / Surgeons", analytics.doctors],
                  ["Nurses", analytics.nurses],
                  ["Available / On duty", analytics.onDutyStaff],
                  ["Total staff", data.staff.length],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                    <p className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-700">
                <p className="mb-3 text-xs font-bold text-slate-700 dark:text-slate-200">
                  Availability breakdown
                </p>
                {Object.entries(analytics.staffAvailability).length === 0 ? (
                  <p className="text-xs text-slate-400">No availability information.</p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(analytics.staffAvailability).map(([status, count]) => (
                      <div key={status} className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">{status}</span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-800 dark:bg-slate-700 dark:text-white">{count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* =====================================================
         TAB 4: HISTORY & REPORTS
      ===================================================== */}

      {activeTab === "history" && (
        <div className="space-y-6">
          <SectionHeading
            title="History & Reports"
            description="Explore historical activity, daily snapshots and export event reports."
            icon={History}
          />

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
            <div className="xl:col-span-3">
              <CalendarPanel
                year={calendarMonth.getFullYear()}
                month={calendarMonth.getMonth()}
                selectedDate={selectedDate}
                onSelectDate={(date) => {
                  setSelectedDate(date);
                  setShowAllEvents(false);
                }}
                onPrevious={() => changeMonth(-1)}
                onNext={() => changeMonth(1)}
                onToday={selectToday}
                activityByDate={activityByDate}
                snapshotDates={snapshotDates}
              />
            </div>

            <div className="space-y-5 xl:col-span-2">
              <Panel
                title="Selected day"
                description={formatDate(selectedDate, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
                icon={CalendarCheck}
              >
                <div className="rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 p-4 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-100">
                    Recorded events
                  </p>
                  <p className="mt-1 font-heading text-4xl font-extrabold">
                    {selectedEvents.length}
                  </p>
                  <p className="mt-1 text-[11px] text-teal-100">
                    Activity entries on this date
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  {[
                    ["Patients", selectedEventCounts.patient, COLORS.blue],
                    ["Triage", selectedEventCounts.triage, COLORS.orange],
                    ["Beds", selectedEventCounts.bed, COLORS.teal],
                    ["Staff", selectedEventCounts.staff, COLORS.purple],
                    ["Other", selectedEventCounts.other, COLORS.slate],
                  ].map(([label, value, color]) => (
                    <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <div className="mb-2 h-1 w-7 rounded-full" style={{ backgroundColor: color }} />
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">{label}</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {selectedEvents.length > 0
                    ? `${selectedEvents.length} timestamped event(s) recorded for this date.`
                    : selectedSnapshot
                      ? "A daily snapshot exists, but no individual timestamped events were found."
                      : "No historical activity or daily snapshot is recorded for this date."}
                </p>

                <button
                  type="button"
                  onClick={exportSelectedDay}
                  disabled={selectedEvents.length === 0}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download size={15} />
                  Export daily activity
                </button>
              </Panel>

              <Panel title="End-of-day snapshot" description="Saved metrics for the selected date." icon={FileSpreadsheet}>
                {selectedSnapshot ? (
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      ["Patients", getSnapshotMetric(selectedSnapshot, "patients", ["totalPatients"])],
                      ["Triage", getSnapshotMetric(selectedSnapshot, "triage", ["totalTriage"])],
                      ["Beds", getSnapshotMetric(selectedSnapshot, "beds", ["totalBeds"])],
                      ["Staff", getSnapshotMetric(selectedSnapshot, "staff", ["totalStaff"])],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                        <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState message="No end-of-day snapshot was saved for this date." />
                )}
              </Panel>
            </div>
          </div>

          {/* EVENT TIMELINE */}
          <Panel
            title="Daily activity timeline"
            description={`Recorded events for ${formatDate(selectedDate)}.`}
            icon={Activity}
          >
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={eventSearch}
                  onChange={(event) => setEventSearch(event.target.value)}
                  placeholder="Search events or records..."
                  className={`${inputClass} pl-9`}
                />
                {eventSearch && (
                  <button
                    type="button"
                    onClick={() => setEventSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div className="relative">
                <Filter size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={eventFilter}
                  onChange={(event) => setEventFilter(event.target.value)}
                  className={`${inputClass} pl-9`}
                >
                  <option value="All">All event categories</option>
                  <option value="patient">Patient events</option>
                  <option value="triage">Triage events</option>
                  <option value="bed">Bed events</option>
                  <option value="staff">Staff events</option>
                  <option value="other">Other events</option>
                </select>
              </div>
            </div>

            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {filteredSelectedEvents.length} matching event(s)
              </span>

              {(eventSearch || eventFilter !== "All") && (
                <button
                  type="button"
                  onClick={() => {
                    setEventSearch("");
                    setEventFilter("All");
                  }}
                  className="text-xs font-bold text-teal-700 dark:text-teal-300"
                >
                  Clear filters
                </button>
              )}
            </div>

            {filteredSelectedEvents.length === 0 ? (
              <EmptyState message="No matching events. Try another category or select a different date." />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {(showAllEvents
                  ? filteredSelectedEvents
                  : filteredSelectedEvents.slice(0, 8)
                ).map((event, index) => (
                  <EventRow
                    key={event.id || `${event.timestamp}-${index}`}
                    event={event}
                  />
                ))}
              </div>
            )}

            {filteredSelectedEvents.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllEvents((value) => !value)}
                className="mt-4 w-full rounded-xl border border-slate-200 py-3 text-xs font-bold text-teal-700 hover:bg-teal-50 dark:border-slate-700 dark:text-teal-300 dark:hover:bg-teal-900/20"
              >
                {showAllEvents
                  ? "Show fewer events"
                  : `Show all ${filteredSelectedEvents.length} events`}
              </button>
            )}
          </Panel>

          {/* DATE RANGE EXPORT */}
          <Panel
            title="Custom date range report"
            description="Export timestamped activity for a selected period."
            icon={CalendarRange}
          >
            <div className="flex flex-wrap gap-2">
              {[7, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setQuickRange(days)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-teal-900/20"
                >
                  Last {days} days
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setRangeStart(getLocalDate(new Date(now.getFullYear(), now.getMonth(), 1)));
                  setRangeEnd(getLocalDate(now));
                }}
                className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-teal-900/20"
              >
                This month
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Start date
                </label>
                <input
                  type="date"
                  value={rangeStart}
                  max={rangeEnd || today}
                  onChange={(event) => setRangeStart(event.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  End date
                </label>
                <input
                  type="date"
                  value={rangeEnd}
                  min={rangeStart}
                  max={today}
                  onChange={(event) => setRangeEnd(event.target.value)}
                  className={inputClass}
                />
              </div>

              <button
                type="button"
                onClick={exportRange}
                disabled={rangeEvents.length === 0 || rangeStart > rangeEnd}
                className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download size={15} />
                Export report
              </button>
            </div>

            {rangeStart > rangeEnd ? (
              <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-900/20 dark:text-red-300">
                The start date must be before or equal to the end date.
              </p>
            ) : (
              <>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(rangeStart)} – {formatDate(rangeEnd)}
                  </p>
                  <p className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
                    {rangeSummary.total}
                    <span className="ml-2 text-xs font-medium text-slate-400">
                      events
                    </span>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    ["Patients", rangeSummary.patient, COLORS.blue],
                    ["Triage", rangeSummary.triage, COLORS.orange],
                    ["Beds", rangeSummary.bed, COLORS.teal],
                    ["Staff", rangeSummary.staff, COLORS.purple],
                    ["Other", rangeSummary.other, COLORS.slate],
                  ].map(([label, value, color]) => (
                    <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <div className="mb-2 h-1 w-7 rounded-full" style={{ backgroundColor: color }} />
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">{label}</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Panel>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-[#192F3A]">
            <div className="flex items-start gap-3">
              <ShieldAlert size={18} className="shrink-0 text-slate-500" />
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Historical reports use timestamped activity events and saved daily
                snapshots. Dates without records are not treated as zero activity.
                Current charts represent records saved now, not reconstructed
                historical totals.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Analytics;
