package de.sam.anzeige;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ResolveInfo;

/**
 * Start-App: läuft nach dem Einschalten und bei jedem Druck auf Home.
 * Gesperrt öffnet sie die Anzeige, freigegeben den normalen Startbildschirm.
 */
public class HomeActivity extends Activity {
    @Override protected void onResume() {
        super.onResume();
        ComponentName launcher = MainActivity.shouldLock(this) ? null : otherLauncher();
        Intent next = launcher == null
                ? new Intent(this, MainActivity.class)
                : new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).setComponent(launcher);
        startActivity(next.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        overridePendingTransition(0, 0);
    }

    private ComponentName otherLauncher() {
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        ComponentName found = null;
        int best = Integer.MIN_VALUE;
        for (ResolveInfo r : getPackageManager().queryIntentActivities(home, 0)) {
            ActivityInfo a = r.activityInfo;
            // Androids Einstellungen melden sich als Notlösung mit negativer Priorität.
            if (a.packageName.equals(getPackageName()) || r.priority <= best) continue;
            best = r.priority;
            found = new ComponentName(a.packageName, a.name);
        }
        return found;
    }
}
