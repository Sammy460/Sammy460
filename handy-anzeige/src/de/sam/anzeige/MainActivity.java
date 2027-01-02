package de.sam.anzeige;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.net.Uri;
import android.os.Handler;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.InputFilter;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Zeigt dauerhaft einen Text und sperrt das Handy, bis die PIN eingegeben wird. */
public class MainActivity extends Activity {
    static final String DEFAULT_TEXT = "Nimm dir ein Beispiel an Sam";
    private static final String FOOTER = "> SYSTEM GESPERRT_";
    private static final int HOLD_MS = 5000;
    private static final int KEYPAD_TIMEOUT_MS = 15000;
    private static final int MAX_WRONG = 5;
    private static final int WRONG_WAIT_MS = 60000;
    private static final int COME_BACK_MS = 1000;
    private static final int UNINSTALL_DELAY_MS = 500;
    private static final int SHIFT_MS = 60000;
    private static final int GLITCH_MS = 3500;
    private static final int GREEN = Color.rgb(0, 255, 102);
    private static final int RED = Color.rgb(255, 0, 51);

    private final Handler handler = new Handler();
    private SharedPreferences prefs;
    private boolean locked;
    private boolean visible;
    private TextView message;
    private TextView footer;
    private View keypad;
    private TextView dots;
    private TextView pcAddress;
    private String typed = "";
    private int wrong;
    private long blockedUntil;
    private int shift;
    private int holdLeft;
    private UnlockServer server;

    private final Runnable openKeypad = new Runnable() {
        @Override public void run() { showKeypad(); }
    };
    /** Zeigt beim Halten, dass die App mitzählt. */
    private final Runnable countDown = new Runnable() {
        @Override public void run() {
            footer.setText(holdLeft > 0 ? "> WEITER HALTEN: " + holdLeft : FOOTER);
            if (holdLeft-- > 0) handler.postDelayed(this, 1000);
        }
    };
    private final Runnable closeKeypad = new Runnable() {
        @Override public void run() { hideKeypad(); }
    };
    /** Lässt den Text alle paar Sekunden kurz rot zucken. */
    private final Runnable glitch = new Runnable() {
        @Override public void run() {
            boolean on = message.getCurrentTextColor() == GREEN;
            message.setTextColor(on ? RED : GREEN);
            message.setScaleX(on ? 1.06f : 1f);
            handler.postDelayed(this, on ? 150 : GLITCH_MS);
        }
    };
    /** Holt die gesperrte Anzeige zurück, wenn jemand sie verlassen hat. */
    private final Runnable comeBack = new Runnable() {
        @Override public void run() {
            if (!locked || visible) return;
            if (((PowerManager) getSystemService(Context.POWER_SERVICE)).isInteractive()) {
                startActivity(new Intent(MainActivity.this, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
            handler.postDelayed(this, COME_BACK_MS);
        }
    };
    /** Versetzt den Text jede Minute leicht, damit er sich nicht einbrennt. */
    private final Runnable moveText = new Runnable() {
        @Override public void run() {
            int[][] spots = {{0, 0}, {8, 6}, {-8, 10}, {-6, -8}, {6, -10}};
            shift = (shift + 1) % spots.length;
            message.setTranslationX(dp(spots[shift][0]));
            message.setTranslationY(dp(spots[shift][1]));
            handler.postDelayed(this, SHIFT_MS);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = prefs(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (shouldLock(this)) showMessage(); else showSetup();
    }

    /** Gesperrt bleibt gesperrt, auch nach dem Aus- und Einschalten. */
    static boolean shouldLock(Context c) {
        return prefs(c).getBoolean("locked", false);
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("anzeige", MODE_PRIVATE);
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
        handler.removeCallbacks(comeBack);
        if (locked) {
            hideBars();
            pin();
        }
    }

    @Override protected void onPause() {
        super.onPause();
        visible = false;
        if (locked) handler.postDelayed(comeBack, COME_BACK_MS);
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && locked) hideBars();
    }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        stopServer();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (!locked) super.onBackPressed();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        // Gesperrt: Zurück-, Menü- und Lautstärketasten verschlucken.
        return locked || super.dispatchKeyEvent(event);
    }

    // ---- Einstellungen ----

    private void showSetup() {
        locked = false;
        stopServer();
        HourlyReceiver.cancel(this);
        Announcer.stop();
        handler.removeCallbacksAndMessages(null);
        prefs.edit().putBoolean("locked", false).apply();
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        getWindow().getDecorView().setSystemUiVisibility(0);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(24), dp(56), dp(24), dp(24));

        final EditText text = new EditText(this);
        text.setText(prefs.getString("text", DEFAULT_TEXT));
        final EditText pin = new EditText(this);
        pin.setInputType(InputType.TYPE_CLASS_NUMBER);
        pin.setFilters(new InputFilter[] {new InputFilter.LengthFilter(4)});
        pin.setText(prefs.getString("pin", defaultPin()));

        final CheckBox hourly = checkBox("Jede volle Stunde laut ansagen", prefs.getBoolean("hourly", true));
        final CheckBox night = checkBox("Auch nachts (22 bis 8 Uhr)", prefs.getBoolean("night", false));
        Button test = new Button(this);
        test.setText("Ansage testen (laut!)");
        test.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                new Announcer(MainActivity.this, text.getText().toString(), null).start();
            }
        });

        Button lock = new Button(this);
        lock.setText("3. Sperren und anzeigen");
        lock.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                String code = pin.getText().toString();
                if (!code.matches("[0-9]{4}")) {
                    pin.setError("Bitte 4 Ziffern eingeben");
                    pin.requestFocus();
                    return;
                }
                String t = text.getText().toString().trim();
                prefs.edit().putString("text", t.isEmpty() ? DEFAULT_TEXT : t).putString("pin", code)
                        .putBoolean("hourly", hourly.isChecked()).putBoolean("night", night.isChecked()).apply();
                InputMethodManager ime = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                ime.hideSoftInputFromWindow(v.getWindowToken(), 0);
                showMessage();
                hideBars();
                pin();
            }
        });

        Button autostart = new Button(this);
        autostart.setText("1. Als Start-App festlegen");
        autostart.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
                } catch (ActivityNotFoundException e) {
                    startActivity(new Intent(Settings.ACTION_SETTINGS));
                }
            }
        });

        box.addView(label("Text", 16));
        box.addView(text);
        box.addView(hourly);
        box.addView(night);
        box.addView(test);
        box.addView(label("PIN zum Freigeben (4 Ziffern)", 16));
        box.addView(pin);
        box.addView(label(pcHint(), 15));
        box.addView(label("Freigeben am Gerät: 5 Sekunden auf den Text drücken, dann PIN eintippen. "
                + "Danach fragt Android, ob die App gelöscht werden soll. Mit OK ist alles wie früher.\n\n"
                + "Fragt Android nach „App anheften“ oder „App fixieren“, bitte zustimmen. "
                + "Erst dann ist die Home-Taste gesperrt.", 15));
        box.addView(label("Damit der Text nach jedem Einschalten von selbst kommt: "
                + "auf 1 tippen und „Handy-Anzeige“ wählen.", 15));
        box.addView(autostart);
        if (Build.VERSION.SDK_INT >= 23) {
            Button overlay = new Button(this);
            overlay.setText("2. Zurückspringen erlauben");
            overlay.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    Uri app = Uri.parse("package:" + getPackageName());
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, app));
                    } catch (ActivityNotFoundException e) {
                        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app));
                    }
                }
            });
            box.addView(label("Damit der Text wieder aufploppt, wenn jemand die App verlässt: "
                    + "auf 2 tippen und „Über anderen Apps einblenden“ erlauben.", 15));
            box.addView(overlay);
        }
        if (Build.MANUFACTURER.equalsIgnoreCase("Xiaomi")) {
            Button xiaomi = new Button(this);
            xiaomi.setText("Xiaomi-Erlaubnis öffnen");
            xiaomi.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { openXiaomiPermissions(); }
            });
            box.addView(label("Nur bei Xiaomi nötig: „Pop-ups im Hintergrund öffnen“ und "
                    + "„Auf dem Sperrbildschirm anzeigen“ erlauben.", 15));
            box.addView(xiaomi);
        }
        box.addView(lock);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.BLACK);
        scroll.addView(box);
        setContentView(scroll);
    }

    /** Xiaomi sperrt das Zurückspringen zusätzlich über eine eigene Erlaubnis-Seite. */
    private void openXiaomiPermissions() {
        try {
            startActivity(new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .putExtra("extra_pkgname", getPackageName()));
        } catch (ActivityNotFoundException | SecurityException e) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName())));
        }
    }

    /** Beim Bauen vorgegebene PIN (siehe build.sh), sonst leer. */
    private String defaultPin() {
        int id = getResources().getIdentifier("default_pin", "string", getPackageName());
        return id == 0 ? "" : getString(id);
    }

    // ---- Gesperrte Anzeige ----

    private void showMessage() {
        locked = true;
        prefs.edit().putBoolean("locked", true).apply();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.addView(new MatrixView(this, dp(16)), new FrameLayout.LayoutParams(-1, -1));
        String text = prefs.getString("text", DEFAULT_TEXT);
        message = label(text, 16);
        message.setTextSize(TypedValue.COMPLEX_UNIT_PX, messageSize(text));
        message.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        message.setShadowLayer(dp(14), 0, 0, Color.BLACK);
        message.setGravity(Gravity.CENTER);
        message.setPadding(dp(24), dp(24), dp(24), dp(24));
        root.addView(message, new FrameLayout.LayoutParams(-1, -1));
        root.addView(status("> ZUGRIFF VERWEIGERT"), new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        footer = status(FOOTER);
        root.addView(footer, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        root.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) {
                int action = e.getActionMasked();
                if (action == MotionEvent.ACTION_DOWN) {
                    handler.postDelayed(openKeypad, HOLD_MS);
                    holdLeft = HOLD_MS / 1000;
                    countDown.run();
                } else if (action != MotionEvent.ACTION_MOVE) {
                    // Loslassen oder ein zweiter Finger (oder eine Pfote) bricht ab.
                    handler.removeCallbacks(openKeypad);
                    handler.removeCallbacks(countDown);
                    footer.setText(FOOTER);
                }
                return true;
            }
        });
        keypad = buildKeypad();
        keypad.setVisibility(View.GONE);
        root.addView(keypad, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        handler.postDelayed(moveText, SHIFT_MS);
        handler.postDelayed(glitch, GLITCH_MS);
        startServer();
        HourlyReceiver.schedule(this);
    }

    private void startServer() {
        stopServer();
        server = new UnlockServer(prefs.getString("pin", ""), new UnlockServer.Listener() {
            @Override public void onUnlock() {
                runOnUiThread(new Runnable() {
                    @Override public void run() { unlock(); }
                });
            }
            @Override public void onAnnounce(final boolean on) {
                prefs.edit().putBoolean("hourly", on).apply();
                if (on) return;
                runOnUiThread(new Runnable() {
                    @Override public void run() { Announcer.stop(); }
                });
            }
            @Override public void onSpeakNow() {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (locked) new Announcer(MainActivity.this, prefs.getString("text", DEFAULT_TEXT), null).start();
                    }
                });
            }
            @Override public boolean isAnnouncing() {
                return prefs.getBoolean("hourly", true);
            }
        });
        server.start();
    }

    private void stopServer() {
        if (server != null) server.shutdown();
        server = null;
    }

    /** Richtige PIN, am Gerät oder vom PC: Sperre aus und Deinstallation anbieten. */
    private void unlock() {
        if (!locked) return;
        unpin();
        showSetup();
        // Kurz warten, bis Android die Anheftung gelöst hat. Das "OK" verlangt Android immer selbst.
        handler.postDelayed(new Runnable() {
            @Override public void run() {
                startActivity(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + getPackageName())));
            }
        }, UNINSTALL_DELAY_MS);
    }

    private static String pcHint() {
        String url = UnlockServer.address();
        return url == null ? "Stoppen und freigeben am PC: erst WLAN einschalten."
                : "Stoppen und freigeben am PC (gleiches WLAN): im Browser " + url + " öffnen.";
    }

    /** Füllt Handy und Tablet gleich gut; längere Texte werden kleiner. */
    private float messageSize(String text) {
        float side = dp(getResources().getConfiguration().smallestScreenWidthDp);
        return side * 0.13f * (float) Math.min(1, Math.sqrt(30.0 / text.length()));
    }

    private View buildKeypad() {
        LinearLayout pad = new LinearLayout(this);
        pad.setOrientation(LinearLayout.VERTICAL);
        pad.setGravity(Gravity.CENTER);
        pad.setBackgroundColor(Color.BLACK);
        pad.setClickable(true);
        dots = label("", 24);
        dots.setGravity(Gravity.CENTER);
        pad.addView(dots);
        pcAddress = label("", 15);
        pcAddress.setGravity(Gravity.CENTER);
        pcAddress.setPadding(dp(24), 0, dp(24), dp(16));
        pad.addView(pcAddress);
        String[][] rows = {{"1", "2", "3"}, {"4", "5", "6"}, {"7", "8", "9"}, {"Zurück", "0", "Löschen"}};
        for (String[] row : rows) {
            LinearLayout line = new LinearLayout(this);
            line.setGravity(Gravity.CENTER);
            for (final String key : row) {
                Button b = new Button(this);
                b.setText(key);
                b.setAllCaps(false);
                b.setTextSize(key.length() > 1 ? 14 : 22);
                b.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { press(key); }
                });
                line.addView(b, new LinearLayout.LayoutParams(dp(96), dp(60)));
            }
            pad.addView(line);
        }
        return pad;
    }

    private void showKeypad() {
        typed = "";
        dots.setText("PIN eingeben");
        pcAddress.setText(pcHint());
        keypad.setVisibility(View.VISIBLE);
        restartKeypadTimeout();
    }

    private void hideKeypad() {
        handler.removeCallbacks(closeKeypad);
        keypad.setVisibility(View.GONE);
    }

    private void restartKeypadTimeout() {
        handler.removeCallbacks(closeKeypad);
        handler.postDelayed(closeKeypad, KEYPAD_TIMEOUT_MS);
    }

    private void press(String key) {
        if (key.equals("Zurück")) {
            hideKeypad();
            return;
        }
        restartKeypadTimeout();
        if (SystemClock.elapsedRealtime() < blockedUntil) {
            typed = "";
            dots.setText("Bitte 1 Minute warten");
            return;
        }
        typed = key.equals("Löschen") ? "" : typed + key;
        if (typed.length() == 4) {
            if (typed.equals(prefs.getString("pin", ""))) {
                wrong = 0;
                unlock();
                return;
            }
            if (++wrong >= MAX_WRONG) {
                wrong = 0;
                blockedUntil = SystemClock.elapsedRealtime() + WRONG_WAIT_MS;
            }
            typed = "";
            dots.setText("Falsche PIN");
            return;
        }
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 4; i++) s.append(i < typed.length() ? "● " : "○ ");
        dots.setText(s.toString().trim());
    }

    // ---- Android-Sperre (Home und Übersicht) ----

    private boolean isPinned() {
        ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
        if (Build.VERSION.SDK_INT >= 23) {
            return am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
        }
        return am.isInLockTaskMode();
    }

    private void pin() {
        if (isPinned()) return;
        try {
            startLockTask();
        } catch (RuntimeException e) {
            // App ist noch nicht im Vordergrund; onResume versucht es erneut.
        }
    }

    private void unpin() {
        try {
            stopLockTask();
        } catch (RuntimeException e) {
            // War nicht (mehr) angeheftet.
        }
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private CheckBox checkBox(String s, boolean checked) {
        CheckBox b = new CheckBox(this);
        b.setText(s);
        b.setTextSize(16);
        b.setChecked(checked);
        return b;
    }

    private TextView status(String s) {
        TextView t = label(s, 16);
        t.setPadding(dp(16), dp(16), dp(16), dp(16));
        t.setBackgroundColor(Color.BLACK);
        return t;
    }

    private TextView label(String s, int sp) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(GREEN);
        t.setTypeface(Typeface.MONOSPACE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setPadding(0, dp(16), 0, dp(8));
        return t;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
