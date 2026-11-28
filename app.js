const STORAGE_KEY = "dwsts-campus-directory-v1";
const defaultDepartments = [
  { id: "dept-cs", name: "Computer Science", code: "CS" },
  { id: "dept-it", name: "Information Technology", code: "IT" },
  { id: "dept-business", name: "Business Administration", code: "BA" },
  { id: "dept-engineering", name: "Engineering", code: "ENG" }
];

const state = loadState();
const views = ["overview", "students", "departments"];
const dialog = document.querySelector("#record-dialog");
const form = document.querySelector("#record-form");
const fields = document.querySelector("#dialog-fields");
let editing = null;
let toastTimer;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.departments) && Array.isArray(saved.students)) {
      return {
        departments: saved.departments.filter(item => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.code === "string"),
        students: saved.students.filter(item => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.studentId === "string")
      };
    }
  } catch (error) {
    console.warn("Could not read saved campus data.", error);
  }
  return { departments: defaultDepartments.map(item => ({ ...item })), students: [] };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error("Could not save campus data.", error);
    return false;
  }
}

function newId() {
  return globalThis.crypto?.randomUUID?.() || `record-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
}

function getDepartment(id) {
  return state.departments.find(department => department.id === id);
}

function getFilteredStudents() {
  const query = document.querySelector("#student-search").value.trim().toLowerCase();
  const departmentId = document.querySelector("#department-filter").value;
  const status = document.querySelector("#status-filter").value;
  return state.students.filter(student => {
    const department = getDepartment(student.departmentId);
    const matchesQuery = [student.name, student.studentId, student.email, department?.name].some(value => String(value || "").toLowerCase().includes(query));
    return matchesQuery && (!departmentId || student.departmentId === departmentId) && (!status || student.status === status);
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function render() {
  renderStats();
  renderDepartmentSummary();
  renderRecentStudents();
  renderDepartmentFilter();
  renderStudents();
  renderDepartments();
}

function renderStats() {
  document.querySelector("#stat-students").textContent = state.students.length;
  document.querySelector("#stat-departments").textContent = state.departments.length;
  document.querySelector("#stat-active").textContent = state.students.filter(student => student.status === "Active").length;
}

function renderDepartmentSummary() {
  const target = document.querySelector("#department-summary");
  if (!state.departments.length) {
    target.innerHTML = '<div class="small-empty">Add a department to see enrollment.</div>';
    return;
  }
  const counts = state.departments.map(department => ({
    department,
    count: state.students.filter(student => student.departmentId === department.id).length
  }));
  const maximum = Math.max(1, ...counts.map(item => item.count));
  target.innerHTML = counts.map(({ department, count }) => `
    <div>
      <div class="department-bar-heading"><strong>${escapeHTML(department.name)}</strong><span>${count} ${count === 1 ? "student" : "students"}</span></div>
      <div class="bar-track" role="img" aria-label="${escapeHTML(department.name)}: ${count} students"><div class="bar-fill" style="width:${count ? Math.max(5, count / maximum * 100) : 0}%"></div></div>
    </div>`).join("");
}

function renderRecentStudents() {
  const target = document.querySelector("#recent-students");
  const students = [...state.students].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 4);
  if (!students.length) {
    target.innerHTML = '<div class="small-empty">No student records yet.</div>';
    return;
  }
  target.innerHTML = students.map((student, index) => {
    const department = getDepartment(student.departmentId);
    return `<div class="recent-item"><span class="student-avatar color-${index % 4}">${escapeHTML(initials(student.name))}</span><span class="recent-details"><strong>${escapeHTML(student.name)}</strong><small>${escapeHTML(department?.name || "Unassigned department")}</small></span><span class="recent-date">${escapeHTML(student.studentId)}</span></div>`;
  }).join("");
}

function renderDepartmentFilter() {
  const select = document.querySelector("#department-filter");
  const selected = select.value;
  select.innerHTML = '<option value="">All departments</option>' + state.departments.map(department => `<option value="${escapeHTML(department.id)}">${escapeHTML(department.name)}</option>`).join("");
  select.value = state.departments.some(department => department.id === selected) ? selected : "";
}

function renderStudents() {
  const students = getFilteredStudents();
  const tbody = document.querySelector("#student-rows");
  document.querySelector("#student-empty").hidden = students.length > 0;
  tbody.innerHTML = students.map((student, index) => {
    const department = getDepartment(student.departmentId);
    const active = student.status === "Active";
    return `<tr>
      <td><div class="student-cell"><span class="student-avatar color-${index % 4}">${escapeHTML(initials(student.name))}</span><span><strong>${escapeHTML(student.name)}</strong><small>${escapeHTML(student.email)}</small></span></div></td>
      <td><span class="student-id">${escapeHTML(student.studentId)}</span></td>
      <td><span class="department-tag">${escapeHTML(department?.name || "Unassigned")}</span></td>
      <td>${escapeHTML(student.year)}</td>
      <td><span class="status-badge${active ? "" : " inactive"}">${escapeHTML(student.status)}</span></td>
      <td><div class="row-actions"><button class="row-action" type="button" data-edit-student="${escapeHTML(student.id)}" aria-label="Edit ${escapeHTML(student.name)}">✎</button><button class="row-action delete" type="button" data-delete-student="${escapeHTML(student.id)}" aria-label="Delete ${escapeHTML(student.name)}">×</button></div></td>
    </tr>`;
  }).join("");
  const total = state.students.length;
  document.querySelector("#directory-footer").textContent = `Showing ${students.length} of ${total} ${total === 1 ? "student" : "students"}`;
}

function renderDepartments() {
  const target = document.querySelector("#department-cards");
  if (!state.departments.length) {
    target.innerHTML = '<div class="no-departments">No departments yet. Create one to start organizing students.</div>';
    return;
  }
  target.innerHTML = state.departments.map(department => {
    const count = state.students.filter(student => student.departmentId === department.id).length;
    return `<article class="department-card">
      <div class="department-card-top"><span class="department-icon" aria-hidden="true">▦</span><span class="department-menu"><button class="row-action" type="button" data-edit-department="${escapeHTML(department.id)}" aria-label="Edit ${escapeHTML(department.name)}">✎</button><button class="row-action delete" type="button" data-delete-department="${escapeHTML(department.id)}" aria-label="Delete ${escapeHTML(department.name)}">×</button></span></div>
      <h2>${escapeHTML(department.name)}</h2><p>Department code: ${escapeHTML(department.code)}</p>
      <div class="student-count"><span>Enrolled students</span><strong>${count}</strong></div>
    </article>`;
  }).join("");
}

function openView(name) {
  if (!views.includes(name)) return;
  for (const view of views) {
    document.querySelector(`#${view}-view`).classList.toggle("active", view === name);
    document.querySelector(`#${view}-view`).hidden = view !== name;
    document.querySelector(`[data-view="${view}"]`).classList.toggle("active", view === name);
  }
  const title = name[0].toUpperCase() + name.slice(1);
  document.querySelector("#page-crumb").textContent = title;
  if (name === "students") document.querySelector("#student-search").focus({ preventScroll: true });
}

function fieldMarkup({ name, label, type = "text", value = "", options, full = false, required = true, placeholder = "" }) {
  const safeName = escapeHTML(name);
  const safeLabel = escapeHTML(label);
  let control;
  if (options) {
    control = `<select id="field-${safeName}" name="${safeName}" ${required ? "required" : ""}>${options.map(option => `<option value="${escapeHTML(option.value)}" ${String(value) === String(option.value) ? "selected" : ""}>${escapeHTML(option.label)}</option>`).join("")}</select>`;
  } else {
    control = `<input id="field-${safeName}" name="${safeName}" type="${escapeHTML(type)}" value="${escapeHTML(value)}" placeholder="${escapeHTML(placeholder)}" ${required ? "required" : ""} ${type === "email" ? 'autocomplete="email"' : ""}>`;
  }
  return `<div class="form-field${full ? " full" : ""}"><label for="field-${safeName}">${safeLabel}</label>${control}</div>`;
}

function openStudentForm(student) {
  if (!state.departments.length) {
    showToast("Add a department before creating a student.");
    openView("departments");
    return;
  }
  editing = student ? { type: "student", id: student.id } : { type: "student" };
  document.querySelector("#dialog-eyebrow").textContent = student ? "EDIT RECORD" : "NEW RECORD";
  document.querySelector("#dialog-title").textContent = student ? "Edit student" : "Add student";
  document.querySelector("#save-record").textContent = student ? "Save changes" : "Add student";
  fields.innerHTML = [
    fieldMarkup({ name: "name", label: "Full name", value: student?.name || "", full: true, placeholder: "e.g. Alex Morgan" }),
    fieldMarkup({ name: "studentId", label: "Student ID", value: student?.studentId || "", placeholder: "e.g. STU-1001" }),
    fieldMarkup({ name: "email", label: "Email address", type: "email", value: student?.email || "", placeholder: "student@campus.edu" }),
    fieldMarkup({ name: "departmentId", label: "Department", value: student?.departmentId || state.departments[0].id, options: state.departments.map(item => ({ value: item.id, label: `${item.name} (${item.code})` })), full: true }),
    fieldMarkup({ name: "year", label: "Academic year", value: student?.year || "Year 1", options: ["Year 1", "Year 2", "Year 3", "Year 4", "Postgraduate"].map(item => ({ value: item, label: item })) }),
    fieldMarkup({ name: "status", label: "Enrollment status", value: student?.status || "Active", options: ["Active", "Inactive"].map(item => ({ value: item, label: item })) })
  ].join("");
  document.querySelector("#form-error").hidden = true;
  dialog.showModal();
  document.querySelector("#field-name").focus();
}

function openDepartmentForm(department) {
  editing = department ? { type: "department", id: department.id } : { type: "department" };
  document.querySelector("#dialog-eyebrow").textContent = department ? "EDIT DEPARTMENT" : "NEW DEPARTMENT";
  document.querySelector("#dialog-title").textContent = department ? "Edit department" : "Add department";
  document.querySelector("#save-record").textContent = department ? "Save changes" : "Add department";
  fields.innerHTML = [
    fieldMarkup({ name: "name", label: "Department name", value: department?.name || "", full: true, placeholder: "e.g. Environmental Science" }),
    fieldMarkup({ name: "code", label: "Department code", value: department?.code || "", full: true, placeholder: "e.g. ENV" })
  ].join("");
  document.querySelector("#form-error").hidden = true;
  dialog.showModal();
  document.querySelector("#field-name").focus();
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

function saveRecord(event) {
  event.preventDefault();
  if (!editing) return;
  const data = Object.fromEntries(new FormData(form).entries());
  const error = document.querySelector("#form-error");
  let message = "";
  if (editing.type === "student") {
    const duplicate = state.students.some(student => student.studentId.toLowerCase() === data.studentId.trim().toLowerCase() && student.id !== editing.id);
    if (duplicate) message = "That student ID is already in use.";
    else if (!getDepartment(data.departmentId)) message = "Choose a valid department.";
    else {
      const current = state.students.find(student => student.id === editing.id);
      const record = {
        id: editing.id || newId(),
        name: data.name.trim(),
        studentId: data.studentId.trim(),
        email: data.email.trim(),
        departmentId: data.departmentId,
        year: data.year,
        status: data.status,
        createdAt: current?.createdAt || new Date().toISOString()
      };
      if (current) Object.assign(current, record);
      else state.students.push(record);
    }
  } else {
    const normalizedCode = data.code.trim().toLowerCase();
    const duplicateCode = state.departments.some(department => department.code.toLowerCase() === normalizedCode && department.id !== editing.id);
    if (duplicateCode) message = "That department code is already in use.";
    else {
      const current = state.departments.find(department => department.id === editing.id);
      const record = { id: editing.id || newId(), name: data.name.trim(), code: data.code.trim().toUpperCase() };
      if (current) Object.assign(current, record);
      else state.departments.push(record);
    }
  }
  if (message) {
    error.textContent = message;
    error.hidden = false;
    return;
  }
  const saved = saveState();
  render();
  dialog.close();
  showToast(saved ? (editing.id ? "Record updated." : "Record added.") : "Could not save data in browser storage.");
  editing = null;
}

function deleteStudent(id) {
  const student = state.students.find(item => item.id === id);
  if (!student || !window.confirm(`Delete the student record for ${student.name}?`)) return;
  state.students = state.students.filter(item => item.id !== id);
  const saved = saveState();
  render();
  showToast(saved ? "Student record deleted." : "Could not save data in browser storage.");
}

function deleteDepartment(id) {
  const department = getDepartment(id);
  if (!department) return;
  const count = state.students.filter(student => student.departmentId === id).length;
  const detail = count ? ` ${count} student record${count === 1 ? "" : "s"} will become unassigned.` : "";
  if (!window.confirm(`Delete ${department.name}?${detail}`)) return;
  state.departments = state.departments.filter(item => item.id !== id);
  const saved = saveState();
  render();
  showToast(saved ? "Department deleted." : "Could not save data in browser storage.");
}

function exportCSV() {
  const header = ["Student ID", "Name", "Email", "Department", "Department Code", "Academic Year", "Status"];
  const rows = state.students.map(student => {
    const department = getDepartment(student.departmentId);
    return [student.studentId, student.name, student.email, department?.name || "", department?.code || "", student.year, student.status];
  });
  const csv = [header, ...rows].map(row => row.map(value => {
    const text = String(value ?? "");
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "dwsts-students.csv";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Student data exported.");
}

document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => openView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => openView(button.dataset.go)));
document.querySelector("#add-student").addEventListener("click", () => openStudentForm());
document.querySelector("#add-student-overview").addEventListener("click", () => openStudentForm());
document.querySelector("#add-department").addEventListener("click", () => openDepartmentForm());
document.querySelector("#student-search").addEventListener("input", renderStudents);
document.querySelector("#department-filter").addEventListener("change", renderStudents);
document.querySelector("#status-filter").addEventListener("change", renderStudents);
document.querySelector("#export-button").addEventListener("click", exportCSV);
form.addEventListener("submit", saveRecord);
document.querySelectorAll(".cancel-dialog, .close-dialog").forEach(button => button.addEventListener("click", () => dialog.close()));
document.querySelector("#department-cards").addEventListener("click", event => {
  const edit = event.target.closest("[data-edit-department]");
  const remove = event.target.closest("[data-delete-department]");
  if (edit) openDepartmentForm(getDepartment(edit.dataset.editDepartment));
  if (remove) deleteDepartment(remove.dataset.deleteDepartment);
});
document.querySelector("#student-rows").addEventListener("click", event => {
  const edit = event.target.closest("[data-edit-student]");
  const remove = event.target.closest("[data-delete-student]");
  if (edit) openStudentForm(state.students.find(student => student.id === edit.dataset.editStudent));
  if (remove) deleteStudent(remove.dataset.deleteStudent);
});
document.addEventListener("click", event => {
  if (event.target.closest("[data-add-student]")) openStudentForm();
});
dialog.addEventListener("close", () => { editing = null; });

render();
