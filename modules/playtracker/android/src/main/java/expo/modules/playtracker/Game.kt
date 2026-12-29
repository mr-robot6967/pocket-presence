package expo.modules.playtracker

import android.app.AppOpsManager
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Process
import androidx.core.content.pm.PackageInfoCompat
import androidx.core.graphics.drawable.toBitmap
import androidx.palette.graphics.Palette
import java.io.File

object Game {
  private val PACKAGES = listOf("com.activision.callofduty.shooter", "com.garena.game.codm", "com.vng.codmvn", "com.tencent.tmgp.kr.codm")

  fun packageName(c: Context): String? = PACKAGES.firstOrNull {
    try { c.packageManager.getPackageInfo(it, 0); true } catch (e: PackageManager.NameNotFoundException) { false }
  }

  /** The game's icon changes with its seasons, so its colours drive the app's theme. */
  fun info(c: Context): Map<String, Any?>? {
    val name = packageName(c) ?: return null
    val pm = c.packageManager
    val pkg = pm.getPackageInfo(name, 0)
    val version = PackageInfoCompat.getLongVersionCode(pkg)
    val icon = pm.getApplicationIcon(name).toBitmap(256, 256)
    val file = File(c.filesDir, "game-icon-$version.png")
    if (!file.exists()) {
      c.filesDir.listFiles { f -> f.name.startsWith("game-icon-") }?.forEach { it.delete() }
      file.outputStream().use { icon.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }
    val colours = Palette.from(icon).maximumColorCount(16).generate().swatches.sortedByDescending { it.population }
      .map { mapOf("hex" to String.format("#%06X", 0xFFFFFF and it.rgb), "weight" to it.population) }
    return mapOf(
      "package" to name, "version" to pkg.versionName, "updatedAt" to pkg.lastUpdateTime.toDouble(),
      "icon" to "file://${file.absolutePath}", "colours" to colours,
    )
  }

  fun canSeeUsage(c: Context): Boolean {
    val ops = c.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    @Suppress("DEPRECATION")
    return ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName) == AppOpsManager.MODE_ALLOWED
  }
}
