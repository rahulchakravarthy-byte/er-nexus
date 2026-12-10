
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  Filter,
  X,
  Phone,
  Mail,
  Stethoscope,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  Eye,
  BriefcaseMedical,
  IdCard,
  UserRound,
  ImagePlus,
  Download,
  ArrowUpDown,
  RefreshCw,
  Building2,
  CalendarDays,
  Activity,
  ChevronDown,
  FileSpreadsheet,
  ShieldCheck,
  UserCheck,
  UserX,
  SlidersHorizontal,
  Camera,
  ClipboardList,
  CircleCheck,
} from "lucide-react";

import {
  logActivity,
  saveDailySnapshot,
} from "../utils/activityLog";

const STORAGE_KEY = "er-nexus-staff";
const ID_COUNTER_KEY = "er-nexus-staff-id-counters";

const departments = [
  "Emergency",
  "General Medicine",
  "General Surgery",
  "Cardiology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
  "Gynecology",
  "Pulmonology",
  "Nephrology",
  "Others",
];

const roles = [
  "Doctor",
  "Nurse",
  "Surgeon",
  "Technician",
  "Paramedic",
  "Support Staff",
];

const availabilityOptions = [
  "Available",
  "On Duty",
  "Off Duty",
];

const shiftOptions = [
  "Morning",
  "Evening",
  "Night",
  "Flexible",
];

const initialStaff = [
  {
    id: "ST-1001",
    identityNumber: "DOC-0001",
    name: "Dr. Ananya Rao",
    role: "Doctor",
    department: "Emergency",
    phone: "9876543210",
    email: "ananya.rao@ernexus.demo",
    availability: "On Duty",
    shift: "Morning",
    experience: "8 years",
    photo: "",
  },
  {
    id: "ST-1002",
    identityNumber: "DOC-0002",
    name: "Dr. Arjun Mehta",
    role: "Surgeon",
    department: "General Surgery",
    phone: "9876543211",
    email: "arjun.mehta@ernexus.demo",
    availability: "Available",
    shift: "Evening",
    experience: "10 years",
    photo: "",
  },
  {
    id: "ST-1003",
    identityNumber: "STF-0001",
    name: "Priya Sharma",
    role: "Nurse",
    department: "Emergency",
    phone: "9876543212",
    email: "priya.sharma@ernexus.demo",
    availability: "On Duty",
    shift: "Morning",
    experience: "5 years",
    photo: "",
  },
  {
    id: "ST-1004",
    identityNumber: "DOC-0003",
    name: "Dr. Rohan Kumar",
    role: "Doctor",
    department: "Cardiology",
    phone: "9876543213",
    email: "rohan.kumar@ernexus.demo",
    availability: "Off Duty",
    shift: "Night",
    experience: "6 years",
    photo: "",
  },
  {
    id: "ST-1005",
    identityNumber: "STF-0002",
    name: "Sneha Nair",
    role: "Nurse",
    department: "General Medicine",
    phone: "9876543214",
    email: "sneha.nair@ernexus.demo",
    availability: "Available",
    shift: "Evening",
    experience: "4 years",
    photo: "",
  },
];

const emptyForm = {
  name: "",
  role: "Doctor",
  department: "Emergency",
  phone: "",
  email: "",
  availability: "Available",
  shift: "Morning",
  experience: "",
  photo: "",
};

function isDoctor(role) {
  return role === "Doctor" || role === "Surgeon";
}

function readCounters() {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(ID_COUNTER_KEY) || "{}"
    );

    return {
      DOC: Math.max(0, Number(parsed.DOC) || 0),
      STF: Math.max(0, Number(parsed.STF) || 0),
      RECORD: Math.max(1000, Number(parsed.RECORD) || 1000),
    };
  } catch (error) {
    console.error("Could not read staff ID counters:", error);

    return {
      DOC: 0,
      STF: 0,
      RECORD: 1000,
    };
  }
}

function writeCounters(counters) {
  try {
    localStorage.setItem(
      ID_COUNTER_KEY,
      JSON.stringify(counters)
    );
    return true;
  } catch (error) {
    console.error("Could not save staff ID counters:", error);
    return false;
  }
}

function syncCounters(staffList) {
  const counters = readCounters();

  staffList.forEach((person) => {
    const identityMatch = person.identityNumber?.match(
      /^(DOC|STF)-(\d+)$/
    );

    if (identityMatch) {
      const prefix = identityMatch[1];

      counters[prefix] = Math.max(
        counters[prefix],
        Number(identityMatch[2])
      );
    }

    const recordNumber = Number(
      person.id?.replace("ST-", "")
    );

    if (Number.isFinite(recordNumber)) {
      counters.RECORD = Math.max(
        counters.RECORD,
        recordNumber
      );
    }
  });

  writeCounters(counters);
  return counters;
}

function generateIdentityNumber(role) {
  const counters = readCounters();
  const prefix = isDoctor(role) ? "DOC" : "STF";

  counters[prefix] += 1;

  const identityNumber =
    `${prefix}-${String(counters[prefix]).padStart(4, "0")}`;

  writeCounters(counters);

  return identityNumber;
}

function generateStaffRecordId() {
  const counters = readCounters();

  counters.RECORD += 1;

  const id = `ST-${counters.RECORD}`;

  writeCounters(counters);

  return id;
}

function loadStaff() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : initialStaff;

    if (!Array.isArray(parsed)) {
      return initialStaff;
    }

    syncCounters(parsed);

    const usedNumbers = new Set();

    const repairedStaff = parsed.map((person) => {
      const prefix = isDoctor(person.role) ? "DOC" : "STF";

      let identityNumber = person.identityNumber;

      const valid =
        typeof identityNumber === "string" &&
        identityNumber.startsWith(`${prefix}-`) &&
        !usedNumbers.has(identityNumber);

      if (!valid) {
        identityNumber = generateIdentityNumber(person.role);
      }

      usedNumbers.add(identityNumber);

      const oldRandomPhoto =
        typeof person.photo === "string" &&
        person.photo.includes("randomuser.me");

      return {
        ...person,
        identityNumber,
        photo: oldRandomPhoto ? "" : person.photo || "",
        availability: availabilityOptions.includes(person.availability)
          ? person.availability
          : "Available",
        shift: shiftOptions.includes(person.shift)
          ? person.shift
          : "Morning",
      };
    });

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(repairedStaff)
    );

    return repairedStaff;
  } catch (error) {
    console.error("Could not load staff records:", error);
    return initialStaff;
  }
}

function persistStaff(updatedStaff) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updatedStaff)
    );

    window.dispatchEvent(
      new Event("er-nexus-data-updated")
    );

    return true;
  } catch (error) {
    console.error("Could not save staff records:", error);

    window.alert(
      "Could not save staff records. Browser storage may be full. Try using a smaller profile image."
    );

    return false;
  }
}

function exportCSV(staffList) {
  const headers = [
    "Staff Record ID",
    "Identity Number",
    "Name",
    "Role",
    "Department",
    "Phone",
    "Email",
    "Availability",
    "Shift",
    "Experience",
  ];

  const rows = staffList.map((person) => [
    person.id,
    person.identityNumber,
    person.name,
    person.role,
    person.department,
    person.phone,
    person.email || "",
    person.availability,
    person.shift,
    person.experience || "",
  ]);

  const escapeCSV = (value) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const csv = [
    headers,
    ...rows,
  ]
    .map((row) => row.map(escapeCSV).join(","))
    .join("\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `ER-Nexus-Staff-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

function Avatar({ person, size = "normal" }) {
  const sizeClass =
    size === "large"
      ? "h-24 w-24"
      : size === "small"
        ? "h-9 w-9"
        : "h-11 w-11";

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-teal-100 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 ${sizeClass}`}
    >
      {person.photo ? (
        <img
          src={person.photo}
          alt={`${person.name} profile`}
          className="h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <UserRound
          size={size === "large" ? 38 : size === "small" ? 17 : 20}
        />
      )}
    </div>
  );
}

function AvailabilityBadge({ status }) {
  const styles = {
    Available:
      "border-emerald-200 bg-emerald-50 text-emerald-700",
    "On Duty":
      "border-blue-200 bg-blue-50 text-blue-700",
    "Off Duty":
      "border-slate-200 bg-slate-100 text-slate-600",
  };

  const Icon =
    status === "Available"
      ? CheckCircle2
      : status === "On Duty"
        ? Clock3
        : AlertCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
        styles[status] || styles["Off Duty"]
      }`}
    >
      <Icon size={13} />
      {status || "Unknown"}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  description,
  onClick,
  active,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 ${
        active
          ? "border-teal-500 ring-2 ring-teal-100 dark:ring-teal-900"
          : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <h3 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {value}
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={21} />
        </div>
      </div>
    </button>
  );
}

function SectionTitle({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <div className="flex items-center gap-2">
          <Icon size={18} className="text-teal-700" />
          <h2 className="font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
        </div>

        {description && (
          <p className="mt-1 text-xs text-slate-500">
            {description}
          </p>
        )}
      </div>

      {action}
    </div>
  );
}

function StaffModal({ staff, onClose, onSave }) {
  const [form, setForm] = useState(
    staff ? { ...staff } : { ...emptyForm }
  );

  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handlePhotoUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setPhotoError("");

    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 750 * 1024) {
      setPhotoError(
        "Please choose an image smaller than 750 KB."
      );
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateField("photo", reader.result);
      } else {
        setPhotoError("Could not read this image.");
      }
    };

    reader.onerror = () => {
      setPhotoError("Could not read this image.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Please enter the staff member's name.");
      return;
    }

    if (!/^\d{10}$/.test(form.phone.trim())) {
      setError("Enter a valid 10-digit phone number.");
      return;
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    onSave({
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      experience: form.experience.trim(),
      photo: form.photo || "",
    });
  };

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-5 dark:border-slate-700 dark:bg-slate-900 sm:px-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {staff ? "Edit Staff Member" : "Add Staff Member"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Maintain personnel information and availability.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close staff form"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          {staff && (
            <div className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50 p-3 dark:border-teal-900 dark:bg-teal-950/30">
              <IdCard size={19} className="text-teal-700" />

              <div>
                <p className="text-xs text-teal-700">
                  Existing identity number
                </p>
                <p className="text-sm font-bold text-teal-800">
                  {staff.identityNumber}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">
              Full Name *
              <input
                className={inputClass}
                placeholder="Enter full name"
                value={form.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                autoFocus
              />
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Role *
              <select
                className={inputClass}
                value={form.role}
                onChange={(event) =>
                  updateField("role", event.target.value)
                }
              >
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Department *
              <select
                className={inputClass}
                value={form.department}
                onChange={(event) =>
                  updateField("department", event.target.value)
                }
              >
                {departments.map((department) => (
                  <option key={department}>{department}</option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Phone Number *
              <input
                className={inputClass}
                placeholder="10-digit phone number"
                inputMode="numeric"
                maxLength={10}
                value={form.phone}
                onChange={(event) =>
                  updateField(
                    "phone",
                    event.target.value.replace(/\D/g, "")
                  )
                }
              />
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Email Address
              <input
                type="email"
                className={inputClass}
                placeholder="name@example.com"
                value={form.email}
                onChange={(event) =>
                  updateField("email", event.target.value)
                }
              />
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Availability
              <select
                className={inputClass}
                value={form.availability}
                onChange={(event) =>
                  updateField("availability", event.target.value)
                }
              >
                {availabilityOptions.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Shift
              <select
                className={inputClass}
                value={form.shift}
                onChange={(event) =>
                  updateField("shift", event.target.value)
                }
              >
                {shiftOptions.map((shift) => (
                  <option key={shift}>{shift}</option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">
              Experience
              <input
                className={inputClass}
                placeholder="e.g. 5 years"
                value={form.experience}
                onChange={(event) =>
                  updateField("experience", event.target.value)
                }
              />
            </label>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Profile Picture
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Optional. Image files up to 750 KB.
                </span>
              </label>

              <div className="mt-3 flex flex-col gap-4 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700 sm:flex-row sm:items-center">
                <Avatar person={form} size="large" />

                <div className="min-w-0 flex-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:text-slate-200">
                    <Camera size={17} />
                    Upload Picture

                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoUpload}
                    />
                  </label>

                  {form.photo && (
                    <button
                      type="button"
                      onClick={() => {
                        updateField("photo", "");
                        setPhotoError("");
                      }}
                      className="ml-2 mt-2 text-sm font-semibold text-red-600"
                    >
                      Remove picture
                    </button>
                  )}

                  <p className="mt-2 text-xs text-slate-500">
                    {form.photo
                      ? "Profile picture selected."
                      : "No profile picture selected."}
                  </p>
                </div>
              </div>

              {photoError && (
                <p className="mt-2 text-xs text-red-600">
                  {photoError}
                </p>
              )}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-700 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {staff ? "Save Changes" : "Add Staff Member"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StaffDetails({ staff, onClose, onEdit, onAvailabilityChange }) {
  if (!staff) return null;

  const details = [
    ["Staff Record ID", staff.id, IdCard],
    ["Identity Number", staff.identityNumber, ShieldCheck],
    ["Department", staff.department, Stethoscope],
    ["Phone", staff.phone, Phone],
    ["Email", staff.email || "Not provided", Mail],
    ["Shift", staff.shift, Clock3],
    ["Experience", staff.experience || "Not provided", BriefcaseMedical],
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 dark:border-slate-700 sm:px-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Staff Profile
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              ER Nexus personnel record
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close profile"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-col items-center text-center">
            <Avatar person={staff} size="large" />

            <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
              {staff.name}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {staff.role}
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <span className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700">
                {staff.identityNumber}
              </span>

              <AvailabilityBadge status={staff.availability} />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {details.map(([label, value, Icon]) => (
              <div
                key={label}
                className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Icon size={14} />
                  {label}
                </div>

                <p className="mt-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Update availability
            </p>

            <div className="grid grid-cols-3 gap-2">
              {availabilityOptions.map((status) => (
                <button
                  key={status}
                  onClick={() => onAvailabilityChange(staff, status)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    staff.availability === status
                      ? "border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                      : "border-slate-200 text-slate-600 hover:border-teal-400 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => onEdit(staff)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Pencil size={16} />
            Edit Staff Details
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Staff() {
  const [staffList, setStaffList] = useState(loadStaff);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [availabilityFilter, setAvailabilityFilter] = useState("All Statuses");
  const [shiftFilter, setShiftFilter] = useState("All Shifts");
  const [sortBy, setSortBy] = useState("name-asc");

  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [viewingStaff, setViewingStaff] = useState(null);

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  useEffect(() => {
    persistStaff(staffList);
    saveDailySnapshot();
  }, [staffList]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowModal(false);
        setEditingStaff(null);
        setViewingStaff(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const stats = useMemo(() => {
    const total = staffList.length;

    return {
      total,
      doctors: staffList.filter((person) =>
        isDoctor(person.role)
      ).length,
      nurses: staffList.filter(
        (person) => person.role === "Nurse"
      ).length,
      available: staffList.filter(
        (person) => person.availability === "Available"
      ).length,
      onDuty: staffList.filter(
        (person) => person.availability === "On Duty"
      ).length,
      offDuty: staffList.filter(
        (person) => person.availability === "Off Duty"
      ).length,
    };
  }, [staffList]);

  const departmentSummary = useMemo(() => {
    return departments
      .map((department) => ({
        name: department,
        count: staffList.filter(
          (person) => person.department === department
        ).length,
      }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    const term = search.toLowerCase().trim();

    const result = staffList.filter((person) => {
      const searchable = [
        person.name,
        person.id,
        person.identityNumber,
        person.department,
        person.role,
        person.phone,
        person.email,
        person.shift,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!term || searchable.includes(term)) &&
        (departmentFilter === "All Departments" ||
          person.department === departmentFilter) &&
        (roleFilter === "All Roles" ||
          person.role === roleFilter) &&
        (availabilityFilter === "All Statuses" ||
          person.availability === availabilityFilter) &&
        (shiftFilter === "All Shifts" ||
          person.shift === shiftFilter)
      );
    });

    const sorters = {
      "name-asc": (a, b) => a.name.localeCompare(b.name),
      "name-desc": (a, b) => b.name.localeCompare(a.name),
      "department": (a, b) =>
        a.department.localeCompare(b.department),
      "role": (a, b) => a.role.localeCompare(b.role),
      "identity": (a, b) =>
        a.identityNumber.localeCompare(b.identityNumber),
    };

    return result.sort(sorters[sortBy] || sorters["name-asc"]);
  }, [
    staffList,
    search,
    departmentFilter,
    roleFilter,
    availabilityFilter,
    shiftFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    search ||
    departmentFilter !== "All Departments" ||
    roleFilter !== "All Roles" ||
    availabilityFilter !== "All Statuses" ||
    shiftFilter !== "All Shifts";

  const clearFilters = () => {
    setSearch("");
    setDepartmentFilter("All Departments");
    setRoleFilter("All Roles");
    setAvailabilityFilter("All Statuses");
    setShiftFilter("All Shifts");
  };

  const openAddModal = () => {
    setEditingStaff(null);
    setViewingStaff(null);
    setShowModal(true);
  };

  const openEditModal = (person) => {
    setViewingStaff(null);
    setEditingStaff(person);
    setShowModal(true);
  };

  const saveStaff = (form) => {
    if (editingStaff) {
      const previousStaff = editingStaff;

      const updatedPerson = {
        ...form,
        id: previousStaff.id,
        identityNumber:
          isDoctor(form.role) === isDoctor(previousStaff.role)
            ? previousStaff.identityNumber
            : generateIdentityNumber(form.role),
      };

      const updatedList = staffList.map((person) =>
        person.id === previousStaff.id
          ? updatedPerson
          : person
      );

      if (!persistStaff(updatedList)) return;

      setStaffList(updatedList);

      const changedFields = {};

      [
        "name",
        "role",
        "department",
        "phone",
        "email",
        "availability",
        "shift",
        "experience",
        "photo",
      ].forEach((field) => {
        if (
          (previousStaff[field] || "") !==
          (updatedPerson[field] || "")
        ) {
          changedFields[field] = {
            from: previousStaff[field] || "",
            to: updatedPerson[field] || "",
          };
        }
      });

      if (
        previousStaff.identityNumber !==
        updatedPerson.identityNumber
      ) {
        changedFields.identityNumber = {
          from: previousStaff.identityNumber,
          to: updatedPerson.identityNumber,
        };
      }

      if (Object.keys(changedFields).length > 0) {
        logActivity({
          type: "STAFF_UPDATED",
          description: `${updatedPerson.name}'s staff record was updated`,
          entityType: "staff",
          entityId: updatedPerson.id,
          entityName: updatedPerson.name,
          details: {
            identityNumber: updatedPerson.identityNumber,
            changes: changedFields,
          },
        });
      }
    } else {
      const newPerson = {
        ...form,
        id: generateStaffRecordId(),
        identityNumber: generateIdentityNumber(form.role),
      };

      const updatedList = [newPerson, ...staffList];

      if (!persistStaff(updatedList)) return;

      setStaffList(updatedList);

      logActivity({
        type: "STAFF_ADDED",
        description: `${newPerson.name} was added to the staff directory`,
        entityType: "staff",
        entityId: newPerson.id,
        entityName: newPerson.name,
        details: {
          identityNumber: newPerson.identityNumber,
          role: newPerson.role,
          department: newPerson.department,
          availability: newPerson.availability,
        },
      });
    }

    setShowModal(false);
    setEditingStaff(null);
  };

  const deleteStaff = (person) => {
    const confirmed = window.confirm(
      `Remove ${person.name} (${person.identityNumber}) from the staff directory?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    const updatedList = staffList.filter(
      (member) => member.id !== person.id
    );

    if (!persistStaff(updatedList)) return;

    setStaffList(updatedList);
    setViewingStaff(null);

    logActivity({
      type: "STAFF_REMOVED",
      description: `${person.name} was removed from the staff directory`,
      entityType: "staff",
      entityId: person.id,
      entityName: person.name,
      details: {
        identityNumber: person.identityNumber,
        role: person.role,
        department: person.department,
      },
    });
  };

  const updateAvailability = (person, newStatus) => {
    if (person.availability === newStatus) return;

    const updatedPerson = {
      ...person,
      availability: newStatus,
    };

    const updatedList = staffList.map((member) =>
      member.id === person.id
        ? updatedPerson
        : member
    );

    if (!persistStaff(updatedList)) return;

    setStaffList(updatedList);

    setViewingStaff((current) =>
      current?.id === person.id
        ? updatedPerson
        : current
    );

    logActivity({
      type: "STAFF_AVAILABILITY_CHANGED",
      description: `${person.name}'s availability changed from ${person.availability} to ${newStatus}`,
      entityType: "staff",
      entityId: person.id,
      entityName: person.name,
      details: {
        identityNumber: person.identityNumber,
        from: person.availability,
        to: newStatus,
      },
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 pb-8">
      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-teal-700 dark:text-teal-400">
            <Users size={16} />
            ER Nexus / Staff
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Medical Staff
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage personnel, identity records, departments and availability.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportCSV(filteredStaff)}
            disabled={filteredStaff.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-teal-500 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download size={17} />
            Export CSV
          </button>

          <button
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            <UserPlus size={17} />
            Add Staff Member
          </button>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Staff"
          value={stats.total}
          icon={Users}
          color="bg-teal-50 text-teal-700"
          description="Registered personnel"
          onClick={() => {
            clearFilters();
          }}
        />

        <StatCard
          label="Doctors & Surgeons"
          value={stats.doctors}
          icon={Stethoscope}
          color="bg-blue-50 text-blue-700"
          description="Medical practitioners"
          onClick={() => {
            setRoleFilter("All Roles");
            setDepartmentFilter("All Departments");
            setAvailabilityFilter("All Statuses");
            setShiftFilter("All Shifts");
            setSearch("");
          }}
        />

        <StatCard
          label="Nursing Staff"
          value={stats.nurses}
          icon={BriefcaseMedical}
          color="bg-violet-50 text-violet-700"
          description="Registered nurses"
          onClick={() => {
            clearFilters();
            setRoleFilter("Nurse");
          }}
          active={roleFilter === "Nurse"}
        />

        <StatCard
          label="Available Staff"
          value={stats.available}
          icon={UserCheck}
          color="bg-emerald-50 text-emerald-700"
          description="Marked as available"
          onClick={() => {
            clearFilters();
            setAvailabilityFilter("Available");
          }}
          active={availabilityFilter === "Available"}
        />
      </div>

      {/* AVAILABILITY OVERVIEW */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <SectionTitle
          icon={Activity}
          title="Availability Overview"
          description="Current availability recorded in the staff directory."
        />

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              label: "Available",
              count: stats.available,
              icon: CheckCircle2,
              color: "bg-emerald-500",
              text: "text-emerald-700",
              bg: "bg-emerald-50",
              status: "Available",
            },
            {
              label: "On Duty",
              count: stats.onDuty,
              icon: Clock3,
              color: "bg-blue-500",
              text: "text-blue-700",
              bg: "bg-blue-50",
              status: "On Duty",
            },
            {
              label: "Off Duty",
              count: stats.offDuty,
              icon: UserX,
              color: "bg-slate-500",
              text: "text-slate-600",
              bg: "bg-slate-100",
              status: "Off Duty",
            },
          ].map((item) => {
            const Icon = item.icon;

            const percentage = stats.total
              ? (item.count / stats.total) * 100
              : 0;

            return (
              <button
                key={item.label}
                onClick={() => {
                  clearFilters();
                  setAvailabilityFilter(item.status);
                }}
                className="rounded-xl border border-slate-100 p-4 text-left transition hover:border-teal-300 hover:shadow-sm dark:border-slate-700"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-lg p-2 ${item.bg} ${item.text}`}>
                      <Icon size={17} />
                    </span>

                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {item.label}
                    </span>
                  </div>

                  <span className="text-xl font-bold text-slate-900 dark:text-white">
                    {item.count}
                  </span>
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {percentage.toFixed(0)}% of registered personnel
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* DEPARTMENT OVERVIEW */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <SectionTitle
          icon={Building2}
          title="Department Distribution"
          description="Staff distribution across hospital departments."
        />

        {departmentSummary.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No department records available.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {departmentSummary.slice(0, 6).map((item) => (
              <button
                key={item.name}
                onClick={() => {
                  clearFilters();
                  setDepartmentFilter(item.name);
                }}
                className="flex items-center justify-between rounded-xl border border-slate-100 p-4 text-left transition hover:border-teal-300 hover:bg-teal-50/30 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="rounded-lg bg-teal-50 p-2 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                    <Building2 size={17} />
                  </span>

                  <span className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {item.name}
                  </span>
                </div>

                <span className="ml-2 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {item.count}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* STAFF DIRECTORY */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="space-y-4 border-b border-slate-100 p-5 dark:border-slate-700">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardList size={19} className="text-teal-700" />
                <h2 className="font-bold text-slate-900 dark:text-white">
                  Staff Directory
                </h2>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                Showing {filteredStaff.length} of {staffList.length} staff members
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                {staffList.length} Records
              </span>

              <button
                onClick={() => setShowAdvancedFilters((current) => !current)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  showAdvancedFilters
                    ? "border-teal-500 bg-teal-50 text-teal-700"
                    : "border-slate-200 text-slate-600 hover:border-teal-400 dark:border-slate-700 dark:text-slate-300"
                }`}
              >
                <SlidersHorizontal size={15} />
                More Filters
                <ChevronDown
                  size={14}
                  className={`transition ${showAdvancedFilters ? "rotate-180" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* SEARCH AND FILTERS */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="relative md:col-span-2 xl:col-span-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, ID, phone..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <select
              value={departmentFilter}
              onChange={(event) =>
                setDepartmentFilter(event.target.value)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option>All Departments</option>
              {departments.map((department) => (
                <option key={department}>{department}</option>
              ))}
            </select>

            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option>All Roles</option>
              {roles.map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>

            <select
              value={availabilityFilter}
              onChange={(event) =>
                setAvailabilityFilter(event.target.value)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option>All Statuses</option>
              {availabilityOptions.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </div>

          {showAdvancedFilters && (
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Shift
                <select
                  value={shiftFilter}
                  onChange={(event) => setShiftFilter(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option>All Shifts</option>
                  {shiftOptions.map((shift) => (
                    <option key={shift}>{shift}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Sort By
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="name-asc">Name: A to Z</option>
                  <option value="name-desc">Name: Z to A</option>
                  <option value="department">Department</option>
                  <option value="role">Role</option>
                  <option value="identity">Identity Number</option>
                </select>
              </label>
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                Filters are currently applied to the directory.
              </p>

              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400"
              >
                <RefreshCw size={13} />
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-4">Staff Member</th>
                <th className="px-5 py-4">Identity Number</th>
                <th className="px-5 py-4">Role / Department</th>
                <th className="px-5 py-4">Contact</th>
                <th className="px-5 py-4">Shift</th>
                <th className="px-5 py-4">Availability</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStaff.map((person) => (
                <tr
                  key={person.id}
                  className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <Avatar person={person} />

                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {person.name}
                        </p>

                        <p className="mt-0.5 text-xs text-slate-500">
                          {person.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <span className="rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-bold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                      {person.identityNumber}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {person.role}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {person.department}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <p className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <Phone size={13} className="text-slate-400" />
                      {person.phone}
                    </p>

                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <Mail size={13} />
                      {person.email || "No email"}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                      <Clock3 size={14} className="text-slate-400" />
                      {person.shift}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        const nextStatus =
                          person.availability === "Available"
                            ? "On Duty"
                            : person.availability === "On Duty"
                              ? "Off Duty"
                              : "Available";

                        updateAvailability(person, nextStatus);
                      }}
                      title="Click to cycle availability"
                      className="text-left"
                    >
                      <AvailabilityBadge status={person.availability} />
                    </button>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setViewingStaff(person)}
                        title="View details"
                        aria-label={`View ${person.name}`}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-950/40"
                      >
                        <Eye size={16} />
                      </button>

                      <button
                        onClick={() => openEditModal(person)}
                        title="Edit staff"
                        aria-label={`Edit ${person.name}`}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40"
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        onClick={() => deleteStaff(person)}
                        title="Delete staff"
                        aria-label={`Delete ${person.name}`}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredStaff.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Search size={25} />
                    </div>

                    <p className="mt-3 font-semibold text-slate-800 dark:text-white">
                      No staff members found
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Try changing your search or filters.
                    </p>

                    <button
                      onClick={clearFilters}
                      className="mt-3 text-sm font-semibold text-teal-700 dark:text-teal-400"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* DIRECTORY FOOTER */}
        <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <ShieldCheck size={13} className="mr-1 inline" />
            Staff data is stored in browser localStorage.
          </span>

          <span>
            Displaying {filteredStaff.length} of {staffList.length} records
          </span>
        </div>
      </div>

      {/* ADD / EDIT MODAL */}
      {showModal && (
        <StaffModal
          staff={editingStaff}
          onClose={() => {
            setShowModal(false);
            setEditingStaff(null);
          }}
          onSave={saveStaff}
        />
      )}

      {/* STAFF DETAILS MODAL */}
      {viewingStaff && (
        <StaffDetails
          staff={viewingStaff}
          onClose={() => setViewingStaff(null)}
          onEdit={openEditModal}
          onAvailabilityChange={updateAvailability}
        />
      )}
    </div>
  );
}
