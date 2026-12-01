// Drehplan & Call Sheets — Drehtage pro Projekt. Jeder Drehtag ist ein
// eigenes Dokument in "shootdays"; die Karte selbst ist das Call Sheet
// (Zeit, Ort, Crew, Notizen) — kein separates Freigabe-PDF, nur Live-Ansicht.

import { ready } from "./firebase-app.js";
import { onAuthReady, getCurrentUser } from "./auth.js";
import { onProjectChange, getCurrentProjectId } from "./current-project.js";
import { deleteWithUndo, isPendingDelete } from "./undo-toast.js";
import { uiAlert, uiPrompt } from "./ui-dialogs.js";
import { TEAM_MEMBERS } from "./auth.js";
import { icon } from "./icons.js";

const listEl = document.getElementById("callsheets-list");
const formEl = document.getElementById("callsheet-form");
const emptyEl = document.getElementById("callsheets-empty");
const noProjectEl = document.getElementById("callsheets-no-project");
const suggestBtn = document.getElementById("schedule-suggest-btn");
const suggestResult = document.getElementById("schedule-suggest-result");

let days = [];
let editingId = null;
let contactNames = [];

function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function escapeAttr(s) { return escapeHtml(s); }

// Drehschluss nach Mitternacht: Ende (HH:MM) liegt vor dem Call, also am Folgetag.
// Zeiten im Format HH:MM lassen sich als Text vergleichen. Gleiche Zeit zaehlt
// nicht als Folgetag. Diese Funktion kann auch der ICS-Feed nutzen, um das
// DTEND-Datum um einen Tag zu verschieben.
function endsNextDay(calltime, endtime) {
  return Boolean(calltime && endtime && endtime < calltime);
}

// Liest ein optionales Formularfeld. Fehlt das Feld (z. B. weil das HTML noch
// nicht angepasst ist), kommt "" zurueck statt eines Fehlers.
function fieldValue(form, name) {
  const el = form.querySelector('[name="' + name + '"]');
  return el ? String(el.value || "").trim() : "";
}

// ---------- Ort: Maps-Auswahl ----------
function closeMapsMenu() {
  const m = document.getElementById("maps-menu");
  if (m) m.remove();
}
function openMapsMenu(btn, address) {
  closeMapsMenu();
  const q = encodeURIComponent(address);
  const menu = document.createElement("div");
  menu.id = "maps-menu";
  menu.className = "pick-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML =
    '<a role="menuitem" target="_blank" rel="noopener" href="https://maps.apple.com/?q=' + q + '">' + icon("pin", 15) + " Apple Karten</a>" +
    '<a role="menuitem" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + q + '">' + icon("pin", 15) + " Google Maps</a>";
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  const w = menu.offsetWidth, h = menu.offsetHeight;
  let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
  let top = r.bottom + 6;
  if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
  menu.style.left = left + "px";
  menu.style.top = top + "px";
  menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", closeMapsMenu); });
}
document.addEventListener("click", function (e) {
  if (!e.target.closest("#maps-menu") && !e.target.closest("[data-maps]")) closeMapsMenu();
  if (!e.target.closest(".crew-picker")) {
    document.querySelectorAll(".crew-picker .pick-menu").forEach(function (m) { m.hidden = true; });
  }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMapsMenu(); });
window.addEventListener("scroll", closeMapsMenu, true);

// ---------- Crew-Auswahl (Team + Kontakte + Extern) ----------
// Gespeichert bleibt wie bisher ein Text "Noah, Timo, ..." — bestehende Drehtage
// bleiben dadurch unverändert; unbekannte Namen erscheinen als Chip (z. B. extern).
function parseCrew(v) {
  return String(v || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
}
function crewPickerHtml(value) {
  return '<div class="crew-picker" data-crew-picker><input type="hidden" name="crew" value="' + escapeAttr(value || "") + '"></div>';
}
function initCrewPicker(root) {
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "1";
  const input = root.querySelector('input[name="crew"]');
  let sel = parseCrew(input.value);
  root.innerHTML = "";
  root.appendChild(input);
  const chips = document.createElement("div");
  chips.className = "crew-chips";
  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "sync-btn crew-add";
  addBtn.innerHTML = "+ Crew";
  const menu = document.createElement("div");
  menu.className = "pick-menu";
  menu.hidden = true;
  root.appendChild(chips);
  root.appendChild(addBtn);
  root.appendChild(menu);

  function sync() { input.value = sel.join(", "); }
  function drawChips() {
    chips.innerHTML = sel.map(function (n, i) {
      return '<span class="crew-chip">' + escapeHtml(n) + '<button type="button" data-rm="' + i + '" aria-label="Entfernen">×</button></span>';
    }).join("");
    chips.querySelectorAll("[data-rm]").forEach(function (b) {
      b.addEventListener("click", function () { sel.splice(Number(b.getAttribute("data-rm")), 1); sync(); drawChips(); });
    });
  }
  function toggle(name) {
    const i = sel.indexOf(name);
    if (i === -1) sel.push(name); else sel.splice(i, 1);
    sync(); drawChips(); drawMenu();
  }
  function drawMenu() {
    const team = TEAM_MEMBERS;
    const others = contactNames.filter(function (n) { return team.indexOf(n) === -1; });
    function item(n) {
      const on = sel.indexOf(n) !== -1;
      return '<button type="button" role="menuitemcheckbox" aria-checked="' + on + '" data-name="' + escapeAttr(n) + '"><span class="pick-check">' + (on ? "✓" : "") + "</span>" + escapeHtml(n) + "</button>";
    }
    menu.innerHTML =
      '<div class="pick-head">Team</div>' + team.map(item).join("") +
      (others.length ? '<div class="pick-head">Kontakte</div>' + others.map(item).join("") : "") +
      '<div class="pick-head">Extern</div><button type="button" data-extern><span class="pick-check">+</span>Extern hinzufügen…</button>';
    menu.querySelectorAll("[data-name]").forEach(function (b) {
      b.addEventListener("click", function () { toggle(b.getAttribute("data-name")); });
    });
    menu.querySelector("[data-extern]").addEventListener("click", async function () {
      menu.hidden = true;
      const name = await uiPrompt({ title: "Externe Person", label: "Name (leer = „Extern“)", placeholder: "z. B. Maske, Fahrer, Statist", confirmText: "Hinzufügen" });
      if (name === null) return;
      const n = name.replace(/,/g, " ").trim() || "Extern";
      if (sel.indexOf(n) === -1) sel.push(n);
      sync(); drawChips();
    });
  }
  addBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    const open = menu.hidden;
    document.querySelectorAll(".crew-picker .pick-menu").forEach(function (m) { m.hidden = true; });
    if (open) { drawMenu(); menu.hidden = false; }
  });
  const form = root.closest("form");
  if (form) form.addEventListener("reset", function () { sel = []; sync(); drawChips(); });
  drawChips();
}
function initCrewPickers(scope) {
  (scope || document).querySelectorAll("[data-crew-picker]").forEach(initCrewPicker);
}

(async function initCallsheets() {
  const { db, functions, firestoreMod, functionsMod } = await ready;
  const {
    collection,
    onSnapshot,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    where,
    query,
    serverTimestamp
  } = firestoreMod;
  const { httpsCallable } = functionsMod;
  const scheduleSuggestionFn = httpsCallable(functions, "scheduleSuggestion");

  let unsubscribe = null;
  let authedUser = null;
  let currentProjectId = null;

  // Erst abonnieren, wenn SOWOHL Login abgeschlossen ALS AUCH ein Projekt gewählt
  // ist — sonst feuert onSnapshot mit request.auth==null (permission-denied laut
  // firestore.rules) und bleibt danach dauerhaft hängen, auch nach dem Login
  // (Firestore-Listener retryen nach permission-denied nicht automatisch).
  function resubscribe() {
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    days = [];
    if (!authedUser || !currentProjectId) { render(); return; }
    const q = query(collection(db, "shootdays"), where("projectId", "==", currentProjectId));
    unsubscribe = onSnapshot(q, function (snapshot) {
      days = snapshot.docs
        .map(function (d) { return Object.assign({ id: d.id }, d.data()); })
        .filter(function (d) { return !isPendingDelete(d.id); })
        .sort(function (a, b) { return (a.datum || "").localeCompare(b.datum || ""); });
      render();
    }, function (err) {
      if (listEl) listEl.innerHTML = '<p style="color:var(--critical)">Fehler beim Laden: ' + escapeHtml(err.message) + "</p>";
    });
  }

  onAuthReady(function (user) { authedUser = user; resubscribe(); });
  onProjectChange(function (projectId) { currentProjectId = projectId; resubscribe(); });

  // Kontakte (Tab „Kontakte“) für die Crew-Auswahl
  let contactsUnsub = null;
  onAuthReady(function (user) {
    if (contactsUnsub) { contactsUnsub(); contactsUnsub = null; }
    if (!user) { contactNames = []; return; }
    contactsUnsub = onSnapshot(collection(db, "contacts"), function (snap) {
      contactNames = snap.docs.map(function (d) { return String((d.data() || {}).name || "").trim(); })
        .filter(Boolean).sort(function (a, b) { return a.localeCompare(b, "de"); });
    }, function () { contactNames = []; });
  });
  initCrewPickers(formEl);

  if (formEl) {
    formEl.addEventListener("submit", function (e) {
      e.preventDefault();
      const projectId = getCurrentProjectId();
      if (!projectId) return;
      const datum = formEl.querySelector('[name="datum"]').value;
      if (!datum) return;
      addDoc(collection(db, "shootdays"), {
        projectId: projectId,
        datum: datum,
        calltime: formEl.querySelector('[name="calltime"]').value,
        endtime: fieldValue(formEl, "endtime"),
        ort: formEl.querySelector('[name="ort"]').value.trim(),
        crew: formEl.querySelector('[name="crew"]').value.trim(),
        notizen: formEl.querySelector('[name="notizen"]').value.trim(),
        createdAt: serverTimestamp(),
        createdBy: authedUser ? authedUser.email : null
      }).then(function () { formEl.reset(); }).catch(function (err) {
        uiAlert("Fehler beim Anlegen: " + err.message);
      });
    });
  }

  function render() {
    if (!listEl) return;
    const projectId = getCurrentProjectId();
    if (noProjectEl) noProjectEl.style.display = projectId ? "none" : "";
    if (formEl) formEl.style.display = projectId ? "" : "none";
    if (!projectId) { listEl.innerHTML = ""; if (emptyEl) emptyEl.style.display = "none"; return; }

    if (days.length === 0) {
      listEl.innerHTML = "";
      if (emptyEl) emptyEl.style.display = "";
      return;
    }
    if (emptyEl) emptyEl.style.display = "none";
    listEl.innerHTML = days.map(renderCard).join("");
    initCrewPickers(listEl);
    listEl.querySelectorAll("[data-maps]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); openMapsMenu(b, b.getAttribute("data-maps")); });
    });
    listEl.querySelectorAll("[data-day-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-day-delete");
        const idx = days.findIndex(function (x) { return x.id === id; });
        if (idx === -1) return;
        const d = days[idx];
        deleteWithUndo({
          id: id,
          label: "Drehtag" + (d.datum ? " " + d.datum : ""),
          onRemoveFromUI: function () { days.splice(idx, 1); render(); },
          onRestoreToUI: function () { days.splice(idx, 0, d); render(); },
          commit: function () {
            deleteDoc(doc(db, "shootdays", id)).catch(function (err) {
              uiAlert("Fehler beim Löschen: " + err.message);
            });
          }
        });
      });
    });
    listEl.querySelectorAll("[data-day-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        editingId = btn.getAttribute("data-day-edit");
        render();
      });
    });
    listEl.querySelectorAll("[data-day-cancel]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        editingId = null;
        render();
      });
    });
    listEl.querySelectorAll("[data-day-save]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const id = form.getAttribute("data-day-save");
        const datum = form.querySelector('[name="datum"]').value;
        if (!datum) return;
        updateDoc(doc(db, "shootdays", id), {
          datum: datum,
          calltime: form.querySelector('[name="calltime"]').value,
          endtime: fieldValue(form, "endtime"),
          ort: form.querySelector('[name="ort"]').value.trim(),
          crew: form.querySelector('[name="crew"]').value.trim(),
          notizen: form.querySelector('[name="notizen"]').value.trim()
        }).then(function () {
          editingId = null;
          render();
        }).catch(function (err) {
          uiAlert("Fehler beim Speichern: " + err.message);
        });
      });
    });
  }

  function renderCard(d) {
    const dateLabel = d.datum ? new Date(d.datum + "T00:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }) : "";
    if (editingId === d.id) {
      return (
        '<form class="project-card inline-edit-form" data-day-save="' + d.id + '">' +
          '<label>Datum<input type="date" name="datum" value="' + escapeAttr(d.datum || "") + '" required></label>' +
          '<label>Call-Zeit<input type="time" name="calltime" value="' + escapeAttr(d.calltime || "09:00") + '"></label>' +
          '<label>Ende (Drehschluss)<input type="time" name="endtime" value="' + escapeAttr(d.endtime || "") + '"></label>' +
          '<label>Ort<input type="text" name="ort" value="' + escapeAttr(d.ort || "") + '"></label>' +
          '<div class="crew-field"><span>Crew</span>' + crewPickerHtml(d.crew) + '</div>' +
          '<label>Notizen<textarea name="notizen">' + escapeHtml(d.notizen || "") + "</textarea></label>" +
          '<div class="edit-actions">' +
            '<button type="submit">Speichern</button>' +
            '<button type="button" class="sync-btn" data-day-cancel="' + d.id + '">Abbrechen</button>' +
          "</div>" +
        "</form>"
      );
    }
    return (
      '<div class="project-card">' +
        '<div class="project-card-head">' +
          "<h4>" + escapeHtml(dateLabel) + (d.calltime ? " · Call " + escapeHtml(d.calltime) + (d.endtime ? " bis " + escapeHtml(d.endtime) + (endsNextDay(d.calltime, d.endtime) ? " (Folgetag)" : "") : "") : "") + "</h4>" +
          '<div class="card-actions">' +
            '<button class="sync-btn" data-day-edit="' + d.id + '" title="Bearbeiten">' + icon("edit", 15) + '</button>' +
            '<button class="sync-btn" data-day-delete="' + d.id + '" title="Drehtag löschen">' + icon("trash", 15) + '</button>' +
          "</div>" +
        "</div>" +
        (d.ort ? '<div class="project-card-kunde"><button type="button" class="maps-link" data-maps="' + escapeAttr(d.ort) + '" title="In Karten öffnen">' + icon("pin", 14) + ' ' + escapeHtml(d.ort) + "</button></div>" : "") +
        (d.crew ? '<p class="project-card-notes"><strong>Crew:</strong> ' + escapeHtml(d.crew) + "</p>" : "") +
        (d.notizen ? '<p class="project-card-notes">' + escapeHtml(d.notizen) + "</p>" : "") +
      "</div>"
    );
  }

  // ---------- KI-Zeitplan-Vorschlag ----------
  if (suggestBtn) {
    suggestBtn.addEventListener("click", function () {
      const projectId = getCurrentProjectId();
      if (!projectId) return;
      suggestBtn.disabled = true;
      suggestResult.textContent = "Fragt Claude nach einer sinnvollen Drehreihenfolge...";
      suggestResult.style.color = "var(--text-muted)";

      getDocs(query(collection(db, "shots"), where("projectId", "==", projectId)))
        .then(function (snapshot) {
          const shots = snapshot.docs.map(function (d) { return d.data(); });
          if (shots.length === 0) {
            suggestResult.textContent = "Keine Einstellungen in der Shot List für dieses Projekt — zuerst welche anlegen.";
            suggestBtn.disabled = false;
            return;
          }
          return scheduleSuggestionFn({ shots: shots }).then(function (result) {
            suggestResult.textContent = result.data.text;
            suggestResult.style.color = "var(--text)";
          });
        })
        .catch(function (err) {
          suggestResult.textContent = "Fehler: " + ((err && err.message) || String(err));
          suggestResult.style.color = "var(--critical)";
        })
        .finally(function () {
          suggestBtn.disabled = false;
        });
    });
  }
})();
