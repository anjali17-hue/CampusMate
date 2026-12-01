
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// =====================================
// AUTHENTICATION
// =====================================

let currentUser = null;
let assignments = [];
let exams = [];
let resources = [];
let timetable = [];
let focusTasks = [];

const dataKeys = [
  "assignments",
  "exams",
  "resources",
  "timetable",
  "focusTasks"
];

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  currentUser = user;

  console.log("Logged in:", user.email);

  try {
    await loadAllData();
    await loadProfileData();
    initializeDashboard();
  } catch (error) {
    console.error("Firebase loading error:", error);
    alert("Unable to load your data. Check your internet connection.");
  }
});

// Logout
window.logoutCampusMate = async function () {
  try {
    await signOut(auth);
    window.location.replace("login.html");
  } catch (error) {
    console.error("Logout error:", error);
    alert("Unable to logout. Please try again.");
  }
};

// =====================================
// FIRESTORE DATA FUNCTIONS
// =====================================

function makeId() {
  return crypto.randomUUID();
}

async function loadAllData() {
  for (const key of dataKeys) {
    const localData = getLocalData(key);

    const collectionRef = collection(
      db,
      "users",
      currentUser.uid,
      key
    );

    const snapshot = await getDocs(collectionRef);

    if (!snapshot.empty) {
      window[key] = snapshot.docs.map(item => ({
        ...item.data(),
        _id: item.id
      }));
    } else {
      // Migrate old browser data to Firebase
      window[key] = localData.map(item => ({
        ...item,
        _id: item._id || makeId()
      }));

      await syncCollection(key, window[key]);
    }
  }

  assignments = window.assignments;
  exams = window.exams;
  resources = window.resources;
  timetable = window.timetable;
  focusTasks = window.focusTasks;
}

function getLocalData(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function syncCollection(key, data) {
  if (!currentUser) return;

  const collectionRef = collection(
    db,
    "users",
    currentUser.uid,
    key
  );

  const snapshot = await getDocs(collectionRef);
  const existingIds = snapshot.docs.map(item => item.id);

  const validIds = [];

  for (const item of data) {
    if (!item._id) {
      item._id = makeId();
    }

    validIds.push(item._id);

    const { _id, ...savedData } = item;

    await setDoc(
      doc(collectionRef, _id),
      savedData
    );
  }

  for (const id of existingIds) {
    if (!validIds.includes(id)) {
      await deleteDoc(doc(collectionRef, id));
    }
  }
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));

  syncCollection(key, data).catch(error => {
    console.error("Firebase save error:", error);
    alert("Data could not be saved to Firebase. Please try again.");
  });
}

// =====================================
// HELPER FUNCTIONS
// =====================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[character];
  });
}

function formatDate(dateString) {
  if (!dateString) return "No date";

  const date = new Date(dateString + "T00:00:00");

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function getDaysUntil(dateString) {
  if (!dateString) return NaN;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const targetDate = new Date(dateString + "T00:00:00");

  if (Number.isNaN(targetDate.getTime())) {
    return NaN;
  }

  return Math.ceil(
    (targetDate.getTime() - today.getTime()) /
    (1000 * 60 * 60 * 24)
  );
}

// =====================================
// DASHBOARD INITIALIZATION
// =====================================

function initializeDashboard() {
  displayAssignments();
  displayExams();
  displayResources();
  displayTimetable();
  displayFocusTasks();
  updateDashboardStats();
  displayNotifications();
  initializeTheme();
}

// =====================================
// DASHBOARD SUMMARY
// =====================================

function updateDashboardStats() {
  document.getElementById("totalAssignments").textContent =
    assignments.length;

  const pendingCount = assignments.filter(
    item => !item.completed
  ).length;

  document.getElementById("pendingAssignments").textContent =
    pendingCount + " pending";

  const upcomingCount = exams.filter(
    item => getDaysUntil(item.date) >= 0
  ).length;

  document.getElementById("totalExams").textContent =
    upcomingCount;

  document.getElementById("totalResources").textContent =
    resources.length;

  document.getElementById("totalClasses").textContent =
    timetable.length;

  displayNotifications();
}

// =====================================
// 1. ASSIGNMENTS
// =====================================

const assignmentForm = document.getElementById("assignmentForm");
const assignmentName = document.getElementById("assignmentName");
const assignmentDate = document.getElementById("assignmentDate");
const assignmentList = document.getElementById("assignmentList");
const assignmentProgress = document.getElementById("assignmentProgress");

function displayAssignments() {
  assignmentList.innerHTML = "";

  let completedCount = 0;

  assignments.forEach((assignment, index) => {
    if (assignment.completed) completedCount++;

    const li = document.createElement("li");
    li.className = "assignment-item";

    if (assignment.completed) li.classList.add("completed");

    li.innerHTML = `
      <input type="checkbox"
        ${assignment.completed ? "checked" : ""}
        aria-label="Mark assignment as completed">

      <div class="assignment-details">
        <strong>${escapeHTML(assignment.name)}</strong>
        <small>Due: ${formatDate(assignment.date)}</small>
      </div>

      <button class="delete-btn" type="button">Delete</button>
    `;

    li.querySelector("input").addEventListener("change", event => {
      assignments[index].completed = event.target.checked;
      saveData("assignments", assignments);
      displayAssignments();
    });

    li.querySelector(".delete-btn").addEventListener("click", () => {
      assignments.splice(index, 1);
      saveData("assignments", assignments);
      displayAssignments();
    });

    assignmentList.appendChild(li);
  });

  assignmentProgress.textContent =
    `Completed: ${completedCount} / ${assignments.length}`;

  updateDashboardStats();
}

assignmentForm.addEventListener("submit", event => {
  event.preventDefault();

  assignments.push({
    _id: makeId(),
    name: assignmentName.value.trim(),
    date: assignmentDate.value,
    completed: false
  });

  saveData("assignments", assignments);
  assignmentForm.reset();
  displayAssignments();
});

// =====================================
// 2. EXAMS
// =====================================

const examForm = document.getElementById("examForm");
const examName = document.getElementById("examName");
const examDate = document.getElementById("examDate");
const examList = document.getElementById("examList");

function displayExams() {
  examList.innerHTML = "";

  exams.forEach((exam, index) => {
    const daysLeft = getDaysUntil(exam.date);

    let examMessage;

    if (daysLeft > 0) {
      examMessage = daysLeft + " days left";
    } else if (daysLeft === 0) {
      examMessage = "Exam is today!";
    } else {
      examMessage = "Exam completed";
    }

    const li = document.createElement("li");

    li.innerHTML = `
      <strong>${escapeHTML(exam.name)}</strong>
      <small>Date: ${formatDate(exam.date)}</small>
      <small>${examMessage}</small>
      <button class="delete-btn" type="button">Delete</button>
    `;

    li.querySelector(".delete-btn").addEventListener("click", () => {
      exams.splice(index, 1);
      saveData("exams", exams);
      displayExams();
    });

    examList.appendChild(li);
  });

  updateDashboardStats();
}

examForm.addEventListener("submit", event => {
  event.preventDefault();

  exams.push({
    _id: makeId(),
    name: examName.value.trim(),
    date: examDate.value
  });

  saveData("exams", exams);
  examForm.reset();
  displayExams();
});

// =====================================
// 3. STUDY RESOURCES
// =====================================

const resourceForm = document.getElementById("resourceForm");
const resourceTitle = document.getElementById("resourceTitle");
const resourceSubject = document.getElementById("resourceSubject");
const resourceLink = document.getElementById("resourceLink");
const resourceList = document.getElementById("resourceList");

function displayResources() {
  resourceList.innerHTML = "";

  resources.forEach((resource, index) => {
    const li = document.createElement("li");

    li.innerHTML = `
      <strong>${escapeHTML(resource.title)}</strong>
      <small>Subject: ${escapeHTML(resource.subject)}</small>
      <button class="delete-btn" type="button">Delete</button>
    `;

    const link = document.createElement("a");
    link.className = "resource-link";
    link.textContent = "Open Resource";
    link.href = resource.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    li.insertBefore(link, li.querySelector(".delete-btn"));

    li.querySelector(".delete-btn").addEventListener("click", () => {
      resources.splice(index, 1);
      saveData("resources", resources);
      displayResources();
    });

    resourceList.appendChild(li);
  });

  updateDashboardStats();
}

resourceForm.addEventListener("submit", event => {
  event.preventDefault();

  const linkValue = resourceLink.value.trim();

  let parsedURL;

  try {
    parsedURL = new URL(linkValue);
  } catch {
    alert("Please enter a valid resource link.");
    return;
  }

  if (
    parsedURL.protocol !== "https:" &&
    parsedURL.protocol !== "http:"
  ) {
    alert("Please use a link starting with http:// or https://");
    return;
  }

  resources.push({
    _id: makeId(),
    title: resourceTitle.value.trim(),
    subject: resourceSubject.value.trim(),
    link: parsedURL.href
  });

  saveData("resources", resources);
  resourceForm.reset();
  displayResources();
});

// =====================================
// 4. TIMETABLE
// =====================================

const timetableForm = document.getElementById("timetableForm");
const classSubject = document.getElementById("classSubject");
const classDay = document.getElementById("classDay");
const classTime = document.getElementById("classTime");
const classRoom = document.getElementById("classRoom");
const timetableList = document.getElementById("timetableList");

function displayTimetable() {
  timetableList.innerHTML = "";

  timetable.forEach((classItem, index) => {
    const li = document.createElement("li");

    li.innerHTML = `
      <strong>${escapeHTML(classItem.subject)}</strong>
      <small>Day: ${escapeHTML(classItem.day)}</small>
      <small>Time: ${escapeHTML(classItem.time)}</small>
      ${
        classItem.room
          ? `<small>Room: ${escapeHTML(classItem.room)}</small>`
          : ""
      }
      <button class="delete-btn" type="button">Delete</button>
    `;

    li.querySelector(".delete-btn").addEventListener("click", () => {
      timetable.splice(index, 1);
      saveData("timetable", timetable);
      displayTimetable();
    });

    timetableList.appendChild(li);
  });

  updateDashboardStats();
}

timetableForm.addEventListener("submit", event => {
  event.preventDefault();

  timetable.push({
    _id: makeId(),
    subject: classSubject.value.trim(),
    day: classDay.value,
    time: classTime.value,
    room: classRoom.value.trim()
  });

  saveData("timetable", timetable);
  timetableForm.reset();
  displayTimetable();
});

// =====================================
// 5. TODAY'S FOCUS
// =====================================

const focusForm = document.getElementById("focusForm");
const focusInput = document.getElementById("focusInput");
const focusList = document.getElementById("focusList");
const focusProgress = document.getElementById("focusProgress");

function displayFocusTasks() {
  focusList.innerHTML = "";

  let completedCount = 0;

  focusTasks.forEach((task, index) => {
    if (task.completed) completedCount++;

    const li = document.createElement("li");
    li.className = "focus-item";

    if (task.completed) li.classList.add("completed");

    li.innerHTML = `
      <input type="checkbox"
        ${task.completed ? "checked" : ""}
        aria-label="Mark task as completed">

      <span class="focus-text">${escapeHTML(task.name)}</span>

      <button class="delete-btn" type="button">Delete</button>
    `;

    li.querySelector("input").addEventListener("change", event => {
      focusTasks[index].completed = event.target.checked;
      saveData("focusTasks", focusTasks);
      displayFocusTasks();
    });

    li.querySelector(".delete-btn").addEventListener("click", () => {
      focusTasks.splice(index, 1);
      saveData("focusTasks", focusTasks);
      displayFocusTasks();
    });

    focusList.appendChild(li);
  });

  focusProgress.textContent =
    `${completedCount} / ${focusTasks.length} tasks completed`;
}

focusForm.addEventListener("submit", event => {
  event.preventDefault();

  if (focusTasks.length >= 3) {
    alert("You can add up to 3 focus tasks. Complete or delete one first!");
    return;
  }

  focusTasks.push({
    _id: makeId(),
    name: focusInput.value.trim(),
    completed: false
  });

  saveData("focusTasks", focusTasks);
  focusForm.reset();
  displayFocusTasks();
});

// =====================================
// 6. DARK MODE
// =====================================

const themeToggle = document.getElementById("themeToggle");

function initializeTheme() {
  const savedTheme = localStorage.getItem("campusTheme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    themeToggle.textContent = "☀️ Light Mode";
  } else {
    themeToggle.textContent = "🌙 Dark Mode";
  }

  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");

    if (document.body.classList.contains("dark-mode")) {
      localStorage.setItem("campusTheme", "dark");
      themeToggle.textContent = "☀️ Light Mode";
    } else {
      localStorage.setItem("campusTheme", "light");
      themeToggle.textContent = "🌙 Dark Mode";
    }
  });
}

// =====================================
// 7. STUDENT PROFILE (FIRESTORE)
// =====================================

const profileForm = document.getElementById("profileForm");
const profileMessage = document.getElementById("profileMessage");

const profileFields = {
  name: document.getElementById("profileName"),
  college: document.getElementById("profileCollege"),
  branch: document.getElementById("profileBranch"),
  year: document.getElementById("profileYear"),
  semester: document.getElementById("profileSemester")
};

function getProfileRef() {
  return doc(db, "users", currentUser.uid, "profile", "details");
}

// LOAD PROFILE FROM FIRESTORE
async function loadProfileData() {
  if (!currentUser) return;

  document.getElementById("profileEmail").textContent =
    currentUser.email || "Not available";

  try {
    const profileSnapshot = await getDoc(getProfileRef());

    if (profileSnapshot.exists()) {
      const profile = profileSnapshot.data();

      profileFields.name.value = profile.name || "";
      profileFields.college.value = profile.college || "";
      profileFields.branch.value = profile.branch || "";
      profileFields.year.value = profile.year || "";
      profileFields.semester.value = profile.semester || "";
    }
  } catch (error) {
    console.error("Profile loading error:", error);
    profileMessage.textContent = "Could not load profile details.";
  }
}

// SAVE PROFILE TO FIRESTORE
profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) {
    profileMessage.textContent = "Please log in again.";
    return;
  }

  const saveButton = profileForm.querySelector('button[type="submit"]');

  saveButton.disabled = true;
  profileMessage.textContent = "Saving profile...";

  const profile = {
    name: profileFields.name.value.trim(),
    college: profileFields.college.value.trim(),
    branch: profileFields.branch.value.trim(),
    year: profileFields.year.value,
    semester: profileFields.semester.value,
    updatedAt: new Date().toISOString()
  };

  try {
    await setDoc(getProfileRef(), profile, { merge: true });

    profileMessage.textContent = "Profile saved successfully!";
  } catch (error) {
    console.error("Profile save error:", error);

    profileMessage.textContent =
      "Could not save profile. Please try again.";
  } finally {
    saveButton.disabled = false;
  }
});

// SHOW PROFILE
window.showProfile = function () {
  document.getElementById("profileSection").hidden = false;

  document.getElementById("profileEmail").textContent =
    currentUser ? currentUser.email : "Not available";

  document.querySelector(".welcome").hidden = true;
  document.querySelector(".summary").hidden = true;
  document.querySelector(".dashboard").hidden = true;

  document.getElementById("profileSection").scrollIntoView({
    behavior: "smooth"
  });
};

// HIDE PROFILE
window.hideProfile = function () {
  document.getElementById("profileSection").hidden = true;

  document.querySelector(".welcome").hidden = false;
  document.querySelector(".summary").hidden = false;
  document.querySelector(".dashboard").hidden = false;
};

// =====================================
// 8. NOTIFICATIONS & REMINDERS
// =====================================

const notificationList = document.getElementById("notificationList");

function displayNotifications() {
  if (!notificationList) return;

  notificationList.innerHTML = "";

  let notifications = [];

  // ASSIGNMENT NOTIFICATIONS
  assignments.forEach(assignment => {
    if (assignment.completed) return;

    const daysLeft = getDaysUntil(assignment.date);

    if (!Number.isFinite(daysLeft)) return;

    if (daysLeft < 0) {
      notifications.push({
        title: "Overdue Assignment",
        message: `${assignment.name} is overdue.`,
        date: assignment.date,
        days: daysLeft,
        type: "assignment"
      });
    } else if (daysLeft === 0) {
      notifications.push({
        title: "Assignment Due Today",
        message: `${assignment.name} is due today!`,
        date: assignment.date,
        days: daysLeft,
        type: "assignment"
      });
    } else if (daysLeft <= 7) {
      notifications.push({
        title: "Upcoming Assignment",
        message: `${assignment.name} is due in ${daysLeft} day(s).`,
        date: assignment.date,
        days: daysLeft,
        type: "assignment"
      });
    }
  });

  // EXAM NOTIFICATIONS
  exams.forEach(exam => {
    const daysLeft = getDaysUntil(exam.date);

    if (!Number.isFinite(daysLeft)) return;

    if (daysLeft === 0) {
      notifications.push({
        title: "Exam Today!",
        message: `${exam.name} is scheduled for today.`,
        date: exam.date,
        days: daysLeft,
        type: "exam"
      });
    } else if (daysLeft > 0 && daysLeft <= 7) {
      notifications.push({
        title: "Upcoming Exam",
        message: `${exam.name} is in ${daysLeft} day(s).`,
        date: exam.date,
        days: daysLeft,
        type: "exam"
      });
    }
  });

  // SORT NOTIFICATIONS BY DATE
  notifications.sort((a, b) => a.days - b.days);

  // SHOW EMPTY MESSAGE
  if (notifications.length === 0) {
    notificationList.innerHTML = `
      <p>🎉 No new notifications. You're all caught up!</p>
    `;
    return;
  }

  // DISPLAY NOTIFICATIONS
  notifications.forEach(notification => {
    const item = document.createElement("div");
    item.className = "notification-item";

    const icon =
      notification.type === "exam" ? "📝" : "📚";

    item.innerHTML = `
      <strong>${icon} ${escapeHTML(notification.title)}</strong>
      <p>${escapeHTML(notification.message)}</p>
      <small>Date: ${formatDate(notification.date)}</small>
    `;

    notificationList.appendChild(item);
  });
}

// =====================================
// 9. GLOBAL SEARCH FEATURE
// =====================================

const globalSearch = document.getElementById("globalSearch");
const searchMessage = document.getElementById("searchMessage");

globalSearch.addEventListener("input", function () {
  const query = globalSearch.value.toLowerCase().trim();

  const searchableSections = [
    document.getElementById("assignments"),
    document.getElementById("exams"),
    document.getElementById("resources")
  ];

  let found = 0;

  searchableSections.forEach(section => {
    if (!section) return;

    const cards = section.querySelectorAll(".item, li");

    cards.forEach(card => {
      const matches = card.textContent.toLowerCase().includes(query);

      card.style.display = matches ? "" : "none";

      if (matches && query !== "") {
        found++;
      }
    });
  });

  if (query === "") {
    searchMessage.textContent = "";
  } else {
    searchMessage.textContent =
      found > 0
        ? `${found} result(s) found`
        : "No results found.";
  }
});
