# Take One Media Production: Stand und offene Fragen

Stand: 01.12.2026 (Gespräch am Handy, Weiterarbeit am Rechner geplant)

## Wichtig vorab

- Der Code von Take One liegt NICHT in dem Repo dieser Session (`hochschulimkern-content-skill`). Ich konnte bisher nur `callsheets.js` bearbeiten, die du hochgeladen hast.
- Zum Weitermachen brauche ich: das Take-One-Repo (per `add_repo` anhängen) ODER die unten genannten Dateien.
- Aus dem Stack, den man in `callsheets.js` sieht: Vanilla-JS (ES-Module), Firebase (Firestore, Cloud Functions, Auth), Daily.co für Calls. Ob das für die ganze App gilt, ist nicht geprüft.

## Fehlende Dateien (falls kein Repo)

1. Die HTML-Datei mit `#callsheet-form` (Drehplan-Formular)
2. `firestore.rules`
3. Die Cloud Function bzw. Datei, die den Kalender-Feed (ICS) erzeugt, und das Kalender-Modul der App
4. Callsheet "Spirit Link Novartis" als PDF (die .pages-Datei kam nicht an, nur der Text der Notiz)

## Erledigt

### Punkt 3: Drehtag mit Ende, auch über Mitternacht (nur im JS)
Datei: `callsheets.js` in diesem Ordner (nicht in Take One eingespielt).

- Neues Feld `endtime` wird beim Anlegen und Bearbeiten gespeichert.
- Bearbeiten-Formular hat "Ende (Drehschluss)".
- Karte zeigt "Call 08:00 bis 18:00". Liegt das Ende vor dem Call, steht "(Folgetag)" dabei.
- `endsNextDay(calltime, endtime)` ist so gebaut, dass der Kalender-Feed sie später übernehmen kann.
- Alte Drehtage ohne Ende funktionieren unverändert.
- Syntax geprüft, Logik mit vier Fällen getestet. Die App selbst wurde nicht ausgeführt.

Noch nötig, damit es wirklich funktioniert:
- Im Anlege-Formular (HTML) direkt nach der Call-Zeit einfügen:
  `<label>Ende (Drehschluss)<input type="time" name="endtime"></label>`
- In `firestore.rules` prüfen, ob für `shootdays` Felder auf eine Liste beschränkt sind. Falls ja, `endtime` ergänzen.

### Punkt 1: Daily "Entsperren" ohne Dialog
Einschätzung (nicht getestet): wahrscheinlich blockiert Safari Kamera/Mikro für `takeone-calls.daily.co`. Der Dialog stammt aus Daily Prebuilt, nicht aus Take One. Auf dem Screenshot sind Kamera und Mikro rot durchgestrichen.

Zu prüfen:
1. Safari > Einstellungen > Websites > Kamera und Mikrofon: `takeone-calls.daily.co` auf "Fragen" oder "Erlauben"
2. Systemeinstellungen > Datenschutz & Sicherheit > Kamera/Mikrofon: Safari aktiv
3. Seite neu laden

## Offen und noch nicht begonnen

- Punkt 2: Projektnummer
- Punkt 4: Drehtage im Take-One-Kalender und im Apple-Kalender-Abo
- Punkt 5: Google-Kalender-Anbindung mit Änderungen vom iPhone
- Punkt 6: Inspiration-Bereich (global), Recherche Milanote und Miro (noch NICHT recherchiert)
- Punkt 7: Scouting-Tab, Brennweiten-Simulation, Fotos und Videos
- Punkt 8: Transkription

## Fragen an dich

### Allgemein und Technik
1. In welchem Repo liegt Take One, und wie wird deployt (Firebase Hosting?)?
2. Läuft Firebase im kostenpflichtigen Blaze-Plan? (Cloud Functions und größere Speichermengen brauchen ihn.)
3. Wie viele Nutzer gibt es, nur ihr drei?
4. Ist Take One eine reine Web-App/PWA oder gibt es eine native iOS-App? (Das entscheidet über Hintergrund-Aufnahme bei der Transkription.)
5. In welcher Reihenfolge willst du es angehen? Mein Vorschlag: 1, 2, 3 (schnell), dann 4, dann die großen Module.

### Punkt 1: Daily
6. Hat die Safari-Einstellung geholfen?
7. Passiert es auch am iPhone oder in Chrome?
8. Nutzt ihr Daily Prebuilt (fertige Oberfläche) oder eine eigene Einbindung?

### Punkt 2: Projektnummer
9. Format: `JJMM-NNN` (z. B. 2601-001)?
10. Zählt NNN pro Monat neu oder fortlaufend im Jahr?
11. Soll sie automatisch vergeben werden oder von Hand änderbar sein?
12. Wo soll sie erscheinen: Projektkarte, Callsheet, Rechnung?
13. Rechnungsnummer: getrennte Zählung oder gleiche Basis? (Meine Einschätzung: getrennt, weil Rechnungsnummern lückenlos sein müssen.)
14. Sollen bestehende Projekte nachträglich Nummern bekommen?

### Punkt 3: Drehtag-Ende
15. Soll bei Ende vor dem Call (Folgetag) eine Warnung kommen, oder reicht der Hinweis "(Folgetag)"?

### Punkt 4: Kalender
16. Gibt es schon einen ICS-Feed? Wo liegt der Code, wie lautet die Abo-URL?
17. Welcher Titel soll im Kalender stehen (Projektname, Ort, Call-Zeit)?
18. Sollen Ort und Crew in die Termin-Details?
19. Hinweis: Apple aktualisiert abonnierte Kalender nicht sofort. Das Intervall legt der Kalender-Client fest. Ist das für dich okay?

### Punkt 5: Google Kalender mit Rückweg
20. Willst du wirklich Änderungen vom iPhone zurück in die App? Das ist ein Zwei-Wege-Sync (Google Calendar API, OAuth, Konfliktregeln). Mein Rat: zuerst nur Abo (Punkt 4), Bearbeiten in Take One.
21. Haben alle drei ein Google-Konto?
22. Wenn doch Rückweg: Wer gewinnt bei Konflikten?

### Punkt 6: Inspiration (globaler Bereich)
23. Aus Milanote/Miro sind mögliche Features: Boards mit freier Anordnung, Karten, Bild-Upload, Link-Vorschau, Video-Einbettung, Farbpaletten, Kommentare, Tags, Suche, Vorlagen, Export. Welche willst du? (Ich liefere nach der Recherche Aufwand und Kosten pro Feature.)
24. Startseite mit Thumbnail-Kacheln für Kategorien: Wie viele Ebenen (Kategorie > Unterkategorie > Inhalte)?
25. Videoquellen: YouTube/Vimeo einbetten, eigene Uploads (Screenrecordings von Reels)? (Hinweis: Instagram-Reels lassen sich nicht zuverlässig einbetten, ein eigener Upload ist stabiler.)
26. Sollen Inspiration-Einträge einem Projekt zugeordnet werden können?
27. Was passiert mit dem bestehenden Moodboard-Tab im Projekt (migrieren, behalten, verlinken)?

### Punkt 7: Scouting
28. Brennweiten-Simulation: Anzeige der Bildwinkel als Überlagerung oder echte Zoomstufen? Welche Kameras/Objektive (Sony A7 IV, Festbrennweiten, Zoom)?
29. Videos: Maximale Länge und Qualität? Kompression auf dem Handy vor dem Upload?
30. Speicher: Firebase Storage oder externer Speicher (z. B. Cloudflare R2, Backblaze B2)? Kosten sind noch nicht recherchiert. Welches monatliche Budget?
31. Galerie: Zoomen, Sortieren, Beschriftungen, Karte mit Standort?
32. Soll es offline am Drehort funktionieren?

### Punkt 8: Transkription
33. Nur nachträglich aus einer Audioaufnahme (günstiger, deine Notiz sagt "okay") oder live?
34. Sprachen? Sprechererkennung nötig?
35. Welches Monatsbudget? Vergleich Cloud-API gegen eigenes Whisper-Modell auf einem Server ist noch NICHT recherchiert.
36. Wohin mit dem Ergebnis (Projekt, Notiz, Kontakt)?
37. Datenschutz: Aufnahmen und Transkripte von Gesprächen brauchen die Einwilligung der Beteiligten (DSGVO). Willst du einen Hinweis oder eine Einwilligungsabfrage in der App?

Ehrliche technische Grenzen (aus meinem Wissensstand, noch nicht gegen aktuelle Quellen geprüft):
- Eine PWA kann auf iOS bei gesperrtem Bildschirm nicht zuverlässig aufnehmen. Das geht nur mit einer nativen App.
- Das automatische Erkennen startender FaceTime/Zoom-Calls mit Pop-up ist für iOS-Apps nicht möglich. Vorschlag: streichen.
