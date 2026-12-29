package expo.modules.playtracker

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Positions follow the real pages on a 1100 wide picture. Names and numbers are made up. */
class GameReaderTest {
  private fun l(t: String, cx: Int, cy: Int, w: Int = t.length * 8, h: Int = 14, light: Float = .2f) = Line(t, cx - w / 2, cy - h / 2, w, h, light)
  private fun read(vararg x: Line, me: String? = "Test.player", side: String? = null, ranked: Boolean = false) = GameReader.read(x.toList(), 1100, 495, 1_000_000, me, side, ranked)

  @Test fun mainMenu() {
    val s = read(l("Test.player", 80, 21), l("LV. 77", 76, 35, h = 10), l("RANKED", 976, 123), l("MULTIPLAYER", 976, 185), l("BATTLE ROYALE", 976, 246))
    assertTrue(s.menu); assertEquals("Test.player", s.player); assertEquals(77, s.level)
  }
  @Test fun rankFollowsTheBrightTab() {
    fun page(mp: Float, br: Float) = read(l("GRANKED MATCH i", 103, 28), l("MULTIPLAYER", 80, 74, light = mp), l("BATTLE ROYALE", 80, 119, light = br), l("DMZ: RECON", 80, 164),
      l("2720/2800", 922, 180), l("ELITE I|", 922, 222), l("EDATA DETAILS", 860, 458), l("GO", 999, 458))
    assertEquals("mp", page(.8f, .2f).side); assertEquals("br", page(.2f, .8f).side)
    assertEquals(Rank("Elite IV", 2720, 2800), page(.8f, .2f).rank)
    assertNull(page(.5f, .5f).rank)
  }
  private fun window(name: String) = arrayOf(l("RANK DATA", 301, 106), l("RANK WEAPON RANK HISTORY", 470, 106), l(name, 336, 155), l("MULTIPLAYER", 120, 74), l("BATTLE ROYALE", 286, 213, 80),
    l("MATCHES PLAYED", 286, 238, 80), l("9", 466, 238), l("AVG. KILL", 268, 284, 44), l("2,5O", 458, 284), l("AVG. DAMAGE", 277, 330, 62), l("812", 462, 330), l("LEGENDARY", 698, 264, 100, 24))
  @Test fun seasonNumbers() = read(*window("Test.player")).let { assertEquals("br", it.side); assertEquals(mapOf("Played" to "9", "Average kills" to "2.50", "Average damage" to "812"), it.season); assertNull(it.rank) }
  @Test fun ignoresOtherPlayers() = assertTrue(read(*window("Someone")).season.isEmpty())
  @Test fun gun() {
    val s = read(l("RANK DATA", 301, 106), l("RANK WEAPON", 416, 106), l("Test.player", 336, 155), l("MOST USED: AK-47", 294, 213, 95), l("USE TIME", 267, 238, 42), l("5m", 463, 238),
      l("TOTAL KILLS", 274, 261, 57), l("25", 464, 261), l("WIN RATE", 267, 307, 43), l("61.0%", 455, 307))
    assertEquals("mp", s.side); assertEquals("AK-47", s.gun!!.first); assertEquals("25", s.gun!!.second["Kills"]); assertEquals("61.0%", s.gun!!.second["Win rate"])
  }
  @Test fun lifetime() {
    val s = read(l("BATTLE ROYALE", 307, 58, 104), l("MULTIPLAYER", 289, 112), l("BATTLE ROYALE", 400, 112), l("MATCHES", 811, 187, 42), l("310", 811, 208, 26), l("KILLS", 380, 294, 26), l("1450", 381, 315, 33),
      l("Avg. ACCURACY", 811, 294, 72), l("21.10%", 811, 315, 52), l("Allow others to view statistics.", 367, 404))
    assertEquals("br", s.side); assertEquals(mapOf("Matches" to "310", "Kills" to "1450", "Accuracy" to "21.10%"), s.life)
  }
  @Test fun history() {
    val s = read(l("PLAYER HISTORY", 107, 28), l("MULTIPLAYER", 217, 69, light = .8f), l("BATTLE ROYALE", 337, 69), l("VICTORY", 201, 151, 70, 22), l("MVP", 272, 153), l("I520", 384, 153), l("11/7/4", 537, 153), l("92", 727, 153),
      l("RANK-HARDPOINT", 875, 144, 100), l("O2:1D:30 26-11-05", 879, 165, 108), l("DEFEAT", 201, 215, 70, 22), l("900", 384, 217), l("4/9/1", 537, 217), l("40", 727, 217), l("FRONTLINE", 860, 208, 70), l("01:55:10 26-11-05", 879, 229, 108), l("Share battle results with other players.", 305, 453))
    assertEquals(2, s.matches.size)
    s.matches[0].run { assertEquals("Hardpoint", name); assertTrue(ranked); assertEquals("Won", result); assertEquals("11/7/4", kda); assertEquals("1520", score); assertEquals("92", impact); assertTrue(mvp) }
    s.matches[1].run { assertEquals("Frontline", name); assertFalse(ranked); assertEquals("Lost", result); assertFalse(mvp) }
  }
  private val results = arrayOf(l("VICTORY", 488, 34, 130, 36), l("HARDPOINT", 600, 24, 74), l("SUMMIT", 640, 46, 154), l("VS", 549, 329, 38, 30), l("150", 465, 329, 44, 28), l("97", 640, 329, 28, 28), l("Test.player", 560, 281), l("KILLS 22", 552, 296))
  @Test fun finished() = read(*results, side = "mp", ranked = true).finished!!.run {
    assertEquals("Hardpoint", name); assertEquals("Summit", map); assertEquals(150, team); assertEquals(97, foe); assertEquals("Won", result); assertEquals("22 kills", kda); assertTrue(ranked)
  }
  @Test fun rankedRoom() {
    fun room(strip: String) = read(l("MULTIPLAYER", 95, 27), l("RANKED RETURN", 80, 70), l(strip, 990, 402, 170), l("START", 990, 435, 60, 24))
    assertEquals(true, room("RANK - MULTI-SELECT (4/6)").ranked); assertEquals(false, room("TEAM DEATHMATCH").ranked)
  }
  /** Set LOADOUT_PAGES to a folder of text captured from real pages to see how each is understood. */
  @Test fun realPages() {
    java.io.File(System.getenv("LOADOUT_PAGES") ?: return).listFiles()!!.sorted().forEach { f ->
      val lines = f.readLines().filter { it.startsWith("L|") }.map { r -> val p = r.split('|'); val n = p.size; Line(p.subList(1, n - 5).joinToString("|"), p[n - 5].toInt(), p[n - 4].toInt(), p[n - 3].toInt(), p[n - 2].toInt(), p[n - 1].toFloat()) }
      println("PAGE ${f.name} " + GameReader.read(lines, 2400, 1080, 1_000_000, System.getenv("LOADOUT_PLAYER"), "mp", true))
    }
  }
  @Test fun momentFollowsScreenshots() {
    val m = Moment(); val menu = Seen(menu = true)
    m.see(menu.copy(player = "Test.player")); assertEquals("In the lobby", m.mode)
    m.see(menu.copy(side = "mp", ranked = true)); assertEquals("MP Ranked", m.mode)
    m.see(Seen(inMatch = true, name = "Hardpoint", map = "Raid")); assertEquals("Raid", m.map)
    m.see(menu.copy(side = "br", life = mapOf("Kills" to "1"))); assertEquals("MP Ranked", m.mode)
    m.see(Seen(finished = Match(1, "mp", true, "Hardpoint", "Raid", "Won"))); assertNull(m.name); assertEquals("Won", m.last!!.result)
  }
}
