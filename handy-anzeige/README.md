# Handy-Anzeige

Android-App (ab Android 5, Handy und Tablet): zeigt dauerhaft einen Text und sperrt das Gerät, bis die PIN eingegeben wird.

- Freigeben am PC: im gleichen WLAN die angezeigte Adresse (Port 8080) im Browser öffnen und die PIN eingeben. Die Sperre bleibt dann aus, auch nach einem Neustart, bis man wieder sperrt.
- Freigeben am Gerät (bis zum nächsten Einschalten): 5 Sekunden auf den Text drücken, dann die PIN eintippen.
- Als Start-App festgelegt, erscheint der Text nach jedem Einschalten, und Home führt zu ihm zurück. Freigegeben öffnet Home den normalen Startbildschirm.
- Verlässt man die gesperrte Anzeige trotzdem, kommt sie nach etwa einer Sekunde zurück. Ab Android 10 braucht das die Erlaubnis „Über anderen Apps einblenden“.
- Home und Übersicht sperrt Androids „App anheften“. Die App fragt beim Sperren danach.
- Die Ein/Aus-Taste kann eine App nicht sperren.

Bauen: siehe Kopf von `build.sh`.
