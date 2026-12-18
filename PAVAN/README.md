# CampusConnect

CampusConnect is a mobile-first campus portal backed by Firebase Authentication, Cloud Firestore, and Firebase Storage. Each navigable area has its own HTML entry page; shared application behavior and Firebase services remain in JavaScript modules.

## HTML pages

- `index.html` — Home
- `login.html` — Sign in and account registration
- `events.html` — Events
- `feedback.html` — Feedback
- `notes.html` — Shared notes
- `timetable.html` — Timetable
- `departments.html` — Departments
- `colleges.html` — Platform-admin college management
- `profile.html` — Profile
- `notifications.html` — Notifications

## Run locally

Serve the project over HTTP because ES modules are used:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080`.

## Firebase setup

1. In Firebase Authentication, enable Email/Password and the Email link/password reset feature.
2. In Firebase Console, create the first platform admin profile manually in Authentication and Firestore:
   - Authentication: create the admin email and password.
   - Firestore collection `users/{authUid}`: set `name`, `email`, `role: "platform_admin"`, `collegeId: null`, `status: "active"`.
3. Create colleges and classes in the app as the platform admin or college admin.
4. Deploy rules:

```bash
firebase deploy --only firestore:rules,storage:rules
```

## Firestore collections

- `colleges`
- `users`
- `classes`
- `subjects`
- `departments`
- `notices`
- `events`
- `complaints`
- `suggestions`
- `notes`
- `timetable`
- `notifs`
