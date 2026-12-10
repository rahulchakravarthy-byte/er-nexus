
const ACTIVITY_STORAGE_KEY = "er-nexus-activity-log";
const SNAPSHOT_STORAGE_KEY = "er-nexus-daily-snapshots";

const STORAGE_KEYS = {
  patients: "er-nexus-patients",
  triage: "er-nexus-triage",
  beds: "er-nexus-beds",
  staff: "er-nexus-staff",
};

export const getLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const readStorage = (key, fallback = []) => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return fallback;
  }
};

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key}:`, error);
    return false;
  }
};

export const getActivityLog = () => {
  return readStorage(ACTIVITY_STORAGE_KEY);
};

export const getDailySnapshots = () => {
  return readStorage(SNAPSHOT_STORAGE_KEY);
};

const countBy = (items, field) => {
  return items.reduce((result, item) => {
    const value = item?.[field] || "Unknown";
    result[value] = (result[value] || 0) + 1;
    return result;
  }, {});
};

// Captures the current state of the application.
// The latest snapshot for a date is updated whenever an event is recorded.
export const saveDailySnapshot = () => {
  const patients = readStorage(STORAGE_KEYS.patients);
  const triage = readStorage(STORAGE_KEYS.triage);
  const beds = readStorage(STORAGE_KEYS.beds);
  const staff = readStorage(STORAGE_KEYS.staff);

  const snapshot = {
    date: getLocalDate(),
    timestamp: new Date().toISOString(),

    patients: {
      total: patients.length,
      byDepartment: countBy(patients, "department"),
      byStatus: countBy(patients, "status"),
    },

    triage: {
      total: triage.length,
      byPriority: countBy(triage, "priority"),
      byStatus: countBy(triage, "status"),
    },

    beds: {
      total: beds.length,
      byStatus: countBy(beds, "status"),
      occupied: beds.filter(
        (bed) => bed.status?.toLowerCase() === "occupied"
      ).length,
      available: beds.filter(
        (bed) => bed.status?.toLowerCase() === "available"
      ).length,
    },

    staff: {
      total: staff.length,
      byRole: countBy(staff, "role"),
      byAvailability: countBy(staff, "availability"),
    },
  };

  const snapshots = getDailySnapshots();
  const existingIndex = snapshots.findIndex(
    (item) => item.date === snapshot.date
  );

  if (existingIndex >= 0) {
    snapshots[existingIndex] = snapshot;
  } else {
    snapshots.push(snapshot);
  }

  snapshots.sort((a, b) => a.date.localeCompare(b.date));

  writeStorage(SNAPSHOT_STORAGE_KEY, snapshots);

  window.dispatchEvent(new Event("er-nexus-data-updated"));

  return snapshot;
};

// Records a structured event and updates today's snapshot.
export const recordEvent = ({
  type,
  description,
  entityType = null,
  entityId = null,
  entityName = null,
  patientId = null,
  patientName = null,
  details = {},
}) => {
  const activities = getActivityLog();

  const newActivity = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    description,
    entityType,
    entityId,
    entityName,
    patientId,
    patientName,
    details,
    date: getLocalDate(),
    timestamp: new Date().toISOString(),
  };

  activities.push(newActivity);

  writeStorage(ACTIVITY_STORAGE_KEY, activities);
  saveDailySnapshot();

  window.dispatchEvent(new Event("er-nexus-activity-updated"));

  return newActivity;
};

// Backwards-compatible function used by existing pages.
export const logActivity = ({
  type,
  description,
  patientId = null,
  patientName = null,
  ...additionalDetails
}) => {
  return recordEvent({
    type,
    description,
    patientId,
    patientName,
    ...additionalDetails,
  });
};

export const getActivitiesForDate = (date) => {
  return getActivityLog()
    .filter((activity) => activity.date === date)
    .sort(
      (a, b) =>
        new Date(a.timestamp) - new Date(b.timestamp)
    );
};

export const getActivitiesBetweenDates = (startDate, endDate) => {
  return getActivityLog()
    .filter(
      (activity) =>
        activity.date >= startDate && activity.date <= endDate
    )
    .sort(
      (a, b) =>
        new Date(a.timestamp) - new Date(b.timestamp)
    );
};

export const getSnapshotForDate = (date) => {
  return getDailySnapshots().find(
    (snapshot) => snapshot.date === date
  ) || null;
};

export const getYesterdayDate = () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDate(yesterday);
};

// Call once when the application starts to establish a baseline.
export const initializeHistory = () => {
  const snapshots = getDailySnapshots();

  if (snapshots.length === 0) {
    saveDailySnapshot();
  }
};
