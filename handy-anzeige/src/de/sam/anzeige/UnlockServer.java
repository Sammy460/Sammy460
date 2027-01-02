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

/** Kleine Webseite im WLAN: Mit der PIN vom PC aus die Ansagen stoppen oder die Sperre zurücknehmen. */
class UnlockServer extends Thread {
    interface Listener {
        void onUnlock();
        void onAnnounce(boolean on);
        void onSpeakNow();
        boolean isAnnouncing();
    }

    static final int PORT = 8080;
    private static final int MAX_WRONG = 5;
    private static final int WAIT_MS = 60000;
    private static final int MAX_WAIT_MS = 3600000;
    private static final long REQUEST_NS = 5000000000L;
    private static final int MAX_REQUEST = 8192;
    private static final int MAX_BODY = 64;

    /** Schickt Ansagen und Stopp zuerst an das zweite Gerät, dann an dieses. Entsperrt wird nur dieses. */
    private static final String BOTH = "<script>{const f=document.forms[0],o=document.getElementById('other');"
            + "try{o.value=localStorage.other||''}catch(e){}"
            + "f.onsubmit=async e=>{const d=e.submitter?e.submitter.value:'now',ip=o.value.trim();"
            + "try{localStorage.other=ip}catch(x){}"
            + "if(!ip||d==='unlock')return;e.preventDefault();"
            + "const c=new AbortController();setTimeout(()=>c.abort(),3000);"
            + "try{await fetch('http://'+ip+':" + PORT + "/',{method:'POST',mode:'no-cors',signal:c.signal,"
            + "body:new URLSearchParams({pin:f.pin.value,do:d})})}"
            + "catch(x){alert('Zweites Gerät nicht erreichbar')}"
            + "const h=document.createElement('input');h.type='hidden';h.name='do';h.value=d;f.append(h);f.submit()}}</script>";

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
        // Der Browser schickt genau "pin=1234&do=stop" (oder start, now, unlock).
        int length = contentLength(head.toString());
        StringBuilder body = new StringBuilder();
        while (body.length() < length) {
            int c = read(in, start);
            if (c < 0) break;
            body.append((char) c);
        }
        long now = SystemClock.elapsedRealtime();
        if (now < blockedUntil) {
            reply(client, true, "Zu viele falsche PINs. Bitte warten oder am Gerät entsperren.");
        } else if (body.toString().equals("pin=" + pin + "&do=stop")) {
            wrong = 0;
            listener.onAnnounce(false);
            reply(client, true, "Gestoppt. Es kommen keine Ansagen mehr.");
        } else if (body.toString().equals("pin=" + pin + "&do=start")) {
            wrong = 0;
            listener.onAnnounce(true);
            reply(client, true, "Ansagen laufen wieder, jede volle Stunde.");
        } else if (body.toString().equals("pin=" + pin + "&do=now")) {
            wrong = 0;
            listener.onSpeakNow();
            reply(client, true, "Der Text wird jetzt laut angesagt.");
        } else if (body.toString().equals("pin=" + pin + "&do=unlock")) {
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

    /** 0, wenn die Angabe fehlt, ungültig oder zu groß ist. */
    private static int contentLength(String head) {
        for (String line : head.split("\r\n")) {
            if (!line.toLowerCase(Locale.ROOT).startsWith("content-length:")) continue;
            try {
                int n = Integer.parseInt(line.substring(15).trim());
                return n < 0 || n > MAX_BODY ? 0 : n;
            } catch (NumberFormatException e) {
                return 0;
            }
        }
        return 0;
    }

    private void reply(Socket client, boolean locked, String note) throws IOException {
        String html = "<!DOCTYPE html><html lang=de><meta charset=utf-8>"
                + "<meta name=viewport content='width=device-width'><title>Handy-Anzeige</title>"
                + "<style>body{font:20px ui-monospace,Consolas,monospace;max-width:28em;margin:10vh auto;padding:0 20px;background:#000;color:#0f6}"
                + "input,button{font:inherit;padding:12px;margin:12px 8px 0 0;background:#000;color:#0f6;border:2px solid #0f6}input{width:7em}"
                + "button{cursor:pointer}.stop{background:#f03;border-color:#f03;color:#fff}</style>"
                + (locked
                ? "<h1>Sperre ist an</h1><p>Ansagen: " + (listener.isAnnouncing() ? "an" : "gestoppt") + "</p><p>" + note + "</p><form method=post><label>PIN<br>"
                + "<input name=pin type=password inputmode=numeric maxlength=4 pattern='[0-9]{4}' autocomplete=off required autofocus>"
                + "</label><br><button name=do value=now>Jetzt ansagen</button>"
                + "<button class=stop name=do value=stop>Stopp</button>"
                + "<button name=do value=start>Ansagen wieder an</button>"
                + "<button name=do value=unlock>Sperre zurücknehmen</button>"
                + "<p><label>Zweites Gerät gleichzeitig steuern (Adresse, z. B. 192.168.1.23)<br>"
                + "<input id=other style='width:11em' pattern='[0-9.]+' autocomplete=off></label></p></form>" + BOTH
                : "<h1>Sperre ist aus</h1><p>Tippe jetzt am Gerät auf OK, um die App zu löschen. Dann ist alles wie früher.</p>");
        byte[] data = html.getBytes("UTF-8");
        String head = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + data.length
                + "\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n";
        client.getOutputStream().write(head.getBytes("UTF-8"));
        client.getOutputStream().write(data);
        client.getOutputStream().flush();
    }
}
