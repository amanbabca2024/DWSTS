# Department Wise Student Data System

A lightweight student directory for managing academic departments and their student records. The app runs in a browser and does not require a build step, server, or external dependencies.

## Run the app

Open `index.html` in a modern browser. For local development, you can also serve the repository with any static file server.

## Features

- View student, department, and active-enrollment totals on the dashboard.
- Create, edit, search, filter, and delete student records.
- Create, edit, and delete departments; see each department's enrollment count.
- Export all student records as a CSV file.
- Save changes in browser local storage on the current device.
- Use the responsive interface on desktop and mobile screens.

Student records include a name, unique student ID, email address, department, academic year, and enrollment status. Department records include a name and unique department code.

## Data and privacy

Records are stored in the browser's local storage and are not sent to a server. They are available only in the same browser profile on the same device. Clearing browser site data removes saved records. Export a CSV backup before clearing site data or switching devices.

The app starts with a few example department names and no student records. These departments can be edited or deleted.
