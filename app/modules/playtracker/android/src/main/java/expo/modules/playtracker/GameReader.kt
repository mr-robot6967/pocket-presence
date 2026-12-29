package expo.modules.playtracker

import java.text.SimpleDateFormat
import java.util.Locale

/** One line of text on the screen. [light] is how bright the area is, 0 to 1: the chosen tab is the bright one. */
data class Line(val text: String, val x: Int, val y: Int, val w: Int, val h: Int, val light: Float = 0f) {
  val cx get() = x + w / 2
  val cy get() = y + h / 2
  val key = text.uppercase().filter { it.isLetterOrDigit() }
}

data class Rank(val tier: String, val xp: Int?, val max: Int?)
data class Match(
  val time: Long, val side: String, val ranked: Boolean, val name: String?, val map: String?, val result: String?,
  val team: Int? = null, val foe: Int? = null, val kda: String? = null, val score: String? = null, val impact: String? = null, val mvp: Boolean = false,
)

/** What one look at the game told us. Everything is optional. */
data class Seen(
  val menu: Boolean = false, val inMatch: Boolean = false,
  /** Which side of the game the player is about to play: mp, br, dmz or zombies. */
  val side: String? = null, val ranked: Boolean? = null,
  val name: String? = null, val map: String? = null,
  val player: String? = null, val level: Int? = null, val xp: Int? = null, val xpMax: Int? = null,
  val rank: Rank? = null, val season: Map<String, String> = emptyMap(), val life: Map<String, String> = emptyMap(),
  val gun: Pair<String, Map<String, String>>? = null, val matches: List<Match> = emptyList(), val finished: Match? = null,
) {
  /** In plain words, null when nothing useful was found. */
  val kind: String? get() = when {
    finished != null -> "a match result"
    matches.isNotEmpty() -> "match history"
    rank != null -> "your rank"
    gun != null -> "a gun"
    season.isNotEmpty() -> "season stats"
    life.isNotEmpty() -> "all time stats"
    level != null -> "your level"
    else -> null
  }
}

/** Understands the game's own pages. Written against the real game, December 2026. */
object GameReader {
  private val sides = mapOf("MULTIPLAYER" to "mp", "BATTLEROYALE" to "br", "DMZRECON" to "dmz", "ZOMBIES" to "zombies", "ZOMBIESCLASSIC" to "zombies")
  private val names = listOf(
    "Team Deathmatch", "Domination", "Hardpoint", "Search & Destroy", "Kill Confirmed", "Frontline", "Gunfight", "Free-For-All", "Control",
  ).associateBy { it.uppercase().filter(Char::isLetterOrDigit) } + mapOf("SEARCHANDDESTROY" to "Search & Destroy")
  private val tier = Regex("^(ROOKIE|VETERAN|ELITE|PRO|MASTER|GRAND ?MASTER|LEGENDARY)\\s*([IVL1|]{1,4})?$")
  private val progress = Regex("(\\d[\\d,]*)\\s*/\\s*(\\d[\\d,]*)")
  private val value = Regex("^[\\d.,]+\\s?%?$|^\\d+m\\d+s$|^\\d+[hm](\\d+m)?$")
  private val season = linkedMapOf(
    "MATCHESPLAYED" to "Played", "MATCHESWON" to "Won", "CONSECUTIVEWINS" to "Win streak", "AVERAGESCORE" to "Average score", "IMPACTPLAY" to "Impact plays",
    "KDRATIO" to "K/D", "FIRSTPLACEEARNED" to "First places", "AVGKILL" to "Average kills", "AVGASSIST" to "Average assists", "AVGDAMAGE" to "Average damage",
    "AVGSURVIVETIME" to "Average survival", "AVGSAVE" to "Average saves",
  )
  private val lifetime = linkedMapOf(
    "GAMES" to "Matches", "MATCHES" to "Matches", "KILLS" to "Kills", "KD" to "K/D", "WINS" to "Wins", "MVP" to "MVPs", "TOP3" to "Top 3",
    "AVGDAMAGE" to "Average damage", "AVGACCURACY" to "Accuracy",
  )
  private val gunStats = linkedMapOf(
    "TOTALKILLS" to "Kills", "KDRATIO" to "K/D", "WINRATE" to "Win rate", "HITRATE" to "Accuracy", "USETIME" to "Time used", "TOTALUSED" to "Matches",
    "TOP3RATED" to "Top 3", "AVGDAMAGEPERMATCH" to "Damage per match",
  )

  /** [me] is the player's own name, so someone else's page is never taken for theirs. */
  fun read(lines: List<Line>, width: Int, height: Int, now: Long, me: String? = null, side: String? = null, ranked: Boolean = false): Seen {
    val keys = lines.map { it.key }
    // The reader glues icons and neighbours onto words, so headings only have to be contained.
    fun has(vararg k: String) = k.all { w -> keys.any { w in it } }
    return when {
      has("RANKDATA", "RANKWEAPON") -> rankWindow(lines, me, side)
      has("RANKEDMATCH", "DATADETAILS") -> rankPage(lines, width)
      has("PLAYERHISTORY", "SHAREBATTLERESULTS") -> history(lines)
      has("ALLOWOTHERSTOVIEWSTAT") -> lifetime(lines)
      has("PLAYERLEVELREWARDS") -> levelPage(lines)
      result(lines) != null && lines.any { it.key == "VS" } -> finished(lines, now, me, side, ranked)
      "START" in keys -> room(lines, height)
      sides.keys.count { it in keys } >= 2 || has("RANKED", "MULTIPLAYER") -> mainMenu(lines)
      listOf("PLAYERPROFILE", "LEVELUNLOCK", "GUNSMITH", "LOADOUT", "CONGRATULATIONS", "CONFIRM").any { has(it) } -> Seen(menu = true)
      else -> match(lines)
    }
  }

  /** The reader's usual mix-ups inside numbers. */
  private fun fix(s: String): String {
    val t = s.trim().map { when (it) { 'O', 'o', 'D', 'Q' -> '0'; 'I', 'l', '|' -> '1'; else -> it } }.joinToString("")
    return if (Regex("\\d+,\\d{2}").matches(t)) t.replace(',', '.') else t
  }
  private fun same(a: String, b: String): Boolean {
    val x = a.uppercase().filter { it.isLetterOrDigit() }; val y = b.uppercase().filter { it.isLetterOrDigit() }
    if (x == y) return x.isNotEmpty()
    if (x.length < 5 || y.length < 5) return false
    var row = IntArray(y.length + 1) { it }
    for (i in x.indices) { val next = IntArray(y.length + 1); next[0] = i + 1; for (j in y.indices) next[j + 1] = minOf(row[j + 1] + 1, next[j] + 1, row[j] + if (x[i] == y[j]) 0 else 1); row = next }
    return row.last() <= maxOf(x.length, y.length) / 4
  }
  private fun number(s: String) = s.filter { it.isDigit() }.toIntOrNull()
  private fun result(lines: List<Line>) = lines.firstNotNullOfOrNull { l -> mapOf("VICTORY" to "Won", "DEFEAT" to "Lost", "DRAW" to "Draw").entries.firstOrNull { l.key.startsWith(it.key) }?.value }
  private fun chosen(tabs: List<Line>) = tabs.sortedByDescending { it.light }.let { t -> if (t.size > 1 && t[0].light - t[1].light < 0.12f) null else t.firstOrNull() }?.let { sides[it.key] }
  private fun pair(l: Line) = progress.find(l.text)?.let { m -> number(m.groupValues[1])?.let { a -> number(m.groupValues[2])?.let { b -> a to b } } }

  private fun mainMenu(lines: List<Line>): Seen {
    val lv = lines.firstOrNull { Regex("^LV\\.?\\s*\\d+").containsMatchIn(it.text.uppercase()) }
    val name = lv?.let { l -> lines.filter { it !== l && it.cy < l.cy && l.y - it.y < l.h * 4 && kotlin.math.abs(it.x - l.x) < l.h * 4 }.maxByOrNull { it.y }?.text }
    return Seen(menu = true, player = name, level = lv?.let { number(it.text.uppercase().substringAfter("LV")) })
  }

  /** The room before a multiplayer match. The strip on the START button says whether it is ranked. */
  private fun room(lines: List<Line>, height: Int): Seen {
    val start = lines.first { it.key == "START" }
    val strip = lines.filter { it.cy < start.y && start.cy - it.cy < height * 0.12 && it.x + it.w > start.x - start.w && it.x < start.x + start.w * 2 }
    val top = lines.filter { it.y < height * 0.12 }.firstNotNullOfOrNull { sides[it.key] }
    return Seen(menu = true, side = top, ranked = if (top == null) null else strip.any { it.key.startsWith("RANK") })
  }

  private fun rankPage(lines: List<Line>, width: Int): Seen {
    val side = chosen(lines.filter { it.key in sides && it.x < width / 4 })
    val badge = lines.firstOrNull { it.x > width / 2 && tier.matches(it.text.trim().uppercase()) }
    val xp = badge?.let { b -> lines.filter { it.cy < b.cy && kotlin.math.abs(it.cx - b.cx) < b.h * 4 }.sortedByDescending { it.y }.firstNotNullOfOrNull(::pair) }
    return Seen(menu = true, side = side, ranked = true, rank = if (side != null && badge != null) Rank(tierName(badge.text, xp?.second), xp?.first, xp?.second) else null)
  }

  /** Rank XP at which each group starts, and the size of its five steps. */
  private val steps = mapOf("Rookie" to (0 to 200), "Veteran" to (1000 to 200), "Elite" to (2000 to 200), "Pro" to (3000 to 300))
  private val roman = listOf("I", "II", "III", "IV", "V")

  private fun tierName(raw: String, max: Int?): String {
    val m = tier.find(raw.trim().uppercase())!!
    val word = m.groupValues[1].lowercase().replaceFirstChar { it.uppercase() }.replace("Grand master", "Grandmaster")
    // III is often read as II. The XP goal says which step it is.
    val step = steps[word]?.let { (from, size) -> max?.minus(from)?.takeIf { it > 0 && it % size == 0 }?.div(size) }
    if (step != null && step in 1..5) return "$word ${roman[step - 1]}"
    return listOf(word, m.groupValues[2].replace(Regex("[L1|]"), "I")).filter { it.isNotEmpty() }.joinToString(" ")
  }

  /** The big badge here can be flipped through every rank, so it is ignored. */
  private fun rankWindow(lines: List<Line>, me: String?, before: String?): Seen {
    val mine = me != null && lines.any { same(it.text, me) }
    if (!mine) return Seen(menu = true)
    val played = lines.firstOrNull { it.key.startsWith("MATCHESPLAYED") }
    if (played != null) {
      val side = lines.filter { it.key in sides && it.cy < played.cy && kotlin.math.abs(it.x - played.x) < played.h * 3 }.maxByOrNull { it.y }?.let { sides[it.key] }
      return Seen(menu = true, side = side, season = if (side == null) emptyMap() else beside(lines, season))
    }
    val use = lines.firstOrNull { it.key.startsWith("USETIME") } ?: return Seen(menu = true)
    val name = lines.filter { it.cy < use.cy && use.cy - it.cy < use.h * 4 && kotlin.math.abs(it.x - use.x) < use.h * 3 }.maxByOrNull { it.y }?.text?.substringAfter(":")?.trim()
    val side = if (lines.any { it.key.startsWith("AVGDAMAGEPERMATCH") }) "br" else if (lines.any { it.key.startsWith("WINRATE") }) "mp" else before
    val stats = beside(lines, gunStats)
    return Seen(menu = true, side = side, gun = if (name == null || name.none { it.isLetterOrDigit() } || stats.isEmpty()) null else name to stats)
  }

  /** Label on the left, value at the end of the same row. */
  private fun beside(lines: List<Line>, labels: Map<String, String>): Map<String, String> {
    val out = linkedMapOf<String, String>()
    for ((k, label) in labels) {
      val l = lines.firstOrNull { it.key.replace("KORATIO", "KDRATIO") == k || (it.key.startsWith(k) && it.key.drop(k.length).firstOrNull()?.isDigit() == true) } ?: continue
      val inline = if (l.key.length <= k.length) null else fix(l.text.trim().split(' ').last()).takeIf { value.matches(it) }
      val v = inline ?: lines.filter { it !== l && it.x > l.x + l.w * 0.8 && kotlin.math.abs(it.cy - l.cy) < l.h * 0.7 && value.matches(fix(it.text)) }.minByOrNull { it.x }?.let { fix(it.text) }
      if (v != null) out[label] = v
    }
    return out
  }

  private fun lifetime(lines: List<Line>): Seen {
    // The window's title and the chosen tab both name the side. The title is the highest.
    val side = lines.filter { it.key in sides }.minByOrNull { it.y }?.let { sides[it.key] } ?: return Seen(menu = true)
    val out = linkedMapOf<String, String>()
    for ((k, label) in lifetime) {
      val l = lines.firstOrNull { it.key.replace(Regex("^KO$"), "KD") == k } ?: continue
      lines.filter { it.y > l.y && it.cy - l.cy < l.h * 4 && kotlin.math.abs(it.cx - l.cx) < maxOf(l.w, it.w) && value.matches(fix(it.text)) }
        .minByOrNull { it.y }?.let { out[label] = fix(it.text) }
    }
    return Seen(menu = true, side = side, life = out)
  }

  private fun levelPage(lines: List<Line>): Seen {
    val p = lines.firstOrNull { pair(it) != null } ?: return Seen(menu = true)
    val (xp, max) = pair(p)!!
    val inline = Regex("(\\d+)\\D+\\d[\\d,]*\\s*/").find(p.text)?.groupValues?.get(1)?.toIntOrNull()
    val left = lines.filter { it.x < p.x && kotlin.math.abs(it.cy - p.cy) < p.h * 1.2 }.maxByOrNull { it.x }?.let { number(it.text) }
    return Seen(menu = true, level = inline ?: left, xp = xp, xpMax = max)
  }

  private val stamp = Regex("(\\d{2})[:.](\\d{2})[:.](\\d{2})\\s*(\\d{2})-(\\d{2})-(\\d{2})")
  private fun history(lines: List<Line>): Seen {
    val side = chosen(lines.filter { it.key in sides }) ?: return Seen(menu = true)
    val found = lines.mapNotNull { l ->
      val m = stamp.find(fix(l.text)) ?: return@mapNotNull null
      val time = try { SimpleDateFormat("HH:mm:ss yy-MM-dd", Locale.US).parse(m.groupValues.drop(1).let { "${it[0]}:${it[1]}:${it[2]} ${it[3]}-${it[4]}-${it[5]}" })!!.time } catch (e: Exception) { return@mapNotNull null }
      val title = lines.filter { it.cy < l.cy && l.cy - it.cy < l.h * 2.6 && kotlin.math.abs(it.x - l.x) < l.h * 2 }.maxByOrNull { it.y } ?: return@mapNotNull null
      val row = lines.filter { it.x < l.x - l.h && it.cy > title.y - l.h && it.cy < l.y + l.h * 1.4 }
      val kda = row.firstNotNullOfOrNull { Regex("^\\d+\\s*/\\s*\\d+\\s*/\\s*\\d+$").find(fix(it.text))?.value?.replace(" ", "") }
      val kdaX = row.firstOrNull { it.text.count { c -> c == '/' } == 2 }?.x ?: Int.MAX_VALUE
      val plain = row.filter { Regex("^\\d[\\d,]*$").matches(fix(it.text)) }
      val ranked = title.key.startsWith("RANK")
      val name = title.key.removePrefix("RANKED").removePrefix("RANK")
      Match(time, side, ranked, names[name] ?: title.text.substringAfter('-').trim().lowercase().replaceFirstChar { it.uppercase() }, null, result(row),
        kda = kda, score = plain.firstOrNull { it.x < kdaX }?.let { fix(it.text) }, impact = plain.firstOrNull { it.x > kdaX }?.let { fix(it.text) }, mvp = row.any { it.key.endsWith("MVP") })
    }
    return Seen(menu = true, side = side, matches = found)
  }

  private fun titleAndMap(lines: List<Line>): Pair<String?, String?> {
    val l = lines.firstOrNull { it.key in names } ?: return null to null
    val map = lines.filter { it.cy > l.cy && it.y - l.y < l.h * 3 && kotlin.math.abs(it.x - l.x) < l.h * 2 && it.key.length > 2 && it.key.all { c -> c.isLetter() || c.isDigit() } && it.key.any { c -> c.isLetter() } }
      .minByOrNull { it.y }?.text?.trim()?.lowercase()?.split(' ')?.joinToString(" ") { w -> w.replaceFirstChar { it.uppercase() } }
    return names[l.key] to map
  }

  private fun finished(lines: List<Line>, now: Long, me: String?, side: String?, ranked: Boolean): Seen {
    val (name, map) = titleAndMap(lines)
    val vs = lines.first { it.key == "VS" }
    val nums = lines.filter { kotlin.math.abs(it.cy - vs.cy) < vs.h && Regex("^\\d+$").matches(it.text.trim()) }
    val team = nums.filter { it.cx < vs.cx }.maxByOrNull { it.x }?.let { number(it.text) }
    val foe = nums.filter { it.cx > vs.cx }.minByOrNull { it.x }?.let { number(it.text) }
    val mine = me?.let { m -> lines.firstOrNull { same(it.text, m) } }
    val kills = mine?.let { p -> lines.filter { it.key.startsWith("KILLS") && it.cy > p.cy && it.cy - p.cy < p.h * 4 && kotlin.math.abs(it.cx - p.cx) < p.h * 6 }.minByOrNull { it.y } }?.let { number(fix(it.text.uppercase().substringAfter("KILLS"))) }
    return Seen(name = name, map = map, finished = Match(now, side ?: "mp", ranked, name, map, result(lines), team, foe, kda = kills?.let { "$it kills" }))
  }

  /** The loading screen names the match. */
  private fun match(lines: List<Line>): Seen {
    if (lines.count { it.key in names } > 1) return Seen(menu = true)
    val (name, map) = titleAndMap(lines)
    return Seen(inMatch = name != null, name = name, map = map)
  }
}
