package de.sam.anzeige;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import java.util.Calendar;

/** Sagt den Text zu jeder vollen Stunde laut an, solange das Gerät gesperrt ist. */
public class HourlyReceiver extends BroadcastReceiver {
    private static final int NIGHT_START = 22;
    private static final int NIGHT_END = 8;

    @Override public void onReceive(Context c, Intent intent) {
        if (!MainActivity.shouldLock(c)) return;
        schedule(c);
        SharedPreferences p = MainActivity.prefs(c);
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (!p.getBoolean("hourly", true) || isNight(hour) && !p.getBoolean("night", false)) return;
        final PendingResult result = goAsync();
        new Announcer(c, p.getString("text", MainActivity.DEFAULT_TEXT), new Runnable() {
            @Override public void run() { if (result != null) result.finish(); }
        }).start();
    }

    static boolean isNight(int hour) {
        return hour >= NIGHT_START || hour < NIGHT_END;
    }

    static long nextHour(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.add(Calendar.HOUR_OF_DAY, 1);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long at = nextHour(System.currentTimeMillis());
        try {
            if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent(c));
            else am.setExact(AlarmManager.RTC_WAKEUP, at, intent(c));
        } catch (SecurityException e) {
            // Genaue Wecker entzogen: dann ungefähr zur vollen Stunde.
            am.set(AlarmManager.RTC_WAKEUP, at, intent(c));
        }
    }

    static void cancel(Context c) {
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(intent(c));
    }

    private static PendingIntent intent(Context c) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, HourlyReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
