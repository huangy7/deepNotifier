package com.deepnotifier.app

import android.content.Context
import android.media.AudioAttributes
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.util.Log
import androidx.annotation.Keep
import java.util.Locale

@Keep
object AndroidTts {
  private data class PendingSpeech(val text: String, val volume: Float)

  private val mainHandler = Handler(Looper.getMainLooper())
  private var engine: TextToSpeech? = null
  private var ready = false
  private var pending: PendingSpeech? = null

  @Keep
  @JvmStatic
  fun speak(context: Context, text: String, volume: Float) {
    if (text.isBlank()) return
    mainHandler.post {
      pending = PendingSpeech(text, volume.coerceIn(0f, 1f))
      if (ready) {
        speakPending()
        return@post
      }
      if (engine != null) return@post

      engine = TextToSpeech(context.applicationContext) { status ->
        if (status != TextToSpeech.SUCCESS) {
          Log.e("deepNotifier", "Android TextToSpeech initialization failed: $status")
          engine?.shutdown()
          engine = null
          pending = null
          return@TextToSpeech
        }
        engine?.setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        )
        ready = true
        speakPending()
      }
    }
  }

  private fun speakPending() {
    val speech = pending ?: return
    val current = engine ?: return
    pending = null

    val locale = if (speech.text.any { Character.UnicodeScript.of(it.code) == Character.UnicodeScript.HAN }) {
      Locale.SIMPLIFIED_CHINESE
    } else {
      Locale.ENGLISH
    }
    if (current.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE) {
      current.language = locale
    }
    current.setSpeechRate(1.0f)

    val params = Bundle().apply {
      putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, speech.volume)
    }
    val result = current.speak(
      speech.text,
      TextToSpeech.QUEUE_FLUSH,
      params,
      "deepnotifier-${System.currentTimeMillis()}"
    )
    if (result != TextToSpeech.SUCCESS) {
      Log.e("deepNotifier", "Android TextToSpeech speak failed: $result")
    }
  }
}
