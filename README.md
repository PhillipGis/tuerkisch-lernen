# Türkisch lernen – bis A1 🇹🇷

Eine Lern-App (PWA) für 20 Minuten Türkisch am Tag, mit deutscher Oberfläche.
Sie läuft komplett im Browser: kein Konto, kein Server, auch offline.

**App öffnen:** https://phillipgis.github.io/tuerkisch-lernen/

## Funktionen
- Tägliche Session: Wiederholung (Spaced Repetition, SM-2) → neuer Stoff → anwenden
- 11 Übungstypen: Karteikarte, Multiple Choice, Hören, Diktat, Satz bauen, Lückentext,
  Übersetzen DE↔TR, Hörverständnis, Rollenspiel, Nachsprechen, Grammatik-Baustein
- Streak mit Streak-Schutz, Wochenziel, XP und Level, Lernpfad, Einheitentests, Statistik
- Aussprache über die Sprachausgabe des Geräts (tr-TR); Spracherkennung, wenn der Browser sie kann
- Fortschritt in IndexedDB, Backup als JSON-Datei

## Inhalte erweitern
Die Lerninhalte liegen in `src/content/unit-XX/`:

| Datei | Inhalt |
|---|---|
| `vocab.json` | Vokabeln mit Beispielsatz |
| `grammar.json` | Grammatik-Bausteine (kurze Karten) |
| `dialogues.json` | Dialoge für Hörverständnis und Rollenspiel |
| `lessons.json` | Lektionen: neue Wörter, Sätze, Grammatik, Übungen, Dialog |
| `films.json` | Bonus-Filmszenen am Ende jeder Session |
| `test.json` | Einheitentest |

Eine neue Einheit wird sichtbar, wenn ihr Ordner existiert und sie in `src/content/units.json`
auf `"verfuegbar": true` steht. `npm test` prüft die Inhalte automatisch.

## Entwicklung
```bash
npm install
npm run dev     # lokal starten
npm test        # Tests
npm run build   # Produktions-Build
```
Bei jedem Merge in `main` testet, baut und veröffentlicht GitHub Actions die App auf GitHub Pages.
