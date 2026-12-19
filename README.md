# Leseplan: Koran, Cevşen, Wörter

Jeden Tag eine Seite Koran (604 Tage bis zum Hatim) und fünf Bâb Cevşen (20 Tage pro Durchgang), für alle nach demselben Plan. Dazu lernt jede Person für sich fünf neue arabische Wörter aus dem Koran am Tag. Du als Host siehst den Fortschritt aller, die anderen nur ihren eigenen.

Die Seite besteht nur aus Dateien (HTML, CSS, JavaScript, JSON). Sie braucht keinen eigenen Server, nur einen Webspace. Ohne Datenbank läuft sie sofort, und jeder Fortschritt bleibt im jeweiligen Browser gespeichert.

## 1. Seite online stellen (GitHub Pages, kostenlos)

1. Lege auf github.com ein neues Repository an, zum Beispiel `leseplan`.
2. Lade den gesamten Inhalt dieses Ordners hoch (über „Add file“ → „Upload files“; auch die Ordner `data/` usw.).
3. Gehe zu „Settings“ → „Pages“. Wähle bei „Source“ den Branch `main` und den Ordner `/ (root)` aus und speichere.
4. Nach etwa einer Minute ist die Seite unter `https://DEINNAME.github.io/leseplan/` erreichbar. Heißt das Repository genau `DEINNAME.github.io`, ist die Adresse kürzer: `https://DEINNAME.github.io/`.

Netlify oder ein eigener Webspace gehen genauso: einfach alle Dateien hochladen.

Wichtig: Die Datei `index.html` lässt sich nicht direkt per Doppelklick öffnen, weil der Browser dann die Daten nicht laden darf. Sie muss über eine Webadresse laufen. Zum Testen am eigenen Rechner reicht im Ordner der Befehl `python3 -m http.server`, danach http://localhost:8000 öffnen.

## 2. Host, Benutzer und gemeinsamer Plan (Supabase, kostenlos)

Alle lesen nach **einem gemeinsamen Plan**: An jedem Tag ist für alle dieselbe Koranseite und dieselben fünf Bâb Cevşen dran. Den Plan und die Benutzer verwaltest du als **Host**. Der Wortschatz bleibt für jede Person persönlich.

1. Lege auf https://supabase.com ein kostenloses Konto und ein **eigenes Projekt nur für den Leseplan** an (Region zum Beispiel Frankfurt).
2. Öffne im Projekt links den „SQL Editor“, füge den kompletten Inhalt von `setup.sql` ein und klicke auf „Run“.
3. Öffne „Project Settings“ → „API“ (bzw. „Data API“ und „API Keys“). Kopiere die **Project URL** (`https://abcdefgh.supabase.co`) und den **anon public** Schlüssel (`eyJ…`) oder den **publishable** Schlüssel (`sb_publishable_…`).
4. Trage beides in `config.js` ein und lade die Datei wieder hoch:

```js
window.LESEPLAN_CONFIG = {
  supabaseUrl: "https://abcdefgh.supabase.co",
  supabaseKey: "eyJ..."
};
```

5. Öffne die Seite. Beim ersten Aufruf fragt sie nach dem **Host**: Lege dort sofort deinen eigenen Benutzernamen und ein Passwort fest. Danach kann niemand sonst mehr Host werden.

### Startseite

Nach der Anmeldung öffnet sich die Startseite:

- **Gebetszeiten** für den eigenen Standort („Meinen Standort verwenden“) oder eine gewählte Stadt. Berechnet wird auf dem Gerät, der Standort bleibt auf dem Gerät. Methode (Diyanet, Muslim World League usw.) und İkindi-Berechnung lassen sich unter „Berechnung einstellen“ ändern.
- **Hadith des Tages** aus Sahih al-Buhari, der Reihe nach: Am 19. Dezember 2026 war Hadith Nr. 1 dran, danach jeden Tag der nächste. Alle sehen am selben Tag denselben Hadith. Mit „Gestern“ kann man frühere nachlesen.

### Als Host

Im Reiter **Verwaltung**:

- **Fortschritt:** Wer hat heute die Seite und die Bâb gelesen, wie viele Tage hat jede Person insgesamt geschafft, wie viele Wörter gelernt, wann war sie zuletzt aktiv.
- **Zeit auf der Seite:** wie lange jede Person heute, in den letzten 7 Tagen und insgesamt angemeldet auf der Seite war. Gezählt wird nur, solange die Seite sichtbar geöffnet ist. Nach 15 Minuten ohne Tippen oder Scrollen hört die Zählung auf.
- **Neuen Benutzer anlegen:** Benutzernamen eingeben, das Passwort wird vorgeschlagen. Danach erscheint ein Text mit Seite, Benutzername und Passwort zum Kopieren und Weiterschicken.
- **Benutzer verwalten:** Benutzernamen ändern, neues Passwort setzen, Zugang sperren oder entsperren, Benutzer löschen. Wer gesperrt wird oder ein neues Passwort bekommt, wird sofort abgemeldet.
- **Gemeinsamer Plan:** Startdatum für Koran und Cevşen. Am Starttag ist Seite 1 bzw. Bâb 1–5 dran, dann jeden Tag eine Seite und fünf Bâb weiter. Nach 604 Tagen beginnt der nächste Hatim, nach 20 Tagen der nächste Cevşen-Durchgang.

### Als Mitglied

- Anmelden mit Benutzername und Passwort vom Host.
- Jede Person sieht nur ihren eigenen Fortschritt. Verpasste Tage werden rot markiert und lassen sich nachholen.
- Unter „Konto“ kann jede Person ihr Passwort ändern und sich abmelden.
- Mushaf (türkisch oder Medina), Übersetzung (Deutsch, Türkisch, Englisch, Russisch) und Schriftgröße stellt jede Person auf der Koranseite selbst ein. Die Seitenzahl ist in beiden Mushafs dieselbe.

### Sicherheit

- Der öffentliche Schlüssel in `config.js` darf im Code stehen. Die Tabellen sind von außen nicht lesbar; die Seite kann nur die Funktionen aus `setup.sql` aufrufen, und jede prüft das Login.
- Passwörter werden nur verschlüsselt (bcrypt) gespeichert. Nach 8 falschen Versuchen ist ein Zugang 15 Minuten gesperrt.
- Supabase pausiert kostenlose Projekte nach etwa einer Woche ohne Nutzung. Wenn ihr täglich lest, passiert das nicht. Falls doch: im Supabase-Dashboard auf „Restore“ klicken.

Ohne Supabase läuft die Seite auch, dann allerdings ohne Host und Benutzer: Jeder Fortschritt bleibt im jeweiligen Browser, und das Startdatum stellt man unter „Konto“ selbst ein.

## 3. Aufs Handy holen

Die Seite im Handy-Browser öffnen und „Zum Home-Bildschirm hinzufügen“ wählen. Dann startet sie wie eine App.

## Inhalte und Quellen

| Inhalt | Quelle | Hinweis |
|---|---|---|
| Koran, türkischer Mushaf (Diyanet), Seitenaufteilung | Diyanet İşleri Başkanlığı, aufbereitet in github.com/alperenugus/Kuran | CC BY 4.0, Quellenangabe nötig |
| Koran, Medina-Mushaf | Tanzil, über github.com/fawazahmed0/quran-api | Text unverändert |
| Übersetzungen | Deutsch: A. S. F. Bubenheim und N. Elyas; Türkisch: Diyanet Vakfı; Englisch: Saheeh International; Russisch: Elmir Kuliev (alle über Tanzil) | nur nicht-kommerziell, mit Quellenangabe |
| Arabische Schrift | Scheherazade New von SIL, in `fonts/` | SIL Open Font License (`fonts/OFL.txt`); Kesra unter Şedde steht unter dem Buchstaben |
| Wort für Wort, Wortschatz | Quranic Universal Library (Tarteel); türkische Fassung überarbeitet in github.com/furkancemalcaliskan/qul-turkish-wbw-translation | Lizenz laut QUL ungeklärt |
| Cevşen-i Kebîr (Arabisch, Okunuş, Meal) | github.com/alperenugus/Cevsen (mit mehreren Ausgaben abgeglichen) | CC BY 4.0, Quellenangabe nötig; der Text selbst ist gemeinfrei |
| Hadith des Tages: Sahih al-Buhari (Arabisch, Türkisch, Englisch, Russisch) | github.com/fawazahmed0/hadith-api | gemeinfrei (Unlicense) |
| Gebetszeiten (Berechnung) | adhan-js von Batoul Apps, Datei js/adhan.min.js | MIT |

Hinweise zum Cevşen-Text: Die meisten Bâb haben 10 Namen, Bâb 24 hat 11, Bâb 73 und 86 haben 9. So steht es in allen gängigen Ausgaben. Nach Bâb 100 folgt das Schlussgebet.

Hinweis zur türkischen Übersetzung (Diyanet Vakfı): An 10 Stellen sind zwei Verse gemeinsam übersetzt (z. B. 3:166–167, 20:2–3). Diese Verse werden auf der Seite zusammen angezeigt, mit einer gemeinsamen Übersetzung (z. B. „2–3“).

Der Wortschatz besteht aus den 500 häufigsten Wortformen im Koran (sie machen etwa 58 % des Textes aus). Die Bedeutungen sind die jeweils häufigste Wort-für-Wort-Übersetzung und passen nicht in jedem Vers gleich gut.

## Dateien

- `index.html`, `style.css`, `app.js`: die Seite
- `config.js`: Zugangsdaten für die Datenbank (Supabase)
- `setup.sql`: Datenbank für Supabase
- `data/tr/`, `data/md/`: Koranseiten (türkischer und Medina-Mushaf), je 20 Seiten pro Datei
- `data/t/de|tr|en|ru/`: Übersetzungen pro Sure
- `fonts/`: arabische Schrift
- `data/w/`: Wort-für-Wort-Daten pro Sure
- `data/cevsen.json`, `data/vocab.json`: Cevşen und Wortschatz
