package expo.modules.playtracker

/** What the player is doing now, from the screenshots they take. */
class Moment {
  var side: String? = null; private set
  var ranked = false; private set
  var mode: String? = null; private set
  var name: String? = null; private set
  var map: String? = null; private set
  var last: Match? = null; private set

  fun see(s: Seen) {
    when {
      s.finished != null -> { last = s.finished; clear(); mode = label(side ?: "mp", ranked) }
      s.inMatch -> { name = s.name; map = s.map; mode = label(side ?: "mp", ranked) }
      // The ranked page and the room before a match say what comes next.
      s.ranked != null && s.side != null -> { side = s.side; ranked = s.ranked; clear(); mode = label(s.side, s.ranked) }
      // The main menu. Pages with stats change nothing.
      s.player != null -> { clear(); mode = LOBBY }
    }
  }

  fun pick(m: String) {
    mode = m; clear(); last = null
    when (m) { "Multiplayer" -> set("mp", false); "MP Ranked" -> set("mp", true); "Battle Royale" -> set("br", false); "BR Ranked" -> set("br", true) }
  }
  private fun clear() { name = null; map = null }
  private fun set(s: String, r: Boolean) { side = s; ranked = r }

  companion object {
    const val LOBBY = "In the lobby"
    val MODES = listOf("Multiplayer", "MP Ranked", "Battle Royale", "BR Ranked", "Zombies", "DMZ: Recon", LOBBY)
    fun label(side: String, ranked: Boolean) = when (side) {
      "br" -> if (ranked) "BR Ranked" else "Battle Royale"
      "zombies" -> "Zombies"; "dmz" -> "DMZ: Recon"
      else -> if (ranked) "MP Ranked" else "Multiplayer"
    }
  }
}
