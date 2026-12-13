import { useEffect, useState } from "react";
import erNexusMark from "./assets/er-nexus-mark.svg";

import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  Activity,
  LayoutDashboard,
  Users,
  ClipboardList,
  Stethoscope,
  BedDouble,
  BarChart3,
  Settings,
  Bell,
  Search,
  Plus,
  ArrowUpRight,
  Clock3,
  AlertTriangle,
  Menu,
  X,
  Sun,
  Moon,
  CalendarDays,
  RotateCcw,
  Database,
  ShieldCheck,
  Info,
  ArrowRight,
  Check,
  CheckCheck,
  BellOff,
} from "lucide-react";

import Patients from "./pages/Patients";
import Triage from "./pages/Triage";
import Staff from "./pages/Staff";
import Beds from "./pages/Beds";
import Analytics from "./pages/Analytics";

import { initializeHistory, getActivityLog } from "./utils/activityLog";

// --------------------------------------------------
// NAVIGATION
// --------------------------------------------------

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Patients", path: "/patients", icon: Users },
  { name: "Triage", path: "/triage", icon: ClipboardList },
  { name: "Medical Staff", path: "/staff", icon: Stethoscope },
  { name: "Bed Management", path: "/beds", icon: BedDouble },
  { name: "Analytics", path: "/analytics", icon: BarChart3 },
  { name: "Settings", path: "/settings", icon: Settings },
];

const ER_NEXUS_STORAGE_KEYS = [
  "er-nexus-patients",
  "er-nexus-triage",
  "er-nexus-staff",
  "er-nexus-beds",
  "er-nexus-activity-log",
  "er-nexus-daily-snapshots",
  "er-nexus-staff-id-counters",
  "er-nexus-read-notifications",
];

// --------------------------------------------------
// STORAGE HELPERS
// --------------------------------------------------

function readStorage(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return [];
  }
}

function getReadNotificationIds() {
  return readStorage("er-nexus-read-notifications");
}

function saveReadNotificationIds(ids) {
  try {
    localStorage.setItem("er-nexus-read-notifications", JSON.stringify(ids));
  } catch (error) {
    console.error("Could not save notification status:", error);
  }
}

// --------------------------------------------------
// NOTIFICATION HELPERS
// --------------------------------------------------

function getNotificationPath(activity) {
  const entityType = String(activity.entityType || "").toLowerCase();
  const type = String(activity.type || "").toLowerCase();

  if (entityType.includes("patient") || type.includes("patient")) {
    return "/patients";
  }

  if (entityType.includes("triage") || type.includes("triage")) {
    return "/triage";
  }

  if (
    entityType.includes("staff") ||
    type.includes("staff") ||
    type.includes("doctor") ||
    type.includes("nurse")
  ) {
    return "/staff";
  }

  if (entityType.includes("bed") || type.includes("bed")) {
    return "/beds";
  }

  return "/";
}

function getNotificationIcon(activity) {
  const type = String(activity.type || "").toLowerCase();
  const entityType = String(activity.entityType || "").toLowerCase();
  const value = `${type} ${entityType}`;

  if (value.includes("patient")) return Users;
  if (value.includes("triage")) return ClipboardList;
  if (value.includes("bed")) return BedDouble;
  if (value.includes("staff")) return Stethoscope;

  return Activity;
}

function getNotificationColor(activity) {
  const type = String(activity.type || "").toLowerCase();
  const entityType = String(activity.entityType || "").toLowerCase();
  const value = `${type} ${entityType}`;

  if (value.includes("patient")) {
    return "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300";
  }

  if (value.includes("triage")) {
    return "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-300";
  }

  if (value.includes("bed")) {
    return "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300";
  }

  if (value.includes("staff")) {
    return "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-300";
  }

  return "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300";
}

function formatNotificationTime(timestamp) {
  if (!timestamp) return "Recently";

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "Recently";

  const now = new Date();
  const difference = now.getTime() - date.getTime();

  if (difference < 60000) return "Just now";

  if (difference < 3600000) {
    const minutes = Math.floor(difference / 60000);
    return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  }

  if (difference < 86400000) {
    const hours = Math.floor(difference / 3600000);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

// --------------------------------------------------
// GLOBAL SEARCH
// --------------------------------------------------

function getGlobalSearchResults(searchTerm) {
  const query = searchTerm.trim().toLowerCase();

  if (!query) return [];

  const patients = readStorage("er-nexus-patients");
  const triage = readStorage("er-nexus-triage");
  const staff = readStorage("er-nexus-staff");
  const beds = readStorage("er-nexus-beds");

  const results = [];

  const addResults = (items, module, path, getSearchText, getDetails) => {
    items.forEach((item, index) => {
      const searchText = String(getSearchText(item) || "").toLowerCase();

      if (searchText.includes(query)) {
        const details = getDetails(item);

        results.push({
          key: `${module}-${item.id || index}`,
          module,
          path,
          title: details.title,
          subtitle: details.subtitle,
          icon: details.icon,
          image: details.image || "",
        });
      }
    });
  };

  addResults(
    patients,
    "Patients",
    "/patients",
    (patient) =>
      [
        patient.name,
        patient.id,
        patient.identityNumber,
        patient.phone,
        patient.department,
        patient.complaint,
        patient.status,
      ].join(" "),
    (patient) => ({
      title: patient.name || "Unnamed Patient",
      subtitle: `${patient.identityNumber || patient.id || "No ID"} · ${
        patient.department || "No Department"
      }`,
      icon: Users,
      image: patient.profilePicture || "",
    }),
  );

  addResults(
    triage,
    "Triage",
    "/triage",
    (item) =>
      [
        item.patient,
        item.patientName,
        item.patientId,
        item.id,
        item.priority,
        item.complaint,
        item.department,
        item.status,
      ].join(" "),
    (item) => {
      const patient = patients.find(
        (person) =>
          person.id === item.patientId ||
          person.identityNumber === item.patientId,
      );
      return {
        title: item.patient || item.patientName || "Triage Case",
        subtitle: `${item.id || "No Case ID"} · ${item.priority || "No Priority"}`,
        icon: ClipboardList,
        image: patient?.profilePicture || "",
      };
    },
  );

  addResults(
    staff,
    "Medical Staff",
    "/staff",
    (person) =>
      [
        person.name,
        person.id,
        person.identityNumber,
        person.role,
        person.department,
        person.phone,
        person.availability,
      ].join(" "),
    (person) => ({
      title: person.name || "Unnamed Staff",
      subtitle: `${person.identityNumber || person.id || "No ID"} · ${
        person.role || "Staff"
      }`,
      icon: Stethoscope,
      image: person.photo || "",
    }),
  );

  addResults(
    beds,
    "Bed Management",
    "/beds",
    (bed) => {
      const patient = patients.find(
        (person) =>
          person.id === bed.patientId ||
          person.identityNumber === bed.patientId,
      );

      return [
        bed.id,
        bed.department,
        bed.status,
        bed.type,
        bed.patientId,
        patient?.name,
      ].join(" ");
    },
    (bed) => {
      const patient = patients.find(
        (person) =>
          person.id === bed.patientId ||
          person.identityNumber === bed.patientId,
      );

      return {
        title: bed.id || "Bed",
        subtitle: `${bed.department || "No Department"} · ${
          bed.status || "Unknown Status"
        }${patient?.name ? ` · ${patient.name}` : ""}`,
        icon: BedDouble,
        image: patient?.profilePicture || "",
      };
    },
  );

  return results.slice(0, 10);
}

// --------------------------------------------------
// DASHBOARD - COMMAND CENTER
// --------------------------------------------------

function Dashboard() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [triage, setTriage] = useState([]);
  const [beds, setBeds] = useState([]);
  const [staff, setStaff] = useState([]);
  const [activities, setActivities] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  const loadDashboardData = () => {
    try {
      setPatients(readStorage("er-nexus-patients"));
      setTriage(readStorage("er-nexus-triage"));
      setBeds(readStorage("er-nexus-beds"));
      setStaff(readStorage("er-nexus-staff"));

      setActivities(
        getActivityLog()
          .filter((activity) => activity && activity.id)
          .slice(-8)
          .reverse(),
      );
    } catch (error) {
      console.error("Dashboard data loading failed:", error);
    }
  };

  useEffect(() => {
    loadDashboardData();

    const handleUpdate = () => loadDashboardData();

    window.addEventListener("er-nexus-data-updated", handleUpdate);
    window.addEventListener("er-nexus-activity-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    const clock = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);

    return () => {
      window.removeEventListener("er-nexus-data-updated", handleUpdate);
      window.removeEventListener("er-nexus-activity-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
      clearInterval(clock);
    };
  }, []);

  const normalize = (value) =>
    String(value || "")
      .trim()
      .toLowerCase();

  const formatTime = (timestamp) => {
    if (!timestamp) return "Time unavailable";

    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "Time unavailable";

    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatRelativeTime = (timestamp) => {
    if (!timestamp) return "Recently";

    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "Recently";

    const difference = Math.max(0, currentTime.getTime() - date.getTime());

    if (difference < 60000) return "Just now";

    if (difference < 3600000) {
      const minutes = Math.floor(difference / 60000);
      return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
    }

    if (difference < 86400000) {
      const hours = Math.floor(difference / 3600000);
      return `${hours} hr${hours === 1 ? "" : "s"} ago`;
    }

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  };

  const today = currentTime.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Triage statistics

  const criticalCases = triage.filter(
    (item) =>
      normalize(item.priority) === "critical" &&
      normalize(item.status) !== "completed",
  );

  const activeTriage = triage.filter(
    (item) => normalize(item.status) !== "completed",
  );

  // Bed statistics

  const occupiedBeds = beds.filter(
    (bed) => normalize(bed.status) === "occupied",
  ).length;

  const availableBeds = beds.filter(
    (bed) => normalize(bed.status) === "available",
  ).length;

  const reservedBeds = beds.filter(
    (bed) => normalize(bed.status) === "reserved",
  ).length;

  const cleaningBeds = beds.filter(
    (bed) => normalize(bed.status) === "cleaning",
  ).length;

  const maintenanceBeds = beds.filter(
    (bed) => normalize(bed.status) === "maintenance",
  ).length;

  const occupancyRate = beds.length
    ? Math.round((occupiedBeds / beds.length) * 100)
    : 0;

  // Staff statistics

  const availableStaff = staff.filter(
    (person) => normalize(person.availability) === "available",
  ).length;

  const onDutyStaff = staff.filter(
    (person) => normalize(person.availability) === "on duty",
  ).length;

  const offDutyStaff = staff.filter(
    (person) => normalize(person.availability) === "off duty",
  ).length;

  // Department statistics

  const departmentCounts = patients.reduce((counts, patient) => {
    const department = String(patient.department || "Unassigned").trim();

    counts[department] = (counts[department] || 0) + 1;

    return counts;
  }, {});

  const departmentStats = Object.entries(departmentCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const maxDepartmentCount = Math.max(
    1,
    ...departmentStats.map((item) => item.count),
  );

  // Bed status distribution

  const bedStatusStats = [
    {
      label: "Available",
      count: availableBeds,
      color: "bg-emerald-500",
    },
    {
      label: "Occupied",
      count: occupiedBeds,
      color: "bg-teal-600",
    },
    {
      label: "Reserved",
      count: reservedBeds,
      color: "bg-amber-500",
    },
    {
      label: "Cleaning",
      count: cleaningBeds,
      color: "bg-sky-500",
    },
    {
      label: "Maintenance",
      count: maintenanceBeds,
      color: "bg-rose-500",
    },
  ];

  // Staff availability distribution

  const staffStatusStats = [
    {
      label: "Available",
      count: availableStaff,
      color: "bg-emerald-500",
    },
    {
      label: "On Duty",
      count: onDutyStaff,
      color: "bg-blue-500",
    },
    {
      label: "Off Duty",
      count: offDutyStaff,
      color: "bg-slate-400",
    },
  ];

  // Priority alerts

  const alerts = [];

  if (criticalCases.length > 0) {
    alerts.push({
      title: `${criticalCases.length} critical triage case${
        criticalCases.length === 1 ? "" : "s"
      }`,
      description: "Review the critical cases in the triage queue.",
      action: "Open triage",
      path: "/triage",
      type: "critical",
    });
  }

  if (beds.length > 0 && availableBeds === 0) {
    alerts.push({
      title: "No beds currently marked available",
      description: "Review bed assignments and operational statuses.",
      action: "Review beds",
      path: "/beds",
      type: "warning",
    });
  }

  if (maintenanceBeds > 0) {
    alerts.push({
      title: `${maintenanceBeds} bed${
        maintenanceBeds === 1 ? "" : "s"
      } in maintenance`,
      description: "These beds are excluded from available capacity.",
      action: "View beds",
      path: "/beds",
      type: "warning",
    });
  }

  if (activeTriage.length > 0) {
    alerts.push({
      title: `${activeTriage.length} active triage case${
        activeTriage.length === 1 ? "" : "s"
      }`,
      description: "Cases that are not marked completed remain in the queue.",
      action: "View queue",
      path: "/triage",
      type: "info",
    });
  }

  // KPI cards

  const stats = [
    {
      title: "Registered Patients",
      value: patients.length,
      subtitle: "Patient records in this workspace",
      icon: Users,
      color: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
      path: "/patients",
    },
    {
      title: "Critical Cases",
      value: criticalCases.length,
      subtitle: "Open critical-priority triage cases",
      icon: AlertTriangle,
      color: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
      path: "/triage",
    },
    {
      title: "Available Beds",
      value: availableBeds,
      subtitle: `${occupiedBeds} occupied out of ${beds.length} total`,
      icon: BedDouble,
      color: "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300",
      path: "/beds",
    },
    {
      title: "Available Staff",
      value: availableStaff,
      subtitle: `${staff.length} staff records in total`,
      icon: Stethoscope,
      color:
        "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
      path: "/staff",
    },
  ];

  // Activity feed helpers

  const getActivityIcon = (activity) => {
    const value = `${activity.type || ""} ${
      activity.entityType || ""
    }`.toLowerCase();

    if (value.includes("patient")) return Users;
    if (value.includes("triage")) return ClipboardList;
    if (value.includes("bed")) return BedDouble;

    if (
      value.includes("staff") ||
      value.includes("doctor") ||
      value.includes("nurse")
    ) {
      return Stethoscope;
    }

    return Activity;
  };

  const getActivityStyle = (activity) => {
    const value = `${activity.type || ""} ${
      activity.entityType || ""
    }`.toLowerCase();

    if (value.includes("patient")) {
      return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300";
    }

    if (value.includes("triage")) {
      return "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300";
    }

    if (value.includes("bed")) {
      return "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300";
    }

    if (
      value.includes("staff") ||
      value.includes("doctor") ||
      value.includes("nurse")
    ) {
      return "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300";
    }

    return "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300";
  };

  const panelClass =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";

  const mutedText = "text-slate-500 dark:text-slate-400";
  const headingText = "text-slate-900 dark:text-white";

  return (
    <div className="space-y-6">
      {/* COMMAND CENTRE HEADER */}

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#102A35] via-[#123E49] to-[#0F766E] p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[36px] border-white/5" />

        <div className="pointer-events-none absolute -bottom-24 right-1/4 h-52 w-52 rounded-full bg-teal-300/10 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold text-emerald-100">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              Live local overview
            </div>

            <p className="mt-5 text-sm font-semibold tracking-wide text-teal-200">
              EMERGENCY OPERATIONS
            </p>

            <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
              Command Center
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-200">
              A live overview of patient records, triage workload, bed capacity
              and staff availability across your ER Nexus workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
              <div className="flex items-center gap-2 text-xs text-teal-100">
                <CalendarDays size={15} />
                {today}
              </div>

              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {currentTime.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </p>

              <p className="mt-0.5 text-[10px] text-slate-300">
                Local system time
              </p>
            </div>

            <button
              onClick={() =>
                navigate("/patients", {
                  state: { openRegister: true },
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-teal-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-300 hover:shadow-xl hover:shadow-teal-400/30 active:translate-y-0"
            >
              <Plus size={19} strokeWidth={2.5} />
              Register Patient
              <ArrowUpRight size={16} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </section>

      {/* KPI CARDS */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <button
              key={stat.title}
              onClick={() => navigate(stat.path)}
              className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
            >
              <div className="flex items-start justify-between">
                <div className={`rounded-xl p-3 ${stat.color}`}>
                  <Icon size={21} />
                </div>

                <ArrowUpRight
                  size={18}
                  className="text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-600 dark:text-slate-500"
                />
              </div>

              <p className={`mt-5 text-sm font-medium ${mutedText}`}>
                {stat.title}
              </p>

              <p
                className={`mt-1 text-3xl font-bold tracking-tight ${headingText}`}
              >
                {stat.value}
              </p>

              <p className={`mt-2 text-xs ${mutedText}`}>{stat.subtitle}</p>
            </button>
          );
        })}
      </section>

      {/* PRIORITY ALERTS */}

      <section className={panelClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-500" />

              <h2 className={`text-lg font-bold ${headingText}`}>
                Attention & Priority Queue
              </h2>
            </div>

            <p className={`mt-1 text-sm ${mutedText}`}>
              Items identified from the current records in your workspace.
            </p>
          </div>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {alerts.length} item{alerts.length === 1 ? "" : "s"}
          </span>
        </div>

        {alerts.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {alerts.map((alert, index) => {
              const tone =
                alert.type === "critical"
                  ? "border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/30"
                  : alert.type === "warning"
                    ? "border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/20"
                    : "border-blue-200 bg-blue-50 dark:border-blue-900/60 dark:bg-blue-950/20";

              const iconTone =
                alert.type === "critical"
                  ? "text-rose-600 dark:text-rose-300"
                  : alert.type === "warning"
                    ? "text-amber-600 dark:text-amber-300"
                    : "text-blue-600 dark:text-blue-300";

              return (
                <div
                  key={`${alert.title}-${index}`}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${tone}`}
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      size={18}
                      className={`mt-0.5 shrink-0 ${iconTone}`}
                    />

                    <div>
                      <p className={`text-sm font-bold ${headingText}`}>
                        {alert.title}
                      </p>

                      <p className={`mt-1 text-xs leading-5 ${mutedText}`}>
                        {alert.description}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => navigate(alert.path)}
                    className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-bold text-teal-700 hover:text-teal-900 dark:text-teal-300 dark:hover:text-teal-200 sm:self-center"
                  >
                    {alert.action}
                    <ArrowRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
            <div className="rounded-full bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              <Activity size={18} />
            </div>

            <div>
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                No priority items detected
              </p>

              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                No critical cases or bed-capacity issues are currently flagged
                by the records available to this dashboard.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* PATIENT DISTRIBUTION AND BED CAPACITY */}

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* PATIENT DISTRIBUTION */}

        <div className={`${panelClass} xl:col-span-3`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className={`text-lg font-bold ${headingText}`}>
                Patient Distribution
              </h2>

              <p className={`mt-1 text-sm ${mutedText}`}>
                Registered patient records grouped by department.
              </p>
            </div>

            <button
              onClick={() => navigate("/patients")}
              className="text-xs font-bold text-teal-700 hover:text-teal-900 dark:text-teal-300"
            >
              Open registry <ArrowRight size={13} className="ml-1 inline" />
            </button>
          </div>

          {departmentStats.length > 0 ? (
            <div className="mt-6 space-y-4">
              {departmentStats.map((department) => (
                <div key={department.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span
                      className={`truncate text-sm font-medium ${headingText}`}
                    >
                      {department.name}
                    </span>

                    <span
                      className={`text-xs font-semibold tabular-nums ${mutedText}`}
                    >
                      {department.count}
                    </span>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-600 to-cyan-500 transition-all duration-500"
                      style={{
                        width: `${Math.max(
                          4,
                          (department.count / maxDepartmentCount) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              className={`mt-6 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm ${mutedText} dark:bg-slate-800/60`}
            >
              No patient department data is available yet.
            </div>
          )}

          {departmentStats.length > 0 && (
            <p
              className={`mt-5 border-t border-slate-100 pt-4 text-xs dark:border-slate-800 ${mutedText}`}
            >
              Showing up to six departments with the highest number of
              registered patient records.
            </p>
          )}
        </div>

        {/* BED CAPACITY */}

        <div className={`${panelClass} xl:col-span-2`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className={`text-lg font-bold ${headingText}`}>
                Bed Capacity
              </h2>

              <p className={`mt-1 text-sm ${mutedText}`}>
                Current status of registered beds.
              </p>
            </div>

            <button
              onClick={() => navigate("/beds")}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-teal-700 dark:hover:bg-slate-800 dark:hover:text-teal-300"
              aria-label="Open bed management"
            >
              <ArrowUpRight size={18} />
            </button>
          </div>

          <div className="mt-6 flex items-end justify-between gap-4">
            <div>
              <p className={`text-4xl font-bold tracking-tight ${headingText}`}>
                {occupancyRate}%
              </p>

              <p className={`mt-1 text-xs ${mutedText}`}>Occupancy rate</p>
            </div>

            <div className="text-right">
              <p className={`text-lg font-bold ${headingText}`}>
                {occupiedBeds}/{beds.length}
              </p>

              <p className={`text-xs ${mutedText}`}>Occupied beds</p>
            </div>
          </div>

          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            {beds.length > 0 ? (
              bedStatusStats.map((status) =>
                status.count > 0 ? (
                  <div
                    key={status.label}
                    title={`${status.label}: ${status.count}`}
                    className={`${status.color} transition-all`}
                    style={{
                      width: `${(status.count / beds.length) * 100}%`,
                    }}
                  />
                ) : null,
              )
            ) : (
              <div className="h-full w-full bg-slate-200 dark:bg-slate-700" />
            )}
          </div>

          <div className="mt-5 space-y-3">
            {bedStatusStats.map((status) => (
              <div
                key={status.label}
                className="flex items-center justify-between"
              >
                <span
                  className={`flex items-center gap-2 text-sm ${mutedText}`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${status.color}`}
                  />
                  {status.label}
                </span>

                <span
                  className={`text-sm font-semibold tabular-nums ${headingText}`}
                >
                  {status.count}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className={`text-xs leading-5 ${mutedText}`}>
              {beds.length === 0
                ? "No beds have been registered in the current workspace."
                : `${availableBeds} bed${
                    availableBeds === 1 ? "" : "s"
                  } currently marked available. Reserved, cleaning and maintenance beds are not counted as available.`}
            </p>
          </div>
        </div>
      </section>

      {/* STAFF AVAILABILITY AND RECENT ACTIVITY */}

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* STAFF AVAILABILITY */}

        <div className={`${panelClass} xl:col-span-2`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className={`text-lg font-bold ${headingText}`}>
                Staff Availability
              </h2>

              <p className={`mt-1 text-sm ${mutedText}`}>
                Availability labels from staff records.
              </p>
            </div>

            <Stethoscope size={20} className="text-violet-500" />
          </div>

          <div className="mt-6 flex items-center gap-5">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-[10px] border-emerald-100 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <div className="text-center">
                <p className={`text-2xl font-bold ${headingText}`}>
                  {availableStaff}
                </p>

                <p className={`text-[10px] font-medium ${mutedText}`}>
                  Available
                </p>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              {staffStatusStats.map((status) => (
                <div
                  key={status.label}
                  className="flex items-center justify-between gap-2"
                >
                  <span
                    className={`flex items-center gap-2 text-xs ${mutedText}`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${status.color}`}
                    />
                    {status.label}
                  </span>

                  <span
                    className={`text-sm font-bold tabular-nums ${headingText}`}
                  >
                    {status.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <p className={`text-sm font-semibold ${headingText}`}>
                Registered staff
              </p>

              <p className={`text-sm font-bold ${headingText}`}>
                {staff.length}
              </p>
            </div>

            <button
              onClick={() => navigate("/staff")}
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900 dark:text-teal-300"
            >
              Manage medical staff <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* RECENT ACTIVITY */}

        <div className={`${panelClass} xl:col-span-3`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`text-lg font-bold ${headingText}`}>
                Recent Activity
              </h2>

              <p className={`mt-1 text-sm ${mutedText}`}>
                Latest events recorded by ER Nexus.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:bg-teal-500/10 dark:text-teal-300">
              <Activity size={14} />
              Activity log
            </div>
          </div>

          {activities.length > 0 ? (
            <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              {activities.map((activity) => {
                const Icon = getActivityIcon(activity);
                const path = getNotificationPath(activity);
                const activityType =
                  `${activity.entityType || ""} ${activity.type || ""}`.toLowerCase();
                const linkedPatient = patients.find(
                  (person) =>
                    (activity.patientId &&
                      (person.id === activity.patientId ||
                        person.identityNumber === activity.patientId)) ||
                    (activityType.includes("patient") &&
                      activity.entityId &&
                      (person.id === activity.entityId ||
                        person.identityNumber === activity.entityId)),
                );
                const linkedStaff = staff.find(
                  (person) =>
                    (activity.staffId &&
                      (person.id === activity.staffId ||
                        person.identityNumber === activity.staffId)) ||
                    (activity.practitionerId &&
                      (person.id === activity.practitionerId ||
                        person.identityNumber === activity.practitionerId)) ||
                    (activityType.includes("staff") &&
                      activity.entityId &&
                      (person.id === activity.entityId ||
                        person.identityNumber === activity.entityId)),
                );
                const activityPhoto =
                  linkedPatient?.profilePicture || linkedStaff?.photo || "";
                const activityPersonName =
                  linkedPatient?.name || linkedStaff?.name || "";

                return (
                  <button
                    key={activity.id}
                    onClick={() => navigate(path)}
                    className="flex w-full items-start gap-3 py-3 text-left transition first:pt-0 last:pb-0 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 ${getActivityStyle(activity)} dark:border-slate-700`}
                    >
                      {activityPhoto ? (
                        <img
                          src={activityPhoto}
                          alt={`${activityPersonName} profile`}
                          className="h-full w-full object-cover"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <Icon size={16} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold leading-5 ${headingText}`}
                      >
                        {activity.description ||
                          "A workspace event was recorded"}
                      </p>

                      <div
                        className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${mutedText}`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Clock3 size={12} />
                          {formatTime(activity.timestamp)}
                        </span>

                        <span>{formatRelativeTime(activity.timestamp)}</span>

                        {activity.entityId && (
                          <span className="font-medium">
                            {activity.entityId}
                          </span>
                        )}
                      </div>
                    </div>

                    <ArrowUpRight
                      size={16}
                      className="mt-1 shrink-0 text-slate-400"
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center">
              <Activity
                size={28}
                className="mx-auto text-slate-300 dark:text-slate-600"
              />

              <p className={`mt-3 text-sm font-semibold ${headingText}`}>
                No activity recorded yet
              </p>

              <p className={`mt-1 text-xs ${mutedText}`}>
                Patient, triage, staff and bed events will appear here when
                logged.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* QUICK ACTIONS */}

      <section className={panelClass}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className={`text-lg font-bold ${headingText}`}>
              Quick Actions
            </h2>

            <p className={`mt-1 text-sm ${mutedText}`}>
              Jump directly to common emergency department workflows.
            </p>
          </div>

          <button
            onClick={() => navigate("/analytics")}
            className="text-xs font-bold text-teal-700 hover:text-teal-900 dark:text-teal-300"
          >
            View analytics <ArrowRight size={13} className="ml-1 inline" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: "Patient Registry",
              description: "Register or find patient records",
              icon: Users,
              path: "/patients",
              color:
                "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
            },
            {
              title: "Triage Management",
              description: "Review priority and active cases",
              icon: ClipboardList,
              path: "/triage",
              color:
                "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300",
            },
            {
              title: "Medical Staff",
              description: "Manage roles and availability",
              icon: Stethoscope,
              path: "/staff",
              color:
                "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
            },
            {
              title: "Bed Management",
              description: "Track capacity and assignments",
              icon: BedDouble,
              path: "/beds",
              color:
                "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.title}
                onClick={() => navigate(item.path)}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-teal-300 hover:bg-teal-50/50 dark:border-slate-800 dark:hover:border-teal-800 dark:hover:bg-teal-950/20"
              >
                <div className={`rounded-xl p-3 ${item.color}`}>
                  <Icon size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-bold ${headingText}`}>
                    {item.title}
                  </p>

                  <p className={`mt-1 text-xs ${mutedText}`}>
                    {item.description}
                  </p>
                </div>

                <ArrowUpRight
                  size={16}
                  className="shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-600"
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* DASHBOARD DISCLAIMER */}

      <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        Dashboard figures are calculated from the records stored in this
        browser. They are operational summaries, not clinical recommendations.
      </p>
    </div>
  );
}

// --------------------------------------------------
// SETTINGS PAGE
// --------------------------------------------------

function SettingsPage() {
  const [resetting, setResetting] = useState(false);

  const handleReset = () => {
    const confirmed = window.confirm(
      "Are you sure you want to reset ER Nexus demo data?\n\n" +
        "All custom patients, triage records, staff changes, bed changes " +
        "and activity history will be removed.\n\n" +
        "The application will reload its original demo data.",
    );

    if (!confirmed) return;

    try {
      setResetting(true);

      ER_NEXUS_STORAGE_KEYS.forEach((key) => {
        localStorage.removeItem(key);
      });

      // Return to the GitHub Pages application root.
      // This avoids reloading the unsupported /settings URL.
      window.location.replace(import.meta.env.BASE_URL);
    } catch (error) {
      console.error("Demo data reset failed:", error);
      setResetting(false);
      window.alert("Unable to reset demo data. Please try again.");
    }
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
          Workspace Configuration
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Settings
        </h1>

        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Manage your ER Nexus workspace and demo environment.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-teal-50 p-3 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300">
            <Database size={23} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Data Management
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              ER Nexus currently stores its data locally in your browser.
              Patient records, triage cases, staff details and bed assignments
              are saved using localStorage.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <ShieldCheck size={18} />
              <p className="text-sm font-semibold">Storage status</p>
            </div>

            <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
              Local storage active
            </p>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Data persists in this browser.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Info size={18} />
              <p className="text-sm font-semibold">Environment</p>
            </div>

            <p className="mt-2 text-sm font-medium text-slate-800 dark:text-white">
              Demo prototype
            </p>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Uses fictional demonstration records.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900/60 dark:bg-slate-900">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-red-50 p-3 text-red-600 dark:bg-red-500/10 dark:text-red-300">
            <RotateCcw size={23} />
          </div>

          <div className="flex-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Reset Demo Data
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Restore the application to its original demonstration state.
              Custom records and changes made during your session will be
              removed.
            </p>

            <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {[
                "Reset patient records",
                "Reset triage cases",
                "Reset staff records and bed assignments",
                "Clear activity history and analytics snapshots",
                "Clear notification read status",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                This action cannot be undone. Your theme preference will be
                preserved. The original demo records will be loaded again by the
                individual pages if their initialization logic provides default
                records.
              </p>
            </div>

            <button
              onClick={handleReset}
              disabled={resetting}
              className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw size={17} />
              {resetting ? "Resetting..." : "Reset Demo Data"}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300">
            <Info size={22} />
          </div>

          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              About ER Nexus
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Emergency Department Management System
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            ER Nexus is a frontend prototype designed to demonstrate emergency
            department workflows, patient coordination, triage management,
            medical staff allocation and bed management.
          </p>

          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
            Prototype version · Local browser storage
          </p>
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// PLACEHOLDER PAGE
// --------------------------------------------------

function PlaceholderPage({ title, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <Settings size={34} className="mx-auto text-slate-400" />

      <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
        {title}
      </h1>

      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>

      <span className="mt-5 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
        Coming Soon
      </span>
    </div>
  );
}

// --------------------------------------------------
// NOTIFICATION PANEL
// --------------------------------------------------

function NotificationPanel({
  notifications,
  readIds,
  onMarkRead,
  onMarkAllRead,
  onNotificationClick,
  onClose,
}) {
  const unreadCount = notifications.filter(
    (item) => !readIds.includes(item.id),
  ).length;

  return (
    <div className="absolute right-0 top-full z-[60] mt-3 w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4 dark:border-slate-800">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white">
            Notifications
          </h3>

          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
              : "You're all caught up"}
          </p>
        </div>

        <button
          onClick={onClose}
          aria-label="Close notifications"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X size={18} />
        </button>
      </div>

      {notifications.length > 0 && (
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/60">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Recent activity
          </span>

          {unreadCount > 0 && (
            <button
              onClick={onMarkAllRead}
              className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-300 dark:hover:text-teal-200"
            >
              <CheckCheck size={14} />
              Mark all as read
            </button>
          )}
        </div>
      )}

      <div className="max-h-[420px] overflow-y-auto">
        {notifications.length > 0 ? (
          notifications.map((notification) => {
            const Icon = getNotificationIcon(notification);
            const isRead = readIds.includes(notification.id);

            return (
              <div
                key={notification.id}
                className={`flex gap-3 border-b border-slate-100 px-4 py-4 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60 ${
                  !isRead
                    ? "bg-teal-50/40 dark:bg-teal-950/20"
                    : "bg-white dark:bg-slate-900"
                }`}
              >
                <div
                  className={`mt-0.5 shrink-0 rounded-xl p-2.5 ${getNotificationColor(
                    notification,
                  )}`}
                >
                  <Icon size={18} />
                </div>

                <button
                  onClick={() => onNotificationClick(notification)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-start gap-2">
                    <p className="text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100">
                      {notification.description ||
                        "A new activity was recorded"}
                    </p>

                    {!isRead && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                    )}
                  </div>

                  <p className="mt-1.5 text-xs text-slate-400">
                    {formatNotificationTime(notification.timestamp)}
                  </p>

                  <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    View{" "}
                    {getNotificationPath(notification) === "/"
                      ? "Dashboard"
                      : getNotificationPath(notification).replace("/", "")}
                  </p>
                </button>

                {!isRead && (
                  <button
                    onClick={() => onMarkRead(notification.id)}
                    aria-label="Mark notification as read"
                    title="Mark as read"
                    className="shrink-0 self-center rounded-lg p-2 text-slate-400 hover:bg-teal-100 hover:text-teal-700 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
                  >
                    <Check size={16} />
                  </button>
                )}
              </div>
            );
          })
        ) : (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
              <BellOff size={22} />
            </div>

            <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-200">
              No notifications yet
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              New patient, triage, staff and bed activities will appear here
              when they are recorded.
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
        <p className="text-center text-[10px] text-slate-400">
          ER Nexus · Activity notifications
        </p>
      </div>
    </div>
  );
}

// --------------------------------------------------
// MAIN APPLICATION LAYOUT
// --------------------------------------------------

function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem("er-nexus-theme") !== "light";
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);

  // Notification state

  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState(getReadNotificationIds);

  const loadNotifications = () => {
    try {
      const activityList = getActivityLog();

      setNotifications(
        activityList
          .filter((activity) => activity && activity.id)
          .slice(-30)
          .reverse(),
      );

      setReadIds(getReadNotificationIds());
    } catch (error) {
      console.error("Could not load notifications:", error);
    }
  };

  // Apply theme

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);

    localStorage.setItem("er-nexus-theme", isDarkMode ? "dark" : "light");
  }, [isDarkMode]);

  // Close menus when route changes

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setSearchTerm("");
    setNotificationOpen(false);
  }, [location.pathname]);

  // Notification listeners

  useEffect(() => {
    loadNotifications();

    const handleUpdate = () => loadNotifications();

    window.addEventListener("er-nexus-activity-updated", handleUpdate);
    window.addEventListener("er-nexus-data-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener("er-nexus-activity-updated", handleUpdate);
      window.removeEventListener("er-nexus-data-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  // Global search

  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      return;
    }

    setSearchResults(getGlobalSearchResults(searchTerm));
  }, [searchTerm]);

  const pageTitle =
    navigation.find((item) => item.path === location.pathname)?.name ||
    "ER Nexus";

  const unreadCount = notifications.filter(
    (item) => !readIds.includes(item.id),
  ).length;

  const handleSearchSelect = (result) => {
    setSearchTerm("");
    setSearchResults([]);
    setSearchOpen(false);
    navigate(result.path);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Escape") {
      setSearchTerm("");
      setSearchResults([]);
      setSearchOpen(false);
    }

    if (event.key === "Enter" && searchResults.length > 0) {
      handleSearchSelect(searchResults[0]);
    }
  };

  // Mark one notification as read

  const handleMarkNotificationRead = (notificationId) => {
    setReadIds((previousIds) => {
      const updatedIds = previousIds.includes(notificationId)
        ? previousIds
        : [...previousIds, notificationId];

      saveReadNotificationIds(updatedIds);
      return updatedIds;
    });
  };

  // Mark all notifications as read

  const handleMarkAllNotificationsRead = () => {
    const allIds = notifications.map((item) => item.id);

    setReadIds((previousIds) => {
      const updatedIds = [...new Set([...previousIds, ...allIds])];

      saveReadNotificationIds(updatedIds);
      return updatedIds;
    });
  };

  // Open notification destination

  const handleNotificationClick = (notification) => {
    handleMarkNotificationRead(notification.id);
    setNotificationOpen(false);
    navigate(getNotificationPath(notification));
  };

  return (
    <div className="nexus-shell min-h-screen bg-[#F5F8FA] text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* MOBILE MENU OVERLAY */}

      {mobileMenuOpen && (
        <button
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`nexus-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#102A35] text-white transition-transform duration-300 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* BRAND */}

        <div className="relative flex min-h-[142px] flex-col items-center justify-center border-b border-white/10 px-4 py-5 text-center">
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="absolute right-3 top-3 rounded-lg p-2 text-slate-300 transition hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>

          <img
            src={erNexusMark}
            alt="ER Nexus medical mark"
            className="mb-2.5 h-12 w-12 shrink-0 object-contain"
            width="48"
            height="48"
          />

          <h1 className="text-[22px] font-extrabold leading-none tracking-tight text-white">
            ER <span className="text-teal-300">Nexus</span>
          </h1>

          <p className="mt-2 max-w-full whitespace-nowrap text-[7px] font-bold uppercase tracking-[1.15px] text-teal-200/85">
            Smarter care. Stronger together.
          </p>
        </div>

        {/* NAVIGATION */}

        <div className="px-4 py-6">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-400">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                      isActive
                        ? "bg-teal-600 text-white shadow-lg shadow-teal-950/20"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`
                  }
                >
                  <Icon size={19} />
                  {item.name}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* SIDEBAR FOOTER */}

        <div className="mt-auto p-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-teal-300">
              <Activity size={16} />
              <span className="text-xs font-semibold">System Status</span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />

              <span className="text-xs text-slate-300">
                Local storage active
              </span>
            </div>

            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              Prototype environment. Data is stored in this browser.
            </p>
          </div>

          <p className="mt-5 text-center text-[10px] text-slate-500">
            ER Nexus · Emergency Operations
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <div className="min-h-screen lg:pl-64">
        {/* HEADER */}

        <header className="nexus-topbar sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90 sm:px-6 lg:px-8">
          {/* PAGE TITLE */}

          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {pageTitle}
              </p>

              <p className="hidden text-xs text-slate-400 sm:block">
                Emergency Department Operations
              </p>
            </div>
          </div>

          {/* HEADER ACTIONS */}

          <div className="flex items-center gap-2 sm:gap-3">
            {/* GLOBAL SEARCH */}

            <div className="relative hidden md:block">
              <Search
                size={16}
                className="absolute left-3 top-1/2 z-10 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search patients, staff, beds..."
                className="w-64 rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-800 dark:focus:ring-teal-900/40"
              />

              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setSearchResults([]);
                    setSearchOpen(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}

              {searchOpen && searchTerm.trim() && (
                <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Search Results
                    </p>

                    <span className="text-xs text-slate-400">
                      {searchResults.length} found
                    </span>
                  </div>

                  {searchResults.length > 0 ? (
                    <div className="max-h-96 overflow-y-auto p-2">
                      {searchResults.map((result) => {
                        const Icon = result.icon;

                        return (
                          <button
                            key={result.key}
                            onClick={() => handleSearchSelect(result)}
                            className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-teal-50 dark:hover:bg-teal-950/30"
                          >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-teal-50 text-teal-700 dark:border-slate-700 dark:bg-teal-500/10 dark:text-teal-300">
                              {result.image ? (
                                <img
                                  src={result.image}
                                  alt={`${result.title} profile`}
                                  className="h-full w-full object-cover"
                                  onError={(event) => {
                                    event.currentTarget.style.display = "none";
                                  }}
                                />
                              ) : (
                                <Icon size={18} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {result.title}
                              </p>

                              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                                {result.subtitle}
                              </p>

                              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                                {result.module}
                              </p>
                            </div>

                            <ArrowRight
                              size={16}
                              className="shrink-0 text-slate-400"
                            />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-5 py-8 text-center">
                      <Search
                        size={26}
                        className="mx-auto text-slate-300 dark:text-slate-600"
                      />

                      <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                        No results found
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        Try another name, ID, department or status.
                      </p>
                    </div>
                  )}

                  <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 dark:border-slate-800 dark:bg-slate-800/60">
                    <p className="text-[10px] text-slate-400">
                      Press Enter to open the first result · Esc to close
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* DARK MODE */}

            <button
              onClick={() => setIsDarkMode((previous) => !previous)}
              aria-label="Toggle dark mode"
              className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDarkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            {/* NOTIFICATIONS */}

            <div className="relative">
              <button
                onClick={() => {
                  setNotificationOpen((previous) => !previous);
                  setSearchOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notificationOpen}
                className={`relative rounded-xl border p-2.5 transition ${
                  notificationOpen
                    ? "border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-700 dark:bg-teal-500/10 dark:text-teal-300"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Bell size={19} />

                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <NotificationPanel
                  notifications={notifications}
                  readIds={readIds}
                  onMarkRead={handleMarkNotificationRead}
                  onMarkAllRead={handleMarkAllNotificationsRead}
                  onNotificationClick={handleNotificationClick}
                  onClose={() => setNotificationOpen(false)}
                />
              )}
            </div>

            {/* PROFILE MARK */}

            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800 dark:bg-teal-500/20 dark:text-teal-300 sm:flex">
              ER
            </div>
          </div>
        </header>

        {/* PAGE ROUTES */}

        <main className="nexus-main mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/patients" element={<Patients />} />
            <Route path="/triage" element={<Triage />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/beds" element={<Beds />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/settings" element={<SettingsPage />} />

            <Route
              path="*"
              element={
                <PlaceholderPage
                  title="Page Not Found"
                  description="The page you are looking for does not exist."
                />
              }
            />
          </Routes>
        </main>

        {/* FOOTER */}

        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
          ER Nexus · Emergency Department Management System
        </footer>
      </div>
    </div>
  );
}

// --------------------------------------------------
// APP ENTRY
// --------------------------------------------------

export default function App() {
  useEffect(() => {
    initializeHistory();
  }, []);

  return (
    <BrowserRouter basename="/er-nexus">
      <AppLayout />
    </BrowserRouter>
  );
}
