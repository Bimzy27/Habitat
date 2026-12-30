package com.bimzy27.streakbound;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;

/**
 * Draws the parts of the home screen widget that change: the line of numbers over the fight, and the habit buttons.
 * They are pictures because a widget cannot use the game's lettering. All sizes are in dp, times the screen's density.
 */
final class WidgetArt {

    private static final int INK = 0xFF150D1A, GOLD = 0xFFFFC93A, DARK_GOLD = 0xFF2A1608, TRACK = 0xC2080616;
    private final Typeface font;
    private final float dp;

    WidgetArt(Typeface font, float dp) {
        this.font = font;
        this.dp = dp;
    }

    private Paint fill(int color) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        p.setColor(color);
        return p;
    }

    private Paint line(int color, float width) {
        Paint p = fill(color);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        return p;
    }

    private Paint letters(float size) {
        Paint p = fill(Color.WHITE);
        p.setTypeface(font);
        p.setTextSize(size);
        return p;
    }

    /** Lettering with the game's dark outline. y is the middle of the letters. Returns how wide it is. */
    private float text(Canvas c, String s, float x, float y, float size, int color, float align) {
        Paint p = letters(size);
        float w = p.measureText(s), left = x - w * align, base = y + size * .35f;
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeWidth(size * .24f);
        p.setColor(INK);
        c.drawText(s, left, base, p);
        p.setStyle(Paint.Style.FILL);
        p.setColor(color);
        c.drawText(s, left, base, p);
        return w;
    }

    private static Bitmap blank(float w, float h) {
        return Bitmap.createBitmap(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), Bitmap.Config.ARGB_8888);
    }

    boolean narrow(int width) {
        return width < 236 * dp;
    }

    /** Level, wave and streak over the fight. Only as high as the numbers are. */
    Bitmap hud(int width, int level, int wave, String waveText, float part, int streak) {
        boolean narrow = narrow(width);
        Bitmap out = blank(width, (narrow ? 52 : 36) * dp);
        Canvas c = new Canvas(out);
        float m = 10 * dp, y = 21 * dp, right = width - m;

        if (streak > 0) {
            Paint p = letters(18 * dp);
            float w = p.measureText(String.valueOf(streak));
            text(c, String.valueOf(streak), right, y, 18 * dp, Color.WHITE, 1);
            flame(c, right - w - 14 * dp, y - 1 * dp, 20 * dp);
            right -= w + 30 * dp;
        }
        float x = m;
        if (!narrow || width > 180 * dp) {
            String l = String.valueOf(level);
            float bw = Math.max(26 * dp, letters(15 * dp).measureText(l) + 12 * dp);
            RectF badge = new RectF(x, y - 13 * dp, x + bw, y + 13 * dp);
            Paint gold = fill(GOLD);
            gold.setShader(new LinearGradient(0, badge.top, 0, badge.bottom, 0xFFFFDC6E, 0xFFFFB92B, Shader.TileMode.CLAMP));
            c.drawRoundRect(badge, 8 * dp, 8 * dp, gold);
            Paint p = letters(15 * dp);
            p.setColor(DARK_GOLD);
            c.drawText(l, badge.centerX() - p.measureText(l) / 2, y + 15 * dp * .35f, p);
            x += bw + 8 * dp;
        }
        x += text(c, waveText, x, y, 17 * dp, Color.WHITE, 0) + 10 * dp;
        if (narrow) pips(c, m, 41 * dp, width - 2 * m, wave, part);
        else if (right - x > 60 * dp) pips(c, x, y, Math.min(right - x, 190 * dp), wave, part);
        return out;
    }

    /** A line for when something is waiting in the app. Null when there is no room for it. */
    Bitmap note(String note, int width) {
        float size = 13 * dp, w = letters(size).measureText(note) + 22 * dp;
        if (w >= width - 2 * dp) return null;
        Bitmap out = blank(w + 2 * dp, 26 * dp);
        Canvas c = new Canvas(out);
        RectF pill = new RectF(dp, dp, dp + w, 25 * dp);
        c.drawRoundRect(pill, 12 * dp, 12 * dp, fill(0xE60C1733));
        c.drawRoundRect(pill, 12 * dp, 12 * dp, line(0xFFFFD45C, 1.5f * dp));
        Paint p = letters(size);
        p.setColor(0xFFFFE08A);
        c.drawText(note, pill.left + 11 * dp, pill.centerY() + size * .35f, p);
        return out;
    }

    /** Dark lettering for a gold button, smaller when a language needs more room. */
    Bitmap word(String s, float most) {
        // The game's lettering is Latin only. The phone's own letters stand in for the rest and are too thin for a button.
        boolean own = s.isEmpty() || Character.UnicodeScript.of(s.codePointAt(0)) == Character.UnicodeScript.LATIN;
        float size = 14 * dp, w = letters(size).measureText(s);
        if (w > most) {
            size *= most / w;
            w = most;
        }
        Bitmap out = blank(w + 2 * dp, 18 * dp);
        Paint p = letters(size);
        p.setColor(DARK_GOLD);
        p.setFakeBoldText(!own);
        new Canvas(out).drawText(s, dp, 9 * dp + size * .35f, p);
        return out;
    }

    /** Ten steps to the next boss, the last one red. */
    private void pips(Canvas c, float x, float y, float w, int wave, float part) {
        float gap = 2.5f * dp, unit = (w - 9 * gap) / 10.6f, h = 8 * dp;
        int step = (wave - 1) % 10;
        for (int i = 0; i < 10; i++) {
            float pw = i == 9 ? unit * 1.6f : unit, full = i < step ? 1 : i == step ? Math.max(0, Math.min(1, part)) : 0;
            RectF r = new RectF(x, y - h / 2, x + pw, y + h / 2);
            c.drawRoundRect(r, h / 2, h / 2, fill(i == 9 && full == 0 ? 0xFFDE3350 : TRACK));
            if (full > 0) {
                c.save();
                c.clipRect(r.left, r.top, r.left + pw * full, r.bottom);
                c.drawRoundRect(r, h / 2, h / 2, fill(i == 9 ? 0xFFFF7A62 : 0xFF4FE0C8));
                c.restore();
            }
            x += pw + gap;
        }
    }

    private void flame(Canvas c, float cx, float cy, float h) {
        for (int layer = 0; layer < 3; layer++) {
            float k = (layer < 2 ? h : h * .52f) / 24, oy = layer < 2 ? cy : cy + h * .2f;
            Path p = new Path();
            p.moveTo(cx + 1 * k, oy - 12 * k);
            p.cubicTo(cx + 2 * k, oy - 6 * k, cx + 9 * k, oy - 3 * k, cx + 8 * k, oy + 4 * k);
            p.cubicTo(cx + 7.5f * k, oy + 9 * k, cx + 4 * k, oy + 12 * k, cx, oy + 12 * k);
            p.cubicTo(cx - 5 * k, oy + 12 * k, cx - 8.5f * k, oy + 8 * k, cx - 8 * k, oy + 3 * k);
            p.cubicTo(cx - 7.7f * k, oy, cx - 6 * k, oy - 2 * k, cx - 5 * k, oy - 4 * k);
            p.cubicTo(cx - 4 * k, oy - 2 * k, cx - 3 * k, oy - 1 * k, cx - 2 * k, oy - 1 * k);
            p.cubicTo(cx - 3 * k, oy - 5 * k, cx - 1 * k, oy - 9 * k, cx + 1 * k, oy - 12 * k);
            p.close();
            c.drawPath(p, layer == 0 ? line(INK, 4 * dp) : fill(layer == 1 ? 0xFFFF6A2B : 0xFFFFD45C));
        }
    }

    /** One habit: its picture in a ring of its colour. The ring fills as it is counted, and a finished one gets a tick. */
    Bitmap habit(Bitmap icon, int color, boolean done, float part, String count, boolean burst, int size) {
        Bitmap out = blank(size, size);
        Canvas c = new Canvas(out);
        float mid = size / 2f, ring = 3.2f * dp, r = Math.min(mid - 4 * dp, 24 * dp), pic = r * (burst ? 1.5f : 1.3f);
        c.drawCircle(mid, mid, r, fill(done ? mix(color, 0xFFFFFFFF, .62f) : 0xFFFFFFFF));
        RectF edge = new RectF(mid - r, mid - r, mid + r, mid + r);
        c.drawCircle(mid, mid, r, line(done ? color : mix(color, 0xFFFFFFFF, .55f), ring));
        if (!done && part > 0) c.drawArc(edge, -90, 360 * part, false, line(color, ring));
        if (icon != null) c.drawBitmap(icon, new Rect(0, 0, icon.getWidth(), icon.getHeight()), new RectF(mid - pic / 2, mid - pic / 2, mid + pic / 2, mid + pic / 2), fill(Color.WHITE));
        if (done) {
            float br = 8.5f * dp, bx = mid + r * .74f, by = mid + r * .72f;
            c.drawCircle(bx, by, br + 1.8f * dp, fill(INK));
            c.drawCircle(bx, by, br, fill(GOLD));
            Path p = new Path();
            p.moveTo(bx - 3.8f * dp, by + .3f * dp);
            p.lineTo(bx - 1 * dp, by + 3 * dp);
            p.lineTo(bx + 4 * dp, by - 3 * dp);
            c.drawPath(p, line(DARK_GOLD, 2.6f * dp));
        } else if (count != null) {
            text(c, count, mid, mid + r - 1 * dp, 12.5f * dp, Color.WHITE, .5f);
        }
        if (burst) {
            for (int i = 0; i < 10; i++) {
                double a = Math.PI * 2 * i / 10 + .2;
                float d = mid - 3.5f * dp, x = mid + (float) Math.cos(a) * d, y = mid + (float) Math.sin(a) * d;
                star(c, x, y, (i % 2 == 0 ? 6.5f : 4) * dp, i % 3 == 0 ? 0xFFFFFFFF : i % 3 == 1 ? GOLD : mix(color, 0xFFFFFFFF, .35f));
            }
        }
        return out;
    }

    /** Says how many more habits there are than fit. */
    Bitmap more(int n, int size) {
        Bitmap out = blank(size, size);
        Canvas c = new Canvas(out);
        float mid = size / 2f, r = Math.min(mid - 4 * dp, 24 * dp);
        c.drawCircle(mid, mid, r, fill(0x30FFFFFF));
        text(c, "+" + n, mid, mid, 17 * dp, Color.WHITE, .5f);
        return out;
    }

    private void star(Canvas c, float x, float y, float r, int color) {
        Path p = new Path();
        for (int i = 0; i < 8; i++) {
            double a = Math.PI / 4 * i;
            float d = i % 2 == 0 ? r : r * .32f, px = x + (float) Math.cos(a) * d, py = y + (float) Math.sin(a) * d;
            if (i == 0) p.moveTo(px, py); else p.lineTo(px, py);
        }
        p.close();
        c.drawPath(p, fill(color));
    }

    static int mix(int a, int b, float t) {
        int r = Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * t), g = Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * t);
        return Color.rgb(r, g, Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t));
    }
}
