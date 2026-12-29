package expo.modules.playtracker

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

/** Everything the background service has to remember, in the app's private storage. */
class Store(context: Context) {
  private val p = context.applicationContext.getSharedPreferences("playtracker", Context.MODE_PRIVATE)

  var enabled: Boolean get() = p.getBoolean("enabled", false); set(v) = p.edit().putBoolean("enabled", v).apply()
  var readShots: Boolean get() = p.getBoolean("readShots", false); set(v) = p.edit().putBoolean("readShots", v).apply()
  /** The link from the QR code: http://computer:39393/#key */
  var link: String get() = p.getString("link", "")!!; set(v) = p.edit().putString("link", v).apply()
  var mode: String? get() = p.getString("mode", null); set(v) = p.edit().putString("mode", v).apply()
  /** What the game's own pages said about the player. See [Career]. */
  var career: String get() = p.getString("career", "{}")!!; set(v) = p.edit().putString("career", v).apply()
  /** The match being played: "Hardpoint on Raid". */
  var playing: String? get() = p.getString("playing", null); set(v) = p.edit().putString("playing", v).apply()
  var squad: Int get() = p.getInt("squad", 0); set(v) = p.edit().putInt("squad", v).apply()
  var problem: String? get() = p.getString("problem", null); set(v) = p.edit().putString("problem", v).apply()

  /** Start of the match time that is still running, 0 when not playing. */
  var openStart: Long get() = p.getLong("openStart", 0); set(v) = p.edit().putLong("openStart", v).apply()
  var playStart: Long get() = p.getLong("playStart", 0); set(v) = p.edit().putLong("playStart", v).apply()
  var lastSeen: Long get() = p.getLong("lastSeen", 0); set(v) = p.edit().putLong("lastSeen", v).apply()

  val sessions: JSONArray get() = JSONArray(p.getString("sessions", "[]"))

  @Synchronized fun closePart(end: Long) {
    val start = openStart
    if (start > 0 && end - start >= 15_000) {
      val all = sessions
      all.put(JSONObject().put("start", start).put("end", end).put("mode", mode ?: JSONObject.NULL))
      while (all.length() > 2000) all.remove(0)
      p.edit().putString("sessions", all.toString()).apply()
    }
    openStart = 0
  }

  fun base(): String? = Uri.parse(link).takeIf { it.scheme == "http" || it.scheme == "https" }?.let { "${it.scheme}://${it.encodedAuthority}" }
  fun key(): String = Uri.parse(link).fragment ?: ""
}
