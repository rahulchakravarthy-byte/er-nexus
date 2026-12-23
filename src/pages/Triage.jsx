import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Clock3,
  Search,
  Eye,
  X,
  ClipboardList,
  CheckCircle2,
  SlidersHorizontal,
  Filter,
  ChevronDown,
  Save,
  RotateCcw,
  UserPlus,
  UserRound,
  Phone,
  CalendarDays,
  Stethoscope,
  Check,
} from "lucide-react";

import { logActivity, saveDailySnapshot } from "../utils/activityLog";

const STORAGE_KEY = "er-nexus-triage";
const PATIENT_STORAGE_KEY = "er-nexus-patients";

const priorities = ["Critical", "High", "Medium", "Low"];
const statuses = ["Waiting", "In Progress", "Completed"];

const departments = [
  "Emergency",
  "General Medicine",
  "General Surgery",
  "Cardiology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
  "Gynecology",
  "Dermatology",
  "ENT",
  "Ophthalmology",
  "Urology",
  "Others",
];

const emptyVitals = {
  bloodPressure: "",
  pulse: "",
  temperature: "",
  oxygen: "",
};

const initialCases = [
  {
    id: "TR-1001",
    patientId: "PT-1024",
    patient: "Ananya Rao",
    age: 28,
    gender: "Female",
    phone: "9876543210",
    complaint: "Severe chest pain and difficulty breathing",
    department: "Cardiology",
    priority: "Critical",
    status: "In Progress",
    arrivalTime: "09:42 AM",
    waitTime: "5 min",
    vitals: {
      bloodPressure: "150/95",
      pulse: "112",
      temperature: "37.2",
      oxygen: "91",
    },
    notes: "Patient reports sudden onset of chest pain.",
  },
  {
    id: "TR-1002",
    patientId: "PT-1025",
    patient: "Rahul Sharma",
    age: 45,
    gender: "Male",
    phone: "9876543211",
    complaint: "High fever and persistent vomiting",
    department: "General Medicine",
    priority: "High",
    status: "Waiting",
    arrivalTime: "10:15 AM",
    waitTime: "18 min",
    vitals: {
      bloodPressure: "130/85",
      pulse: "104",
      temperature: "39.1",
      oxygen: "96",
    },
    notes: "Patient reports fever since yesterday.",
  },
  {
    id: "TR-1003",
    patientId: "PT-1026",
    patient: "Meera Nair",
    age: 34,
    gender: "Female",
    phone: "9876543212",
    complaint: "Severe headache and dizziness",
    department: "Neurology",
    priority: "Medium",
    status: "Waiting",
    arrivalTime: "10:38 AM",
    waitTime: "25 min",
    vitals: {
      bloodPressure: "125/80",
      pulse: "88",
      temperature: "36.8",
      oxygen: "98",
    },
    notes: "Patient is conscious and responsive.",
  },
  {
    id: "TR-1004",
    patientId: "PT-1027",
    patient: "Arjun Kumar",
    age: 52,
    gender: "Male",
    phone: "9876543213",
    complaint: "Minor cut injury on right hand",
    department: "General Surgery",
    priority: "Low",
    status: "Completed",
    arrivalTime: "11:05 AM",
    waitTime: "12 min",
    vitals: {
      bloodPressure: "120/80",
      pulse: "76",
      temperature: "36.7",
      oxygen: "99",
    },
    notes: "Wound cleaned and dressed.",
  },
  {
    id: "TR-1005",
    patientId: "PT-1028",
    patient: "Priya Menon",
    age: 19,
    gender: "Female",
    phone: "9876543214",
    complaint: "Ankle pain following a fall",
    department: "Orthopedics",
    priority: "Medium",
    status: "In Progress",
    arrivalTime: "11:24 AM",
    waitTime: "8 min",
    vitals: {
      bloodPressure: "118/76",
      pulse: "82",
      temperature: "36.9",
      oxygen: "98",
    },
    notes: "Swelling around the right ankle.",
  },
];

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white";

function readStorage(key, fallback = []) {
  try {
    const stored = localStorage.getItem(key);

    if (!stored) return fallback;

    const parsed = JSON.parse(stored);

    return Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return fallback;
  }
}

function loadCases() {
  return readStorage(STORAGE_KEY, initialCases).map((item) => ({
    ...item,
    vitals: {
      ...emptyVitals,
      ...(item.vitals || {}),
    },
  }));
}

function loadPatients() {
  return readStorage(PATIENT_STORAGE_KEY, []);
}

function ProfileAvatar({ src, name, size = "md", tone = "teal" }) {
  const dimensions =
    size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const fallback =
    tone === "blue"
      ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
      : "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300";
  const initials = String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className={`flex ${dimensions} shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 ${fallback} dark:border-slate-700`}
    >
      {src ? (
        <img
          src={src}
          alt={`${name || "Profile"} profile`}
          className="h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <span className="text-xs font-bold">
          {initials || <UserRound size={17} />}
        </span>
      )}
    </div>
  );
}

function matchesPatientReference(patient, patientReference) {
  if (!patient || !patientReference) return false;

  return (
    patient.id === patientReference ||
    patient.identityNumber === patientReference
  );
}

function getLinkedPatient(patients, item) {
  return patients.find((patient) =>
    matchesPatientReference(patient, item?.patientId),
  );
}

function getNextTriageId(caseList) {
  const highest = caseList.reduce((max, item) => {
    const number = Number(item.id?.replace("TR-", ""));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 1000);

  return `TR-${highest + 1}`;
}

function getCurrentTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getCaseWaitMinutes(item, now = Date.now()) {
  if (item.createdAt) {
    const createdAt = new Date(item.createdAt);
    if (!Number.isNaN(createdAt.getTime())) {
      return Math.max(0, Math.floor((now - createdAt.getTime()) / 60000));
    }
  }

  // Legacy demo records have no creation timestamp. Use their saved waitTime
  // estimate rather than pretending an old arrival-time string happened today.
  const legacyWait = String(item.waitTime || "").match(
    /(\d+(?:\.\d+)?)\s*(h|hr|hours?|m|min|minutes?)/i,
  );
  if (!legacyWait) return 0;
  const amount = Number(legacyWait[1]);
  return /h|hr|hour/i.test(legacyWait[2])
    ? Math.round(amount * 60)
    : Math.round(amount);
}

function formatWaitTime(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function getActiveCasesForPatient(caseList, patient) {
  return caseList.filter(
    (item) =>
      matchesPatientReference(patient, item.patientId) &&
      item.status !== "Completed",
  );
}

/* --------------------------------------------------
   BADGES
-------------------------------------------------- */

function PriorityBadge({ priority }) {
  const styles = {
    Critical:
      "bg-red-50 text-red-700 border-red-100 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20",
    High: "bg-orange-50 text-orange-700 border-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20",
    Medium:
      "bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20",
    Low: "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${
        styles[priority] || styles.Low
      }`}
    >
      {priority}
    </span>
  );
}

function StatusBadge({ status }) {
  const styles = {
    Waiting:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
    "In Progress":
      "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400",
    Completed:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${
        styles[status] || styles.Waiting
      }`}
    >
      {status}
    </span>
  );
}

/* --------------------------------------------------
   STAT CARD
-------------------------------------------------- */

function TriageStat({ title, value, description, icon: Icon, color }) {
  const colors = {
    red: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
    orange:
      "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    green:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#142630]">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>

          <h3 className="mt-3 font-heading text-3xl font-extrabold text-slate-900 dark:text-white">
            {value}
          </h3>
        </div>

        <div className={`rounded-xl p-3 ${colors[color]}`}>
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-400">{description}</p>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">
        {label}
      </label>
      {children}
    </div>
  );
}

/* --------------------------------------------------
   ADD PATIENT TO TRIAGE MODAL
-------------------------------------------------- */

function AddTriageModal({ patients, cases, onClose, onSave }) {
  const [patientId, setPatientId] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [status, setStatus] = useState("Waiting");
  const [notes, setNotes] = useState("");
  const [department, setDepartment] = useState("");
  const [complaint, setComplaint] = useState("");
  const [error, setError] = useState("");

  const eligiblePatients = patients.filter((patient) => {
    return getActiveCasesForPatient(cases, patient).length === 0;
  });

  const selectedPatient = eligiblePatients.find(
    (patient) => patient.id === patientId,
  );

  useEffect(() => {
    if (selectedPatient) {
      setDepartment(selectedPatient.department || "Emergency");
      setComplaint(selectedPatient.complaint || "");
    } else {
      setDepartment("");
      setComplaint("");
    }
  }, [patientId]);

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (!selectedPatient) {
      setError("Please select a registered patient.");
      return;
    }

    if (!complaint.trim()) {
      setError("Please enter the patient's complaint.");
      return;
    }

    onSave({
      patient: selectedPatient,
      priority,
      status,
      department,
      complaint: complaint.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-[#142630]">
        <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-700 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
              Patient Registry Integration
            </p>

            <h2 className="mt-1 font-heading text-xl font-bold text-slate-900 dark:text-white">
              Add Patient to Triage
            </h2>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select an existing patient. Their registry details will be linked
              automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          <FormField label="Select Registered Patient">
            <select
              className={inputClass}
              value={patientId}
              onChange={(event) => setPatientId(event.target.value)}
              required
            >
              <option value="">Choose a patient</option>

              {eligiblePatients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name} — {patient.identityNumber || patient.id}
                </option>
              ))}
            </select>
          </FormField>

          {eligiblePatients.length === 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-500/10 dark:text-amber-300">
              There are no eligible registered patients. Register a patient
              first, or complete an existing triage case.
            </div>
          )}

          {selectedPatient && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-900/50 dark:bg-teal-500/10">
              <div className="mb-3 flex items-center gap-3">
                <ProfileAvatar
                  src={selectedPatient.profilePicture}
                  name={selectedPatient.name}
                  size="lg"
                />

                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {selectedPatient.name}
                  </p>

                  <p className="text-xs text-teal-700 dark:text-teal-300">
                    {selectedPatient.identityNumber || selectedPatient.id}
                  </p>
                </div>

                <Check size={18} className="ml-auto text-teal-600" />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Record ID
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-white">
                    {selectedPatient.id}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Age / Gender
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-white">
                    {selectedPatient.age} / {selectedPatient.gender}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500 dark:text-slate-400">Phone</p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-white">
                    {selectedPatient.phone || "Not provided"}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Department">
              <input
                className={inputClass}
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                placeholder="Department"
                required
              />
            </FormField>

            <FormField label="Priority">
              <select
                className={inputClass}
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                {priorities.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Initial Complaint">
            <textarea
              rows={3}
              className={inputClass}
              value={complaint}
              onChange={(event) => setComplaint(event.target.value)}
              placeholder="Enter the patient's complaint"
              required
            />
          </FormField>

          <FormField label="Triage Notes">
            <textarea
              rows={3}
              className={inputClass}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Additional triage observations..."
            />
          </FormField>

          <FormField label="Case Status">
            <select
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              {statuses.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </FormField>

          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-700 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!selectedPatient}
              className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus size={17} />
              Add to Triage
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --------------------------------------------------
   TRIAGE REVIEW MODAL
-------------------------------------------------- */

function ReviewModal({ selectedCase, patient, staff, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    ...selectedCase,
    vitals: {
      ...emptyVitals,
      ...(selectedCase.vitals || {}),
    },
  }));

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateVital = (field, value) => {
    setForm((previous) => ({
      ...previous,
      vitals: {
        ...previous.vitals,
        [field]: value,
      },
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave(form, false);
  };

  const handleReassessment = () => {
    onSave(form, true);
  };

  const practitioners = staff.filter(
    (person) =>
      ["Doctor", "Surgeon"].includes(person.role) &&
      person.availability !== "Off Duty",
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#142630]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-5 dark:border-slate-700 sm:px-7">
          <div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-teal-50 p-2 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400">
                <ClipboardList size={19} />
              </div>

              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Review Triage Case
              </h2>
            </div>

            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {selectedCase.id} · {selectedCase.patientId}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7"
        >
          <section>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Linked Patient Information
            </h3>

            <div className="mb-4 flex items-center gap-3 rounded-xl bg-teal-50 p-4 dark:bg-teal-500/10">
              <ProfileAvatar
                src={patient?.profilePicture}
                name={patient?.name || form.patient}
                size="lg"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {patient?.name || form.patient}
                </p>

                <p className="mt-1 text-xs text-teal-700 dark:text-teal-300">
                  Registry ID: {form.patientId}
                </p>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Patient details and profile picture are linked to the Patient
                  Registry.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Patient Name">
                <input className={inputClass} value={form.patient} disabled />
              </FormField>

              <FormField label="Patient ID">
                <input className={inputClass} value={form.patientId} disabled />
              </FormField>

              <FormField label="Age">
                <input className={inputClass} value={form.age ?? ""} disabled />
              </FormField>

              <FormField label="Phone Number">
                <input
                  className={inputClass}
                  value={form.phone || ""}
                  disabled
                />
              </FormField>
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-700" />

          <section>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Clinical Assessment
            </h3>

            <div className="space-y-4">
              <FormField label="Initial Complaint">
                <textarea
                  rows={3}
                  className={inputClass}
                  value={form.complaint}
                  onChange={(event) =>
                    updateField("complaint", event.target.value)
                  }
                  required
                />
              </FormField>

              <FormField label="Assigned Department">
                <input
                  className={inputClass}
                  value={form.department}
                  onChange={(event) =>
                    updateField("department", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Assigned Practitioner">
                <select
                  className={inputClass}
                  value={form.assignedPractitionerId || ""}
                  onChange={(event) => {
                    const person = practitioners.find(
                      (entry) => entry.id === event.target.value,
                    );
                    setForm((previous) => ({
                      ...previous,
                      assignedPractitionerId: person?.id || "",
                      assignedPractitionerName: person?.name || "",
                    }));
                  }}
                >
                  <option value="">Unassigned</option>
                  {practitioners.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name} · {person.identityNumber || person.id} ·{" "}
                      {person.department}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-400">
                  Only practitioners not marked Off Duty are listed.
                </p>
              </FormField>

              {form.assignedPractitionerId &&
                (() => {
                  const selectedPractitioner = staff.find(
                    (person) =>
                      person.id === form.assignedPractitionerId ||
                      person.identityNumber === form.assignedPractitionerId,
                  );
                  return selectedPractitioner ? (
                    <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3 dark:border-blue-900/50 dark:bg-blue-500/10 sm:col-span-2">
                      <ProfileAvatar
                        src={selectedPractitioner.photo}
                        name={selectedPractitioner.name}
                        tone="blue"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-white">
                          {selectedPractitioner.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {selectedPractitioner.identityNumber ||
                            selectedPractitioner.id}{" "}
                          · {selectedPractitioner.role}
                        </p>
                      </div>
                    </div>
                  ) : null;
                })()}

              <FormField label="Triage Notes">
                <textarea
                  rows={3}
                  className={inputClass}
                  value={form.notes || ""}
                  onChange={(event) => updateField("notes", event.target.value)}
                  placeholder="Enter additional observations..."
                />
              </FormField>
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-700" />

          <section>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Recorded Vital Signs
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Blood Pressure (mmHg)">
                <input
                  className={inputClass}
                  placeholder="120/80"
                  value={form.vitals.bloodPressure}
                  onChange={(event) =>
                    updateVital("bloodPressure", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Pulse Rate (bpm)">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  placeholder="72"
                  value={form.vitals.pulse}
                  onChange={(event) => updateVital("pulse", event.target.value)}
                />
              </FormField>

              <FormField label="Temperature (°C)">
                <input
                  type="number"
                  step="0.1"
                  className={inputClass}
                  placeholder="36.8"
                  value={form.vitals.temperature}
                  onChange={(event) =>
                    updateVital("temperature", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Oxygen Saturation (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  className={inputClass}
                  placeholder="98"
                  value={form.vitals.oxygen}
                  onChange={(event) =>
                    updateVital("oxygen", event.target.value)
                  }
                />
              </FormField>
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-700" />

          <section>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Triage Classification
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Priority Level">
                <select
                  className={inputClass}
                  value={form.priority}
                  onChange={(event) =>
                    updateField("priority", event.target.value)
                  }
                >
                  {priorities.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </select>
              </FormField>

              <FormField label="Case Status">
                <select
                  className={inputClass}
                  value={form.status}
                  onChange={(event) =>
                    updateField("status", event.target.value)
                  }
                >
                  {statuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </FormField>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-5 dark:border-slate-700">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Assessment History
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Timestamped record of saved assessments and reassessments.
                </p>
              </div>
              <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-700 dark:bg-teal-500/10 dark:text-teal-300">
                {(selectedCase.assessmentHistory || []).length} entries
              </span>
            </div>
            {(selectedCase.assessmentHistory || []).length ? (
              <div className="relative space-y-3 border-l-2 border-teal-100 pl-4 dark:border-teal-900">
                {[...(selectedCase.assessmentHistory || [])]
                  .reverse()
                  .map((entry, index) => (
                    <div
                      key={`${entry.timestamp || index}-${index}`}
                      className="relative rounded-xl border border-slate-100 p-3 dark:border-slate-700"
                    >
                      <span className="absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-500 dark:border-[#142630]" />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-800 dark:text-white">
                          {entry.kind || "Assessment"}
                        </p>
                        <time className="text-[10px] text-slate-400">
                          {entry.timestamp
                            ? new Date(entry.timestamp).toLocaleString()
                            : "Timestamp unavailable"}
                        </time>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {entry.priority || "—"} priority · {entry.status || "—"}{" "}
                        · {entry.department || "No department"}
                      </p>
                      {entry.assignedPractitionerName && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Practitioner: {entry.assignedPractitionerName}
                        </p>
                      )}
                      {entry.complaint && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                          {entry.complaint}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-700">
                No saved assessment history yet. Saving this assessment will
                create the first timeline entry.
              </p>
            )}
          </section>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-700 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleReassessment}
              className="flex items-center justify-center gap-2 rounded-xl border border-teal-200 px-5 py-3 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:border-teal-900 dark:text-teal-300 dark:hover:bg-teal-500/10"
            >
              <RotateCcw size={16} />
              Save Reassessment
            </button>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <Save size={16} />
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --------------------------------------------------
   CLICKABLE METRIC DETAILS
-------------------------------------------------- */

function InteractiveMetricCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
  onClick,
}) {
  const tones = {
    blue: "bg-blue-500/10 text-blue-400",
    red: "bg-rose-500/10 text-rose-400",
    teal: "bg-teal-500/10 text-teal-400",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:border-slate-700 dark:bg-[#142630] dark:hover:border-teal-700"
      aria-label={`View details for ${title}`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.blue}`}
        >
          <Icon size={24} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-1 font-heading text-3xl font-extrabold text-slate-900 dark:text-white">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>
        <Eye
          size={17}
          className="ml-auto shrink-0 text-slate-300 transition group-hover:text-teal-500"
        />
      </div>
    </button>
  );
}

function MetricDetailsModal({
  type,
  cases,
  practitioners,
  patients,
  onClose,
  onReview,
}) {
  const isPractitioners = type === "practitioners";
  const title =
    type === "longWait"
      ? "Long Waiting Cases"
      : type === "activeWait"
        ? "Active Triage Cases"
        : "Available Practitioners";

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#142630]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 dark:border-slate-700 sm:px-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-teal-600 dark:text-teal-400">
              ER Nexus · Triage Overview
            </p>
            <h2 className="mt-1 font-heading text-xl font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isPractitioners
                ? `${practitioners.length} practitioners currently not marked Off Duty`
                : `${cases.length} ${cases.length === 1 ? "case" : "cases"} in this view`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6">
          {isPractitioners ? (
            practitioners.length ? (
              <div className="space-y-3">
                {practitioners.map((person) => (
                  <div
                    key={person.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-700 sm:flex-row sm:items-center"
                  >
                    <ProfileAvatar
                      src={person.photo}
                      name={person.name}
                      tone="blue"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {person.name || "Unnamed practitioner"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {person.identityNumber || person.id} · {person.role} ·{" "}
                        {person.department || "Department not set"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {person.shift || "Shift not specified"}
                        {person.phone ? ` · ${person.phone}` : ""}
                      </p>
                    </div>
                    <span
                      className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${person.availability === "On Duty" ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"}`}
                    >
                      {person.availability || "Available"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyMetricState message="No available doctors or surgeons were found." />
            )
          ) : cases.length ? (
            <div className="space-y-3">
              {cases.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-700 sm:flex-row sm:items-center"
                >
                  <ProfileAvatar
                    src={getLinkedPatient(patients, item)?.profilePicture}
                    name={item.patient}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {item.patient}
                      </p>
                      <PriorityBadge priority={item.priority} />
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.id} · {item.patientId} · {item.department}
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                      {item.complaint}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Waiting {formatWaitTime(item.currentWaitMinutes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onReview(item)}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-teal-800 dark:hover:bg-teal-500/10 dark:hover:text-teal-300"
                    >
                      <Eye size={14} /> Review case
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyMetricState
              message={
                type === "longWait"
                  ? "There are no active cases waiting 30 minutes or longer."
                  : "There are no active triage cases right now."
              }
            />
          )}
        </div>
        <div className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400 dark:border-slate-700">
          Demonstration data only · Not for clinical decision-making
        </div>
      </div>
    </div>
  );
}

function EmptyMetricState({ message }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 px-5 py-12 text-center dark:border-slate-700">
      <ClipboardList size={25} className="mx-auto text-slate-400" />
      <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-white">
        Nothing to display
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {message}
      </p>
    </div>
  );
}

/* --------------------------------------------------
   MAIN TRIAGE PAGE
-------------------------------------------------- */

export default function Triage() {
  const [cases, setCases] = useState(loadCases);
  const [patients, setPatients] = useState(loadPatients);
  const [staff, setStaff] = useState(() => readStorage("er-nexus-staff", []));
  const [clock, setClock] = useState(Date.now());
  const [metricModal, setMetricModal] = useState(null);

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [sortBy, setSortBy] = useState("priority");

  const [selectedCase, setSelectedCase] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Keep patient records synchronized with the Patient Registry.
  useEffect(() => {
    const refreshPatients = () => {
      setPatients(loadPatients());
      setStaff(readStorage("er-nexus-staff", []));
    };

    window.addEventListener("er-nexus-data-updated", refreshPatients);
    window.addEventListener("storage", refreshPatients);

    return () => {
      window.removeEventListener("er-nexus-data-updated", refreshPatients);
      window.removeEventListener("storage", refreshPatients);
    };
  }, []);

  // Refresh when the page becomes active and keep elapsed wait times current.
  useEffect(() => {
    setPatients(loadPatients());
    setStaff(readStorage("er-nexus-staff", []));
    const timer = window.setInterval(() => setClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Keep linked demographic details current.
  useEffect(() => {
    if (patients.length === 0) return;

    setCases((previous) => {
      let changed = false;

      const updated = previous.map((item) => {
        const patient = patients.find((p) =>
          matchesPatientReference(p, item.patientId),
        );

        if (!patient) return item;

        const next = {
          ...item,
          patient: patient.name,
          age: patient.age,
          gender: patient.gender,
          phone: patient.phone,
        };

        if (
          item.patient !== next.patient ||
          item.age !== next.age ||
          item.gender !== next.gender ||
          item.phone !== next.phone
        ) {
          changed = true;
        }

        return next;
      });

      return changed ? updated : previous;
    });
  }, [patients]);

  // Persist triage cases and refresh the daily snapshot.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
      saveDailySnapshot();

      window.dispatchEvent(new Event("er-nexus-data-updated"));
    } catch (error) {
      console.error("Could not save triage cases:", error);
    }
  }, [cases]);

  const criticalCases = cases.filter(
    (item) => item.priority === "Critical" && item.status !== "Completed",
  ).length;

  const waitingCases = cases.filter((item) => item.status === "Waiting").length;

  const completedCases = cases.filter(
    (item) => item.status === "Completed",
  ).length;

  const activeCasesWithWait = useMemo(
    () =>
      cases
        .filter((item) => item.status !== "Completed")
        .map((item) => ({
          ...item,
          currentWaitMinutes: getCaseWaitMinutes(item, clock),
        }))
        .sort((a, b) => b.currentWaitMinutes - a.currentWaitMinutes),
    [cases, clock],
  );

  const averageActiveWait = activeCasesWithWait.length
    ? Math.round(
        activeCasesWithWait.reduce(
          (total, item) => total + item.currentWaitMinutes,
          0,
        ) / activeCasesWithWait.length,
      )
    : 0;

  const longWaitingCases = activeCasesWithWait.filter(
    (item) => item.currentWaitMinutes >= 30,
  );
  const availablePractitioners = staff.filter(
    (person) =>
      ["Doctor", "Surgeon"].includes(person.role) &&
      person.availability !== "Off Duty",
  );

  const filteredCases = useMemo(() => {
    return cases
      .filter((item) => {
        const query = search.toLowerCase().trim();

        const matchesSearch =
          !query ||
          item.patient?.toLowerCase().includes(query) ||
          item.patientId?.toLowerCase().includes(query) ||
          item.id?.toLowerCase().includes(query) ||
          item.complaint?.toLowerCase().includes(query) ||
          item.department?.toLowerCase().includes(query);

        const matchesPriority =
          priorityFilter === "All" || item.priority === priorityFilter;

        const matchesStatus =
          statusFilter === "All" || item.status === statusFilter;
        const matchesDepartment =
          departmentFilter === "All" || item.department === departmentFilter;

        return (
          matchesSearch && matchesPriority && matchesStatus && matchesDepartment
        );
      })
      .sort((a, b) => {
        if (sortBy === "wait")
          return getCaseWaitMinutes(b, clock) - getCaseWaitMinutes(a, clock);
        if (sortBy === "arrival")
          return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
        if (sortBy === "name")
          return (a.patient || "").localeCompare(b.patient || "");
        const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
        return (rank[a.priority] ?? 4) - (rank[b.priority] ?? 4);
      });
  }, [
    cases,
    search,
    priorityFilter,
    statusFilter,
    departmentFilter,
    sortBy,
    clock,
  ]);

  // Create a triage case from an existing Patient Registry record.
  const addTriageCase = (data) => {
    const patient = data.patient;

    if (getActiveCasesForPatient(cases, patient).length > 0) {
      alert("This patient already has an active triage case.");
      return;
    }

    const newCase = {
      id: getNextTriageId(cases),
      patientId: patient.id,
      patient: patient.name,
      age: patient.age,
      gender: patient.gender,
      phone: patient.phone || "",
      complaint: data.complaint,
      department: data.department || patient.department || "Emergency",
      priority: data.priority,
      status: data.status,
      arrivalTime: getCurrentTime(),
      waitTime: "0 min",
      vitals: { ...emptyVitals },
      notes: data.notes,
      assignedPractitionerId: "",
      assignedPractitionerName: "",
      createdAt: new Date().toISOString(),
      assessmentHistory: [
        {
          timestamp: new Date().toISOString(),
          kind: "Initial assessment",
          priority: data.priority,
          status: data.status,
          department: data.department || patient.department || "Emergency",
          complaint: data.complaint,
          assignedPractitionerName: "",
          vitals: { ...emptyVitals },
        },
      ],
    };

    const updatedCases = [newCase, ...cases];

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedCases));
      setCases(updatedCases);

      logActivity({
        type: "TRIAGE_CREATED",
        description: `Triage case ${newCase.id} created for ${patient.name}`,
        entityType: "triage",
        entityId: newCase.id,
        entityName: patient.name,
        patientId: patient.id,
        patientName: patient.name,
        details: {
          priority: newCase.priority,
          status: newCase.status,
          department: newCase.department,
          complaint: newCase.complaint,
        },
      });

      saveDailySnapshot();
      window.dispatchEvent(new Event("er-nexus-data-updated"));

      setShowAddModal(false);
    } catch (error) {
      console.error("Could not create triage case:", error);
      alert("Could not save the triage case. Please try again.");
    }
  };

  // Save review changes and record only actual priority/status changes.
  const saveCase = (updatedCase, isReassessment = false) => {
    const previousCase = cases.find((item) => item.id === updatedCase.id);

    if (!previousCase) return;

    const updatedCases = cases.map((item) =>
      item.id === updatedCase.id
        ? {
            ...updatedCase,
            patientId: previousCase.patientId,
            assessmentHistory: [
              ...(previousCase.assessmentHistory || []),
              {
                timestamp: new Date().toISOString(),
                kind: isReassessment ? "Reassessment" : "Assessment update",
                priority: updatedCase.priority,
                status: updatedCase.status,
                department: updatedCase.department,
                complaint: updatedCase.complaint,
                assignedPractitionerName:
                  updatedCase.assignedPractitionerName || "",
                vitals: { ...updatedCase.vitals },
                notes: updatedCase.notes || "",
              },
            ],
          }
        : item,
    );

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedCases));
      setCases(updatedCases);

      // Keep the Patient Registry as the source of truth for patient status.
      // Completing triage is not the same as discharging a patient.
      const patientStatusByTriageStatus = {
        Waiting: "Admitted",
        "In Progress": "Under Treatment",
      };
      const nextPatientStatus = patientStatusByTriageStatus[updatedCase.status];

      if (updatedCase.patientId && nextPatientStatus) {
        const storedPatients = readStorage(PATIENT_STORAGE_KEY, []);
        let patientChanged = false;

        const syncedPatients = storedPatients.map((patient) => {
          if (!matchesPatientReference(patient, updatedCase.patientId))
            return patient;
          if (patient.status === nextPatientStatus) return patient;

          patientChanged = true;
          const oldPatientStatus = patient.status || "Admitted";
          const historyEntry = {
            id: `triage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            action: "Patient status updated from Triage",
            details: `${oldPatientStatus} → ${nextPatientStatus} (Triage: ${updatedCase.status})`,
            date: new Date().toLocaleDateString(),
            timestamp: new Date().toISOString(),
          };

          return {
            ...patient,
            status: nextPatientStatus,
            activityHistory: [
              historyEntry,
              ...(Array.isArray(patient.activityHistory)
                ? patient.activityHistory
                : []),
            ],
          };
        });

        if (patientChanged) {
          localStorage.setItem(
            PATIENT_STORAGE_KEY,
            JSON.stringify(syncedPatients),
          );
          setPatients(syncedPatients);
          logActivity({
            type: "PATIENT_STATUS_CHANGED",
            description: `Patient status updated to ${nextPatientStatus} from Triage for ${updatedCase.patient}`,
            entityType: "patient",
            entityId: updatedCase.patientId,
            entityName: updatedCase.patient,
            patientId: updatedCase.patientId,
            patientName: updatedCase.patient,
            details: {
              triageStatus: updatedCase.status,
              newPatientStatus: nextPatientStatus,
            },
          });
        }
      }

      if (previousCase.priority !== updatedCase.priority) {
        logActivity({
          type: "TRIAGE_PRIORITY_CHANGED",
          description: `Triage priority changed from ${previousCase.priority} to ${updatedCase.priority} for ${updatedCase.patient}`,
          entityType: "triage",
          entityId: updatedCase.id,
          entityName: updatedCase.patient,
          patientId: updatedCase.patientId,
          patientName: updatedCase.patient,
          details: {
            previousPriority: previousCase.priority,
            newPriority: updatedCase.priority,
          },
        });
      }

      if (previousCase.status !== updatedCase.status) {
        logActivity({
          type: "TRIAGE_STATUS_CHANGED",
          description: `Triage status changed from ${previousCase.status} to ${updatedCase.status} for ${updatedCase.patient}`,
          entityType: "triage",
          entityId: updatedCase.id,
          entityName: updatedCase.patient,
          patientId: updatedCase.patientId,
          patientName: updatedCase.patient,
          details: {
            previousStatus: previousCase.status,
            newStatus: updatedCase.status,
          },
        });
      }

      if (isReassessment) {
        logActivity({
          type: "TRIAGE_REASSESSMENT",
          description: `Triage reassessment recorded for ${updatedCase.patient}`,
          entityType: "triage",
          entityId: updatedCase.id,
          entityName: updatedCase.patient,
          patientId: updatedCase.patientId,
          patientName: updatedCase.patient,
          details: {
            priority: updatedCase.priority,
            status: updatedCase.status,
            department: updatedCase.department,
            assignedPractitioner: updatedCase.assignedPractitionerName || null,
            vitals: updatedCase.vitals,
          },
        });
      }

      if (
        previousCase.assignedPractitionerId !==
        updatedCase.assignedPractitionerId
      ) {
        logActivity({
          type: "TRIAGE_PRACTITIONER_ASSIGNED",
          description: updatedCase.assignedPractitionerName
            ? `${updatedCase.assignedPractitionerName} assigned to ${updatedCase.patient}`
            : `Practitioner unassigned from ${updatedCase.patient}`,
          entityType: "triage",
          entityId: updatedCase.id,
          entityName: updatedCase.patient,
          patientId: updatedCase.patientId,
          patientName: updatedCase.patient,
          details: {
            previousPractitioner: previousCase.assignedPractitionerName || null,
            newPractitioner: updatedCase.assignedPractitionerName || null,
          },
        });
      }

      if (
        previousCase.department !== updatedCase.department ||
        previousCase.complaint !== updatedCase.complaint ||
        previousCase.notes !== updatedCase.notes ||
        JSON.stringify(previousCase.vitals) !==
          JSON.stringify(updatedCase.vitals)
      ) {
        logActivity({
          type: "TRIAGE_DETAILS_UPDATED",
          description: `Triage assessment updated for ${updatedCase.patient}`,
          entityType: "triage",
          entityId: updatedCase.id,
          entityName: updatedCase.patient,
          patientId: updatedCase.patientId,
          patientName: updatedCase.patient,
          details: {
            department: updatedCase.department,
            complaint: updatedCase.complaint,
          },
        });
      }

      saveDailySnapshot();
      window.dispatchEvent(new Event("er-nexus-data-updated"));

      setSelectedCase(null);
    } catch (error) {
      console.error("Could not update triage case:", error);
      alert("Could not save the triage changes. Please try again.");
    }
  };

  const resetFilters = () => {
    setSearch("");
    setPriorityFilter("All");
    setStatusFilter("All");
    setDepartmentFilter("All");
    setSortBy("priority");
  };

  const hasActiveFilters =
    search !== "" ||
    priorityFilter !== "All" ||
    statusFilter !== "All" ||
    departmentFilter !== "All";

  const patientsWithoutActiveCases = patients.filter(
    (patient) => getActiveCasesForPatient(cases, patient).length === 0,
  ).length;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 pb-8">
      {/* Page heading */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-teal-500" />
            <p className="text-xs font-bold uppercase tracking-[1.5px] text-teal-600 dark:text-teal-400">
              Emergency Operations
            </p>
          </div>

          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Triage Management
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Monitor incoming emergency cases, review triage classifications and
            track patient queue status.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900/50 dark:bg-emerald-500/10">
            <Activity
              size={17}
              className="text-emerald-600 dark:text-emerald-400"
            />
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Triage Queue Active
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
          >
            <UserPlus size={17} />
            Add Patient to Triage
          </button>
        </div>
      </div>

      {/* Registry connection information */}

      <div className="flex flex-col gap-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-4 dark:border-teal-900/50 dark:bg-teal-500/5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-100 p-2.5 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
            <UserRound size={19} />
          </div>

          <div>
            <p className="text-sm font-bold text-slate-800 dark:text-white">
              Patient Registry Connected
            </p>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {patients.length} registered patients ·{" "}
              {patientsWithoutActiveCases} without an active triage case
            </p>
          </div>
        </div>

        <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
          Linked using Patient Record ID
        </span>
      </div>

      {/* Stats */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TriageStat
          title="Total Cases"
          value={cases.length}
          description="All registered triage cases"
          icon={ClipboardList}
          color="blue"
        />

        <TriageStat
          title="Critical Cases"
          value={criticalCases}
          description="Require immediate attention"
          icon={AlertTriangle}
          color="red"
        />

        <TriageStat
          title="Waiting Patients"
          value={waitingCases}
          description="Awaiting further assessment"
          icon={Clock3}
          color="orange"
        />

        <TriageStat
          title="Completed Cases"
          value={completedCases}
          description="Triage process completed"
          icon={CheckCircle2}
          color="green"
        />
      </div>

      {/* Operational metrics — each card opens its underlying records. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <InteractiveMetricCard
          title="Average Active Wait"
          value={`${averageActiveWait} min`}
          description="Calculated from case creation timestamps · Click to view active cases"
          icon={Clock3}
          tone="blue"
          onClick={() => setMetricModal("activeWait")}
        />
        <InteractiveMetricCard
          title="Long Waiting Cases"
          value={longWaitingCases.length}
          description="Active cases waiting 30 minutes or more · Click to inspect"
          icon={AlertTriangle}
          tone="red"
          onClick={() => setMetricModal("longWait")}
        />
        <InteractiveMetricCard
          title="Available Practitioners"
          value={availablePractitioners.length}
          description="Doctors and surgeons not marked Off Duty · Click to view"
          icon={Stethoscope}
          tone="teal"
          onClick={() => setMetricModal("practitioners")}
        />
      </div>

      {/* Priority overview */}

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#142630] sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
              Priority Overview
            </h3>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Distribution of currently registered cases
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowFilters(true);
              window.requestAnimationFrame(() => {
                document.getElementById("triage-queue")?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              });
            }}
            aria-label="Open triage queue filters"
            aria-expanded={showFilters}
            title="Open queue filters"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:hover:bg-white/10 dark:hover:text-teal-300"
          >
            <SlidersHorizontal size={19} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {priorities.map((priority) => {
            const count = cases.filter(
              (item) => item.priority === priority,
            ).length;

            const percentage =
              cases.length > 0 ? (count / cases.length) * 100 : 0;

            const barColors = {
              Critical: "bg-red-500",
              High: "bg-orange-500",
              Medium: "bg-amber-500",
              Low: "bg-emerald-500",
            };

            return (
              <button
                key={priority}
                type="button"
                onClick={() => {
                  setPriorityFilter(
                    priorityFilter === priority ? "All" : priority,
                  );
                  setShowFilters(true);
                }}
                className={`rounded-xl p-2 text-left transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:hover:bg-white/5 ${priorityFilter === priority ? "bg-teal-50 ring-1 ring-teal-200 dark:bg-teal-500/10 dark:ring-teal-900" : ""}`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <PriorityBadge priority={priority} />

                  <span className="text-sm font-bold text-slate-800 dark:text-white">
                    {count}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full transition-all ${barColors[priority]}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <p className="mt-2 text-[10px] text-slate-400">
                  {Math.round(percentage)}% of all cases · Click to filter
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Queue table */}

      <div
        id="triage-queue"
        className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700 dark:bg-[#142630]"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-700 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
              Triage Queue
            </h3>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {filteredCases.length} of {cases.length} cases displayed
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-[#192F3A] sm:w-64">
              <Search size={16} className="shrink-0 text-slate-400" />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search patients or cases..."
                className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400 dark:text-white"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((previous) => !previous)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                showFilters || hasActiveFilters
                  ? "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900 dark:bg-teal-500/10 dark:text-teal-400"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/5"
              }`}
            >
              <Filter size={15} />
              Filters
              <ChevronDown
                size={14}
                className={`transition-transform ${showFilters ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-4 border-b border-slate-100 bg-slate-50/70 p-5 dark:border-slate-700 dark:bg-[#192F3A] sm:grid-cols-2 xl:grid-cols-4 sm:p-6">
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Priority
              </label>

              <select
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value)}
                className={inputClass}
              >
                <option value="All">All Priorities</option>
                {priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Case Status
              </label>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={inputClass}
              >
                <option value="All">All Statuses</option>
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Department
              </label>
              <select
                value={departmentFilter}
                onChange={(event) => setDepartmentFilter(event.target.value)}
                className={inputClass}
              >
                <option value="All">All Departments</option>
                {[
                  ...new Set([
                    ...departments,
                    ...cases.map((item) => item.department).filter(Boolean),
                  ]),
                ].map((department) => (
                  <option key={department}>{department}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sort Queue By
              </label>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className={inputClass}
              >
                <option value="priority">Priority (highest first)</option>
                <option value="wait">Longest waiting</option>
                <option value="arrival">Oldest arrival</option>
                <option value="name">Patient name</option>
              </select>
            </div>
            {hasActiveFilters && (
              <div className="sm:col-span-2 xl:col-span-4">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex items-center gap-2 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400"
                >
                  <RotateCcw size={14} />
                  Reset all filters
                </button>
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 dark:border-slate-700 dark:bg-[#192F3A]">
                {[
                  "Patient",
                  "Initial Complaint",
                  "Department",
                  "Priority",
                  "Status",
                  "Arrival",
                  "Action",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-5 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-400"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredCases.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-slate-100 transition hover:bg-slate-50/70 dark:border-slate-700 dark:hover:bg-white/5"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <ProfileAvatar
                        src={getLinkedPatient(patients, item)?.profilePicture}
                        name={item.patient}
                      />

                      <div>
                        <p className="whitespace-nowrap text-sm font-semibold text-slate-800 dark:text-white">
                          {item.patient}
                        </p>

                        <p className="mt-1 text-[10px] text-slate-400">
                          {item.patientId} · {item.age} yrs
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="max-w-[220px] px-5 py-4">
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.complaint}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <span className="whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">
                      {item.department}
                    </span>
                    {item.assignedPractitionerName &&
                      (() => {
                        const assignedPerson = staff.find(
                          (person) =>
                            person.id === item.assignedPractitionerId ||
                            person.identityNumber ===
                              item.assignedPractitionerId,
                        );
                        return (
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-teal-600 dark:text-teal-400">
                            <ProfileAvatar
                              src={assignedPerson?.photo}
                              name={item.assignedPractitionerName}
                              size="sm"
                              tone="blue"
                            />
                            <span>
                              Assigned: {item.assignedPractitionerName}
                            </span>
                          </div>
                        );
                      })()}
                  </td>

                  <td className="px-5 py-4">
                    <PriorityBadge priority={item.priority} />
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={item.status} />
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                      <Clock3 size={14} />
                      {item.arrivalTime}
                    </div>
                    {item.status !== "Completed" &&
                      getCaseWaitMinutes(item, clock) >= 30 && (
                        <p className="mt-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          Overdue ·{" "}
                          {formatWaitTime(getCaseWaitMinutes(item, clock))}
                        </p>
                      )}
                    {item.status !== "Completed" &&
                      getCaseWaitMinutes(item, clock) < 30 && (
                        <p className="mt-1 text-[10px] text-slate-400">
                          Wait {formatWaitTime(getCaseWaitMinutes(item, clock))}
                        </p>
                      )}
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setSelectedCase(item)}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-teal-900 dark:hover:bg-teal-500/10 dark:hover:text-teal-400"
                    >
                      <Eye size={14} />
                      Review
                    </button>
                  </td>
                </tr>
              ))}

              {filteredCases.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-5 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-700">
                      <Search size={22} />
                    </div>

                    <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-white">
                      No matching cases found
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Try changing your search or filters.
                    </p>

                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 text-xs font-bold text-teal-600 hover:text-teal-700 dark:text-teal-400"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col justify-between gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-700 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            Showing {filteredCases.length} cases
          </p>

          <p className="text-[10px] text-slate-400">
            Demonstration triage data · Not for clinical decision-making
          </p>
        </div>
      </div>

      {metricModal && (
        <MetricDetailsModal
          type={metricModal}
          cases={
            metricModal === "longWait" ? longWaitingCases : activeCasesWithWait
          }
          practitioners={availablePractitioners}
          patients={patients}
          onClose={() => setMetricModal(null)}
          onReview={(item) => {
            const originalCase = cases.find((entry) => entry.id === item.id);
            setMetricModal(null);
            if (originalCase) setSelectedCase(originalCase);
          }}
        />
      )}

      {showAddModal && (
        <AddTriageModal
          patients={patients}
          cases={cases}
          onClose={() => setShowAddModal(false)}
          onSave={addTriageCase}
        />
      )}

      {selectedCase && (
        <ReviewModal
          selectedCase={selectedCase}
          patient={getLinkedPatient(patients, selectedCase)}
          staff={staff}
          onClose={() => setSelectedCase(null)}
          onSave={saveCase}
        />
      )}
    </div>
  );
}
