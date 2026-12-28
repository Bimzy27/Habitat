package com.bimzy27.streakbound;

import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Works out how many minutes an app was in the foreground on each local day. */
final class UsageReader {

    // UsageEvents.Event constants, written out because some names only exist on newer Android versions.
    private static final int RESUMED = 1;
    private static final int PAUSED = 2;
    private static final int SCREEN_OFF = 16;
    private static final int STOPPED = 23;
    private static final int SHUTDOWN = 26;

    private static final class Open {
        String activity;
        long since;
    }

    private UsageReader() {}

    static Map<String, Map<String, Double>> dailyMinutes(Context context, List<String> packageNames, int days) {
        ZoneId zone = ZoneId.systemDefault();
        long from = LocalDate.now(zone).minusDays(Math.max(0, days - 1)).atStartOfDay(zone).toInstant().toEpochMilli();
        long now = System.currentTimeMillis();
        Set<String> wanted = new HashSet<>(packageNames);
        Map<String, Map<String, Double>> out = new HashMap<>();
        for (String p : wanted) out.put(p, new HashMap<>());

        UsageStatsManager manager = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        if (manager == null) return out;

        Map<String, Open> open = new HashMap<>();
        long firstEvent = now;
        UsageEvents events = manager.queryEvents(from, now);
        UsageEvents.Event event = new UsageEvents.Event();
        while (events != null && events.getNextEvent(event)) {
            long at = event.getTimeStamp();
            int type = event.getEventType();
            firstEvent = Math.min(firstEvent, at);
            if (type == SCREEN_OFF || type == SHUTDOWN) {
                for (Map.Entry<String, Open> e : open.entrySet()) credit(out.get(e.getKey()), e.getValue().since, at, zone);
                open.clear();
                continue;
            }
            String pkg = event.getPackageName();
            if (!wanted.contains(pkg)) continue;
            Open current = open.get(pkg);
            if (type == RESUMED) {
                if (current != null) credit(out.get(pkg), current.since, at, zone);
                Open next = new Open();
                next.activity = event.getClassName();
                next.since = at;
                open.put(pkg, next);
            } else if ((type == PAUSED || type == STOPPED) && current != null && sameActivity(current, event)) {
                credit(out.get(pkg), current.since, at, zone);
                open.remove(pkg);
            }
        }
        for (Map.Entry<String, Open> e : open.entrySet()) credit(out.get(e.getKey()), e.getValue().since, now, zone);

        // Android keeps detailed events for only a few days. Older days come from its daily summaries.
        LocalDate detailedFrom = Instant.ofEpochMilli(firstEvent).atZone(zone).toLocalDate();
        List<UsageStats> summaries = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, from, now);
        if (summaries != null) {
            for (UsageStats s : summaries) {
                if (!wanted.contains(s.getPackageName()) || s.getTotalTimeInForeground() <= 0 || s.getLastTimeUsed() < from) continue;
                LocalDate day = Instant.ofEpochMilli(s.getLastTimeUsed()).atZone(zone).toLocalDate();
                if (day.isBefore(detailedFrom)) out.get(s.getPackageName()).merge(day.toString(), s.getTotalTimeInForeground() / 60000.0, Math::max);
            }
        }
        return out;
    }

    private static boolean sameActivity(Open open, UsageEvents.Event event) {
        return open.activity == null || open.activity.equals(event.getClassName());
    }

    /** Adds a stretch of use, split at midnight. */
    private static void credit(Map<String, Double> days, long start, long end, ZoneId zone) {
        while (start < end) {
            LocalDate day = Instant.ofEpochMilli(start).atZone(zone).toLocalDate();
            long midnight = day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli();
            long stop = Math.min(end, midnight);
            days.merge(day.toString(), (stop - start) / 60000.0, Double::sum);
            start = stop;
        }
    }
}
