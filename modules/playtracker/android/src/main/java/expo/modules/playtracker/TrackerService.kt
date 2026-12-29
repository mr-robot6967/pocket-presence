package expo.modules.playtracker

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.database.ContentObserver
import android.net.Uri
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import android.provider.MediaStore
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/** Notices the game opening and closing, and keeps the Discord status in step. */
class TrackerService : Service() {
  private lateinit var store: Store
  private lateinit var presence: Presence
  private lateinit var worker: Handler
  private val thread = HandlerThread("playtracker")
  private var lastQuery = 0L
  private var inFront = false
  private var leftAt = 0L
  private var sent: Status? = null
  private var retryAt = 0L
  private var lastShot = -1L
  private var shots: ContentObserver? = null
  private var moment = Moment()
  private var clearing = false
  private val awake by lazy { (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "loadout:finish").apply { setReferenceCounted(false) } }

  /** A locked phone sleeps and the timer with it, so stay up just long enough to end the status. */
  private val screen = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
      if (i.action == Intent.ACTION_SCREEN_OFF) {
        if (store.playStart > 0 || clearing) { awake.acquire(GRACE + 30_000); worker.removeCallbacks(tick); worker.postDelayed(tick, 2_000) }
      } else { worker.removeCallbacks(tick); worker.post(tick) }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    store = Store(this)
    presence = BridgePresence(store)
    if (store.mode != null && store.mode !in Moment.MODES) store.mode = null
    // The phone may have stopped the service mid-match: keep the time up to the last check.
    if (store.openStart > 0 && System.currentTimeMillis() - store.lastSeen > GRACE) {
      store.closePart(store.lastSeen); store.playStart = 0; store.mode = null; store.playing = null
      clearing = true
    }
    thread.start()
    worker = Handler(thread.looper)
    worker.post(tick)
    ContextCompat.registerReceiver(this, screen, IntentFilter(Intent.ACTION_SCREEN_OFF).apply { addAction(Intent.ACTION_SCREEN_ON) }, ContextCompat.RECEIVER_NOT_EXPORTED)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val type = if (android.os.Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
    ServiceCompat.startForeground(this, 1, notification(), type)
    intent?.getStringExtra("mode")?.let { m -> worker.post { moment.pick(m); store.playing = null; chooseMode(m) } }
    if (intent?.getBooleanExtra("refresh", false) == true) worker.post { retryAt = 0; watchShots(); check() }
    return START_STICKY
  }

  override fun onDestroy() {
    unregisterReceiver(screen)
    shots?.let { contentResolver.unregisterContentObserver(it) }
    worker.removeCallbacksAndMessages(null)
    worker.post { if (store.playStart > 0) finish(System.currentTimeMillis()) }
    thread.quitSafely()
    super.onDestroy()
  }

  private val tick = object : Runnable {
    override fun run() {
      try { check() } catch (e: Exception) { android.util.Log.w("playtracker", "check failed", e) }
      if (awake.isHeld && store.playStart == 0L && !clearing) awake.release()
      val on = (getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
      worker.postDelayed(this, if (on) 4_000 else 30_000)
    }
  }

  private fun check() {
    val game = Game.packageName(this) ?: return
    if (!Game.canSeeUsage(this)) return
    if (shots == null) watchShots()
    val now = System.currentTimeMillis()
    val events = (getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager)
      .queryEvents(if (lastQuery == 0L) now - 6 * 3600_000L else lastQuery - 1_000, now)
    var openedAt = 0L
    val e = UsageEvents.Event()
    while (events.getNextEvent(e)) {
      val left = when (e.eventType) {
        UsageEvents.Event.ACTIVITY_RESUMED -> e.packageName != game
        UsageEvents.Event.SCREEN_NON_INTERACTIVE -> true
        else -> continue
      }
      if (left) { if (inFront) { inFront = false; leftAt = e.timeStamp } }
      else if (!inFront) {
        // A quick look at another app is still the same session.
        if (openedAt == 0L || e.timeStamp - leftAt > GRACE) openedAt = e.timeStamp
        inFront = true
      }
    }
    lastQuery = now

    // The goodbye did not get through: keep trying, or friends see a game that ended.
    if (clearing && !inFront && now >= retryAt) clear()
    if (inFront && store.playStart == 0L) {
      clearing = false
      retryAt = 0
      store.playStart = if (openedAt > 0) openedAt else now
      store.openStart = store.playStart
      sent = null
      changed()
    }
    if (store.playStart > 0) {
      if (inFront) store.lastSeen = now
      else if (now - leftAt > GRACE) return finish(if (leftAt > 0) leftAt else store.lastSeen)
      publish(now)
    }
  }

  private fun heard(lines: List<Line>, width: Int, height: Int) {
    val now = System.currentTimeMillis()
    val seen = GameReader.read(lines, width, height, now, Career(store.career).player, moment.side, moment.ranked)
    val news = Career.learn(store, seen, now)
    moment.see(seen)
    store.playing = moment.name?.let { n -> moment.map?.let { "$n on $it" } ?: n }
    val m = moment.mode
    if (m != null && m != store.mode) chooseMode(m) else { retryAt = 0; publish(now); if (news) changed() }
  }

  /** What friends see on Discord. */
  private fun status(): Status {
    val side = moment.side ?: if (store.mode?.startsWith("BR") == true) "br" else "mp"
    val career = Career(store.career)
    val rank = if (moment.ranked || store.mode?.endsWith("Ranked") == true) career.rankLine(side) else null
    val last = moment.last?.let { m ->
      listOfNotNull(m.result, m.name, if (m.team != null && m.foe != null) "${m.team}-${m.foe}" else null).joinToString(" ")
    }
    val level = career.json.optInt("level").takeIf { it > 0 }?.let { "Level $it" }
    return Status(store.mode, (store.playing ?: last)?.ifEmpty { null }, rank ?: level, store.squad)
  }

  private fun publish(now: Long) {
    val want = status()
    if ((sent == want && store.problem == null) || now < retryAt) return
    val before = store.problem
    store.problem = presence.show(want)
    if (store.problem == null) sent = want else retryAt = now + 20_000
    if (before != store.problem || store.problem == null) changed()
  }

  private fun finish(end: Long) {
    store.closePart(end)
    store.playStart = 0
    store.mode = null
    store.playing = null
    moment = Moment()
    sent = null
    clear()
  }

  private fun clear() {
    store.problem = presence.clear()
    clearing = store.problem != null && store.base() != null
    retryAt = if (clearing) System.currentTimeMillis() + 20_000 else 0
    changed()
  }

  private fun chooseMode(m: String) {
    if (m !in Moment.MODES || m == store.mode) return
    val now = System.currentTimeMillis()
    val playing = store.playStart > 0
    // An unnamed stretch right before the first pick belongs to that mode.
    if (playing && store.mode != null) { store.closePart(now); store.openStart = now }
    store.mode = m
    retryAt = 0
    if (playing) publish(now)
    changed()
  }

  /** Only new pictures in the Screenshots folder, only while playing, only when switched on. */
  private fun watchShots() {
    val allowed = store.readShots && ContextCompat.checkSelfPermission(this, IMAGES) == PackageManager.PERMISSION_GRANTED
    if (!allowed) { shots?.let { contentResolver.unregisterContentObserver(it) }; shots = null; return }
    if (shots != null) return
    shots = object : ContentObserver(worker) {
      override fun onChange(self: Boolean, uri: Uri?) {
        if (store.playStart > 0) worker.postDelayed({ readNewest() }, 700)
      }
    }.also { contentResolver.registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, it) }
  }

  private fun readNewest() {
    val where = "${MediaStore.Images.Media.DATE_ADDED} >= ? AND ${MediaStore.Images.Media.RELATIVE_PATH} LIKE ?"
    val since = (System.currentTimeMillis() / 1000 - 20).toString()
    val id = contentResolver.query(
      MediaStore.Images.Media.EXTERNAL_CONTENT_URI, arrayOf(MediaStore.Images.Media._ID), where,
      arrayOf(since, "%Screenshots%"), "${MediaStore.Images.Media._ID} DESC",
    )?.use { if (it.moveToFirst()) it.getLong(0) else null } ?: return
    if (id == lastShot) return
    lastShot = id
    val picture = try { TextReader.open(this, ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)) } catch (e: Exception) { return }
    TextReader.read(picture) { lines -> if (lines != null) worker.post { heard(lines, picture.width, picture.height) } }
  }

  private fun changed() {
    getSystemService(NotificationManager::class.java).notify(1, notification())
    onChange?.invoke()
  }

  private fun notification(): Notification {
    getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel("status", "Playing status", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
    )
    val playing = store.playStart > 0
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let { PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE) }
    return NotificationCompat.Builder(this, "status")
      .setSmallIcon(R.drawable.playtracker_status)
      .setContentTitle(if (playing) listOfNotNull(store.mode, store.playing).joinToString(": ").ifEmpty { null } ?: "Call of Duty: Mobile" else "Ready when you play")
      .setContentText(if (!playing) "Your status appears when the game opens" else store.problem ?: "Showing on Discord")
      .setContentIntent(open).setOngoing(true).setSilent(true).setOnlyAlertOnce(true)
      .setShowWhen(playing).setWhen(store.playStart).setUsesChronometer(playing)
      .apply {
        if (playing) listOf("MP Ranked", "Multiplayer", "BR Ranked").forEachIndexed { i, m ->
          addAction(0, m, PendingIntent.getService(this@TrackerService, i + 1,
            Intent(this@TrackerService, TrackerService::class.java).putExtra("mode", m), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        }
      }.build()
  }

  companion object {
    const val GRACE = 90_000L
    const val IMAGES = Manifest.permission.READ_MEDIA_IMAGES
    @Volatile var onChange: (() -> Unit)? = null

    fun start(c: Context, mode: String? = null) =
      ContextCompat.startForegroundService(c, Intent(c, TrackerService::class.java).putExtra("refresh", true).apply { if (mode != null) putExtra("mode", mode) })
    fun stop(c: Context) = c.stopService(Intent(c, TrackerService::class.java))
  }
}
