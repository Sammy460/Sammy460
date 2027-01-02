package de.sam.anzeige;

import android.os.SystemClock;

import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Collections;
import java.util.Locale;

/** Kleine Webseite im WLAN, auf der man die Sperre vom PC aus mit der PIN zurücknimmt. */
class UnlockServer extends Thread {
    interface Listener { void onUnlock(); }

    static final int PORT = 8080;
    private static final int MAX_WRONG = 5;
    private static final int WAIT_MS = 60000;
    private static final int MAX_WAIT_MS = 3600000;
    private static final long REQUEST_NS = 5000000000L;
    private static final int MAX_REQUEST = 8192;

    private final String pin;
    private final Listener listener;
    private volatile boolean stopped;
    private volatile ServerSocket server;
    private int wrong;
    private long blockedUntil;
    private int wait = WAIT_MS;

    UnlockServer(String pin, Listener listener) {
        this.pin = pin;
        this.listener = listener;
        setDaemon(true);
    }

    /** Adresse für den Browser am PC oder null ohne WLAN. */
    static String address() {
        String found = null;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String url = "http://" + a.getHostAddress() + ":" + PORT;
                    if (n.getName().startsWith("wlan")) return url;
                    found = url;
                }
            }
        } catch (IOException e) {
            return null;
        }
        return found;
    }

    void shutdown() {
        stopped = true;
        ServerSocket s = server;
        if (s == null) return;
        try {
            s.close();
        } catch (IOException e) {
            // War schon zu.
        }
    }

    @Override public void run() {
        try {
            ServerSocket s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new java.net.InetSocketAddress(PORT));
            server = s;
            while (!stopped) {
                Socket client = s.accept();
                try {
                    if (isLocal(client.getInetAddress())) handle(client);
                } catch (IOException e) {
                    // Verbindung abgebrochen; nächste annehmen.
                }
                try {
                    client.close();
                } catch (IOException e) {
                    // Darf den Dienst nicht beenden.
                }
            }
            s.close();
        } catch (IOException e) {
            // Beendet oder Port belegt: Freigeben geht weiter mit der PIN am Gerät.
        }
    }

    /** Nur das eigene Netz, nicht das Mobilfunknetz oder Internet. */
    static boolean isLocal(InetAddress a) {
        return a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress();
    }

    /** Ein Byte lesen; die ganze Anfrage darf höchstens 5 Sekunden dauern. */
    private static int read(InputStream in, long start) throws IOException {
        if (System.nanoTime() - start > REQUEST_NS) throw new IOException("zu langsam");
        return in.read();
    }

    private void handle(Socket client) throws IOException {
        client.setSoTimeout(3000);
        long start = System.nanoTime();
        InputStream in = client.getInputStream();
        StringBuilder head = new StringBuilder();
        while (head.indexOf("\r\n\r\n") < 0) {
            int c = read(in, start);
            if (c < 0 || head.length() > MAX_REQUEST) return;
            head.append((char) c);
        }
        if (!head.toString().startsWith("POST ")) {
            reply(client, true, "");
            return;
        }
        // Der Browser schickt genau "pin=1234".
        StringBuilder body = new StringBuilder();
        while (body.length() < 8) {
            int c = read(in, start);
            if (c < 0) break;
            body.append((char) c);
        }
        long now = SystemClock.elapsedRealtime();
        if (now < blockedUntil) {
            reply(client, true, "Zu viele falsche PINs. Bitte warten oder am Gerät entsperren.");
        } else if (head.toString().toLowerCase(Locale.ROOT).contains("\r\ncontent-length: 8\r\n")
                && body.toString().equals("pin=" + pin)) {
            stopped = true;
            try {
                reply(client, false, "");
            } finally {
                listener.onUnlock();
            }
        } else {
            if (++wrong >= MAX_WRONG) {
                wrong = 0;
                blockedUntil = now + wait;
                wait = Math.min(wait * 2, MAX_WAIT_MS);
            }
            reply(client, true, "Falsche PIN.");
        }
    }

    private void reply(Socket client, boolean locked, String note) throws IOException {
        String html = "<!DOCTYPE html><html lang=de><meta charset=utf-8>"
                + "<meta name=viewport content='width=device-width'><title>Handy-Anzeige</title>"
                + "<style>body{font:20px system-ui,sans-serif;max-width:26em;margin:12vh auto;padding:0 20px;color:#1a1300}"
                + "input,button{font:inherit;padding:12px;margin:8px 8px 0 0}input{width:7em}"
                + "button{border:0;background:#ffd23f;cursor:pointer}</style>"
                + (locked
                ? "<h1>Sperre ist an</h1><p>" + note + "</p><form method=post><label>PIN<br>"
                + "<input name=pin type=password inputmode=numeric maxlength=4 pattern='[0-9]{4}' autocomplete=off required autofocus>"
                + "</label><button>Sperre zurücknehmen</button></form>"
                : "<h1>Sperre ist aus</h1><p>Tippe jetzt am Gerät auf OK, um die App zu löschen. Dann ist alles wie früher.</p>");
        byte[] data = html.getBytes("UTF-8");
        String head = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + data.length
                + "\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n";
        client.getOutputStream().write(head.getBytes("UTF-8"));
        client.getOutputStream().write(data);
        client.getOutputStream().flush();
    }
}
