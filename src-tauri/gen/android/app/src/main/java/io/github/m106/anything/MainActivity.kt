// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
package io.github.m106.anything

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.util.Locale

class MainActivity : TauriActivity() {
  private var tts: TextToSpeech? = null
  @Volatile private var ttsReady = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Keep the web app clear of the status bar, the navigation bar, display cutouts and
    // the keyboard (so a text field being typed in is never hidden behind it).
    val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    window.decorView.setBackgroundColor(if (night) Color.rgb(11, 11, 13) else Color.rgb(241, 238, 251))
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }

    tts = TextToSpeech(this) { status -> ttsReady = status == TextToSpeech.SUCCESS }
  }

  // Android's WebView has no Web Speech API and no web clipboard access; the app's speech.ts
  // and copy.ts use this bridge instead. It can only speak text and put text on the clipboard,
  // so exposing it to the app's own page is harmless.
  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(AndroidBridge(), "AnythingAndroid")
  }

  override fun onDestroy() {
    tts?.shutdown()
    tts = null
    super.onDestroy()
  }

  inner class AndroidBridge {
    @JavascriptInterface
    fun speak(text: String, lang: String, rate: Double, flush: Boolean) {
      val engine = tts ?: return
      if (!ttsReady || text.isBlank()) return
      engine.language = Locale.forLanguageTag(lang)
      engine.setSpeechRate(rate.toFloat().coerceIn(0.25f, 2f))
      val mode = if (flush) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
      engine.speak(text.take(TextToSpeech.getMaxSpeechInputLength() - 1), mode, null, "anything")
    }

    @JavascriptInterface
    fun stop() {
      tts?.stop()
    }

    @JavascriptInterface
    fun isSpeaking(): Boolean = tts?.isSpeaking ?: false

    @JavascriptInterface
    fun copy(text: String): Boolean {
      val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return false
      clipboard.setPrimaryClip(ClipData.newPlainText("ANY-thing", text))
      return true
    }
  }
}
