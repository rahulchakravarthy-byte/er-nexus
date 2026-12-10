# ER Nexus

### Emergency Care Management Dashboard

**Smarter Care. Stronger Together.**

ER Nexus is a modern, responsive emergency department management dashboard designed to bring essential hospital workflows together in one interface. It provides a centralized view of patient records, triage cases, medical staff, bed availability, and operational analytics.

The project focuses on improving visibility, organization, and coordination across emergency care workflows through an intuitive user interface.

> **Project status:** Frontend prototype in active development.

---

## ✨ Features

### 📊 Dashboard
- Centralized emergency department overview.
- Quick access to important hospital modules.
- Key operational statistics.
- Recent activity and notification panel.
- Light and dark themes.
- Responsive navigation.

### 🧑‍⚕️ Patient Management
- Register and manage patient records.
- Unique patient identification numbers.
- Store patient details, contact information, departments, and complaints.
- Track patient status:
  - Admitted
  - Under Observation
  - Under Treatment
  - Discharged
- Search and filter patient records.
- Patient profile photos and detailed record views.

### 🚨 Triage Management
- Organize and monitor triage cases.
- Associate triage records with registered patients.
- View patient information alongside triage details.
- Support emergency workflow visibility.

### 👨‍⚕️ Medical Staff Management
- Maintain doctor and staff records.
- Unique staff identification numbers.
- Staff profile photos.
- View staff information and assignments.
- Manage the medical team in one place.

### 🛏️ Bed Management
- Add and manage hospital beds.
- Track bed availability and occupancy.
- Manage bed statuses:
  - Available
  - Occupied
  - Reserved
  - Cleaning
  - Maintenance
- Assign doctors to beds.
- Support multiple doctor assignments.
- Maintain assignment history.
- Enforce a configurable maximum of five beds per doctor.

### 📈 Analytics
- View operational summaries.
- Explore activity and historical records.
- Review daily, weekly, and monthly reporting views.
- Use recorded activity events and daily snapshots to support reporting.

### 🔔 Notifications
- View recent system activity.
- Track read and unread notifications.
- Mark notifications as read.
- Navigate to relevant sections from notifications.

### ⚙️ Settings
- Switch between light and dark themes.
- Manage demo data.
- Reset the application to its initial demonstration state.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Component-based user interface |
| JavaScript | Application logic |
| Tailwind CSS | Styling and responsive layouts |
| Vite | Development server and build tooling |
| React Router | Client-side navigation |
| Lucide React | Icons |
| Recharts | Data visualization |
| LocalStorage | Browser-side data persistence |

---

## 📁 Project Structure

The project follows a modular React structure:

```text
ER-Nexus/
│
├── public/
│   └── favicon.svg
│
├── src/
│   ├── components/
│   │
│   ├── pages/
│   │   ├── Patients.jsx
│   │   ├── Triage.jsx
│   │   ├── Staff.jsx
│   │   ├── Beds.jsx
│   │   └── Analytics.jsx
│   │
│   ├── utils/
│   │   └── activityLog.js
│   │
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
│
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

*The structure above illustrates the intended organization. Adjust filenames and folders to match the actual repository.*

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/ER-Nexus.git
```

### 2. Navigate to the project

```bash
cd ER-Nexus
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

### 5. Open the application

Vite will display a local development address in the terminal, usually:

```text
http://localhost:5173
```

Open that address in your browser.

### 6. Build for production

```bash
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

---

## 💾 Data Storage

ER Nexus currently uses the browser's **LocalStorage** to persist application data.

This allows records to remain available across browser refreshes on the same browser and device.

The application maintains separate storage for areas such as:

- Patient records
- Triage records
- Staff records
- Bed records
- Activity history
- Daily snapshots
- Notification status
- Staff ID counters

**Important:** LocalStorage is not a shared database. Data is not automatically synchronized between different devices or users. Clearing browser data may also remove locally stored records.

---

## 🧪 Demo Data

ER Nexus includes demonstration data to make it easier to explore the application.

The demo environment can be used to explore:

- Patient registration and management.
- Triage workflows.
- Staff assignments.
- Bed allocation.
- Dashboard statistics.
- Activity history and analytics.

The reset option restores the demonstration environment to its initial state.

---

## 🔮 Future Improvements

Potential areas for future development include:

- Backend integration using Node.js and Express.
- Centralized database using PostgreSQL or MongoDB.
- Authentication and role-based access control.
- Real-time updates across multiple users.
- Secure image and document uploads.
- Advanced analytics and reporting.
- Audit logs and improved data validation.
- Automated testing and deployment.

---

## ⚠️ Disclaimer

ER Nexus is an educational and portfolio development project.

It is currently a frontend prototype and is **not intended for real-world clinical use**.

It does not replace professional medical judgment, validated hospital information systems, or secure clinical infrastructure. Real-world deployment would require appropriate backend services, authentication, access controls, privacy safeguards, security testing, and regulatory compliance.

---

## 👨‍💻 Author

**Rahul M. Chakravarthy**

Second-year Information Science and Engineering student interested in software development, full-stack engineering, and practical technology projects.

---

## 📄 License

This project is currently available for educational and portfolio demonstration purposes.

A formal open-source license can be added when the repository's distribution terms are decided.
