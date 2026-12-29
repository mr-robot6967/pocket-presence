package expo.modules.playtracker

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PlaytrackerModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Playtracker")
    Events("onChange")

    OnCreate { TrackerService.onChange = { sendEvent("onChange", emptyMap<String, Any>()) } }
    // Back after an update or after the phone closed it.
    OnActivityEntersForeground {
      if (Store(context).enabled) try { TrackerService.start(context) } catch (e: Exception) { android.util.Log.w("playtracker", "could not restart", e) }
    }
    OnDestroy { TrackerService.onChange = null }

    AsyncFunction("getGame") { Game.info(context) }

    Function("getState") {
      val s = Store(context)
      mapOf(
        "enabled" to s.enabled, "canSeeUsage" to Game.canSeeUsage(context), "readShots" to s.readShots,
        "linked" to (s.base() != null && s.key().isNotEmpty()), "playStart" to s.playStart.toDouble(), "openStart" to s.openStart.toDouble(),
        "career" to s.career, "playing" to s.playing, "mode" to s.mode, "squad" to s.squad, "problem" to s.problem, "sessions" to s.sessions.toString(),
      )
    }

    Function("openUsageSettings") {
      val i = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try { context.startActivity(Intent(i).setData(Uri.parse("package:${context.packageName}"))) } catch (e: Exception) { context.startActivity(i) }
    }

    Function("setLink") { link: String ->
      val s = Store(context); s.link = link.trim(); s.problem = null
      if (s.enabled) TrackerService.start(context)
    }
    Function("setReadShots") { on: Boolean -> val s = Store(context); s.readShots = on; if (s.enabled) TrackerService.start(context) }
    Function("setEnabled") { on: Boolean ->
      Store(context).enabled = on
      if (on) TrackerService.start(context) else TrackerService.stop(context)
    }
    Function("play") {
      Game.packageName(context)?.let { context.packageManager.getLaunchIntentForPackage(it) }?.let { context.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }
    /** Learns from a game screenshot the player picked. Resolves to what kind of page it was, or null. */
    AsyncFunction("learn") { uri: String, time: Double, promise: Promise ->
      val picture = try { TextReader.open(context, Uri.parse(uri)) } catch (e: Exception) { return@AsyncFunction promise.reject(CodedException("ERR_READ", "Could not open that picture", e)) }
      TextReader.read(picture) { lines ->
        val store = Store(context)
        val seen = GameReader.read(lines.orEmpty(), picture.width, picture.height, time.toLong(), Career(store.career).player)
        Career.learn(store, seen, System.currentTimeMillis())
        promise.resolve(seen.kind)
      }
    }
    Function("setMode") { mode: String -> if (Store(context).enabled) TrackerService.start(context, mode) }
    Function("setSquad") { n: Int -> val s = Store(context); s.squad = n.coerceIn(0, 5); if (s.enabled) TrackerService.start(context) }

    AsyncFunction("readText") { uri: String, promise: Promise ->
      val picture = try { TextReader.open(context, Uri.parse(uri)) } catch (e: Exception) { return@AsyncFunction promise.reject(CodedException("ERR_READ", "Could not open that picture", e)) }
      TextReader.read(picture) { lines ->
        if (lines == null) promise.reject(CodedException("ERR_READ", "Could not read that picture", null))
        else promise.resolve(lines.map { mapOf("text" to it.text, "x" to it.x, "y" to it.y, "w" to it.w, "h" to it.h) })
      }
    }
  }
}
