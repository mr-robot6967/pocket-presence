package expo.modules.playtracker

import android.net.Uri
import java.net.HttpURLConnection
import java.net.URL

/** Where the status goes. Discord's own kit slots in here next to the computer bridge. */
data class Status(val mode: String?, val detail: String?, val note: String?, val squad: Int)

interface Presence {
  /** Null when it worked, or a short reason in plain words. */
  fun show(s: Status): String?
  fun clear(): String?
}

class BridgePresence(private val store: Store) : Presence {
  override fun show(s: Status) =
    send("/start", buildMap { if (s.mode != null) put("mode", s.mode); put("squad", s.squad.toString()); put("detail", s.detail ?: ""); put("note", s.note ?: "") })

  override fun clear() = send("/stop", emptyMap())

  private fun send(path: String, params: Map<String, String>): String? {
    val base = store.base() ?: return "Discord is not linked yet"
    val query = (params + ("token" to store.key())).entries.joinToString("&") { "${it.key}=${Uri.encode(it.value)}" }
    return try {
      val c = URL("$base$path?$query").openConnection() as HttpURLConnection
      c.requestMethod = "POST"; c.connectTimeout = 4000; c.readTimeout = 4000
      val code = try { c.responseCode } finally { c.disconnect() }
      when (code) {
        200 -> null
        403 -> "The link is out of date. Scan the code again."
        503 -> "Discord is not open on your computer"
        else -> "Your computer answered with error $code"
      }
    } catch (e: java.io.IOException) {
      "Can't reach your computer. Is it awake and on the same Wi-Fi?"
    }
  }
}
