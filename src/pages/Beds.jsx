import { useEffect, useMemo, useRef, useState } from "react";
import {
  BedDouble, Users, CheckCircle2, Search, Plus, X, UserRound,
  Clock3, Building2, Wrench, ArrowLeftRight, ClipboardList,
  Trash2, Stethoscope, Brush, History, RefreshCw, Activity,
  CalendarClock, ShieldAlert, Download, Pencil,
} from "lucide-react";
import { logActivity } from "../utils/activityLog";

const BED_STORAGE_KEY = "er-nexus-beds";
const PATIENT_STORAGE_KEY = "er-nexus-patients";
const STAFF_STORAGE_KEY = "er-nexus-staff";
const TRIAGE_STORAGE_KEY = "er-nexus-triage";
const BED_COUNTER_KEY = "er-nexus-bed-id-counter";
const MAX_BEDS_PER_DOCTOR = 5;

const departments = [
  "Emergency", "General Medicine", "General Surgery", "Cardiology",
  "Neurology", "Orthopedics", "Pediatrics", "ICU",
];

const bedTypes = [
  "General", "Observation", "ICU", "Cardiac",
  "Pediatric", "Post-operative", "Critical Care",
];

const statuses = [
  "Available", "Occupied", "Reserved", "Cleaning", "Maintenance",
];

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return fallback;
  }
}

function makeInitialBeds() {
  return Array.from({ length: 16 }, (_, index) => ({
    id: `BED-${String(index + 1).padStart(3, "0")}`,
    department: departments[index % departments.length],
    type: index % 5 === 0 ? "ICU" : "General",
    status: "Available",
    patientId: null,
    assignedDoctorIds: [],
    occupiedAt: null,
    createdAt: new Date().toISOString(),
    history: [],
  }));
}

function getDoctorIdentifier(doctor) {
  return doctor?.id || doctor?.identityNumber || null;
}

function getPatientIdentifier(patient) {
  return patient?.id || patient?.identityNumber || null;
}

function createHistoryEvent(action, details = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    details,
    timestamp: new Date().toISOString(),
  };
}

function getNextBedId(beds) {
  const savedCounter = Number(readStorage(BED_COUNTER_KEY, 0)) || 0;

  const highestExisting = beds.reduce((max, bed) => {
    const number = Number(String(bed.id || "").replace("BED-", ""));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 0);

  const next = Math.max(savedCounter, highestExisting) + 1;
  return `BED-${String(next).padStart(3, "0")}`;
}

function normalizeBeds(savedBeds, staff) {
  if (!Array.isArray(savedBeds)) return makeInitialBeds();

  return savedBeds.map((bed) => {
    const oldDoctorIds =
      bed.assignedDoctorIds ||
      (bed.assignedDoctorId ? [bed.assignedDoctorId] : []);

    const convertedDoctorIds = oldDoctorIds.map((oldId) => {
      const matchingDoctor = staff.find(
        (member) =>
          member.id === oldId || member.identityNumber === oldId
      );

      return matchingDoctor?.id || oldId;
    });

    return {
      ...bed,
      status: statuses.includes(bed.status) ? bed.status : "Available",
      patientId: bed.patientId || null,
      assignedDoctorIds: [...new Set(convertedDoctorIds.filter(Boolean))],
      occupiedAt: bed.occupiedAt || null,
      createdAt: bed.createdAt || new Date().toISOString(),
      history: Array.isArray(bed.history) ? bed.history : [],
    };
  });
}

function getDuration(startTime) {
  if (!startTime) return "—";

  const elapsed = Math.max(0, Date.now() - new Date(startTime).getTime());
  const hours = Math.floor(elapsed / 3600000);
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;

  if (days > 0) return `${days}d ${remainingHours}h`;
  if (hours > 0) return `${hours}h`;
  return `${Math.floor(elapsed / 60000)}m`;
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white";

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </span>
      {children}
    </label>
  );
}

function ProfileAvatar({ src, name, size = "md", tone = "teal" }) {
  const dimensions = size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const fallback = tone === "blue"
    ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
    : "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300";
  const initials = String(name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className={`flex ${dimensions} shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 ${fallback} dark:border-slate-700`}>
      {src ? (
        <img src={src} alt={`${name || "Profile"} profile`} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />
      ) : (
        <span className="text-xs font-bold">{initials || <UserRound size={17} />}</span>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Occupied: "bg-rose-50 text-rose-700 border-rose-200",
    Reserved: "bg-amber-50 text-amber-700 border-amber-200",
    Cleaning: "bg-sky-50 text-sky-700 border-sky-200",
    Maintenance: "bg-slate-100 text-slate-600 border-slate-200",
  };

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status] || styles.Available}`}>
      {status}
    </span>
  );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`max-h-[90vh] w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#142630]`}>
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4 dark:border-slate-700 dark:bg-[#142630] sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white">
            <X size={19} />
          </button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

function StatCard({
  title, value, subtitle, icon: Icon, tone, onClick, active,
}) {
  const tones = {
    teal: "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300",
    rose: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:bg-[#142630] sm:p-5 ${
        active
          ? "border-teal-500 ring-2 ring-teal-500/20"
          : "border-slate-200 dark:border-slate-700"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <div className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {subtitle}
      </p>
    </button>
  );
}

export default function Beds() {
  const directoryRef = useRef(null);

  const [staff, setStaff] = useState(() => readStorage(STAFF_STORAGE_KEY, []));
  const [beds, setBeds] = useState(() =>
    normalizeBeds(
      readStorage(BED_STORAGE_KEY, null),
      readStorage(STAFF_STORAGE_KEY, [])
    )
  );
  const [patients, setPatients] = useState(() => readStorage(PATIENT_STORAGE_KEY, []));
  const [triageCases, setTriageCases] = useState(() => readStorage(TRIAGE_STORAGE_KEY, []));

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modal, setModal] = useState(null);

  const [newBed, setNewBed] = useState({
    department: "Emergency",
    type: "General",
  });

  const [editBedForm, setEditBedForm] = useState({
    department: "Emergency",
    type: "General",
  });

  const [selectedDoctors, setSelectedDoctors] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState("");
  const [selectedTransferBed, setSelectedTransferBed] = useState("");

  useEffect(() => {
    localStorage.setItem(BED_STORAGE_KEY, JSON.stringify(beds));
    window.dispatchEvent(new Event("er-nexus-data-updated"));
  }, [beds]);

  useEffect(() => {
    const refreshData = () => {
      setStaff(readStorage(STAFF_STORAGE_KEY, []));
      setPatients(readStorage(PATIENT_STORAGE_KEY, []));
      setTriageCases(readStorage(TRIAGE_STORAGE_KEY, []));
    };

    window.addEventListener("focus", refreshData);
    window.addEventListener("er-nexus-data-updated", refreshData);
    window.addEventListener("storage", refreshData);

    return () => {
      window.removeEventListener("focus", refreshData);
      window.removeEventListener("er-nexus-data-updated", refreshData);
      window.removeEventListener("storage", refreshData);
    };
  }, []);

  const doctors = useMemo(() => {
    if (!Array.isArray(staff)) return [];

    return staff.filter((member) => {
      const role = String(member.role || "").trim().toLowerCase();
      return member.id && ["doctor", "surgeon"].includes(role);
    });
  }, [staff]);

  const getDoctor = (doctorId) =>
    doctors.find(
      (member) =>
        member.id === doctorId || member.identityNumber === doctorId
    );

  const getDoctorName = (doctorId) =>
    getDoctor(doctorId)?.name || "Doctor record unavailable";

  const getPatient = (patientId) =>
    patients.find(
      (patient) =>
        getPatientIdentifier(patient) === patientId ||
        patient.id === patientId ||
        patient.identityNumber === patientId
    );

  const getPatientName = (patientId) =>
    getPatient(patientId)?.name || "Patient record unavailable";

  // A patient's assigned practitioner is stored on their triage case.
  // Resolve it here so the same doctor is carried onto the bed allocation.
  const getPatientPractitioner = (patientId) => {
    if (!Array.isArray(triageCases)) return null;

    const patientCases = triageCases
      .filter(
        (item) =>
          item.patientId === patientId &&
          item.assignedPractitionerId,
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt || 0) -
          new Date(a.updatedAt || a.createdAt || 0),
      );

    const selectedCase =
      patientCases.find((item) => item.status !== "Completed") ||
      patientCases[0];

    if (!selectedCase) return null;

    const doctor = getDoctor(selectedCase.assignedPractitionerId);
    if (!doctor) return null;

    return { doctor, triageCase: selectedCase };
  };

  const getDoctorBedCount = (doctorId, currentBedId = null) => {
    const doctor = getDoctor(doctorId);
    if (!doctor) return 0;

    return beds.filter((bed) => {
      if (bed.id === currentBedId) return false;

      return (bed.assignedDoctorIds || []).some((assignedId) => {
        const assignedDoctor = getDoctor(assignedId);
        return assignedId === doctor.id || assignedDoctor?.id === doctor.id;
      });
    }).length;
  };

  const stats = useMemo(() => {
    const total = beds.length;
    const occupied = beds.filter((bed) => bed.status === "Occupied").length;
    const available = beds.filter((bed) => bed.status === "Available").length;
    const reserved = beds.filter((bed) => bed.status === "Reserved").length;
    const cleaning = beds.filter((bed) => bed.status === "Cleaning").length;
    const maintenance = beds.filter((bed) => bed.status === "Maintenance").length;

    return {
      total, occupied, available, reserved, cleaning, maintenance,
      occupancy: total ? Math.round((occupied / total) * 100) : 0,
    };
  }, [beds]);

  const handleStatClick = (status) => {
    setSearch("");
    setDepartmentFilter("All");
    setStatusFilter(status);

    window.setTimeout(() => {
      directoryRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  };

  const clearFilters = () => {
    setSearch("");
    setDepartmentFilter("All");
    setStatusFilter("All");
  };

  // IMPROVED BED SEARCH
  // Searches bed ID, patient, doctor, department, type and status.
  const filteredBeds = useMemo(() => {
    const query = search.trim().toLowerCase();

    return beds.filter((bed) => {
      const patient = patients.find(
        (item) =>
          getPatientIdentifier(item) === bed.patientId ||
          item.id === bed.patientId ||
          item.identityNumber === bed.patientId
      );

      const assignedDoctors = (bed.assignedDoctorIds || [])
        .map((doctorId) =>
          staff.find(
            (member) =>
              member.id === doctorId ||
              member.identityNumber === doctorId
          )
        )
        .filter(Boolean);

      const searchableFields = [
        bed.id,
        bed.department,
        bed.type,
        bed.status,
        bed.patientId,
        patient?.name,
        patient?.identityNumber,
        patient?.id,
        ...assignedDoctors.flatMap((doctor) => [
          doctor.name,
          doctor.id,
          doctor.identityNumber,
          doctor.department,
          doctor.role,
        ]),
      ];

      const searchMatch =
        !query ||
        searchableFields.some((field) =>
          String(field || "").toLowerCase().includes(query)
        );

      const departmentMatch =
        departmentFilter === "All" ||
        bed.department === departmentFilter;

      const statusMatch =
        statusFilter === "All" ||
        bed.status === statusFilter;

      return searchMatch && departmentMatch && statusMatch;
    });
  }, [beds, search, departmentFilter, statusFilter, patients, staff]);

  const departmentStats = departments
    .map((department) => {
      const departmentBeds = beds.filter((bed) => bed.department === department);
      return {
        name: department,
        total: departmentBeds.length,
        occupied: departmentBeds.filter((bed) => bed.status === "Occupied").length,
      };
    })
    .filter((item) => item.total > 0);

  const addHistory = (bed, action, details = {}) => ({
    ...bed,
    history: [...(bed.history || []), createHistoryEvent(action, details)],
  });

  const commitBeds = (updatedBeds, activity) => {
    localStorage.setItem(BED_STORAGE_KEY, JSON.stringify(updatedBeds));
    setBeds(updatedBeds);

    if (activity) {
      logActivity({
        type: activity.type,
        description: activity.description,
        entityType: "bed",
        entityId: activity.bedId,
        entityName: activity.bedId,
        patientId: activity.patientId || null,
        patientName: activity.patientName || null,
        details: activity.details || {},
      });
    }
  };

  const updateBed = (bedId, updater, activity) => {
    const updatedBeds = beds.map((bed) =>
      bed.id === bedId ? updater(bed) : bed
    );
    commitBeds(updatedBeds, activity);
  };

  const persistPatients = (updatedPatients) => {
    localStorage.setItem(PATIENT_STORAGE_KEY, JSON.stringify(updatedPatients));
    setPatients(updatedPatients);
    window.dispatchEvent(new Event("er-nexus-data-updated"));
  };

  const addBed = (event) => {
    event.preventDefault();

    const id = getNextBedId(beds);
    const nextNumber = Number(id.replace("BED-", ""));
    localStorage.setItem(BED_COUNTER_KEY, JSON.stringify(nextNumber));

    const bed = {
      id,
      department: newBed.department,
      type: newBed.type,
      status: "Available",
      patientId: null,
      assignedDoctorIds: [],
      occupiedAt: null,
      createdAt: new Date().toISOString(),
      history: [
        createHistoryEvent("Bed created", {
          department: newBed.department,
          type: newBed.type,
        }),
      ],
    };

    commitBeds([...beds, bed], {
      type: "BED_ADDED",
      description: `${id} added to ${newBed.department}`,
      bedId: id,
      details: { department: newBed.department, bedType: newBed.type },
    });

    setNewBed({ department: "Emergency", type: "General" });
    setModal(null);
  };

  const openEditBed = (bed) => {
    setEditBedForm({
      department: bed.department,
      type: bed.type,
    });
    setModal({ type: "edit", bed });
  };

  const saveBedDetails = (event) => {
    event.preventDefault();
    if (!modal?.bed) return;

    const previousBed = modal.bed;

    updateBed(
      previousBed.id,
      (current) =>
        addHistory(
          {
            ...current,
            department: editBedForm.department,
            type: editBedForm.type,
          },
          "Bed details updated",
          {
            previousDepartment: previousBed.department,
            department: editBedForm.department,
            previousType: previousBed.type,
            type: editBedForm.type,
          }
        ),
      {
        type: "BED_UPDATED",
        description: `${previousBed.id} details updated`,
        bedId: previousBed.id,
        details: {
          department: editBedForm.department,
          bedType: editBedForm.type,
        },
      }
    );

    setModal(null);
  };

  const removeBed = (bed) => {
    if (bed.status === "Occupied" || bed.patientId) {
      alert("This bed is occupied. Release or transfer the patient first.");
      return;
    }

    if (bed.status === "Reserved") {
      alert("Cancel the reservation before removing this bed.");
      return;
    }

    if (!window.confirm(`Permanently remove ${bed.id}?`)) return;

    commitBeds(beds.filter((item) => item.id !== bed.id), {
      type: "BED_REMOVED",
      description: `${bed.id} removed from the bed directory`,
      bedId: bed.id,
      details: { department: bed.department, bedType: bed.type },
    });
  };

  const openDoctorModal = (bed) => {
    setSelectedDoctors([
      ...new Set(
        (bed.assignedDoctorIds || []).map((oldId) => {
          const doctor = getDoctor(oldId);
          return doctor?.id || oldId;
        })
      ),
    ]);
    setModal({ type: "doctors", bed });
  };

  const toggleDoctor = (doctorId) => {
    setSelectedDoctors((current) => {
      if (current.includes(doctorId)) {
        return current.filter((id) => id !== doctorId);
      }

      const count = getDoctorBedCount(doctorId, modal?.bed?.id);

      if (count >= MAX_BEDS_PER_DOCTOR) {
        alert(`${getDoctorName(doctorId)} is already assigned to 5 beds. This doctor cannot be assigned to another bed.`);
        return current;
      }

      return [...current, doctorId];
    });
  };

  const saveDoctors = () => {
    if (!modal?.bed) return;

    const uniqueIds = [...new Set(selectedDoctors)];

    const overLimitDoctor = uniqueIds.find(
      (doctorId) =>
        getDoctorBedCount(doctorId, modal.bed.id) >= MAX_BEDS_PER_DOCTOR
    );

    if (overLimitDoctor) {
      alert(`${getDoctorName(overLimitDoctor)} has reached the maximum of 5 beds.`);
      return;
    }

    const previousIds = modal.bed.assignedDoctorIds || [];
    const addedIds = uniqueIds.filter((id) => !previousIds.includes(id));
    const removedIds = previousIds.filter((id) => !uniqueIds.includes(id));

    updateBed(
      modal.bed.id,
      (current) =>
        addHistory(
          { ...current, assignedDoctorIds: uniqueIds },
          "Doctor assignments updated",
          { doctors: uniqueIds.map(getDoctorName) }
        ),
      {
        type: "BED_DOCTORS_UPDATED",
        description: `Medical team updated for ${modal.bed.id}`,
        bedId: modal.bed.id,
        details: {
          assignedDoctors: uniqueIds.map(getDoctorName),
          addedDoctors: addedIds.map(getDoctorName),
          removedDoctors: removedIds.map(getDoctorName),
        },
      }
    );

    setSelectedDoctors([]);
    setModal(null);
  };

  const availablePatients = patients.filter((patient) => {
    const patientId = getPatientIdentifier(patient);
    const discharged = String(patient.status || "").toLowerCase() === "discharged";

    const alreadyAssigned = beds.some(
      (bed) => bed.patientId === patientId && bed.id !== modal?.bed?.id
    );

    return patientId && !discharged && !alreadyAssigned;
  });

  const assignPatient = (event) => {
    event.preventDefault();

    const bed = modal.bed;
    const patient = getPatient(selectedPatient);

    if (!patient) {
      alert("Please select a valid patient.");
      return;
    }

    if (bed.status !== "Available" && bed.status !== "Reserved") {
      alert("This bed is not available.");
      return;
    }

    const patientId = getPatientIdentifier(patient);
    const patientName = patient.name;
    const practitionerAssignment = getPatientPractitioner(patientId);
    const assignedPractitioner = practitionerAssignment?.doctor || null;

    // Keep any doctors already assigned to this bed, and automatically add
    // the patient's existing triage practitioner (if one is recorded).
    const assignedDoctorIds = [
      ...new Set([
        ...(bed.assignedDoctorIds || []),
        assignedPractitioner?.id,
      ].filter(Boolean)),
    ];

    const updatedBeds = beds.map((item) =>
      item.id === bed.id
        ? addHistory(
            {
              ...item,
              status: "Occupied",
              patientId,
              assignedDoctorIds,
              occupiedAt: new Date().toISOString(),
            },
            "Patient assigned",
            {
              patient: patientName,
              patientId,
              assignedDoctors: assignedDoctorIds.map(getDoctorName),
              automaticallyLinkedDoctor: assignedPractitioner?.name || null,
              triageCaseId: practitionerAssignment?.triageCase?.id || null,
            }
          )
        : item
    );

    const updatedPatients = patients.map((item) =>
      getPatientIdentifier(item) === patientId
        ? { ...item, bedId: bed.id }
        : item
    );

    persistPatients(updatedPatients);

    commitBeds(updatedBeds, {
      type: "BED_PATIENT_ASSIGNED",
      description: `${patientName} assigned to ${bed.id}`,
      bedId: bed.id,
      patientId,
      patientName,
      details: {
        patientId,
        patientName,
        department: bed.department,
        assignedDoctors: assignedDoctorIds.map(getDoctorName),
        automaticallyLinkedDoctor: assignedPractitioner?.name || null,
        triageCaseId: practitionerAssignment?.triageCase?.id || null,
      },
    });

    setSelectedPatient("");
    setModal(null);
  };

  const releaseBed = (bed) => {
    if (!bed.patientId) return;

    const patient = getPatient(bed.patientId);
    const patientName = patient?.name || "Unknown patient";
    const patientId = bed.patientId;

    if (!window.confirm(`Release ${patientName} from ${bed.id}? The bed will move to Cleaning status.`)) {
      return;
    }

    const updatedBeds = beds.map((item) =>
      item.id === bed.id
        ? addHistory(
            { ...item, status: "Cleaning", patientId: null, occupiedAt: null },
            "Patient released",
            { patient: patientName, patientId }
          )
        : item
    );

    const updatedPatients = patients.map((item) =>
      getPatientIdentifier(item) === patientId
        ? { ...item, bedId: null }
        : item
    );

    persistPatients(updatedPatients);

    commitBeds(updatedBeds, {
      type: "BED_PATIENT_RELEASED",
      description: `${patientName} released from ${bed.id}`,
      bedId: bed.id,
      patientId,
      patientName,
      details: { patientId, patientName, nextStatus: "Cleaning" },
    });
  };

  const markClean = (bed) => {
    updateBed(
      bed.id,
      (current) =>
        addHistory({ ...current, status: "Available" }, "Cleaning completed"),
      {
        type: "BED_CLEANING_COMPLETED",
        description: `${bed.id} cleaning completed; bed is now available`,
        bedId: bed.id,
        details: { previousStatus: "Cleaning", status: "Available" },
      }
    );
  };

  const toggleMaintenance = (bed) => {
    if (bed.status === "Occupied" || bed.status === "Reserved") {
      alert("Release the patient or cancel the reservation first.");
      return;
    }

    const nextStatus = bed.status === "Maintenance" ? "Available" : "Maintenance";

    updateBed(
      bed.id,
      (current) =>
        addHistory(
          { ...current, status: nextStatus },
          nextStatus === "Maintenance" ? "Maintenance started" : "Maintenance completed"
        ),
      {
        type: nextStatus === "Maintenance" ? "BED_MAINTENANCE_STARTED" : "BED_MAINTENANCE_COMPLETED",
        description: `${bed.id} ${nextStatus === "Maintenance" ? "marked for maintenance" : "maintenance completed"}`,
        bedId: bed.id,
        details: { previousStatus: bed.status, status: nextStatus },
      }
    );
  };

  const reserveBed = (bed) => {
    if (bed.status !== "Available") return;

    updateBed(
      bed.id,
      (current) => addHistory({ ...current, status: "Reserved" }, "Bed reserved"),
      {
        type: "BED_RESERVED",
        description: `${bed.id} reserved`,
        bedId: bed.id,
        details: { previousStatus: "Available", status: "Reserved" },
      }
    );
  };

  const cancelReservation = (bed) => {
    updateBed(
      bed.id,
      (current) => addHistory({ ...current, status: "Available" }, "Reservation cancelled"),
      {
        type: "BED_RESERVATION_CANCELLED",
        description: `Reservation cancelled for ${bed.id}`,
        bedId: bed.id,
        details: { previousStatus: "Reserved", status: "Available" },
      }
    );
  };

  const transferPatient = (event) => {
    event.preventDefault();

    const sourceBed = modal.bed;
    const targetBed = beds.find((bed) => bed.id === selectedTransferBed);

    if (!targetBed || targetBed.status !== "Available") {
      alert("Select an available destination bed.");
      return;
    }

    if (!sourceBed.patientId) {
      alert("No patient is assigned to this bed.");
      return;
    }

    const patient = getPatient(sourceBed.patientId);
    const patientId = sourceBed.patientId;
    const patientName = patient?.name || "Unknown patient";

    const updatedBeds = beds.map((bed) => {
      if (bed.id === sourceBed.id) {
        return addHistory(
          { ...bed, status: "Cleaning", patientId: null, occupiedAt: null },
          "Patient transferred out",
          { patient: patientName, patientId, destination: targetBed.id }
        );
      }

      if (bed.id === targetBed.id) {
        return addHistory(
          {
            ...bed,
            status: "Occupied",
            patientId,
            occupiedAt: new Date().toISOString(),
          },
          "Patient transferred in",
          { patient: patientName, patientId, source: sourceBed.id }
        );
      }

      return bed;
    });

    const updatedPatients = patients.map((item) =>
      getPatientIdentifier(item) === patientId
        ? { ...item, bedId: targetBed.id }
        : item
    );

    persistPatients(updatedPatients);

    commitBeds(updatedBeds, {
      type: "BED_PATIENT_TRANSFERRED",
      description: `${patientName} transferred from ${sourceBed.id} to ${targetBed.id}`,
      bedId: targetBed.id,
      patientId,
      patientName,
      details: {
        patientId,
        patientName,
        sourceBed: sourceBed.id,
        destinationBed: targetBed.id,
      },
    });

    setModal(null);
  };

  const exportCSV = () => {
    const headers = [
      "Bed ID", "Department", "Bed Type", "Status",
      "Patient ID", "Patient Name", "Assigned Doctors",
      "Occupied Since", "Created At",
    ];

    const rows = filteredBeds.map((bed) => [
      bed.id,
      bed.department,
      bed.type,
      bed.status,
      bed.patientId || "",
      bed.patientId ? getPatientName(bed.patientId) : "",
      (bed.assignedDoctorIds || []).map(getDoctorName).join("; "),
      bed.occupiedAt || "",
      bed.createdAt || "",
    ]);

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "er-nexus-bed-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const history = beds
    .flatMap((bed) =>
      (bed.history || []).map((event) => ({
        ...event,
        bedId: bed.id,
        department: bed.department,
      }))
    )
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 20);

  const occupancyColor =
    stats.occupancy >= 90
      ? "bg-rose-500"
      : stats.occupancy >= 70
        ? "bg-amber-500"
        : "bg-teal-600";

  const hasActiveFilters =
    search.trim() !== "" ||
    departmentFilter !== "All" ||
    statusFilter !== "All";

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">

      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-teal-700 dark:text-teal-300">
            <BedDouble size={16} /> Hospital Operations
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Bed Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor bed availability, patient allocation and staff assignments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-[#142630] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download size={17} /> Export CSV
          </button>
          <button
            onClick={() => setModal({ type: "add" })}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <Plus size={18} /> Add New Bed
          </button>
        </div>
      </div>

      {/* ALERTS */}
      {(stats.occupancy >= 90 || stats.available === 0 || stats.cleaning > 0) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <ShieldAlert size={20} />
            <span className="font-semibold">Bed availability alert</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-amber-800 dark:text-amber-200">
            {stats.occupancy >= 90 && <span>High occupancy: {stats.occupancy}%</span>}
            {stats.available === 0 && <span>No available beds currently</span>}
            {stats.cleaning > 0 && <span>{stats.cleaning} bed(s) awaiting cleaning</span>}
          </div>
        </div>
      )}

      {/* CLICKABLE STATISTICS */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          title="Total Beds"
          value={stats.total}
          subtitle="Registered beds"
          icon={BedDouble}
          tone="teal"
          active={statusFilter === "All" && departmentFilter === "All" && !search}
          onClick={() => handleStatClick("All")}
        />

        <StatCard
          title="Occupied"
          value={stats.occupied}
          subtitle="Currently allocated"
          icon={Users}
          tone="rose"
          active={statusFilter === "Occupied"}
          onClick={() => handleStatClick("Occupied")}
        />

        <StatCard
          title="Available"
          value={stats.available}
          subtitle="Ready for allocation"
          icon={CheckCircle2}
          tone="teal"
          active={statusFilter === "Available"}
          onClick={() => handleStatClick("Available")}
        />

        <StatCard
          title="Reserved"
          value={stats.reserved}
          subtitle="Held for allocation"
          icon={CalendarClock}
          tone="amber"
          active={statusFilter === "Reserved"}
          onClick={() => handleStatClick("Reserved")}
        />

        <StatCard
          title="Cleaning"
          value={stats.cleaning}
          subtitle="Awaiting cleaning"
          icon={Brush}
          tone="blue"
          active={statusFilter === "Cleaning"}
          onClick={() => handleStatClick("Cleaning")}
        />

        <StatCard
          title="Maintenance"
          value={stats.maintenance}
          subtitle="Temporarily unavailable"
          icon={Wrench}
          tone="slate"
          active={statusFilter === "Maintenance"}
          onClick={() => handleStatClick("Maintenance")}
        />
      </div>

      {/* ANALYTICS */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#142630]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">Bed Occupancy</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Current hospital-wide utilization
              </p>
            </div>
            <Activity className="text-teal-700 dark:text-teal-300" size={20} />
          </div>

          <div className="mt-6 flex items-end gap-2">
            <span className="text-4xl font-bold text-slate-900 dark:text-white">
              {stats.occupancy}%
            </span>
            <span className="mb-1 text-sm text-slate-500 dark:text-slate-400">
              occupancy
            </span>
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div
              className={`h-full rounded-full transition-all ${occupancyColor}`}
              style={{ width: `${stats.occupancy}%` }}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Occupied</p>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">
                {stats.occupied} beds
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Available</p>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">
                {stats.available} beds
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#142630] xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">
                Department Utilization
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Occupied beds by department
              </p>
            </div>
            <Building2 className="text-teal-700 dark:text-teal-300" size={20} />
          </div>

          {departmentStats.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No department data available.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              {departmentStats.map((department) => {
                const percentage = Math.round(
                  (department.occupied / department.total) * 100
                );

                return (
                  <div key={department.name}>
                    <div className="mb-2 flex justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {department.name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {department.occupied}/{department.total}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* BED SEARCH & FILTERS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#142630]">

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Find a Bed
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Search by bed ID, patient, doctor, department or bed type.
            </p>
          </div>

          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
            {filteredBeds.length} results
          </span>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row">

          {/* SEARCH INPUT */}
          <div className="relative min-w-0 flex-1">
            <Search
              size={19}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search BED-001, patient name, doctor, ICU..."
              className={`${inputClass} h-12 pl-11 pr-11`}
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <X size={17} />
              </button>
            )}
          </div>

          {/* DEPARTMENT FILTER */}
          <select
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}
            className={`${inputClass} h-12 lg:w-52`}
          >
            <option value="All">All Departments</option>
            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>

          {/* STATUS FILTER */}
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={`${inputClass} h-12 lg:w-48`}
          >
            <option value="All">All Statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          {/* CLEAR FILTERS */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950/20 dark:hover:text-rose-300"
            >
              <X size={16} />
              Clear
            </button>
          )}

        </div>

        {/* ACTIVE SEARCH INDICATOR */}
        {search.trim() && (
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Search size={13} />
            Showing results for
            <span className="font-semibold text-teal-700 dark:text-teal-300">
              "{search}"
            </span>
          </div>
        )}

      </div>

      {/* BED DIRECTORY */}
      <div ref={directoryRef} className="scroll-mt-6">

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              Bed Directory
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {filteredBeds.length} of {beds.length} bed(s) displayed
              {statusFilter !== "All" ? ` · ${statusFilter}` : ""}
            </p>
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-300"
            >
              Show all beds
            </button>
          )}
        </div>

        {filteredBeds.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-700 dark:bg-[#142630]">
            <BedDouble className="mx-auto text-slate-400" size={34} />

            <h3 className="mt-3 font-semibold text-slate-800 dark:text-white">
              No beds found
            </h3>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try changing your search or filters, or add a new bed.
            </p>

            <button
              onClick={clearFilters}
              className="mt-4 text-sm font-semibold text-teal-700 dark:text-teal-300"
            >
              Clear search and filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">

            {filteredBeds.map((bed) => {
              const patient = getPatient(bed.patientId);

              const assignedDoctors = (bed.assignedDoctorIds || [])
                .map(getDoctor)
                .filter(Boolean);

              return (
                <div
                  key={bed.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-[#142630]"
                >

                  <div className="flex items-start justify-between border-b border-slate-100 p-4 dark:border-slate-700">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-teal-50 p-3 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                        <BedDouble size={21} />
                      </div>

                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white">
                          {bed.id}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {bed.department} · {bed.type}
                        </p>
                      </div>
                    </div>

                    <StatusBadge status={bed.status} />
                  </div>

                  <div className="space-y-4 p-4">

                    {/* PATIENT */}
                    <div className="flex items-start gap-3">
                      {bed.patientId ? (
                        <ProfileAvatar src={patient?.profilePicture} name={patient?.name || "Patient"} />
                      ) : (
                        <div className="rounded-lg bg-slate-100 p-2 text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                          <UserRound size={17} />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Assigned Patient
                        </p>

                        <p className="mt-0.5 truncate text-sm font-semibold text-slate-800 dark:text-white">
                          {bed.patientId
                            ? patient?.name || "Patient record unavailable"
                            : "No patient assigned"}
                        </p>

                        {bed.patientId && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {bed.patientId}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* DOCTORS */}
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-blue-50 p-2 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                        <Stethoscope size={17} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Assigned Medical Team
                        </p>

                        {assignedDoctors.length > 0 ? (
                          <div className="mt-1 space-y-1.5">
                            {assignedDoctors.map((doctor) => (
                              <div
                                key={doctor.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <ProfileAvatar src={doctor.photo} name={doctor.name} size="sm" tone="blue" />
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-slate-800 dark:text-white">{doctor.name}</p>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{doctor.identityNumber || doctor.id}</p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                            No doctors assigned
                          </p>
                        )}
                      </div>
                    </div>

                    {/* DURATION */}
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-700">
                      <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <Clock3 size={15} />
                        Occupancy duration
                      </span>

                      <span className="text-sm font-semibold text-slate-800 dark:text-white">
                        {bed.status === "Occupied"
                          ? getDuration(bed.occupiedAt)
                          : "—"}
                      </span>
                    </div>

                    {/* PRIMARY ACTIONS */}
                    <div className="grid grid-cols-2 gap-2">

                      {(bed.status === "Available" || bed.status === "Reserved") && (
                        <button
                          onClick={() => {
                            setSelectedPatient("");
                            setModal({ type: "assign", bed });
                          }}
                          className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          <UserRound size={15} />
                          Assign Patient
                        </button>
                      )}

                      {bed.status === "Occupied" && (
                        <>
                          <button
                            onClick={() => releaseBed(bed)}
                            className="flex items-center justify-center gap-2 rounded-lg border border-rose-200 px-3 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                          >
                            <RefreshCw size={15} />
                            Release Bed
                          </button>

                          <button
                            onClick={() => {
                              setSelectedTransferBed("");
                              setModal({ type: "transfer", bed });
                            }}
                            className="flex items-center justify-center gap-2 rounded-lg border border-blue-200 px-3 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"
                          >
                            <ArrowLeftRight size={15} />
                            Transfer
                          </button>
                        </>
                      )}

                      {bed.status === "Cleaning" && (
                        <button
                          onClick={() => markClean(bed)}
                          className="flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-sky-800"
                        >
                          <CheckCircle2 size={15} />
                          Mark Clean
                        </button>
                      )}

                      {bed.status === "Maintenance" && (
                        <button
                          onClick={() => toggleMaintenance(bed)}
                          className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          <CheckCircle2 size={15} />
                          Complete Repair
                        </button>
                      )}

                      {bed.status === "Reserved" && (
                        <button
                          onClick={() => cancelReservation(bed)}
                          className="flex items-center justify-center gap-2 rounded-lg border border-amber-200 px-3 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300"
                        >
                          <X size={15} />
                          Cancel Reserve
                        </button>
                      )}

                      {bed.status === "Available" && (
                        <button
                          onClick={() => reserveBed(bed)}
                          className="flex items-center justify-center gap-2 rounded-lg border border-amber-200 px-3 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300"
                        >
                          <CalendarClock size={15} />
                          Reserve
                        </button>
                      )}
                    </div>

                    {/* SECONDARY ACTIONS */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-700">

                      <button
                        onClick={() => openDoctorModal(bed)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-300"
                      >
                        <Stethoscope size={14} />
                        Manage Doctors
                      </button>

                      <button
                        onClick={() => setModal({ type: "history", bed })}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300"
                      >
                        <History size={14} />
                        History
                      </button>

                      <button
                        onClick={() => openEditBed(bed)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-300"
                      >
                        <Pencil size={14} />
                        Edit
                      </button>

                      {bed.status !== "Occupied" &&
                        bed.status !== "Reserved" &&
                        bed.status !== "Cleaning" && (
                          <button
                            onClick={() => toggleMaintenance(bed)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                          >
                            <Wrench size={14} />
                            {bed.status === "Maintenance"
                              ? "Repair done"
                              : "Maintenance"}
                          </button>
                        )}

                      <button
                        onClick={() => removeBed(bed)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-800 dark:text-rose-300"
                      >
                        <Trash2 size={14} />
                        Remove
                      </button>

                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RECENT ACTIVITY */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#142630]">

        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              Recent Bed Activity
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Latest allocation and status changes
            </p>
          </div>

          <ClipboardList size={20} className="text-teal-700 dark:text-teal-300" />
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No bed activity recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {history.slice(0, 8).map((event) => (
              <div
                key={`${event.bedId}-${event.id}`}
                className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-700 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-lg bg-teal-50 p-2 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                    <Activity size={15} />
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-white">
                      {event.action}
                    </p>

                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {event.bedId} · {event.department}
                      {event.details?.patient
                        ? ` · ${event.details.patient}`
                        : ""}
                    </p>
                  </div>
                </div>

                <span className="pl-11 text-xs text-slate-400 sm:pl-0">
                  {formatDate(event.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ADD BED MODAL */}
      {modal?.type === "add" && (
        <Modal
          title="Add New Bed"
          subtitle="Create a new bed entry in the hospital directory."
          onClose={() => setModal(null)}
        >
          <form onSubmit={addBed} className="space-y-4">

            <div className="rounded-xl bg-teal-50 p-4 dark:bg-teal-900/20">
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                Automatically generated bed ID
              </p>

              <p className="mt-1 text-xl font-bold text-teal-900 dark:text-teal-200">
                {getNextBedId(beds)}
              </p>
            </div>

            <Field label="Department">
              <select
                value={newBed.department}
                onChange={(event) =>
                  setNewBed({ ...newBed, department: event.target.value })
                }
                className={inputClass}
              >
                {departments.map((department) => (
                  <option key={department}>{department}</option>
                ))}
              </select>
            </Field>

            <Field label="Bed Type">
              <select
                value={newBed.type}
                onChange={(event) =>
                  setNewBed({ ...newBed, type: event.target.value })
                }
                className={inputClass}
              >
                {bedTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Add Bed
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* EDIT BED MODAL */}
      {modal?.type === "edit" && (
        <Modal
          title={`Edit Bed · ${modal.bed.id}`}
          subtitle="Update the bed's department or type."
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveBedDetails} className="space-y-4">

            <Field label="Department">
              <select
                value={editBedForm.department}
                onChange={(event) =>
                  setEditBedForm({
                    ...editBedForm,
                    department: event.target.value,
                  })
                }
                className={inputClass}
              >
                {departments.map((department) => (
                  <option key={department}>{department}</option>
                ))}
              </select>
            </Field>

            <Field label="Bed Type">
              <select
                value={editBedForm.type}
                onChange={(event) =>
                  setEditBedForm({
                    ...editBedForm,
                    type: event.target.value,
                  })
                }
                className={inputClass}
              >
                {bedTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ASSIGN PATIENT MODAL */}
      {modal?.type === "assign" && (
        <Modal
          title={`Assign Patient · ${modal.bed.id}`}
          subtitle="Choose an eligible patient from the Patient Registry."
          onClose={() => setModal(null)}
        >
          <form onSubmit={assignPatient} className="space-y-4">

            <Field label="Select Patient">
              <select
                required
                value={selectedPatient}
                onChange={(event) => setSelectedPatient(event.target.value)}
                className={inputClass}
              >
                <option value="">Choose a patient</option>

                {availablePatients.map((patient) => {
                  const patientId = getPatientIdentifier(patient);

                  return (
                    <option key={patientId} value={patientId}>
                      {patient.name} · {patientId}
                    </option>
                  );
                })}
              </select>
            </Field>

            {selectedPatient && (() => {
              const selectedRecord = availablePatients.find((person) => getPatientIdentifier(person) === selectedPatient);
              return selectedRecord ? (
                <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-3 dark:border-teal-900 dark:bg-teal-900/20">
                  <ProfileAvatar src={selectedRecord.profilePicture} name={selectedRecord.name} size="lg" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-white">{selectedRecord.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selectedRecord.identityNumber || selectedRecord.id} · {selectedRecord.department || "Unassigned"}</p>
                  </div>
                </div>
              ) : null;
            })()}

            {availablePatients.length === 0 && (
              <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-200">
                No eligible patients found. Register a patient first, or check whether existing patients already have beds assigned.
              </div>
            )}

            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              Discharged patients and patients already assigned to another bed are excluded.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={!selectedPatient}
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Confirm Assignment
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MANAGE DOCTORS MODAL */}
      {modal?.type === "doctors" && (
        <Modal
          title={`Manage Doctors · ${modal.bed.id}`}
          subtitle="Select one doctor or multiple doctors when required."
          onClose={() => {
            setSelectedDoctors([]);
            setModal(null);
          }}
          wide
        >

          <div className="mb-4 rounded-xl border border-teal-100 bg-teal-50 p-3 dark:border-teal-900 dark:bg-teal-900/20">
            <div className="flex items-start gap-2">
              <Stethoscope size={18} className="mt-0.5 text-teal-700 dark:text-teal-300" />

              <div>
                <p className="text-sm font-semibold text-teal-900 dark:text-teal-200">
                  Doctor assignment limit
                </p>

                <p className="mt-1 text-xs text-teal-800 dark:text-teal-300">
                  Each doctor can be assigned to a maximum of <strong>5 beds</strong>.
                </p>
              </div>
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Registered doctors
            </p>

            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
              {selectedDoctors.length} selected
            </span>
          </div>

          {doctors.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
              <Stethoscope size={28} className="mx-auto text-slate-400" />

              <p className="mt-3 font-semibold text-slate-800 dark:text-white">
                No doctors registered
              </p>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Add staff with the role Doctor or Surgeon on the Medical Staff page.
              </p>

              <p className="mt-2 text-xs text-slate-400">
                Staff records currently loaded: {staff.length}
              </p>
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">

              {doctors.map((doctor) => {
                const doctorId = doctor.id;
                const isSelected = selectedDoctors.includes(doctorId);
                const assignedCount = getDoctorBedCount(doctorId, modal.bed.id);
                const isAtLimit = assignedCount >= MAX_BEDS_PER_DOCTOR && !isSelected;

                return (
                  <label
                    key={doctorId}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                      isSelected
                        ? "border-teal-500 bg-teal-50 dark:border-teal-700 dark:bg-teal-900/20"
                        : isAtLimit
                          ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60 dark:border-slate-700 dark:bg-slate-800"
                          : "cursor-pointer border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={isAtLimit}
                      onChange={() => toggleDoctor(doctorId)}
                      className="h-4 w-4 accent-teal-700"
                    />

                    <ProfileAvatar src={doctor.photo} name={doctor.name} tone="blue" />

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white">
                        {doctor.name}
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {doctor.identityNumber || doctor.id} · {doctor.role}
                        {doctor.department ? ` · ${doctor.department}` : ""}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className={`text-xs font-semibold ${
                        isAtLimit
                          ? "text-rose-600 dark:text-rose-300"
                          : "text-slate-600 dark:text-slate-300"
                      }`}>
                        {assignedCount}/{MAX_BEDS_PER_DOCTOR} beds
                      </p>

                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {isAtLimit
                          ? "Limit reached"
                          : isSelected
                            ? "Selected"
                            : "Available"}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              You can assign more than one doctor when required.
            </p>

            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => {
                  setSelectedDoctors([]);
                  setModal(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>

              <button
                onClick={saveDoctors}
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Save Selection
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* TRANSFER MODAL */}
      {modal?.type === "transfer" && (
        <Modal
          title={`Transfer Patient · ${modal.bed.id}`}
          subtitle="Move the patient to another available bed."
          onClose={() => setModal(null)}
        >
          <form onSubmit={transferPatient} className="space-y-4">

            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <ProfileAvatar src={getPatient(modal.bed.patientId)?.profilePicture} name={getPatientName(modal.bed.patientId)} size="lg" />
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">Patient being transferred</p>
                <p className="mt-1 font-semibold text-slate-800 dark:text-white">{getPatientName(modal.bed.patientId)}</p>
                <p className="mt-0.5 text-xs text-slate-500">{modal.bed.patientId}</p>
              </div>
            </div>

            <Field label="Destination Bed">
              <select
                required
                value={selectedTransferBed}
                onChange={(event) => setSelectedTransferBed(event.target.value)}
                className={inputClass}
              >
                <option value="">Select an available bed</option>

                {beds
                  .filter((bed) => bed.status === "Available")
                  .map((bed) => (
                    <option key={bed.id} value={bed.id}>
                      {bed.id} · {bed.department} · {bed.type}
                    </option>
                  ))}
              </select>
            </Field>

            <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-950/20 dark:text-blue-200">
              After transfer, the original bed will move to Cleaning status.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={!selectedTransferBed}
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Confirm Transfer
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* HISTORY MODAL */}
      {modal?.type === "history" && (
        <Modal
          title={`Bed History · ${modal.bed.id}`}
          subtitle={`${modal.bed.department} · ${modal.bed.type}`}
          onClose={() => setModal(null)}
          wide
        >

          {(modal.bed.history || []).length === 0 ? (
            <div className="py-8 text-center">
              <History size={28} className="mx-auto text-slate-400" />

              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No history recorded for this bed yet.
              </p>
            </div>
          ) : (
            <div className="space-y-4">

              {[...(modal.bed.history || [])].reverse().map((event, index) => (
                <div key={event.id || index} className="flex gap-3">

                  <div className="mt-0.5 rounded-full bg-teal-50 p-2 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                    <Activity size={15} />
                  </div>

                  <div className="min-w-0 flex-1 border-b border-slate-100 pb-4 dark:border-slate-700">

                    <p className="text-sm font-semibold text-slate-800 dark:text-white">
                      {event.action}
                    </p>

                    {event.details?.patient && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Patient: {event.details.patient}
                      </p>
                    )}

                    {event.details?.doctors && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Doctors: {event.details.doctors.join(", ") || "None"}
                      </p>
                    )}

                    {event.details?.source && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        From: {event.details.source}
                      </p>
                    )}

                    {event.details?.destination && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        To: {event.details.destination}
                      </p>
                    )}

                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(event.timestamp)}
                    </p>

                  </div>
                </div>
              ))}

            </div>
          )}
        </Modal>
      )}

    </div>
  );
}