# Handy-Anzeige

Android-App (ab Android 5, Handy und Tablet): zeigt dauerhaft einen Text und sperrt das Gerät, bis die PIN eingegeben wird.

- Freigeben am PC: im gleichen WLAN die angezeigte Adresse (Port 8080) im Browser öffnen und die PIN eingeben. Dort lässt sich der Text auch sofort laut ansagen, und die Ansagen lassen sich stoppen, auf Wunsch auf zwei Geräten gleichzeitig (gleiche PIN).
- Freigeben am Gerät: 5 Sekunden auf den Text drücken, dann die PIN eintippen.
- Nach der richtigen PIN ist die Sperre aus, und Android fragt, ob die App gelöscht werden soll. Mit „Abbrechen“ bleibt sie entsperrt installiert.
- Als Start-App festgelegt, erscheint der Text nach jedem Einschalten, und Home führt zu ihm zurück. Freigegeben öffnet Home den normalen Startbildschirm.
- Verlässt man die gesperrte Anzeige trotzdem, kommt sie nach etwa einer Sekunde zurück. Ab Android 10 braucht das die Erlaubnis „Über anderen Apps einblenden“.
- Sagt den Text gesperrt zu jeder vollen Stunde laut an (Roboterstimme, `res/raw/ansage.ogg`, erzeugt mit espeak-ng; eigene Texte liest die Sprachausgabe des Geräts), nachts von 22 bis 8 Uhr nur auf Wunsch.
- Home und Übersicht sperrt Androids „App anheften“. Die App fragt beim Sperren danach.
- Die Ein/Aus-Taste kann eine App nicht sperren.

Bauen: siehe Kopf von `build.sh`.
