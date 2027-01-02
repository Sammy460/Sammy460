package de.sam.anzeige;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.View;

import java.util.Random;

/** Herabregnende grüne Zeichen als Hintergrund. */
class MatrixView extends View {
    private static final String CHARS = "01アイウエオカキクケコサシスセソ#$%&<>/";
    private static final int FRAME_MS = 80;

    private final Random random = new Random();
    private final Paint glyph = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fade = new Paint();
    private final int cell;
    private Bitmap buffer;
    private Canvas pen;
    private int[] drops = {};

    MatrixView(Context c, int cell) {
        super(c);
        this.cell = cell;
        glyph.setColor(Color.rgb(0, 150, 50));
        glyph.setTypeface(Typeface.MONOSPACE);
        glyph.setTextSize(cell);
        fade.setColor(Color.argb(40, 0, 0, 0));
    }

    @Override protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        if (w == 0 || h == 0) return;
        buffer = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        pen = new Canvas(buffer);
        pen.drawColor(Color.BLACK);
        drops = new int[w / cell + 1];
        for (int i = 0; i < drops.length; i++) drops[i] = -random.nextInt(h / cell + 1);
    }

    @Override protected void onDraw(Canvas canvas) {
        if (buffer == null) return;
        pen.drawPaint(fade);
        for (int i = 0; i < drops.length; i++) {
            int at = random.nextInt(CHARS.length());
            pen.drawText(CHARS, at, at + 1, i * cell, drops[i] * cell, glyph);
            drops[i]++;
            if (drops[i] * cell > getHeight() && random.nextInt(20) == 0) drops[i] = 0;
        }
        canvas.drawBitmap(buffer, 0, 0, null);
        postInvalidateDelayed(FRAME_MS);
    }
}
