package expo.modules.playtracker

import org.json.JSONArray
import org.json.JSONObject

/** Everything learned about the player so far, kept separately for each side of the game. */
class Career(raw: String) {
  val json: JSONObject = try { JSONObject(raw) } catch (e: Exception) { JSONObject() }
  val player: String? get() = json.optString("player").ifEmpty { null }

  companion object {
    /** One at a time: the app and the background service can both learn something. */
    @Synchronized fun learn(store: Store, s: Seen, now: Long): Boolean {
      val c = Career(store.career)
      return c.learn(s, now).also { if (it) store.career = c.json.toString() }
    }
  }

  private fun side(s: String) = json.optJSONObject(s) ?: JSONObject().also { json.put(s, it) }

  fun rank(side: String): String? = json.optJSONObject(side)?.optJSONObject("rank")?.optString("tier")?.ifEmpty { null }
  fun rankLine(side: String): String? = json.optJSONObject(side)?.optJSONObject("rank")?.let { r ->
    r.optString("tier") + if (r.has("xp")) ", ${r.getInt("xp")}/${r.getInt("max")} XP" else ""
  }

  /** True when something changed. */
  fun learn(s: Seen, now: Long): Boolean {
    val before = json.toString()
    s.player?.let { json.put("player", it) }
    s.level?.let { l -> if (l in 1..9999) { if (json.optInt("level") != l) { json.remove("xp"); json.remove("xpMax") }; json.put("level", l) } }
    if (s.xp != null && s.xpMax != null) json.put("xp", s.xp).put("xpMax", s.xpMax)
    if (s.side != null) {
      s.rank?.let { r ->
        val o = JSONObject().put("tier", r.tier)
        if (r.xp != null && r.max != null) o.put("xp", r.xp).put("max", r.max)
        side(s.side).put("rank", o)
        // Every change in rank XP, for the graph.
        val log = side(s.side).optJSONArray("log") ?: JSONArray()
        if (r.xp != null && (log.length() == 0 || log.getJSONObject(log.length() - 1).getInt("xp") != r.xp)) {
          log.put(JSONObject().put("time", now).put("xp", r.xp).put("tier", r.tier))
          while (log.length() > 400) log.remove(0)
          side(s.side).put("log", log)
        }
      }
      if (s.season.size >= 3) side(s.side).put("season", ordered(s.season))
      if (s.life.size >= 3) side(s.side).put("life", ordered(s.life))
      s.gun?.let { (name, stats) ->
        val guns = side(s.side).optJSONArray("guns") ?: JSONArray()
        val rest = (0 until guns.length()).map { guns.getJSONObject(it) }.filter { it.getString("name") != name }
        val all = (rest + JSONObject().put("name", name).put("stats", ordered(stats))).sortedByDescending { g -> kills(g) }
        side(s.side).put("guns", JSONArray(all))
      }
    }
    s.matches.forEach(::addMatch)
    s.finished?.let(::addMatch)
    if (json.toString() == before) return false
    json.put("at", now)
    return true
  }

  /** Lists, because the order of the numbers matters and JSON objects do not promise one. */
  private fun ordered(m: Map<String, String>) = JSONArray(m.map { JSONArray().put(it.key).put(it.value) })
  private fun kills(g: JSONObject): Int {
    val s = g.getJSONArray("stats")
    return (0 until s.length()).map { s.getJSONArray(it) }.firstOrNull { it.getString(0) == "Kills" }?.getString(1)?.filter(Char::isDigit)?.toIntOrNull() ?: 0
  }

  private fun first(s: String?) = s?.takeWhile(Char::isDigit).orEmpty()

  private fun addMatch(m: Match) {
    val old = json.optJSONArray("matches") ?: JSONArray()
    val all = (0 until old.length()).map { old.getJSONObject(it) }.toMutableList()
    val fromList = m.score != null || (m.kda?.contains('/') == true)
    // The results screen and the game's own list describe the same match with slightly different times.
    val same = all.firstOrNull { o ->
      val gap = kotlin.math.abs(o.getLong("time") - m.time)
      // The same results screen, read again later.
      val again = !fromList && m.team != null && m.foe != null && gap < 24 * 3600_000L && o.optInt("team", -1) == m.team && o.optInt("foe", -1) == m.foe &&
        o.optString("name") == (m.name ?: "") && o.optString("map") == (m.map ?: "") && first(o.optString("kda")) == first(m.kda)
      o.optString("side") == m.side && (again || gap < 1_000 || (o.optString("name") == (m.name ?: "") && gap < 15 * 60_000 && (o.optBoolean("listed") != fromList || !fromList)))
    }
    val o = same ?: JSONObject().also { all.add(it) }
    if (same == null || fromList) o.put("time", m.time).put("side", m.side).put("ranked", m.ranked)
    if (fromList) o.put("listed", true)
    m.name?.let { o.put("name", it) }; m.map?.let { o.put("map", it) }; m.result?.let { o.put("result", it) }
    m.team?.let { o.put("team", it) }; m.foe?.let { o.put("foe", it) }
    if (m.kda != null && (fromList || !o.has("kda"))) o.put("kda", m.kda)
    m.score?.let { o.put("score", it) }; m.impact?.let { o.put("impact", it) }
    if (m.mvp) o.put("mvp", true)
    json.put("matches", JSONArray(all.sortedByDescending { it.getLong("time") }.take(300)))
  }
}
