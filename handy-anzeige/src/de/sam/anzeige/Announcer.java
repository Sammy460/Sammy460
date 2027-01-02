package de.sam.anzeige;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.Locale;

/**
 * Sagt den Text einmal laut mit Roboterstimme an und stellt danach die alte Lautstärke wieder her.
 * Für den Standardtext liegt eine Aufnahme bei, eigene Texte liest die Sprachausgabe des Geräts.
 */
class Announcer implements TextToSpeech.OnInitListener {
    /** Android begrenzt, wie lange ein Empfänger laufen darf. */
    private static final int TIMEOUT_MS = 12000;

    private static Announcer current;

    private final Context context;
    private final String text;
    private final Runnable done;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final AudioManager audio;
    private TextToSpeech speech;
    private MediaPlayer player;
    private int oldVolume = -1;
    private boolean finished;

    private final Runnable finish = new Runnable() {
        @Override public void run() {
            if (finished) return;
            finished = true;
            handler.removeCallbacks(this);
            if (current == Announcer.this) current = null;
            if (speech != null) speech.shutdown();
            if (player != null) player.release();
            if (oldVolume >= 0) audio.setStreamVolume(AudioManager.STREAM_ALARM, oldVolume, 0);
            if (done != null) done.run();
        }
    };

    Announcer(Context c, String text, Runnable done) {
        this.context = c.getApplicationContext();
        this.text = text;
        this.done = done;
        this.audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    }

    void start() {
        stop();
        current = this;
        handler.postDelayed(finish, TIMEOUT_MS);
        int recording = context.getResources().getIdentifier("ansage", "raw", context.getPackageName());
        if (text.equals(MainActivity.DEFAULT_TEXT) && recording != 0) {
            player = MediaPlayer.create(context, recording, alarm(), audio.generateAudioSessionId());
        }
        if (player == null) {
            speech = new TextToSpeech(context, this);
            return;
        }
        player.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
            @Override public void onCompletion(MediaPlayer p) { finish.run(); }
        });
        louder();
        player.start();
    }

    /** Bricht eine laufende Ansage sofort ab. Nur im Hauptthread aufrufen. */
    static void stop() {
        if (current != null) current.finish.run();
    }

    private static AudioAttributes alarm() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }

    private void louder() {
        // Mit Kopfhörern nicht lauter stellen, das schadet den Ohren.
        if (audio.isWiredHeadsetOn() || audio.isBluetoothA2dpOn()) return;
        oldVolume = audio.getStreamVolume(AudioManager.STREAM_ALARM);
        audio.setStreamVolume(AudioManager.STREAM_ALARM, audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0);
    }

    @Override public void onInit(final int status) {
        // Kann schon im Konstruktor kommen, bevor "speech" gesetzt ist.
        handler.post(new Runnable() {
            @Override public void run() {
                if (finished) return;
                if (status == TextToSpeech.SUCCESS) speak(); else finish.run();
            }
        });
    }

    private void speak() {
        speech.setLanguage(Locale.GERMANY);
        speech.setAudioAttributes(alarm());
        speech.setPitch(0.5f);
        speech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { handler.post(finish); }
            @Override public void onError(String id) { handler.post(finish); }
        });
        louder();
        speech.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), "ansage");
    }
}
