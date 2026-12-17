# Leseplan: Koran, Cevşen, Wörter

Jeden Tag eine Seite Koran (604 Tage bis zum Hatim), fünf Bâb Cevşen (20 Tage pro Durchgang) und fünf neue arabische Wörter aus dem Koran. In einer Gruppe seht ihr gegenseitig, wie weit alle sind.

Die Seite besteht nur aus Dateien (HTML, CSS, JavaScript, JSON). Sie braucht keinen eigenen Server, nur einen Webspace. Ohne Gruppenfunktion läuft sie sofort, und jeder Fortschritt bleibt im jeweiligen Browser gespeichert.

## 1. Seite online stellen (GitHub Pages, kostenlos)

1. Lege auf github.com ein neues Repository an, zum Beispiel `leseplan`.
2. Lade den gesamten Inhalt dieses Ordners hoch (über „Add file“ → „Upload files“; auch die Ordner `data/` usw.).
3. Gehe zu „Settings“ → „Pages“. Wähle bei „Source“ den Branch `main` und den Ordner `/ (root)` aus und speichere.
4. Nach etwa einer Minute ist die Seite unter `https://DEINNAME.github.io/leseplan/` erreichbar.

Netlify oder ein eigener Webspace gehen genauso: einfach alle Dateien hochladen.

Wichtig: Die Datei `index.html` lässt sich nicht direkt per Doppelklick öffnen, weil der Browser dann die Daten nicht laden darf. Sie muss über eine Webadresse laufen. Zum Testen am eigenen Rechner reicht im Ordner der Befehl `python3 -m http.server`, danach http://localhost:8000 öffnen.

## 2. Gruppenfunktion einrichten (Supabase, kostenlos)

Damit ihr euren Fortschritt teilen könnt, braucht die Seite eine kleine Datenbank.

1. Lege auf https://supabase.com ein kostenloses Konto und ein neues Projekt an (Region zum Beispiel Frankfurt).
2. Öffne im Projekt links den „SQL Editor“, füge den kompletten Inhalt der Datei `setup.sql` ein und klicke auf „Run“.
3. Öffne „Project Settings“ → „API“ (bzw. „Data API“ und „API Keys“). Kopiere:
   - die **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
   - den **anon public** Schlüssel (ein langer Text, beginnt meist mit `eyJ`) oder den neuen **publishable** Schlüssel (`sb_publishable_…`)
4. Trage beides in `config.js` ein:

```js
window.LESEPLAN_CONFIG = {
  supabaseUrl: "https://abcdefgh.supabase.co",
  supabaseKey: "eyJ..."
};
```

5. Lade die geänderte `config.js` wieder hoch.

Danach im Reiter „Gruppe“ auf „Gruppe gründen“ tippen, Namen eingeben und den Einladungslink an Freunde und Familie schicken.

### Wie die Gruppe funktioniert

- Jede Person liest nach ihrem eigenen Plan. Die Gruppenseite zeigt alle Mitglieder mit gelesenen Koranseiten, Cevşen-Bâb und gelernten Wörtern, dazu die Summe („gemeinsam 2 Hatim“).
- Jede Person bekommt einen **persönlichen Link**. Wer ihn auf dem Handy und am Laptop öffnet, hat überall denselben Stand. Diesen Link nicht weitergeben.
- Der öffentliche Schlüssel in `config.js` darf im Code stehen. Die Datenbank erlaubt damit nur die vier Funktionen aus `setup.sql`: Gruppe ansehen, eigenen Stand laden, eigenen Stand speichern, Gruppe verlassen. Niemand kann den Stand eines anderen ändern.
- Wer den Einladungslink hat, kann die Namen und den Fortschritt der Gruppe sehen. Teilt ihn also nur mit Leuten, die mitlesen sollen.
- Supabase pausiert kostenlose Projekte nach etwa einer Woche ohne Nutzung. Wenn ihr täglich lest, passiert das nicht. Falls doch, im Supabase-Dashboard auf „Restore“ klicken.

## 3. Aufs Handy holen

Die Seite im Handy-Browser öffnen und „Zum Home-Bildschirm hinzufügen“ wählen. Dann startet sie wie eine App.

## Inhalte und Quellen

| Inhalt | Quelle | Hinweis |
|---|---|---|
| Koran, türkischer Mushaf (Diyanet), Seitenaufteilung | Diyanet İşleri Başkanlığı, aufbereitet in github.com/alperenugus/Kuran | CC BY 4.0, Quellenangabe nötig |
| Koran, Medina-Mushaf | Tanzil, über github.com/fawazahmed0/quran-api | Text unverändert |
| Deutsche Übersetzung | A. S. F. Bubenheim und N. Elyas (über Tanzil) | nur nicht-kommerziell, mit Quellenangabe |
| Türkische Übersetzung | Diyanet İşleri (über Tanzil) | nur nicht-kommerziell, mit Quellenangabe |
| Wort für Wort, Wortschatz | Quranic Universal Library (Tarteel); türkische Fassung überarbeitet in github.com/furkancemalcaliskan/qul-turkish-wbw-translation | Lizenz laut QUL ungeklärt |
| Cevşen-i Kebîr (Arabisch, Okunuş, Meal) | github.com/sadikerd/cevsen-listesi | ohne Lizenzangabe; das Projekt nennt sich „nur für interne Nutzung“. Vor einer öffentlichen Weitergabe beim Autor nachfragen oder durch eine eigene Quelle ersetzen |

Bekannte Lücken im Cevşen-Text: In Bâb 72 fehlt im Meal die Zeile zu „Yâ Mübdî“, deshalb sind Arabisch und Meal dort um eine Zeile verschoben.

Der Wortschatz besteht aus den 500 häufigsten Wortformen im Koran (sie machen etwa 58 % des Textes aus). Die Bedeutungen sind die jeweils häufigste Wort-für-Wort-Übersetzung und passen nicht in jedem Vers gleich gut.

## Dateien

- `index.html`, `style.css`, `app.js`: die Seite
- `config.js`: Zugangsdaten für die Gruppe
- `setup.sql`: Datenbank für Supabase
- `data/tr/`, `data/md/`: Koranseiten (türkischer und Medina-Mushaf), je 20 Seiten pro Datei
- `data/w/`: Wort-für-Wort-Daten pro Sure
- `data/cevsen.json`, `data/vocab.json`: Cevşen und Wortschatz
