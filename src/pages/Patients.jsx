import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  Search,
  Eye,
  X,
  UserRound,
  Phone,
  ClipboardList,
  ChevronDown,
  Check,
  Filter,
  CalendarDays,
  Clock3,
  Activity,
  Building2,
  FileText,
  AlertCircle,
  Hash,
  Stethoscope,
  ImagePlus,
  Upload,
  Pencil,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  History,
  UserCheck,
  RotateCcw,
} from "lucide-react";

import {
  logActivity,
  getLocalDate,
  saveDailySnapshot,
} from "../utils/activityLog";

const STORAGE_KEY = "er-nexus-patients";
const PATIENT_ID_COUNTER = "er-nexus-patient-id-counter";
const IDENTITY_COUNTER = "er-nexus-patient-identity-counter";
const PAGE_SIZE = 8;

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
  "Psychiatry",
  "Pulmonology",
  "Nephrology",
  "Gastroenterology",
  "Oncology",
  "Dentistry",
  "Others",
];

const complaints = [
  "Abdominal pain",
  "Accident injury",
  "Allergic reaction",
  "Ankle pain",
  "Back pain",
  "Breathing difficulty",
  "Burn injury",
  "Chest pain",
  "Cold and cough",
  "Convulsions",
  "Cough",
  "Dehydration",
  "Diarrhea",
  "Dizziness",
  "Ear pain",
  "Eye irritation",
  "Fainting",
  "Fever",
  "Fracture",
  "Head injury",
  "Headache",
  "High blood pressure",
  "Injury",
  "Joint pain",
  "Nausea",
  "Palpitations",
  "Skin rash",
  "Sore throat",
  "Stomach ache",
  "Vomiting",
  "Weakness",
  "Other",
];

const statuses = [
  "Admitted",
  "Under Observation",
  "Under Treatment",
  "Discharged",
];

const emptyForm = {
  name: "",
  age: "",
  gender: "",
  phone: "",
  emergencyPhone: "",
  department: "",
  customDepartment: "",
  complaint: "",
  customComplaint: "",
  notes: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-[#142630] dark:text-white";

const cardClass =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-[#142630]";

function getTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTimestamp() {
  return new Date().toISOString();
}

function migratePatients(list) {
  const usedIds = new Set();
  const usedIdentityIds = new Set();

  let nextId = 1024;
  let nextIdentity = 1;

  list.forEach((patient) => {
    const idNumber = Number(patient.id?.replace("PT-", ""));
    const identityNumber = Number(
      patient.identityNumber?.replace("PAT-", ""),
    );

    if (Number.isInteger(idNumber) && idNumber > 0) {
      nextId = Math.max(nextId, idNumber + 1);
    }

    if (Number.isInteger(identityNumber) && identityNumber > 0) {
      nextIdentity = Math.max(nextIdentity, identityNumber + 1);
    }
  });

  return list.map((patient) => {
    let id = patient.id;
    let identityNumber = patient.identityNumber;

    if (!id || usedIds.has(id)) {
      while (usedIds.has(`PT-${nextId}`)) {
        nextId++;
      }

      id = `PT-${nextId++}`;
    }

    if (!identityNumber || usedIdentityIds.has(identityNumber)) {
      while (
        usedIdentityIds.has(
          `PAT-${String(nextIdentity).padStart(4, "0")}`,
        )
      ) {
        nextIdentity++;
      }

      identityNumber = `PAT-${String(nextIdentity++).padStart(4, "0")}`;
    }

    usedIds.add(id);
    usedIdentityIds.add(identityNumber);

    return {
      ...patient,
      id,
      identityNumber,
      profilePicture: patient.profilePicture || "",
      activityHistory: Array.isArray(patient.activityHistory)
        ? patient.activityHistory
        : [],
    };
  });
}

function getStoredPatients() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (stored) {
      const parsed = JSON.parse(stored);

      if (Array.isArray(parsed)) {
        return migratePatients(parsed);
      }
    }
  } catch (error) {
    console.error("Could not load patients:", error);
  }

  return [];
}

function getNextId(
  counterKey,
  prefix,
  minimum,
  list,
  field,
  padding = 0,
) {
  const highest = list.reduce((max, patient) => {
    const number = Number(patient[field]?.replace(prefix, ""));

    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, minimum - 1);

  const stored = Number(
    localStorage.getItem(counterKey) || minimum,
  );

  const next = Math.max(minimum, highest + 1, stored);

  localStorage.setItem(counterKey, String(next + 1));

  return padding
    ? `${prefix}${String(next).padStart(padding, "0")}`
    : `${prefix}${next}`;
}

function addPatientHistory(patient, action, details = "") {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    details,
    date: getLocalDate(),
    time: getTime(),
    timestamp: getTimestamp(),
  };

  return {
    ...patient,
    activityHistory: [
      entry,
      ...(patient.activityHistory || []),
    ],
  };
}

/* --------------------------------------------------
   STATUS BADGE
-------------------------------------------------- */

function StatusBadge({ status }) {
  const styles = {
    Admitted:
      "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",

    "Under Observation":
      "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",

    "Under Treatment":
      "bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300",

    Discharged:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      <span className="mr-2 h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

/* --------------------------------------------------
   PROFILE AVATAR
-------------------------------------------------- */

function ProfileAvatar({
  src,
  size = "h-10 w-10",
  iconSize = 19,
}) {
  return (
    <div
      className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800`}
    >
      {src ? (
        <img
          src={src}
          alt="Patient"
          className="h-full w-full object-cover"
        />
      ) : (
        <UserRound size={iconSize} />
      )}
    </div>
  );
}

/* --------------------------------------------------
   PATIENT STAT CARD
-------------------------------------------------- */

function PatientStat({
  title,
  value,
  icon: Icon,
  color,
  description,
}) {
  return (
    <div
      className={`${cardClass} p-5 transition hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>

          <h3 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {value}
          </h3>

          <p className="mt-2 text-xs text-slate-400">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------
   FORM FIELD
-------------------------------------------------- */

function FormField({
  label,
  children,
  required = false,
}) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
        {label}

        {required && (
          <span className="ml-1 text-red-500">*</span>
        )}
      </label>

      {children}
    </div>
  );
}

/* --------------------------------------------------
   AUTOCOMPLETE
-------------------------------------------------- */

function Autocomplete({
  label,
  options,
  value,
  onChange,
  placeholder,
  required = false,
  customValue,
  onCustomChange,
  customPlaceholder,
  customOption,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(value || "");

  const wrapperRef = useRef(null);

  useEffect(() => {
    setSearch(value || "");
  }, [value]);

  // Close suggestions only when clicking outside this component.
  // This avoids the previous full-screen invisible overlay.
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick,
      );
    };
  }, []);

  const filteredOptions = options.filter((option) =>
    option.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const isCustom = value === customOption;

  const selectOption = (option) => {
    onChange(option);
    setSearch(option);
    setOpen(false);
  };

  return (
    <div className="space-y-2">
      <FormField label={label} required={required}>
        <div className="relative" ref={wrapperRef}>
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setOpen(false);
              }

              if (
                event.key === "Enter" &&
                filteredOptions.length > 0
              ) {
                event.preventDefault();
                selectOption(filteredOptions[0]);
              }
            }}
            placeholder={placeholder}
            className={inputClass}
            autoComplete="off"
          />

          <button
            type="button"
            aria-label={`Toggle ${label} suggestions`}
            onClick={() => setOpen((current) => !current)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-teal-600"
          >
            <ChevronDown
              size={18}
              className={`transition-transform ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>

          {open && (
            <div className="absolute left-0 right-0 top-full z-[60] mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#142630]">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => selectOption(option)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-teal-50 dark:text-slate-200 dark:hover:bg-teal-900/20"
                  >
                    {option}

                    {value === option && (
                      <Check
                        size={16}
                        className="text-teal-600"
                      />
                    )}
                  </button>
                ))
              ) : (
                <p className="px-3 py-3 text-sm text-slate-400">
                  No matching options
                </p>
              )}
            </div>
          )}
        </div>
      </FormField>

      {isCustom && (
        <input
          value={customValue}
          onChange={(event) =>
            onCustomChange(event.target.value)
          }
          placeholder={customPlaceholder}
          className={inputClass}
          required
        />
      )}
    </div>
  );
}

/* --------------------------------------------------
   REGISTRATION / EDIT MODAL
-------------------------------------------------- */

function RegistrationModal({
  onClose,
  onSave,
  patient = null,
}) {
  const isEditing = Boolean(patient);

  const [form, setForm] = useState(() =>
    patient
      ? {
          ...emptyForm,
          ...patient,
          customDepartment: "",
          customComplaint: "",
        }
      : emptyForm,
  );

  const [error, setError] = useState("");

  const [profilePicture, setProfilePicture] = useState(
    patient?.profilePicture || "",
  );

  const [pictureName, setPictureName] = useState("");

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handlePictureChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Please choose an image smaller than 2 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setProfilePicture(String(reader.result || ""));
      setPictureName(file.name);
      setError("");
    };

    reader.onerror = () => {
      setError("Could not read this image.");
    };

    reader.readAsDataURL(file);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (
      !form.name.trim() ||
      !form.age ||
      !form.gender ||
      !form.phone.trim() ||
      !form.emergencyPhone.trim() ||
      !form.department ||
      !form.complaint
    ) {
      setError(
        "Please complete all required fields and select a dropdown option.",
      );

      return;
    }

    const age = Number(form.age);

    if (!Number.isInteger(age) || age < 0 || age > 120) {
      setError(
        "Please enter a valid age between 0 and 120.",
      );

      return;
    }

    if (!/^\d{10}$/.test(form.phone.trim())) {
      setError(
        "Please enter a valid 10-digit patient phone number.",
      );

      return;
    }

    if (!/^\d{10}$/.test(form.emergencyPhone.trim())) {
      setError(
        "Please enter a valid 10-digit emergency contact number.",
      );

      return;
    }

    if (
      form.department === "Others" &&
      !form.customDepartment.trim()
    ) {
      setError("Please enter the custom department.");
      return;
    }

    if (
      form.complaint === "Other" &&
      !form.customComplaint.trim()
    ) {
      setError("Please enter the patient's complaint.");
      return;
    }

    onSave({
      name: form.name.trim(),
      age,
      gender: form.gender,
      phone: form.phone.trim(),
      emergencyPhone: form.emergencyPhone.trim(),

      department:
        form.department === "Others"
          ? form.customDepartment.trim()
          : form.department,

      complaint:
        form.complaint === "Other"
          ? form.customComplaint.trim()
          : form.complaint,

      notes: form.notes.trim(),
      profilePicture,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-5">
      <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#142630]">
        {/* HEADER */}

        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-[#142630] sm:p-6">
          <div>
            <p className="text-sm font-semibold text-teal-600">
              Patient management
            </p>

            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {isEditing
                ? "Edit Patient Details"
                : "Register New Patient"}
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              {isEditing
                ? `Updating ${patient.identityNumber}`
                : "Enter the patient's information below."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 p-5 sm:p-6"
        >
          {/* PERSONAL INFORMATION */}

          <section>
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
              <UserRound
                size={17}
                className="text-teal-600"
              />
              Personal Information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FormField label="Full Name" required>
                  <input
                    value={form.name}
                    onChange={(event) =>
                      updateField("name", event.target.value)
                    }
                    placeholder="Enter patient's full name"
                    className={inputClass}
                  />
                </FormField>
              </div>

              <FormField label="Age" required>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={form.age}
                  onChange={(event) =>
                    updateField("age", event.target.value)
                  }
                  placeholder="Enter age"
                  className={inputClass}
                />
              </FormField>

              <FormField label="Gender" required>
                <select
                  value={form.gender}
                  onChange={(event) =>
                    updateField("gender", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">
                    Prefer not to say
                  </option>
                </select>
              </FormField>
            </div>
          </section>

          {/* PROFILE PICTURE */}

          <section className="border-t border-slate-100 pt-5 dark:border-slate-700">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
              <ImagePlus
                size={17}
                className="text-teal-600"
              />

              Profile Picture

              <span className="font-normal text-slate-400">
                (Optional)
              </span>
            </h3>

            <div className="flex flex-col gap-4 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-600 sm:flex-row sm:items-center">
              <ProfileAvatar
                src={profilePicture}
                size="h-20 w-20"
                iconSize={34}
              />

              <div className="min-w-0 flex-1">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 dark:border-slate-600 dark:text-slate-200">
                  <Upload size={16} />
                  Choose image

                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePictureChange}
                    className="hidden"
                  />
                </label>

                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {pictureName || "No image selected."} · Maximum 2 MB
                </p>

                {profilePicture && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfilePicture("");
                      setPictureName("");
                    }}
                    className="mt-2 text-xs font-semibold text-red-600"
                  >
                    Remove picture
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* CONTACT INFORMATION */}

          <section className="border-t border-slate-100 pt-5 dark:border-slate-700">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
              <Phone
                size={17}
                className="text-teal-600"
              />
              Contact Information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Patient Phone Number"
                required
              >
                <input
                  type="tel"
                  maxLength={10}
                  value={form.phone}
                  onChange={(event) =>
                    updateField(
                      "phone",
                      event.target.value.replace(/\D/g, ""),
                    )
                  }
                  placeholder="10-digit phone number"
                  className={inputClass}
                />
              </FormField>

              <FormField
                label="Emergency Contact Number"
                required
              >
                <input
                  type="tel"
                  maxLength={10}
                  value={form.emergencyPhone}
                  onChange={(event) =>
                    updateField(
                      "emergencyPhone",
                      event.target.value.replace(/\D/g, ""),
                    )
                  }
                  placeholder="10-digit emergency number"
                  className={inputClass}
                />
              </FormField>
            </div>
          </section>

          {/* MEDICAL INFORMATION */}

          <section className="border-t border-slate-100 pt-5 dark:border-slate-700">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
              <Stethoscope
                size={17}
                className="text-teal-600"
              />
              Medical Information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <Autocomplete
                label="Department"
                options={departments}
                value={form.department}
                onChange={(value) => {
                  updateField("department", value);

                  if (value !== "Others") {
                    updateField("customDepartment", "");
                  }
                }}
                placeholder="Type to search departments..."
                required
                customOption="Others"
                customValue={form.customDepartment}
                onCustomChange={(value) =>
                  updateField("customDepartment", value)
                }
                customPlaceholder="Enter custom department"
              />

              <Autocomplete
                label="Initial Complaint"
                options={complaints}
                value={form.complaint}
                onChange={(value) => {
                  updateField("complaint", value);

                  if (value !== "Other") {
                    updateField("customComplaint", "");
                  }
                }}
                placeholder="Type to search complaints..."
                required
                customOption="Other"
                customValue={form.customComplaint}
                onCustomChange={(value) =>
                  updateField("customComplaint", value)
                }
                customPlaceholder="Enter patient's complaint"
              />
            </div>

            <div className="mt-4">
              <FormField label="Additional Notes">
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(event) =>
                    updateField("notes", event.target.value)
                  }
                  placeholder="Enter relevant information..."
                  className={inputClass}
                />
              </FormField>
            </div>
          </section>

          {/* ERROR */}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
              <AlertCircle
                size={18}
                className="mt-0.5 shrink-0"
              />

              {error}
            </div>
          )}

          {/* ACTIONS */}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-700 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/15 transition hover:bg-teal-700"
            >
              {isEditing ? (
                <Check size={17} />
              ) : (
                <UserPlus size={17} />
              )}

              {isEditing
                ? "Save Changes"
                : "Register Patient"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --------------------------------------------------
   PATIENT DETAILS MODAL
-------------------------------------------------- */

function PatientDetailsModal({
  patient,
  onClose,
  onEdit,
  onStatusChange,
}) {
  if (!patient) return null;

  const details = [
    {
      label: "Patient record ID",
      value: patient.id,
      icon: Hash,
    },
    {
      label: "Patient identity number",
      value: patient.identityNumber,
      icon: UserRound,
    },
    {
      label: "Age",
      value: `${patient.age} years`,
      icon: UserRound,
    },
    {
      label: "Gender",
      value: patient.gender,
      icon: UserRound,
    },
    {
      label: "Phone number",
      value: patient.phone,
      icon: Phone,
    },
    {
      label: "Emergency contact",
      value: patient.emergencyPhone,
      icon: Phone,
    },
    {
      label: "Department",
      value: patient.department,
      icon: Building2,
    },
    {
      label: "Initial complaint",
      value: patient.complaint,
      icon: ClipboardList,
    },
    {
      label: "Registration date",
      value: patient.date,
      icon: CalendarDays,
    },
    {
      label: "Arrival time",
      value: patient.arrivalTime,
      icon: Clock3,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-5">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-[#142630]">
        {/* HEADER */}

        <div className="flex items-start justify-between border-b border-slate-200 p-5 dark:border-slate-700 sm:p-6">
          <div>
            <p className="text-sm font-semibold text-teal-600">
              Patient profile
            </p>

            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Patient Details
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {/* PATIENT SUMMARY */}

          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-teal-100 bg-teal-50 p-4 dark:border-teal-900/40 dark:bg-teal-900/15">
            <ProfileAvatar
              src={patient.profilePicture}
              size="h-16 w-16"
              iconSize={30}
            />

            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {patient.name}
              </h3>

              <p className="mt-1 text-sm font-semibold text-teal-700 dark:text-teal-300">
                {patient.identityNumber}
              </p>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Record: {patient.id}
              </p>
            </div>

            <StatusBadge status={patient.status} />
          </div>

          {/* PATIENT INFORMATION */}

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Patient Information
              </h3>

              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-2 rounded-lg border border-teal-200 px-3 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-900 dark:text-teal-300"
              >
                <Pencil size={14} />
                Edit Details
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {details.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                >
                  <div className="mb-2 flex items-center gap-2 text-slate-400">
                    <Icon size={16} />

                    <span className="text-xs font-medium">
                      {label}
                    </span>
                  </div>

                  <p className="break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {value || "Not provided"}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* STATUS */}

          <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="mb-3 flex items-center gap-2">
              <Activity
                size={17}
                className="text-teal-600"
              />

              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Patient Status
              </h3>
            </div>

            <select
              value={patient.status}
              onChange={(event) =>
                onStatusChange(event.target.value)
              }
              className={inputClass}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <p className="mt-2 text-xs text-slate-400">
              Status changes are recorded in the patient's activity history.
            </p>
          </section>

          {/* NOTES */}

          <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="mb-3 flex items-center gap-2">
              <FileText
                size={17}
                className="text-teal-600"
              />

              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Additional Notes
              </h3>
            </div>

            <p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
              {patient.notes || "No additional notes."}
            </p>
          </section>

          {/* ACTIVITY TIMELINE */}

          <section>
            <div className="mb-4 flex items-center gap-2">
              <History
                size={18}
                className="text-teal-600"
              />

              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Patient Activity Timeline
              </h3>
            </div>

            {patient.activityHistory?.length ? (
              <div className="space-y-4">
                {patient.activityHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex gap-3"
                  >
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-900/20 dark:text-teal-300">
                      <Activity size={15} />
                    </div>

                    <div className="min-w-0 flex-1 border-b border-slate-100 pb-4 dark:border-slate-700">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white">
                        {entry.action}
                      </p>

                      {entry.details && (
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {entry.details}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-slate-400">
                        {entry.date} · {entry.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-400 dark:bg-slate-800/50">
                No additional activity history is available for this record.
              </p>
            )}
          </section>
        </div>

        {/* FOOTER */}

        <div className="flex justify-end border-t border-slate-200 p-5 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Close Profile
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------
   MAIN PATIENTS PAGE
-------------------------------------------------- */

export default function Patients() {
  const location = useLocation();
  const navigate = useNavigate();

  const [patients, setPatients] = useState(getStoredPatients);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");

  const [showRegistration, setShowRegistration] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [selectedPatientId, setSelectedPatientId] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);

  const selectedPatient = patients.find(
    (patient) => patient.id === selectedPatientId,
  );

  /* -----------------------------------------------
     SAVE PATIENT DATA
  ------------------------------------------------ */

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(patients),
      );

      saveDailySnapshot();

      window.dispatchEvent(
        new Event("er-nexus-data-updated"),
      );
    } catch (error) {
      console.error("Could not save patients:", error);
    }
  }, [patients]);

  /* -----------------------------------------------
     OPEN REGISTRATION FROM OTHER PAGES
  ------------------------------------------------ */

  useEffect(() => {
    if (location.state?.openRegister) {
      setShowRegistration(true);

      navigate(location.pathname, {
        replace: true,
        state: {},
      });
    }
  }, [location, navigate]);

  /* -----------------------------------------------
     RESET PAGINATION WHEN FILTERS CHANGE
  ------------------------------------------------ */

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    statusFilter,
    departmentFilter,
    sortBy,
  ]);

  /* -----------------------------------------------
     ACTIVITY LOGGING
  ------------------------------------------------ */

  const recordActivity = (
    patient,
    action,
    details,
  ) => {
    try {
      logActivity({
        type: "PATIENT_UPDATED",
        description: `${action}: ${patient.name}`,
        entityType: "patient",
        entityId: patient.id,
        entityName: patient.name,
        patientId: patient.id,
        patientName: patient.name,
        details: {
          description: details,
        },
      });
    } catch (error) {
      console.error(
        "Could not log patient activity:",
        error,
      );
    }
  };

  /* -----------------------------------------------
     REGISTER PATIENT
  ------------------------------------------------ */

  const registerPatient = (patientData) => {
    try {
      const newPatient = {
        ...patientData,

        id: getNextId(
          PATIENT_ID_COUNTER,
          "PT-",
          1024,
          patients,
          "id",
        ),

        identityNumber: getNextId(
          IDENTITY_COUNTER,
          "PAT-",
          1,
          patients,
          "identityNumber",
          4,
        ),

        status: "Admitted",
        date: getLocalDate(),
        arrivalTime: getTime(),
        activityHistory: [],
      };

      const patientWithHistory = addPatientHistory(
        newPatient,
        "Patient registered",
        "Patient record created.",
      );

      const updatedPatients = [
        patientWithHistory,
        ...patients,
      ];

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedPatients),
      );

      setPatients(updatedPatients);

      logActivity({
        type: "PATIENT_REGISTERED",
        description: `New patient ${newPatient.name} registered`,
        entityType: "patient",
        entityId: newPatient.id,
        entityName: newPatient.name,
        patientId: newPatient.id,
        patientName: newPatient.name,

        details: {
          department: newPatient.department,
          complaint: newPatient.complaint,
          status: newPatient.status,
        },
      });

      saveDailySnapshot();

      window.dispatchEvent(
        new Event("er-nexus-data-updated"),
      );

      setShowRegistration(false);
    } catch (error) {
      console.error(
        "Patient registration failed:",
        error,
      );

      alert(
        "Could not save the patient. Please try again.",
      );
    }
  };

  /* -----------------------------------------------
     UPDATE PATIENT DETAILS
  ------------------------------------------------ */

  const updatePatient = (patientData) => {
    if (!editingPatient) return;

    const original = editingPatient;

    const updatedPatient = addPatientHistory(
      {
        ...original,
        ...patientData,
      },
      "Patient details updated",
      "Patient information was edited.",
    );

    setPatients((current) =>
      current.map((patient) =>
        patient.id === original.id
          ? updatedPatient
          : patient,
      ),
    );

    recordActivity(
      updatedPatient,
      "Patient details updated",
      "Patient information edited.",
    );

    setEditingPatient(null);
    setSelectedPatientId(original.id);
  };

  /* -----------------------------------------------
     UPDATE PATIENT STATUS
  ------------------------------------------------ */

  const updatePatientStatus = (newStatus) => {
    if (
      !selectedPatient ||
      selectedPatient.status === newStatus
    ) {
      return;
    }

    const oldStatus = selectedPatient.status;

    const updatedPatient = addPatientHistory(
      {
        ...selectedPatient,
        status: newStatus,
      },
      "Patient status changed",
      `${oldStatus} → ${newStatus}`,
    );

    setPatients((current) =>
      current.map((patient) =>
        patient.id === selectedPatient.id
          ? updatedPatient
          : patient,
      ),
    );

    recordActivity(
      updatedPatient,
      "Patient status changed",
      `${oldStatus} → ${newStatus}`,
    );
  };

  /* -----------------------------------------------
     AVAILABLE DEPARTMENTS
     
     Include:
     - Every predefined department
     - Others
     - Custom departments already in patient records
     
     Remove duplicates without relying on exact casing.
  ------------------------------------------------ */

  const availableDepartments = useMemo(() => {
    const allDepartments = [
      ...departments,

      ...patients
        .map((patient) => patient.department)
        .filter(Boolean),
    ];

    const uniqueDepartments = new Map();

    allDepartments.forEach((department) => {
      const cleaned = department.trim();

      if (!cleaned) return;

      const normalized = cleaned.toLowerCase();

      if (!uniqueDepartments.has(normalized)) {
        uniqueDepartments.set(normalized, cleaned);
      }
    });

    return [...uniqueDepartments.values()].sort(
      (a, b) => a.localeCompare(b),
    );
  }, [patients]);

  /* -----------------------------------------------
     FILTER AND SORT PATIENTS
  ------------------------------------------------ */

  const filteredPatients = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const result = patients.filter((patient) => {
      const matchesSearch =
        !query ||
        patient.name?.toLowerCase().includes(query) ||
        patient.id?.toLowerCase().includes(query) ||
        patient.identityNumber?.toLowerCase().includes(query) ||
        patient.department?.toLowerCase().includes(query) ||
        patient.complaint?.toLowerCase().includes(query) ||
        patient.phone?.includes(query);

      const matchesStatus =
        statusFilter === "All" ||
        patient.status === statusFilter;

      const matchesDepartment =
        departmentFilter === "All" ||
        patient.department?.trim().toLowerCase() ===
          departmentFilter.trim().toLowerCase();

      return (
        matchesSearch &&
        matchesStatus &&
        matchesDepartment
      );
    });

    return [...result].sort((a, b) => {
      if (sortBy === "name") {
        return (a.name || "").localeCompare(
          b.name || "",
        );
      }

      if (sortBy === "oldest") {
        return a.id.localeCompare(b.id);
      }

      if (sortBy === "arrival") {
        return (a.arrivalTime || "").localeCompare(
          b.arrivalTime || "",
        );
      }

      return b.id.localeCompare(a.id);
    });
  }, [
    patients,
    searchTerm,
    statusFilter,
    departmentFilter,
    sortBy,
  ]);

  /* -----------------------------------------------
     PAGINATION
  ------------------------------------------------ */

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPatients.length / PAGE_SIZE),
  );

  const safePage = Math.min(
    currentPage,
    totalPages,
  );

  const paginatedPatients = filteredPatients.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  /* -----------------------------------------------
     STATISTICS
  ------------------------------------------------ */

  const stats = {
    total: patients.length,

    admitted: patients.filter(
      (patient) => patient.status === "Admitted",
    ).length,

    observation: patients.filter(
      (patient) =>
        patient.status === "Under Observation",
    ).length,

    treatment: patients.filter(
      (patient) =>
        patient.status === "Under Treatment",
    ).length,

    discharged: patients.filter(
      (patient) =>
        patient.status === "Discharged",
    ).length,
  };

  /* -----------------------------------------------
     CLEAR FILTERS
  ------------------------------------------------ */

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
    setDepartmentFilter("All");
    setSortBy("newest");
  };

  /* -----------------------------------------------
     PAGE UI
  ------------------------------------------------ */

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 pb-8">
      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-teal-600">
            Emergency management
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Patient Registry
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Register, search and manage emergency department patient records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRegistration(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/15 transition hover:-translate-y-0.5 hover:bg-teal-700"
        >
          <UserPlus size={18} />
          Register Patient
        </button>
      </div>

      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PatientStat
          title="Total Patients"
          value={stats.total}
          icon={Users}
          color="bg-teal-50 text-teal-700 dark:bg-teal-900/20 dark:text-teal-300"
          description="All registered records"
        />

        <PatientStat
          title="Admitted"
          value={stats.admitted}
          icon={UserCheck}
          color="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300"
          description="Currently admitted"
        />

        <PatientStat
          title="Under Observation"
          value={stats.observation}
          icon={Activity}
          color="bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"
          description="Being monitored"
        />

        <PatientStat
          title="Under Treatment"
          value={stats.treatment}
          icon={Stethoscope}
          color="bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300"
          description={`${stats.discharged} discharged`}
        />
      </div>

      {/* PATIENT RECORDS */}

      <div className={`${cardClass} overflow-hidden`}>
        {/* RECORDS HEADER */}

        <div className="border-b border-slate-200 p-5 dark:border-slate-700 sm:p-6">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Patient Records
                </h2>

                <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 dark:bg-teal-900/20 dark:text-teal-300">
                  {filteredPatients.length}
                </span>
              </div>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Search and manage registered patients.
              </p>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw size={14} />
              Reset filters
            </button>
          </div>

          {/* FILTER TOOLBAR */}

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {/* SEARCH */}

            <div className="relative sm:col-span-2 xl:col-span-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(event.target.value)
                }
                placeholder="Search name, ID, phone..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white"
              />
            </div>

            {/* STATUS FILTER */}

            <div className="relative">
              <Filter
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-9 text-sm text-slate-700 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white"
              >
                <option value="All">All statuses</option>

                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>

            {/* DEPARTMENT FILTER */}

            <div className="relative">
              <Building2
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <select
                value={departmentFilter}
                onChange={(event) =>
                  setDepartmentFilter(event.target.value)
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-9 text-sm text-slate-700 outline-none transition focus:border-teal-500 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white"
              >
                <option value="All">
                  All departments
                </option>

                {availableDepartments.map((department) => (
                  <option
                    key={department}
                    value={department}
                  >
                    {department}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>

            {/* SORT */}

            <div className="relative">
              <ArrowUpDown
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value)
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-9 text-sm text-slate-700 outline-none transition focus:border-teal-500 dark:border-slate-700 dark:bg-[#192F3A] dark:text-white"
              >
                <option value="newest">
                  Newest records
                </option>

                <option value="oldest">
                  Oldest records
                </option>

                <option value="name">
                  Name: A to Z
                </option>

                <option value="arrival">
                  Arrival time
                </option>
              </select>

              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>
        </div>

        {/* PATIENT TABLE */}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead className="bg-slate-50 dark:bg-[#192F3A]">
              <tr className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-5 py-4">
                  Patient
                </th>

                <th className="px-5 py-4">
                  Record ID
                </th>

                <th className="px-5 py-4">
                  Age / Gender
                </th>

                <th className="px-5 py-4">
                  Department
                </th>

                <th className="px-5 py-4">
                  Complaint
                </th>

                <th className="px-5 py-4">
                  Arrival
                </th>

                <th className="px-5 py-4">
                  Status
                </th>

                <th className="px-5 py-4 text-right">
                  Action
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {paginatedPatients.length > 0 ? (
                paginatedPatients.map((patient) => (
                  <tr
                    key={patient.id}
                    className="transition hover:bg-slate-50 dark:hover:bg-[#192F3A]"
                  >
                    {/* PATIENT */}

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          src={patient.profilePicture}
                        />

                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-white">
                            {patient.name}
                          </p>

                          <p className="mt-0.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                            {patient.identityNumber}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* RECORD ID */}

                    <td className="px-5 py-4">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {patient.id}
                      </span>
                    </td>

                    {/* AGE / GENDER */}

                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {patient.age} yrs

                      <span className="mx-1.5 text-slate-300">
                        /
                      </span>

                      {patient.gender}
                    </td>

                    {/* DEPARTMENT */}

                    <td className="px-5 py-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                      {patient.department}
                    </td>

                    {/* COMPLAINT */}

                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {patient.complaint}
                    </td>

                    {/* ARRIVAL */}

                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        {patient.arrivalTime}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {patient.date}
                      </p>
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge
                        status={patient.status}
                      />
                    </td>

                    {/* ACTION */}

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedPatientId(patient.id)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-16 text-center"
                  >
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-700">
                      <Search size={24} />
                    </div>

                    <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                      No patients found
                    </p>

                    <p className="mt-1 text-sm text-slate-400">
                      Try changing your search or filters.
                    </p>

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-4 text-sm font-bold text-teal-600 hover:text-teal-700"
                    >
                      Clear all filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div className="flex flex-col gap-4 border-t border-slate-200 px-5 py-4 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400">
            {filteredPatients.length === 0
              ? "No records to display"
              : `Showing ${
                  (safePage - 1) * PAGE_SIZE + 1
                }–${Math.min(
                  safePage * PAGE_SIZE,
                  filteredPatients.length,
                )} of ${filteredPatients.length} patients`}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() =>
                setCurrentPage((page) =>
                  Math.max(1, page - 1),
                )
              }
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-teal-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
            >
              <ChevronLeft size={15} />
              Previous
            </button>

            <span className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 dark:bg-teal-900/20 dark:text-teal-300">
              {safePage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() =>
                setCurrentPage((page) =>
                  Math.min(totalPages, page + 1),
                )
              }
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-teal-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
            >
              Next
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* REGISTRATION MODAL */}

      {showRegistration && (
        <RegistrationModal
          onClose={() => setShowRegistration(false)}
          onSave={registerPatient}
        />
      )}

      {/* EDIT MODAL */}

      {editingPatient && (
        <RegistrationModal
          patient={editingPatient}
          onClose={() => setEditingPatient(null)}
          onSave={updatePatient}
        />
      )}

      {/* DETAILS MODAL */}

      {selectedPatient && (
        <PatientDetailsModal
          patient={selectedPatient}
          onClose={() => setSelectedPatientId(null)}
          onEdit={() => {
            setEditingPatient(selectedPatient);
            setSelectedPatientId(null);
          }}
          onStatusChange={updatePatientStatus}
        />
      )}
    </div>
  );
}